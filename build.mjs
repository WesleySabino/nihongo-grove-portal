import { readFileSync, writeFileSync, cpSync, rmSync, existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

function escape(text) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('Catalog text cannot be empty')
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;')
}

function link(item, group) {
  const url = new URL(item.url)
  if (url.protocol !== 'https:' || url.username || url.password) {
    throw new Error(`Use a public HTTPS address for ${item.title}`)
  }
  if (group === 'videos' && !['youtu.be', 'youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(url.hostname)) {
    throw new Error(`Use a YouTube link for ${item.title}`)
  }
  return escape(url.href)
}

function artwork(cover) {
  if (cover === 'rain') return `
    <span class="cover rain" aria-hidden="true">
      <span lang="ja" class="drop">あ</span><span lang="ja" class="drop">か</span><span lang="ja" class="drop">き</span>
      <img src="assets/happy.webp" alt="">
    </span>`
  if (cover === 'bloom') return `
    <span class="cover bloom" aria-hidden="true">
      <span lang="ja" class="tile">か</span><span lang="ja" class="tile">さ</span>
      <img src="assets/parasol.webp" alt="">
    </span>`
  if (!/^[a-z0-9-]+\.(webp|png|jpg)$/.test(cover) || !existsSync(`public/assets/${cover}`)) {
    throw new Error(`Missing game cover in public/assets: ${cover}`)
  }
  return `<span class="cover"><img src="assets/${cover}" alt=""></span>`
}

// Catalog copy stays text-only. English links and labels also work without scripts.
function localized(item, field) {
  const translations = ['es', 'pt'].flatMap(code => {
    const text = item.translations?.[code]?.[field]
    return text === undefined ? [] : [`data-${code}="${escape(text)}"`]
  })
  const original = escape(item[field])
  return translations.length ? `<span data-catalog ${translations.join(' ')}>${original}</span>` : original
}

function game(item) {
  return `<a class="game" href="${link(item, 'games')}" aria-label="Play ${escape(item.title)}">
    ${artwork(item.cover)}
    <div class="details">
      <div><h3>${localized(item, 'title')}</h3><p>${localized(item, 'description')}</p></div>
      <span class="play"><svg aria-hidden="true"><use href="#play"/></svg>Play</span>
    </div>
  </a>`
}

function resources(group, title, description, items) {
  const links = items.map(item => `<li>
    <a href="${link(item, group)}">${localized(item, 'title')}</a>
    <p>${localized(item, 'description')}</p>
  </li>`).join('')
  return `<section id="${group}" class="resource" aria-labelledby="${group}-title">
    <div class="resource-head">
      <img src="assets/${group}.webp" width="118" height="118" alt="" loading="lazy">
      <div>
        <h3 id="${group}-title">${title}</h3>
        ${links ? '' : `<p>${description}</p><span class="soon">Coming soon</span>`}
      </div>
    </div>
    ${links ? `<ul>${links}</ul>` : ''}
  </section>`
}

export function render({ games, decks, videos }) {
  if (!games.length) throw new Error('Add a game to the portal')
  return readFileSync('index.html', 'utf8')
    .replace('<!-- games -->', () => games.map(game).join('\n'))
    .replace('<!-- materials -->', () => [
      resources('decks', 'Anki decks', 'Review Japanese words with spaced repetition.', decks),
      resources('videos', 'YouTube videos', 'Practice listening to Japanese at your own pace.', videos)
    ].join('\n'))
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const html = render(JSON.parse(readFileSync('catalog.json', 'utf8')))
  rmSync('dist', { recursive: true, force: true })
  cpSync('public', 'dist', { recursive: true })
  writeFileSync('dist/index.html', html)
  console.log('Built dist/index.html')
}
