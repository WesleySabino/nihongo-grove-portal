import { readFileSync, writeFileSync, cpSync, rmSync, existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { bundle } from './assets.mjs'
import { fetchPosters } from './channel.mjs'

function escape(text) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('Catalog text cannot be empty')
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;')
}

function link(item) {
  const url = new URL(item.url)
  if (url.protocol !== 'https:' || url.username || url.password) {
    throw new Error(`Use a public HTTPS address for ${item.title}`)
  }
  return escape(url.href)
}

function artwork(cover) {
  if (cover === 'rain') return `
    <span class="cover rain" aria-hidden="true">
      <span lang="ja" class="drop">あ</span><span lang="ja" class="drop">か</span><span lang="ja" class="drop">き</span>
      <img class="character" src="assets/happy.webp" width="300" height="326" alt="">
      <img class="scene" src="assets/rain.webp" alt="">
    </span>`
  if (cover === 'bloom') return `
    <span class="cover bloom" aria-hidden="true">
      <span lang="ja" class="tile">か</span><span lang="ja" class="tile">さ</span>
      <img class="character" src="assets/parasol.webp" width="420" height="396" alt="">
      <img class="scene" src="assets/bloom.webp" alt="">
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
  return `<a class="game" href="${link(item)}" aria-label="Play ${escape(item.title)}">
    ${artwork(item.cover)}
    <div class="details">
      <div><h3>${localized(item, 'title')}</h3><p>${localized(item, 'description')}</p></div>
      <span class="play"><svg aria-hidden="true"><use href="#play"/></svg>Play</span>
    </div>
  </a>`
}

function decks(items) {
  const links = items.map(item => `<li>
    <a href="${link(item)}">${localized(item, 'title')}</a>
    <p>${localized(item, 'description')}</p>
  </li>`).join('')
  return `<section id="decks" class="resource" aria-labelledby="decks-title">
    <div class="resource-head">
      <img src="assets/decks.webp" width="118" height="118" alt="" loading="lazy">
      <div>
        <h3 id="decks-title">Anki decks</h3>
        ${links ? '' : '<p>Review Japanese words with spaced repetition.</p><span class="soon">Coming soon</span>'}
      </div>
    </div>
    ${links ? `<ul>${links}</ul>` : ''}
  </section>`
}

function layout(content, settings) {
  return readFileSync('layout.html', 'utf8')
    .replace(/{{(\w+)}}/g, (_, key) => settings[key] ?? '')
    .replace('<!-- content -->', () => content)
}

export function render({ games, decks: items }) {
  if (!games.length) throw new Error('Add a game to the portal')
  const home = readFileSync('index.html', 'utf8')
    .replace('<!-- games -->', () => games.map(game).join('\n'))
    .replace('<!-- decks -->', () => decks(items))
  return layout(home, {
    title: 'Nihongo Grove · Free Japanese learning games',
    description: 'Learn Japanese through play. Practice hiragana and katakana in Kana Rain and build your vocabulary in Kotoba Bloom. Play free in your browser.',
    path: '', home: '', current: '', target: 'games', skip: 'Skip to games'
  })
}

function durationLabel(seconds) {
  if (seconds == null) return ''
  if (!Number.isSafeInteger(seconds) || seconds <= 0) throw new Error('Invalid video duration')
  const parts = [Math.floor(seconds / 60) % 60, seconds % 60]
  if (seconds >= 3600) parts.unshift(Math.floor(seconds / 3600))
  return parts.map((part, i) => String(part).padStart(i ? 2 : 1, '0')).join(':')
}

function videoCard(item, featured) {
  const { id, format, duration } = item
  const short = format === 'short'
  const path = short ? 'shorts/' : 'watch?v='
  return `<a class="video${featured ? ' featured' : ''}" href="https://www.youtube.com/${path}${id}" data-video="${id}" data-format="${format}">
    <span class="poster">
      <img src="assets/videos/${id}.jpg" alt="" ${featured ? 'fetchpriority="high"' : 'loading="lazy"'}>
      ${duration == null ? '' : `<span class="duration">${durationLabel(duration)}</span>`}
      ${featured ? '' : '<span class="play-mark"><svg aria-hidden="true"><use href="#play"/></svg></span>'}
    </span>
    <div class="video-copy">
      ${featured ? '<span class="kind"><svg class="icon" aria-hidden="true"><use href="#screen"/></svg>Full lesson</span>' : ''}
      <h3>${localized(item, 'title')}</h3>
      ${featured && item.description ? `<p>${localized(item, 'description')}</p>` : ''}
      ${featured ? '<span class="play"><svg aria-hidden="true"><use href="#play"/></svg>Watch lesson</span>' : ''}
    </div>
  </a>`
}

export function renderLibrary(videos) {
  const seen = new Set()
  for (const { id, format } of videos) {
    if (typeof id !== 'string' || !/^[\w-]{11}$/.test(id) || seen.has(id) || !['lesson', 'short'].includes(format)) {
      throw new Error('Invalid or duplicate YouTube video')
    }
    seen.add(id)
  }
  const [featured, ...lessons] = videos.filter(v => v.format === 'lesson')
  const shorts = videos.filter(v => v.format === 'short')
  if (!videos.length) throw new Error('Cannot publish an empty library')
  const shelf = (format, title, items) => items.length ? `<section data-shelf="${format}">
    <h2>${title}</h2>
    <div class="video-grid">${items.map(item => videoCard(item, false)).join('\n')}</div>
  </section>` : ''
  const library = readFileSync('videos.html', 'utf8')
    .replace('<!-- videos -->', () => [
      featured ? `<section data-shelf="lesson"><h2 class="sr-only">Featured lesson</h2>${videoCard(featured, true)}</section>` : '',
      shelf('short', 'Shorts', shorts),
      shelf('lesson', 'More lessons', lessons)
    ].join('\n'))
  return layout(library, {
    title: 'Video library · Nihongo Grove',
    description: 'Learn Japanese grammar with Aoba in full lessons and Shorts.',
    extraStyle: '<link rel="stylesheet" href="videos.css">',
    path: 'videos.html', home: './', current: ' aria-current="page"', target: 'library', skip: 'Skip to videos'
  })
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const catalog = JSON.parse(readFileSync('catalog.json', 'utf8'))
  const online = process.argv.includes('--channel')
  const videos = online ? JSON.parse(readFileSync('.channel/videos.json', 'utf8')) : catalog.videos
  const pages = {
    'index.html': render(catalog),
    'videos.html': renderLibrary(videos),
    'privacy.html': readFileSync('public/privacy.html', 'utf8')
  }
  rmSync('dist', { recursive: true, force: true })
  cpSync('public', 'dist', { recursive: true })
  if (online) {
    await fetchPosters(videos)
    for (const { id } of videos) {
      cpSync(`.channel/posters/${id}.jpg`, `dist/assets/videos/${id}.jpg`)
    }
  }
  for (const [file, html] of Object.entries(pages)) writeFileSync(`dist/${file}`, bundle(html))
  writeFileSync('dist/videos.json', JSON.stringify(videos))
  console.log(`Built ${Object.keys(pages).length} pages with ${videos.length} video(s)`)
}
