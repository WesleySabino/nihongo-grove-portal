# Nihongo Grove

[Visit Nihongo Grove](https://nihongogrove.top/) to play
[Kana Rain](https://kana-rain.nihongogrove.top/),
[Kotoba Bloom](https://kotoba-bloom.nihongogrove.top/) or
[watch Japanese lessons and Shorts](https://nihongogrove.top/videos.html).

This repository publishes the portal. The [games](https://github.com/WesleySabino/japanese-games) have independent deployments and remain on their own subdomains.

## Video library

The [publish workflow](https://github.com/WesleySabino/nihongo-grove-portal/actions/workflows/publish.yml) checks [@NihongoGrove](https://www.youtube.com/@NihongoGrove) every three hours, on pushes to `main` and on manual runs. It skips scheduled deployments when the public listing is unchanged. Allow embedding on YouTube for any video you want visitors to play here.

`channel.mjs` uses yt-dlp in flat playlist mode to read the public channel tabs and their continuation pages. It fetches metadata and thumbnails only. Shorts are identified by their tab or URL. The site serves thumbnails locally and loads a privacy-enhanced YouTube iframe only when a visitor chooses a video. Closing the player releases it and restores any background music. With scripts disabled, each title links to YouTube.

The `videos` array in [catalog.json](catalog.json) and matching JPEGs in `public/assets/videos/` provide an offline snapshot. You can add a custom featured description and translations to a video by ID. The channel listing determines which videos are published. A failed scheduled sync leaves the last deployment online. For a manual run or push during an outage, the workflow tries the published `videos.json` followed by the local snapshot.

## Publish a deck

1. Add an entry to the `decks` array in [catalog.json](catalog.json) with a `title`, a short `description` and a public HTTPS `url`. Use a public deck page or a stable download URL.
2. Keep only published items in the file. The whole repository is public. An empty array shows “Coming soon”. Decks appear in the order you list them.
3. Commit to `main` or merge a pull request. The workflow tests the catalog, builds the HTML and deploys to GitHub Pages.

For example, replace the sample title, description and URL before publishing.

```json
{
  "title": "Garden words",
  "description": "Review 20 words for plants and flowers.",
  "url": "https://example.org/garden.apkg"
}
```

To add another game, put a landscape image in `public/assets/` and add a game with those same fields plus `"cover": "game-name.webp"`. Use a lowercase filename with letters, digits and hyphens. The first two games use custom covers made from their own artwork.

## Local preview

Use Node.js 22 or later. There are no npm dependencies.

```sh
node --test
node build.mjs
python3 -m http.server --bind 127.0.0.1 --directory dist 4789
```

Open [the local preview](http://127.0.0.1:4789/). Run `node build.mjs` again after edits. The build renders the home and video templates using `layout.html`. Only `dist/` is deployed. It bundles styles and scripts into each page and gives images, fonts and music separate recovery paths in case a host responds with an empty file.

To preview the current public channel, install yt-dlp in a virtual environment, then sync and rebuild.

```sh
python3 -m venv .channel/venv
. .channel/venv/bin/activate
python3 -m pip install --only-binary=:all: --no-deps --require-hashes -r youtube-requirements.txt
node channel.mjs
node build.mjs --channel
```

Before publishing layout changes, check both game links on a phone and desktop, navigation by keyboard, the About dialog, the video filters, opening and closing the player, and starting and stopping music. The game links work without JavaScript.

## Hosting and credits

GitHub Pages uses GitHub Actions as the source, `nihongogrove.top` as its custom domain and HTTPS enforcement. The apex uses [GitHub Pages addresses](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site) and `www` points to `wesleysabino.github.io`.

The portal serves its artwork and music locally. Music starts on request. The video library uses YouTube for playback. The portal has no user accounts.

## Language and optional analytics

The primary browser language selects English, Spanish or Portuguese. Other languages default to English. The header and privacy controls always show English, Español and Português in their own languages. The device option shows which language the site will use automatically. The `ng_language` preference is shared with both games on HTTPS for one year. If cookies are unavailable, the picker tries local storage. The language choice is independent of analytics.

Catalog items can have optional `translations` for each title and description. Missing fields fall back to the main English text. For example, a deck could include this field.

```json
"translations": {
  "es": { "title": "Palabras del jardín", "description": "Repasa 20 palabras sobre plantas y flores." },
  "pt": { "title": "Palavras do jardim", "description": "Revise 20 palavras sobre plantas e flores." }
}
```

The existing Nihongo Grove GA4 property `G-F69S8JDW5M` receives page views and `app_open` events for allowlisted game links after opt-in. The footer reopens preferences. Local previews, Do Not Track and Global Privacy Control keep measurement off. See the [privacy notice](public/privacy.html).

The privacy page, language picker and analytics code are served locally. Keep shared changes in sync with the [games repository](https://github.com/WesleySabino/japanese-games). The portal also covers video playback in its privacy notice.

Original work is licensed under the [MIT License](LICENSE). See [artwork, music and font notices](ART.md) for the other terms.
