import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { initialized } from './electron';
await initialized;
await invoke('backend_ready');
await import('../../preload/index');
await import('../../renderer/main');
await invoke('renderer_ready');

if (getCurrentWindow().label === 'overlay') {
  let last = '';
  // Unlike Electron, an ignored WebView receives no forwarded mousemove. Rust hit-tests the actual DOM regions.
  const update = () => {
    const regions = Array.from(document.querySelectorAll<HTMLElement>('.card, .stash-grid-handle, .item-tooltip, .info-popover, .price-variant-options')).map(element => {
      const rect = element.getBoundingClientRect(); return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    }).filter(rect => rect.width > 0 && rect.height > 0);
    const signature = JSON.stringify(regions);
    if (signature !== last) { last = signature; void invoke('interactive_regions', { regions }); }
  };
  setInterval(update, 50);
  // Keep mouse capture while dragging a card/handle across otherwise transparent areas.
  window.addEventListener('pointerdown', () => { void invoke('drag_capture', { active: true }); }, true);
  for (const name of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(name, () => { void invoke('drag_capture', { active: false }); }, true);
}
