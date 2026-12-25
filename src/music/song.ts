/* What the site offers to play: the song picked in src/content.ts, or the soundtrack when there is none. */
import { content, lines } from '../content';

const TRACK = /^https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?track\/([A-Za-z0-9]{22})(?:\?.*)?$/;

/** Shown above the player. Browsers may stop a pick from starting by itself. */
export const howTo = (picked: boolean) => (picked ? 'If it does not start, press play.' : 'Press play to listen.');

export interface Music { /** true for a picked song */ picked: boolean; line: string; label: string; /** its page on Spotify */ url: string; /** the address of Spotify's player for it */ player: string }

function choose(): Music {
  const [title, artist, link] = [content.pick.title, content.pick.artist, content.pick.link].map((s) => s.trim()) as [string, string, string];
  if (!title && !artist && !link) { const { label, url } = content.soundtrack; return { picked: false, line: lines.noPick, label, url, player: url.replace('/album/', '/embed/album/') }; }
  const id = TRACK.exec(link)?.[1];
  if (!title || !artist || !id) throw new Error('The song pick in src/content.ts needs a title, an artist and a Spotify track link (https://open.spotify.com/track/...). Leave all three empty for no pick.');
  return { picked: true, line: lines.pick(title, artist), label: `${title} by ${artist}`, url: `https://open.spotify.com/track/${id}`, player: `https://open.spotify.com/embed/track/${id}` };
}

export const music = choose();
