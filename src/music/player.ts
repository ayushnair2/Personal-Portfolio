/* The small Spotify player. Nothing loads from Spotify until open() is called, and closing it removes it, which stops the music. */
import { howTo, music } from './song';

const SPOTIFY = 'https://open.spotify.com';

export class Player {
  private box = document.getElementById('player')!;
  private slot = this.box.querySelector<HTMLElement>('.slot')!;
  private status = document.getElementById('player-status')!;

  private frame: HTMLIFrameElement | null = null;

  /** `closed` runs when the visitor closes the player: the place to give focus back. */
  constructor(private closed: () => void) {
    this.box.querySelector('.close')!.addEventListener('click', () => this.close());
    if (music.picked) addEventListener('message', (e) => { // start a picked song once Spotify's player says it is ready
      if (this.frame && e.source === this.frame.contentWindow && e.origin === SPOTIFY && (e.data as { type?: string } | null)?.type === 'ready') this.frame.contentWindow!.postMessage({ command: 'play' }, SPOTIFY);
    });
    this.box.addEventListener('keydown', (e) => { if (e.key === 'Escape') this.close(); });
  }

  open() {
    const frame = this.frame = document.createElement('iframe');
    frame.src = music.player; frame.title = `Spotify player: ${music.label}`; frame.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
    this.slot.replaceChildren(frame); this.box.hidden = false; this.status.textContent = `The Spotify player is open. ${howTo(music.picked)}`;
  }

  private close() { this.frame = null; this.slot.replaceChildren(); this.box.hidden = true; this.status.textContent = ''; this.closed(); }
}
