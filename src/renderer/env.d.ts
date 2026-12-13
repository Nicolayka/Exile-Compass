import type { OverlayApi } from '../shared/ipc';

declare global {
  interface Window {
    marketRitual: OverlayApi;
  }
}

export {};
