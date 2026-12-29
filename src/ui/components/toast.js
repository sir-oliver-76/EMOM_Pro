/**
 * Toast notification component helper.
 */
import { state } from '../../core/state.js';
import { $ } from '../../core/utils.js';

export function toast(message, ms = 2200) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('on');
  clearTimeout(state.tt);
  state.tt = setTimeout(() => el.classList.remove('on'), ms);
}

export default toast;
