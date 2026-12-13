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

The portal has no analytics, account system or third-party media embeds. All its assets are served locally. Its optional soundtrack starts only on request. Each linked site handles its own data and settings.

Original work is licensed under the [MIT License](LICENSE). See [artwork, music and font notices](ART.md) for the other terms.
