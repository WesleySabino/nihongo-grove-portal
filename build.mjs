import { readFileSync, writeFileSync, cpSync, rmSync, existsSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { join, dirname } from 'node:path'
import { prepareAssets } from './assets.mjs'
import { fetchPosters, songPlaylistId, songPlaylistUrl } from './channel.mjs'
import {
  faqs,
  languages,
  localizedPage,
  renderHomeMarkdown,
  renderLlmsFullTxt,
  renderLlmsTxt,
  renderVideosMarkdown,
  sitemap
} from './seo.mjs'

const videoTitles = JSON.parse(readFileSync('video-titles.json', 'utf8'))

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
      <img class="character" src="assets/happy.webp" data-size="happy" fetchpriority="low" alt="">
      <img class="scene" src="assets/rain.webp" data-size="cover" fetchpriority="low" alt="">
    </span>`
  if (cover === 'bloom') return `
    <span class="cover bloom" aria-hidden="true">
      <span lang="ja" class="tile">か</span><span lang="ja" class="tile">さ</span>
      <img class="character" src="assets/parasol.webp" data-size="parasol" loading="lazy" fetchpriority="low" alt="">
      <img class="scene" src="assets/bloom.webp" data-size="cover" loading="lazy" fetchpriority="low" alt="">
    </span>`
  if (!/^[a-z0-9-]+\.(webp|png|jpg)$/.test(cover) || !existsSync(`public/assets/${cover}`)) {
    throw new Error(`Missing game cover in public/assets: ${cover}`)
  }
  return `<span class="cover"><img src="assets/${cover}" data-size="cover" loading="lazy" fetchpriority="low" alt=""></span>`
}

// Catalog copy stays text-only. Mark channel titles that need an English fallback.
function localized(item, field) {
  const translations = ['es', 'pt'].flatMap(code => {
    const text = item.translations?.[code]?.[field]
    return text === undefined ? [] : [`data-${code}="${escape(text)}"`]
  })
  const original = escape(item[field])
  const originalLang = item.format && field === 'title' && translations.length < 2 ? ' lang="en"' : ''
  return `<span data-catalog${originalLang} ${translations.join(' ')}>${original}</span>`
}

function game(item) {
  return `<a class="game" href="${link(item)}">
    ${artwork(item.cover)}
    <div class="details">
      <h3>${localized(item, 'title')}</h3>
      <p>${localized(item, 'description')}</p>
      <span class="play"><svg aria-hidden="true"><use href="#play"/></svg>Play</span>
    </div>
  </a>`
}

function faqItem({ question, answer }, index) {
  return `<details class="faq-item"${index === 0 ? ' open' : ''}>
    <summary>${escape(question)}</summary>
    <p>${escape(answer)}</p>
  </details>`
}

function layout(content, settings) {
  return readFileSync('layout.html', 'utf8')
    .replace(/{{(\w+)}}/g, (_, key) => settings[key] ?? '')
    .replace('<!-- content -->', () => content)
}

export function render({ games }, lang = 'en') {
  if (!games.length) throw new Error('Add a game to the portal')
  const home = readFileSync('index.html', 'utf8')
    .replace('<!-- games -->', () => games.map(game).join('\n'))
    .replace('<!-- faq -->', () => faqs.map(faqItem).join('\n'))
  const html = layout(home, {
    extraStyle: '<link rel="stylesheet" href="covers.css">',
    home: '', current: '', target: 'games', skip: 'Skip to games'
  })
  return localizedPage(html, 'index.html', lang, games)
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
  const song = format === 'song'
  const short = format === 'short'
  return `<a class="video${featured ? ' featured' : ''}" href="${link(item)}"${song ? ' target="_blank" rel="noopener noreferrer"' : ''} data-video="${id}" data-format="${format}">
    <span class="poster">
      <img src="assets/videos/${id}.jpg" data-size="${featured ? 'featured' : short ? 'short' : 'video'}" alt="" ${featured ? 'fetchpriority="high"' : 'loading="lazy" fetchpriority="low"'}>
      ${duration == null ? '' : `<span class="duration">${durationLabel(duration)}</span>`}
      ${featured ? '' : '<span class="play-mark"><svg aria-hidden="true"><use href="#play"/></svg></span>'}
    </span>
    <div class="video-copy">
      ${featured ? '<span class="kind"><svg class="icon" aria-hidden="true"><use href="#screen"/></svg>Full lesson</span>' : ''}
      <h3>${localized(item, 'title')}</h3>
      ${song ? '<span class="kind song-link">Watch on YouTube<svg class="icon" aria-hidden="true"><use href="#external"/></svg></span>' : ''}
      ${featured && item.description ? `<p>${localized(item, 'description')}</p>` : ''}
      ${featured ? '<span class="play"><svg aria-hidden="true"><use href="#play"/></svg>Watch lesson</span>' : ''}
    </div>
  </a>`
}

export function renderLibrary(videos, lang = 'en') {
  const seen = new Set()
  for (const { id, format } of videos) {
    if (typeof id !== 'string' || !/^[\w-]{11}$/.test(id) || seen.has(id) || !['lesson', 'short', 'song'].includes(format)) {
      throw new Error('Invalid or duplicate YouTube video')
    }
    seen.add(id)
  }
  if (!videos.length) throw new Error('Cannot publish an empty library')
  const cards = videos.map(item => {
    const path = item.format === 'short' ? 'shorts/' : 'watch?v='
    const list = item.format === 'song' ? `&list=${songPlaylistId}` : ''
    const url = `https://www.youtube.com/${path}${item.id}${list}`
    // An updated title falls back to the channel copy until translated again.
    if (!Object.hasOwn(videoTitles, item.title)) return { ...item, url }
    const [es, pt] = videoTitles[item.title]
    return { ...item, url, translations: {
      es: { title: es, ...item.translations?.es },
      pt: { title: pt, ...item.translations?.pt }
    } }
  })
  const [featured, ...lessons] = cards.filter(v => v.format === 'lesson')
  const songs = cards.filter(v => v.format === 'song')
  const shorts = cards.filter(v => v.format === 'short')
  const shelf = (format, title, items) => items.length ? `<section data-shelf="${format}">
    ${format === 'song' ? `<div class="song-heading" id="songs"><h2>${title}</h2>
      <a class="kind" href="${songPlaylistUrl}" target="_blank" rel="noopener noreferrer">View playlist<svg class="icon" aria-hidden="true"><use href="#external"/></svg></a>
    </div>` : `<h2>${title}</h2>`}
    <div class="video-grid">${items.map(item => videoCard(item, false)).join('\n')}</div>
  </section>` : ''
  const library = readFileSync('videos.html', 'utf8')
    .replace('<!-- videos -->', () => [
      featured ? `<section data-shelf="lesson"><h2 class="sr-only">Featured lesson</h2>${videoCard(featured, true)}</section>` : '',
      shelf('lesson', 'More lessons', lessons),
      shelf('song', 'Songs', songs),
      shelf('short', 'Shorts', shorts)
    ].join('\n'))
  const html = layout(library, {
    extraStyle: '<link rel="stylesheet" href="videos.css">',
    home: './', current: ' aria-current="page"', target: 'library', skip: 'Skip to videos'
  })
  return localizedPage(html, 'videos.html', lang, [featured, ...lessons, ...songs, ...shorts].filter(Boolean))
}

export function renderPrivacy(lang = 'en') {
  return localizedPage(readFileSync('public/privacy.html', 'utf8'), 'privacy.html', lang)
}

export async function build(output, online = false) {
  const catalog = JSON.parse(readFileSync('catalog.json', 'utf8'))
  const videos = online ? JSON.parse(readFileSync('.channel/videos.json', 'utf8')) : catalog.videos
  const pages = {}
  for (const lang of languages) {
    const dir = lang === 'en' ? '' : lang + '/'
    pages[dir + 'index.html'] = render(catalog, lang)
    pages[dir + 'videos.html'] = renderLibrary(videos, lang)
    pages[dir + 'privacy.html'] = renderPrivacy(lang)
  }
  cpSync('public', output, { recursive: true })
  if (online) {
    await fetchPosters(videos)
    for (const { id } of videos) {
      cpSync(`.channel/posters/${id}.jpg`, join(output, 'assets/videos', id + '.jpg'))
    }
  }
  const bundle = await prepareAssets(output, Object.values(pages))
  for (const [file, html] of Object.entries(pages)) {
    mkdirSync(join(output, dirname(file)), { recursive: true })
    writeFileSync(join(output, file), bundle(html))
  }
  writeFileSync(join(output, 'videos.json'), JSON.stringify(videos))
  writeFileSync(join(output, 'sitemap.xml'), sitemap())
  writeFileSync(join(output, 'llms.txt'), renderLlmsTxt(catalog, videos))
  writeFileSync(join(output, 'llms-full.txt'), renderLlmsFullTxt(catalog, videos))
  writeFileSync(join(output, 'index.html.md'), renderHomeMarkdown(catalog))
  writeFileSync(join(output, 'videos.html.md'), renderVideosMarkdown(videos))
  console.log(`Built ${Object.keys(pages).length} pages with ${videos.length} video(s)`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  rmSync('dist', { recursive: true, force: true })
  await build('dist', process.argv.includes('--channel'))
}
