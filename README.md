# Nihongo Grove

[Visit Nihongo Grove](https://nihongogrove.top/) to play
[Kana Rain](https://kana-rain.nihongogrove.top/),
[Kotoba Bloom](https://kotoba-bloom.nihongogrove.top/),
[Midnight Yatai](https://midnight-yatai.nihongogrove.top/),
[get the free Anki deck](https://decks.nihongogrove.top/) or
[watch Japanese lessons, Shorts and songs](https://nihongogrove.top/videos.html).

This repository publishes the portal. The [games](https://github.com/WesleySabino/japanese-games) deploy independently. Midnight Yatai runs on its own subdomain at `midnight-yatai.nihongogrove.top`.

## Video library

The [publish workflow](https://github.com/WesleySabino/nihongo-grove-portal/actions/workflows/publish.yml) checks [@NihongoGrove](https://www.youtube.com/@NihongoGrove) and [Aoba’s Grammar Songs](https://www.youtube.com/playlist?list=PLDejqTv0Fd4s) every three hours, on pushes to `main` and on manual runs. It skips scheduled deployments when the public listing is unchanged. Allow embedding on YouTube for any video you want visitors to play here.

`channel.mjs` uses yt-dlp in flat playlist mode to read the public channel tabs and their continuation pages. It fetches metadata and thumbnails only. Public songs appear once in playlist order, with links to YouTube. Playlist membership takes precedence over the channel tabs. Shorts are identified by their tab or URL. The site serves thumbnails locally and loads a privacy-enhanced YouTube iframe only when a visitor chooses a lesson or Short. Closing the player stops playback and removes the iframe. With scripts disabled, each title links to YouTube.

The `videos` array in [catalog.json](catalog.json) and matching JPEGs in `public/assets/videos/` provide an offline snapshot. You can add a custom featured description and translations to a video by ID. The channel listing determines which videos are published. A failed scheduled sync leaves the last deployment online. For a manual run or push during an outage, the workflow tries the published `videos.json` followed by the local snapshot.

## Anki decks

The Anki link in [the header](layout.html) and the illustrated card in [Study materials](index.html) open the [deck site](https://decks.nihongogrove.top/) in the current tab. The deck site handles language selection and download links. Keep the card description in sync with the deck and update its translations in [translations.json](translations.json).

## Add a game

Put a landscape image in `public/assets/` and add a game to [catalog.json](catalog.json) with a `title`, a short `description`, a public HTTPS `url` and a `cover` such as `yatai.webp`. Use a lowercase filename with letters, digits and hyphens. Covers are cropped to a 2.24:1 aspect ratio. Kana Rain and Kotoba Bloom use layered covers made from their own artwork.

## Local preview

Use Node.js 22.19 or later in the 22.x series, or a current Node.js LTS. The build uses parse5 to render localized HTML and Sharp to encode responsive AVIF images. Both run at build time.

```sh
npm ci --ignore-scripts
npm test
npm run build
python3 -m http.server --bind 127.0.0.1 --directory dist 4789
```

Open [the local preview](http://127.0.0.1:4789/). Run `npm run build` again after edits. Only `dist/` is deployed. The first build encodes the artwork. Later builds reuse unchanged images in `.channel/variants/`. Each page includes the styles and scripts it needs. Local WebP and JPEG originals and separate recovery URLs protect against empty media responses.

To preview the current public channel, install yt-dlp in a virtual environment, then sync and rebuild.

```sh
python3 -m venv .channel/venv
. .channel/venv/bin/activate
python3 -m pip install --only-binary=:all: --no-deps --require-hashes -r youtube-requirements.txt
node channel.mjs
node build.mjs --channel
```

Before publishing layout changes, check the game and Anki links on a phone and desktop, navigation by keyboard, the About dialog, the video filters, and opening and closing the player. The game and Anki links work without JavaScript.

## Search and Lighthouse checks

The home page, video library and privacy notice each have English, Spanish and Portuguese HTML editions. [seo.mjs](seo.mjs) and [head.html](head.html) generate the titles, descriptions, social previews, canonical URLs, language alternates and JSON-LD. The same page list generates [the sitemap](https://nihongogrove.top/sitemap.xml). Update [robots.txt](public/robots.txt) and the site URLs together if the domain changes. Keep the structured data in sync with visible cards.

Run `npm test` to check the sitemap, metadata, language links, catalog, consent rules, media and compressed page sizes. To check all nine pages using the mobile and desktop Lighthouse presets, install Chrome and build the site first. The commands below fetch a pinned Lighthouse CLI on demand.

```sh
npm run lighthouse
npm run lighthouse -- --live
```

The first command serves `dist/` on loopback with gzip and a ten-minute cache lifetime. The second checks the corresponding public URLs after deployment. Inspect the HTML reports, JSON reports and `summary.json` in `.lighthouse/local/` or `.lighthouse/live/`. The command exits with a failure if any of the four scores falls below 100. Repeat the run to investigate variation in performance and compare the underlying timings. The Pages deployment runs the automated tests independently of these browser measurements.

## Hosting and credits

GitHub Pages uses GitHub Actions as the source, `nihongogrove.top` as its custom domain and HTTPS enforcement. The apex uses [GitHub Pages addresses](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site) and `www` points to `wesleysabino.github.io`.

The portal serves its artwork locally. The video library uses YouTube for playback. The portal has no user accounts.

## Language and optional analytics

Visitors can open [English](https://nihongogrove.top/), [Español](https://nihongogrove.top/es/) and [Português](https://nihongogrove.top/pt/) pages with scripts disabled. With scripts enabled, an unprefixed URL uses the saved preference or the primary browser language, defaulting to English. Explicit `/es/` and `/pt/` links open in that language. Changing the language updates the shareable URL and preserves the current filter, query and fragment. The portal shares manual choices through the `ng_language` preference with Kana Rain, Kotoba Bloom and Midnight Yatai on HTTPS for one year. If cookies are unavailable, the picker tries local storage. The language choice is independent of analytics.

For interface copy, update the English template and the corresponding English key in [translations.json](translations.json). Each pair is ordered Spanish, then Portuguese. [video-titles.json](video-titles.json) translates exact channel titles with the same convention. New or renamed videos keep their channel titles until translated. A title supplied in an item's own `translations` takes precedence.

Catalog items can have optional `translations` for each title and description. Missing fields fall back to the main English text. For example, a vocabulary game could include this field.

```json
"translations": {
  "es": { "title": "Palabras del jardín", "description": "Repasa 20 palabras sobre plantas y flores." },
  "pt": { "title": "Palavras do jardim", "description": "Revise 20 palavras sobre plantas e flores." }
}
```

The existing Nihongo Grove GA4 property `G-F69S8JDW5M` receives page views and `app_open` events for allowlisted game links after opt-in. The portal checks the exact Midnight Yatai URL from the catalog against `YATAI_URL` in [the analytics script](public/assets/nihongo-analytics.js). Update both when the address changes. The game itself runs without analytics. The footer reopens preferences. Local previews, Do Not Track and Global Privacy Control keep measurement off. See the [privacy notice](public/privacy.html).

On the first visit, a notice above the footer offers an optional analytics choice. The full settings dialog opens on request. The privacy page, language picker and analytics code are served locally. Keep the cookie names, values and scope compatible with the [games repository](https://github.com/WesleySabino/japanese-games). The portal picker also uses translation data generated with the page.

Original work is licensed under the [MIT License](LICENSE). See [artwork and font notices](ART.md) for the other terms.
