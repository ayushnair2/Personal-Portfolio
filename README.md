# Ayush Nair's portfolio

My portfolio as a small pixel-art village you can walk through: **[ayush-nair.vercel.app](https://ayush-nair.vercel.app)**

In a hurry? [Quick view](https://ayush-nair.vercel.app/quick) has my projects, work and resume on one plain page.

![The village square in summer, with a stand for each project](docs/screenshots/village-summer.png)

## What it is

- **Projects, work and resume** open from the menu or from the buildings. Nobody has to play anything to read them.
- **A page for each main project** explains how it works, the hardest decision in it, and what is unfinished.
- **The village** follows the date in Toronto for its season and weather, and has day, evening and night. Visitors make a character, go inside the buildings and talk to people.
- **Optional things to do:** a timed run round a lake, a one-minute trading game with made-up athletes, a cave that explains one project, and a garden that grows in about two minutes.

| A timed run on the trail | The mine, for MineWatch |
|---|---|
| ![A run past the first checkpoint, beside the lake in spring](docs/screenshots/trail-run.png) | ![A cave where more lanterns and redder ore mean higher risk](docs/screenshots/mine.png) |

| A project page | On a phone |
|---|---|
| ![The top of the Gridiron Warehouse page](docs/screenshots/project-page.png) | <img src="docs/screenshots/phone.png" alt="The village on a phone, with the menu below it" width="240"> |

## How it is built

A static site in [Astro](https://astro.build) and strict TypeScript. There is no game engine, UI framework, server, analytics or cookies. Astro is the only runtime dependency in `package.json`, and the village's own code is about 35 KB compressed.

- **Drawing:** one canvas. The ground is painted once into a single picture, and everything that stands up is drawn over it from back to front. Each art pixel covers a whole number of screen pixels, so it stays sharp.
- **Walking:** collision and route finding (A\*) run on a grid of 4-pixel cells, in [src/village/ground.ts](src/village/ground.ts). Keyboard, mouse and touch all use it.
- **The map is code:** Python scripts in [tools/art](tools/art) lay out the village, trail and rooms, then pack the art and collision into `public/art`.
- **Loading:** each game is a separate file, fetched only when it is opened or comes into view.
- **One source for facts:** every page and panel reads [src/content.ts](src/content.ts), so they cannot disagree.
- **Accessibility:** menus and panels are ordinary HTML dialogs with keyboard focus handled. With reduced motion, nothing strolls, sways or fades. Home and Quick view work without JavaScript.
- **Privacy:** characters, best times and gardens stay in the visitor's browser. Nothing loads from Spotify until the visitor asks for music.

## Run it

You need Node 22.23.4 or newer.

```sh
npm install
npm run dev       # work on it at http://localhost:4321
npm run build     # type check, then build into dist/
npm run preview   # look at the built site
npm test          # build, then run the tests
```

The packed art is in the repo, so this is all you need. To change the words, people or art, see [docs/changing-the-site.md](docs/changing-the-site.md).

## How it is tested

`npm test` type checks, builds and runs the tests in [tests](tests) with Node's own test runner. They check, for example, that:

- every door, room, garden bed and checkpoint can be reached on foot, wherever the villagers stand
- walking covers the same ground at 30, 60 and 120 frames a second, and never enters a wall
- damaged saved data is ignored
- no page contains an email address or a phone number, every internal link leads somewhere, and nothing loads from another site by itself

Releases are also checked in Chromium, Firefox and WebKit at desktop and phone sizes, with axe for accessibility, Lighthouse, and frame recordings with the processor slowed down four times. Those scripts are not in this repo. The Lighthouse reports are in [docs/lighthouse](docs/lighthouse).

## Where things are

| Folder | What it holds |
|---|---|
| `src/content.ts`, `src/people.json` | What the site says about me, and the villagers |
| `src/pages`, `src/components`, `src/styles` | The pages, their parts and their styles |
| `src/village` | The village: map, rooms, people, routes, seasons, weather, light and painting |
| `src/farm` | What visitors do there: panels, dialogue, journal, fishing, trail run, arcade and garden |
| `src/music` | The song pick and the Spotify player |
| `tools/art` | The map and art scripts. Run by hand, never by the site build |
| `tools/villager` | A page for adding a villager without drawing. Only in `npm run dev` |
| `mockup`, `mockup-v2` | Earlier designs, not part of the build |

## Art

Stardew Valley art by ConcernedApe. It is not covered by any licence for this code and is not for reuse. Every piece is listed in [docs/art-inventory.md](docs/art-inventory.md).
