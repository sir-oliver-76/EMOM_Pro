/**
 * Application entry point loaded by index.html as an ES module.
 */
import { initApp, EmomApp } from './app.js';

window.EmomApp = EmomApp;

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    initApp().catch((err) => console.error('[EMOM Pro] Init failed:', err));
  });
} else {
  initApp().catch((err) => console.error('[EMOM Pro] Init failed:', err));
}
