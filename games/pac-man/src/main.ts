import './styles.css';
import { Game } from './game/Game';

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
  throw new Error('Missing #app root element.');
}

const game = new Game(app);
game.start();

if (import.meta.hot) {
  import.meta.hot.dispose(() => game.dispose());
}
