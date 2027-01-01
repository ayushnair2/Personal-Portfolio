# Ayush Nair, portfolio

A small static site: a Home page, a Quick view with everything on one page, a page for each main project, and a small village you can walk through. Visitors make their own character, go inside all five buildings, and Sam offers some music. Built with [Astro](https://astro.build) and TypeScript.

Stardew Valley art by ConcernedApe. It is not covered by any licence for this code and is not for reuse.

## Run it

You need Node 22.23.4 or newer.

```sh
npm install
npm run dev       # work on it at http://localhost:4321
npm run build     # type check, then build the site into dist/
npm run preview   # look at the built site
```

## Edit the content

Everything the pages say about me is in [src/content.ts](src/content.ts). Home, Quick view, the project pages and the farm panels all read it.

- **Add a live demo:** give the project a `demo` address. Leave it out to show no link.
- **Update the resume:** replace `public/Ayush_Nair_Resume.pdf`. Home, Quick view and the Library link to it.
- **Update the Now note:** change `now`, both the date and the text.
- **Skills:** each skill in `skills` names the project pages that prove it. Anything without a public project goes in `alsoUsed`.
- **A project's story:** each one has its own page in [src/pages/projects](src/pages/projects). Its screenshots are in `src/assets/shots`. After changing a lead screenshot, run `python3 tools/art/previews.py` to remake the link previews.
- **Add a project:** it also needs a stand, in `standItems` in `tools/art/art.config.json` and `STANDS` in `tools/art/village.py`.

## Change the villagers

Everyone in the village is in one file, [src/people.json](src/people.json): their name, picture, portrait, place, position and lines. To swap someone for a person you know:

1. Put their picture in `public/art/people/`. It needs four frames side by side, each 16 wide and 32 tall: facing down, right, up and left.
2. Add a 64 by 64 portrait if you have one. Leave `portrait` out to show the face from the picture.
3. Change the name, position and lines. Positions are in tiles of 16 pixels, counted from the top left of the village or the room.

Nothing else needs to change, and there is no need to run the art scripts.

To add someone new without drawing, run `npm run dev` and open `/villager`. Pick their hair, skin and clothes, write their lines, click the map where they stand and save. That adds a picture to `public/art/people/` and an entry to [src/people.json](src/people.json). Run `npm test` afterwards. To remove someone, delete both. The page is in [tools/villager](tools/villager) and is never part of a build.

## Set the site address

Link previews need the site's full address. On Vercel it is picked up during the build from `VERCEL_PROJECT_PRODUCTION_URL`, so there is nothing to do. Anywhere else, put it in `SITE_URL` in [src/config.ts](src/config.ts), which always wins.

## Change the song pick (optional)

In [src/content.ts](src/content.ts), fill in `pick`:

```ts
pick: { title: 'Song name', artist: 'Artist name', link: 'https://open.spotify.com/track/...' },
```

To get the link, open the song in Spotify and choose **Share**, then **Copy Song Link**. Sam and Quick view then offer that song. To go back to the Stardew Valley soundtrack, empty all three: `pick: { title: '', artist: '', link: '' }`. The build stops with a message if only some are filled in or the link is not a track.

Nothing loads from Spotify until a visitor presses Yes or Listen.

## Change the art

The packed pictures in `public/art` are committed, so building the site needs nothing else. To change them you need the game's unpacked files in `art-source/` (never committed), Python 3, and `pip3 install --user pillow fonttools brotli`.

1. Edit [tools/art/art.config.json](tools/art/art.config.json). The `farmer` part sets how I look, and `wardrobe` lists what visitors can choose from.
2. The rooms are in [tools/art/rooms.config.json](tools/art/rooms.config.json): their size, furniture and what a visitor can open.
3. Run `python3 tools/art/build.py`.

## Seasons, weather and fishing

- The village follows the date in Toronto: its season, and whether light rain or snow falls that day. The buttons on the farm change both for one visitor.
- Decorations go up from December 18 to 31 and from October 25 to 31. What stands where is in [tools/art/holidays.config.json](tools/art/holidays.config.json). Run `python3 tools/art/build.py` after a change; the tests check that doors and paths stay clear.
- `day`, `evening` and `night` in [src/people.json](src/people.json) list where a villager goes. A stop can name a pose. The tests check that nobody blocks a door or walks into furniture.
- What the objects in the rooms say is in [src/farm/objects.ts](src/farm/objects.ts). The facts in those lines come from `src/content.ts`.
- The fish are listed by number in `tools/art/art.config.json`. Their seasons, hours and difficulty come from the game's own data.

## Where things are

| Folder | What it holds |
|---|---|
| `src/pages` | The pages, with one per project in `projects` |
| `src/pages/credits.astro` | The credits. The farm menu and the book in the Library lead to it |
| `src/village` | The village itself: map data, rooms, people, collision, routes, animals, seasons, weather, day and night, and painting |
| `src/farm`, `src/home` | What each page does with the village. The farm also has the character page, the dialogue, the journal, fishing and the three secrets |
| `src/music`, `src/quick` | The song pick and the Spotify player |
| `src/styles` | One stylesheet per part of the site |
| `tools/art` | Cuts and packs the game art. Run by hand, never by the site build |
| `tests` | Quick checks of the walking, the saved character and the built pages. Run them with `npm test` |
| `public/art` | The packed art. Every piece is listed in `docs/art-inventory.md` |
| `public/fonts` | Two small web fonts made from the game's own lettering: Valley Text for reading and Valley Letters for titles, signs and dialogue |
| `docs/screenshots`, `docs/lighthouse` | How the built site looks, and its Lighthouse reports |
| `mockup`, `mockup-v2` | Earlier designs. Not part of the build |
