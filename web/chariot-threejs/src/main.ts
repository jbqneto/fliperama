import './styles.css';
import { GameApp } from './app/GameApp';

const root = document.querySelector<HTMLDivElement>('#app');

if (!root) {
  throw new Error('Missing #app root element.');
}

const app = new GameApp(root);
app.start();

if (import.meta.hot) {
  import.meta.hot.dispose(() => app.dispose());
}
