/**
 * Lightweight pub/sub event bus for decoupled module communication.
 */

const listeners = new Map();

/**
 * Subscribe to an event.
 * @param {string} event
 * @param {Function} handler
 * @returns {() => void} Unsubscribe function
 */
export function on(event, handler) {
  if (!event || typeof handler !== 'function') return () => {};
  let set = listeners.get(event);
  if (!set) {
    set = new Set();
    listeners.set(event, set);
  }
  set.add(handler);
  return () => off(event, handler);
}

/**
 * Subscribe to an event once.
 * @param {string} event
 * @param {Function} handler
 * @returns {() => void} Unsubscribe function
 */
export function once(event, handler) {
  if (!event || typeof handler !== 'function') return () => {};
  const wrapper = (payload) => {
    off(event, wrapper);
    handler(payload);
  };
  return on(event, wrapper);
}

/**
 * Unsubscribe a handler from an event.
 * @param {string} event
 * @param {Function} handler
 */
export function off(event, handler) {
  const set = listeners.get(event);
  if (!set) return;
  set.delete(handler);
  if (set.size === 0) listeners.delete(event);
}

/**
 * Emit an event with an optional payload.
 * @param {string} event
 * @param {any} [payload]
 */
export function emit(event, payload) {
  const set = listeners.get(event);
  if (!set || set.size === 0) return;
  for (const handler of [...set]) {
    try {
      handler(payload);
    } catch (err) {
      console.error(`[events] Handler error for "${event}":`, err);
    }
  }
}

/**
 * Remove all listeners for a specific event or all events.
 * @param {string} [event]
 */
export function clear(event) {
  if (event) listeners.delete(event);
  else listeners.clear();
}

export const events = Object.freeze({ on, once, off, emit, clear });
export default events;
