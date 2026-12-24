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

The Anki link in [the header](layout.html) and the illustrated card in [Study materials](index.html) open the [deck site](https://decks.nihongogrove.top/) in the current tab. The deck site handles language selection and download links. Keep the card description in sync with the deck and update its translations in [translations.js](public/translations.js).

## Add a game

Put a landscape image in `public/assets/` and add a game to [catalog.json](catalog.json) with a `title`, a short `description`, a public HTTPS `url` and a `cover` such as `yatai.webp`. Use a lowercase filename with letters, digits and hyphens. Covers are cropped to a 2.24:1 aspect ratio. Kana Rain and Kotoba Bloom use layered covers made from their own artwork.

## Local preview

Use Node.js 22 or later. There are no npm dependencies.

```sh
node --test
node build.mjs
python3 -m http.server --bind 127.0.0.1 --directory dist 4789
```

Open [the local preview](http://127.0.0.1:4789/). Run `node build.mjs` again after edits. The build renders the home and video templates using `layout.html`. Only `dist/` is deployed. It bundles styles and scripts into each page and gives images and fonts separate recovery paths in case a host responds with an empty file.

To preview the current public channel, install yt-dlp in a virtual environment, then sync and rebuild.

```sh
python3 -m venv .channel/venv
. .channel/venv/bin/activate
python3 -m pip install --only-binary=:all: --no-deps --require-hashes -r youtube-requirements.txt
node channel.mjs
node build.mjs --channel
```

Before publishing layout changes, check the game and Anki links on a phone and desktop, navigation by keyboard, the About dialog, the video filters, and opening and closing the player. The game and Anki links work without JavaScript.

## Hosting and credits

GitHub Pages uses GitHub Actions as the source, `nihongogrove.top` as its custom domain and HTTPS enforcement. The apex uses [GitHub Pages addresses](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site) and `www` points to `wesleysabino.github.io`.

The portal serves its artwork locally. The video library uses YouTube for playback. The portal has no user accounts.

## Language and optional analytics

The primary browser language selects English, Spanish or Portuguese. Other languages default to English. The header and privacy controls always show English, Español and Português in their own languages. The device option shows which language the site will use automatically. The portal shares the `ng_language` preference with Kana Rain, Kotoba Bloom and Midnight Yatai on HTTPS for one year. If cookies are unavailable, the picker tries local storage. The language choice is independent of analytics.

Catalog items can have optional `translations` for each title and description. Missing fields fall back to the main English text. For example, a vocabulary game could include this field.

```json
"translations": {
  "es": { "title": "Palabras del jardín", "description": "Repasa 20 palabras sobre plantas y flores." },
  "pt": { "title": "Palavras do jardim", "description": "Revise 20 palavras sobre plantas e flores." }
}
```

The existing Nihongo Grove GA4 property `G-F69S8JDW5M` receives page views and `app_open` events for allowlisted game links after opt-in. The portal checks the exact Midnight Yatai URL from the catalog against `YATAI_URL` in [the analytics script](public/assets/nihongo-analytics.js). Update both when the address changes. The game itself runs without analytics. The footer reopens preferences. Local previews, Do Not Track and Global Privacy Control keep measurement off. See the [privacy notice](public/privacy.html).

The privacy page, language picker and analytics code are served locally. Keep shared changes in sync with the [games repository](https://github.com/WesleySabino/japanese-games). The portal also covers video playback in its privacy notice.

Original work is licensed under the [MIT License](LICENSE). See [artwork and font notices](ART.md) for the other terms.
