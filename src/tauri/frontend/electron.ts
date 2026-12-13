import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
const handlers = new Map<string, Array<(...args: any[]) => void>>();
export const initialized = listen<{ channel: string; payload: unknown }>('application-message', ({ payload }) => {
  for (const handler of handlers.get(payload.channel) ?? []) handler({}, payload.payload);
});
export const contextBridge = { exposeInMainWorld: (name: string, value: unknown) => { Object.defineProperty(window, name, { value, writable: false }); } };
export const ipcRenderer = {
  invoke: (channel: string, ...args: unknown[]) => invoke('application_call', { channel, args }),
  on: (channel: string, handler: (...args: any[]) => void) => { const list = handlers.get(channel) ?? []; list.push(handler); handlers.set(channel, list); },
  off: (channel: string, handler: (...args: any[]) => void) => { handlers.set(channel, (handlers.get(channel) ?? []).filter(entry => entry !== handler)); },
};
