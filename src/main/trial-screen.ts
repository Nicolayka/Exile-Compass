import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
/** Processes an existing local image; never reads the screen. */
export async function savedCampaignPreview(script:string,file:string):Promise<string>{
 const {stdout}=await run('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',script,'-SourcePath',file],{windowsHide:true,timeout:15000,maxBuffer:6_000_000});
 const image=stdout.trim();if(!/^iVBORw0KGgo[A-Za-z0-9+/=]+$/u.test(image))throw Error('Invalid saved preview');return 'data:image/png;base64,'+image;
}

export async function captureTrialScreen(script: string, processId: number, bounds: { x: number; y: number; width: number; height: number }, originalSize=false, preview?:{outputPath?:string;maxWidth:number;maxHeight:number}): Promise<string> {
  const { stdout } = await run('powershell.exe', [
    '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script,
    '-GameProcessId', String(processId), '-Left', String(bounds.x), '-Top', String(bounds.y),
    '-Width', String(bounds.width), '-Height', String(bounds.height),
    ...(originalSize ? ['-OriginalSize'] : []),
    ...(preview ? ['-MaxWidth',String(preview.maxWidth),'-MaxHeight',String(preview.maxHeight),...(preview.outputPath?['-OutputPath',preview.outputPath]:[])] : []),
  ], { windowsHide: true, timeout: preview?.outputPath?30000:15000, maxBuffer: preview?12_000_000:6_000_000 });
  const image = stdout.trim();
  if (!/^iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(image)) throw new Error('No game image');
  return 'data:image/png;base64,' + image;
}
