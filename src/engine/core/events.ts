/**
 * Lightweight synchronous event bus for decoupled cross-module messaging.
 * 轻量同步事件总线（on / off / emit）。
 */

import type { EventBus, GameEventMap } from './types.js';

export function createEventBus(): EventBus {
  const listeners = new Map<keyof GameEventMap, Array<(payload: any) => void>>();

  return {
    on(event, handler) {
      let list = listeners.get(event);
      if (!list) {
        list = [];
        listeners.set(event, list);
      }
      list.push(handler);
      return () => this.off(event, handler);
    },

    off(event, handler) {
      const list = listeners.get(event);
      if (!list) return;
      const idx = list.indexOf(handler);
      if (idx >= 0) list.splice(idx, 1);
    },

    emit(event, payload) {
      const list = listeners.get(event);
      if (!list) return;
      for (let i = 0; i < list.length; i++) {
        try {
          list[i](payload);
        } catch (err) {
          console.error(`[events] handler for "${String(event)}" threw`, err);
        }
      }
    },
  };
}

export { createEventBus as Dy };
