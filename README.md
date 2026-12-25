# Ayush Nair, portfolio

A small static site: a Home page, a Quick view with everything on one page, and a small village you can walk through. Visitors make their own character, and Sam offers some music. Built with [Astro](https://astro.build) and TypeScript.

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

Everything the pages say about me is in [src/content.ts](src/content.ts). Home, Quick view and the farm panels all read it.

- **Add a live demo:** give the project a `demo` address. Leave it out to show no link.
- **Update the resume:** replace `public/Ayush_Nair_Resume.pdf`. Home, Quick view and the Library link to it.
- **Add a project:** it also needs a stand, in `standItems` in `tools/art/art.config.json` and `STANDS` in `tools/art/village.py`.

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
2. Run `python3 tools/art/build.py`.

## Where things are

| Folder | What it holds |
|---|---|
| `src/pages` | The four pages |
| `src/village` | The village itself: map data, collision, routes, animals and painting |
| `src/farm`, `src/home` | What each page does with the village. The farm also has the character page and the dialogue |
| `src/music`, `src/quick` | The song pick and the Spotify player |
| `src/styles` | One stylesheet per part of the site |
| `tools/art` | Cuts and packs the game art. Run by hand, never by the site build |
| `public/art` | The packed art. Every piece is listed in `docs/art-inventory.md` |
| `public/fonts` | Bitter (SIL OFL 1.1) and the game's heading letters |
| `docs/screenshots`, `docs/lighthouse` | How the built site looks, and its Lighthouse reports |
| `mockup`, `mockup-v2` | Earlier designs. Not part of the build |
