import './style.css';
import { ForestDemo } from './core/ForestDemo.ts';

const viewport = document.querySelector<HTMLElement>('#viewport');
const status = document.querySelector<HTMLElement>('#status');
if (!viewport || !status) throw new Error('Missing application mount points');
try {
  const demo = new ForestDemo(viewport, status);
  demo.start();
  window.addEventListener('pagehide', () => demo.dispose(), { once: true });
} catch (error) {
  status.textContent = `Unable to initialize WebGL: ${String(error)}`;
  console.error(error);
}
