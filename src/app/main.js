/**
 * Application entry point loaded by index.html as an ES module.
 */
import { initApp, EmomApp } from './app.js';

window.EmomApp = EmomApp;

const runInit = () => {
  initApp().catch((err) => {
    console.error('[EMOM Pro] Init failed:', err);
    document.documentElement.dataset.boot = 'ready';
  });
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', runInit);
} else {
  runInit();
}
