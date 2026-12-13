# Nihongo Grove

[Visit Nihongo Grove](https://nihongogrove.top/) to play
[Kana Rain](https://kana-rain.nihongogrove.top/) and
[Kotoba Bloom](https://kotoba-bloom.nihongogrove.top/).

This repository publishes the portal. The [games](https://github.com/WesleySabino/japanese-games) have independent deployments and remain on their own subdomains.

## Publish a deck or a video

1. Open [catalog.json](catalog.json) and add an entry inside the `decks` or `videos` array. Give it a `title`, a short `description` and a public HTTPS `url`. Use a public deck page or a stable download URL for a deck. Use a YouTube watch, short or playlist link for a video.
2. Keep only published items in the file. The whole repository is public. An empty array shows “Coming soon” without a link. The first item replaces that message. Items appear in the order you list them.
3. Commit the change to `main` or merge a pull request. [Publish Nihongo Grove](https://github.com/WesleySabino/nihongo-grove-portal/actions/workflows/publish.yml) checks the catalog, builds the HTML and deploys the site to GitHub Pages.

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

Open [the local preview](http://127.0.0.1:4789/). Run `node build.mjs` again after edits. The build copies `public/` and renders the root `index.html` template into `dist/`. Only `dist/` is deployed.

Before publishing layout changes, check both game links on a phone and desktop, navigation by keyboard, the About dialog, and starting and stopping music. The game links work without JavaScript.

## Hosting and credits

GitHub Pages uses GitHub Actions as the source, `nihongogrove.top` as its custom domain and HTTPS enforcement. The apex uses [GitHub Pages addresses](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site) and `www` points to `wesleysabino.github.io`.

The portal serves its artwork and music locally. Music starts on request. There are no user accounts or third-party media embeds.

## Language and optional analytics

The primary browser language selects English, Spanish or Portuguese. Other languages default to English. The header picker lets visitors override this choice or return to the device setting. The `ng_language` preference is shared with both games on HTTPS for one year. If cookies are unavailable, the picker tries local storage. The language choice is independent of analytics.

Catalog items can have optional `translations` for each title and description. Missing fields fall back to the main English text. For example, a deck could include this field.

```json
"translations": {
  "es": { "title": "Palabras del jardín", "description": "Repasa 20 palabras sobre plantas y flores." },
  "pt": { "title": "Palavras do jardim", "description": "Revise 20 palavras sobre plantas e flores." }
}
```

The existing Nihongo Grove GA4 property `G-F69S8JDW5M` receives page views and `app_open` events for allowlisted game links after opt-in. The footer reopens preferences. Local previews, Do Not Track and Global Privacy Control keep measurement off. See the [privacy notice](public/privacy.html).

The privacy page and its scripts, `nihongo-language.js` and `nihongo-analytics.*` are published locally in each site. Keep these files in sync with the copies in the [games repository](https://github.com/WesleySabino/japanese-games).

Original work is licensed under the [MIT License](LICENSE). See [artwork, music and font notices](ART.md) for the other terms.
