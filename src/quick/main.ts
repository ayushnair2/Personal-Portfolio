/* Quick view's one moving part: the Listen button under Interests. */
import { Player } from '../music/player';

const listen = document.querySelector<HTMLButtonElement>('.music button.listen')!;
const player = new Player(() => listen.focus());
listen.addEventListener('click', () => player.open()); listen.hidden = false;
