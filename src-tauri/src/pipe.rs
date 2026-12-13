use serde_json::{json, Value};
use std::{
    ffi::c_void,
    fs::File,
    io::{Read, Write},
    os::windows::io::{AsRawHandle, FromRawHandle},
};
#[link(name = "kernel32")]
extern "system" {
    fn CreateNamedPipeW(
        name: *const u16,
        mode: u32,
        pipe_mode: u32,
        instances: u32,
        out_size: u32,
        in_size: u32,
        timeout: u32,
        security: *const c_void,
    ) -> *mut c_void;
    fn ConnectNamedPipe(pipe: *mut c_void, overlapped: *mut c_void) -> i32;
    fn GetNamedPipeClientProcessId(pipe: *mut c_void, pid: *mut u32) -> i32;
    fn GetLastError() -> u32;
    fn CreateMutexW(attributes: *const c_void, initial: i32, name: *const u16) -> *mut c_void;
}
#[link(name = "bcrypt")]
extern "system" {
    fn BCryptGenRandom(algorithm: *mut c_void, buffer: *mut u8, size: u32, flags: u32) -> i32;
}
pub fn single_instance() -> bool {
    let name: Vec<u16> = "Local\\MarketRitual.Tauri\0".encode_utf16().collect();
    // Kept open for the entire process lifetime.
    unsafe { !CreateMutexW(std::ptr::null(), 0, name.as_ptr()).is_null() && GetLastError() != 183 }
}
pub fn create() -> Result<(String, File), String> {
    let mut random = [0u8; 24];
    if unsafe {
        BCryptGenRandom(
            std::ptr::null_mut(),
            random.as_mut_ptr(),
            random.len() as u32,
            2,
        )
    } != 0
    {
        return Err("Could not create bridge token".into());
    }
    let token: String = random.iter().map(|b| format!("{b:02x}")).collect();
    let name = format!("\\\\.\\pipe\\MarketRitual-{token}");
    let wide: Vec<u16> = name.encode_utf16().chain(Some(0)).collect();
    // Duplex, first instance only, byte mode, local clients only. Default DACL belongs to the current token.
    let handle = unsafe {
        CreateNamedPipeW(
            wide.as_ptr(),
            3 | 0x80000,
            8,
            1,
            65536,
            65536,
            0,
            std::ptr::null(),
        )
    };
    if handle as isize == -1 {
        return Err("Could not create native bridge".into());
    }
    Ok((name, unsafe { File::from_raw_handle(handle) }))
}
pub fn serve(
    mut file: File,
    child_pid: u32,
    dispatch: impl Fn(Value) -> Result<Value, String>,
) -> Result<(), String> {
    let handle = file.as_raw_handle();
    if unsafe { ConnectNamedPipe(handle, std::ptr::null_mut()) } == 0
        && unsafe { GetLastError() } != 535
    {
        return Err("Bridge connection failed".into());
    }
    let mut actual_pid = 0;
    if unsafe { GetNamedPipeClientProcessId(handle, &mut actual_pid) } == 0
        || actual_pid != child_pid
    {
        return Err("Bridge process mismatch".into());
    }
    loop {
        let mut header = [0; 4];
        file.read_exact(&mut header).map_err(|e| e.to_string())?;
        let length = u32::from_le_bytes(header) as usize;
        if length > 4_000_000 {
            return Err("Bridge request too large".into());
        }
        let mut bytes = vec![0; length];
        file.read_exact(&mut bytes).map_err(|e| e.to_string())?;
        let result = serde_json::from_slice(&bytes)
            .map_err(|e| e.to_string())
            .and_then(&dispatch);
        let reply = match result {
            Ok(value) => json!({"result": value}),
            Err(error) => json!({"error": error}),
        };
        let bytes = serde_json::to_vec(&reply).map_err(|e| e.to_string())?;
        file.write_all(&(bytes.len() as u32).to_le_bytes())
            .and_then(|_| file.write_all(&bytes))
            .map_err(|e| e.to_string())?;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{
        os::windows::process::CommandExt,
        process::{Command, Stdio},
    };
    #[test]
    fn node_sync_file_io_round_trips_over_authenticated_pipe() {
        // A synthetic protocol client only: no application, hooks, clipboard or game calls.
        let (name, server) = create().unwrap();
        let script = r#"
          const fs = require('node:fs');
          const fd = fs.openSync(process.env.MR_TEST_PIPE, 'r+');
          const request = Buffer.from(JSON.stringify({op:'synthetic',args:{value:42}}));
          const header = Buffer.alloc(4); header.writeUInt32LE(request.length);
          fs.writeSync(fd, header); fs.writeSync(fd, request);
          function exact(n) { const b=Buffer.alloc(n); let at=0; while(at<n) { const got=fs.readSync(fd,b,at,n-at,null); if(!got) throw Error('EOF'); at+=got; } return b; }
          const reply = JSON.parse(exact(exact(4).readUInt32LE()).toString());
          if(reply.result.value!==43) process.exit(2);
          fs.closeSync(fd);
        "#;
        let mut child = Command::new("node")
            .arg("-e")
            .arg(script)
            .env("MR_TEST_PIPE", name)
            .creation_flags(0x08000000)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::piped())
            .spawn()
            .unwrap();
        let result = serve(server, child.id(), |request| {
            assert_eq!(request["op"], "synthetic");
            assert_eq!(request["args"]["value"], 42);
            Ok(json!({"value":43}))
        });
        assert!(result.is_err()); // The synthetic client closes its end after one reply.
        assert!(child.wait().unwrap().success());
    }
}
