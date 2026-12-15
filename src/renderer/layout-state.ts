import {shallowRef,reactive} from 'vue';
import type {WindowLayout} from '../core/features/companion';
export const activeLayout=shallowRef<WindowLayout|null>(null);

export const livePins=reactive<Record<string,boolean>>({});
