import { readFileSync } from 'node:fs'
import { parse, serialize, parseFragment } from 'parse5'
import { songPlaylistId, songPlaylistUrl } from './channel.mjs'

const site = 'https://nihongogrove.top/'
const decksUrl = 'https://decks.nihongogrove.top/'
const youtubeUrl = 'https://www.youtube.com/@NihongoGrove'
const xUrl = 'https://x.com/nihongogrove'
const instagramUrl = 'https://www.instagram.com/nihongogrove/'
const sourceUrl = 'https://github.com/WesleySabino/japanese-games'
const portalSourceUrl = 'https://github.com/WesleySabino/nihongo-grove-portal'
const creditsUrl = 'https://sabinolab.site/'
const sameAs = [youtubeUrl, xUrl, instagramUrl, sourceUrl, portalSourceUrl]

export const languages = ['en', 'es', 'pt']
const names = ['English', 'Español', 'Português']
const locales = ['en_US', 'es_ES', 'pt_BR']
const translations = JSON.parse(readFileSync('translations.json', 'utf8'))
const metadata = {
  'index.html': {
    titles: [
      'Free Japanese Games, Flashcards & Videos | Nihongo Grove',
      'Juegos, tarjetas y vídeos de japonés gratis | Nihongo Grove',
      'Jogos, cartões e vídeos de japonês grátis | Nihongo Grove'
    ],
    descriptions: [
      'Practice hiragana, katakana, vocabulary and listening with free Japanese games in your browser. Get the illustrated Anki deck and watch grammar lessons with Aoba.',
      'Practica hiragana, katakana, vocabulario y comprensión oral con juegos gratis de japonés. Descarga el mazo de Anki y aprende gramática con Aoba.',
      'Pratique hiragana, katakana, vocabulário e compreensão oral com jogos grátis de japonês. Baixe o baralho do Anki e aprenda gramática com a Aoba.'
    ],
    markdown: 'index.html.md'
  },
  'videos.html': {
    titles: [
      'Japanese Grammar Lessons, Shorts & Songs | Nihongo Grove',
      'Gramática japonesa en vídeos y canciones | Nihongo Grove',
      'Gramática japonesa em vídeos e músicas | Nihongo Grove'
    ],
    descriptions: [
      'Learn Japanese grammar with Aoba. Watch free video lessons on word order and reading sentences, try quick challenges in Shorts and review with songs.',
      'Aprende gramática japonesa con Aoba. Descubre cómo leer frases y ordenar las palabras con clases gratis, retos en Shorts y canciones.',
      'Aprenda gramática japonesa com a Aoba. Veja como ler frases e ordenar palavras com aulas grátis, desafios em Shorts e músicas.'
    ],
    markdown: 'videos.html.md'
  },
  'privacy.html': {
    titles: [
      'Privacy and Cookie Settings | Nihongo Grove',
      'Privacidad y ajustes de cookies | Nihongo Grove',
      'Privacidade e configurações de cookies | Nihongo Grove'
    ],
    descriptions: [
      'See how Nihongo Grove saves your language and learning progress, how YouTube playback works and how to change your optional analytics and cookie settings.',
      'Consulta cómo Nihongo Grove guarda tu idioma y progreso, cómo funciona YouTube y cómo cambiar tus preferencias de estadísticas y cookies.',
      'Veja como o Nihongo Grove salva seu idioma e progresso, como funciona o YouTube e como alterar suas preferências de estatísticas e cookies.'
    ]
  }
}

export const faqs = [
  {
    question: 'What is Nihongo Grove?',
    answer: 'Nihongo Grove is a collection of free games and study materials for people learning Japanese.'
  },
  {
    question: 'Which game should I start with?',
    answer: 'Start with Kana Rain for hiragana and katakana, build words in Kotoba Bloom and practice listening in Midnight Yatai.'
  },
  {
    question: 'Do I need an account?',
    answer: 'All games work with touch or a keyboard. Your progress stays in this browser on this device. No account is needed.'
  },
  {
    question: 'Which languages are supported?',
    answer: 'English, Spanish (Español) and Portuguese (Português), shared across the portal and games.'
  }
]

const imageAlt = [
  'A little water spirit reads a book beside a red bridge in a sunny Japanese grove.',
  'Un pequeño espíritu del agua lee un libro junto a un puente rojo en un bosque japonés.',
  'Um pequeno espírito da água lê um livro perto de uma ponte vermelha em um bosque japonês.'
]
const path = (file, lang) => (lang === 'en' ? '' : lang + '/') + (file === 'index.html' ? '' : file)
const url = (file, lang) => site + path(file, lang)
const json = value => JSON.stringify(value).replaceAll('<', '\\u003c')
const japanese = /([\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}ー]+)/gu

function translate(english, lang) {
  const index = languages.indexOf(lang)
  return index === 0 ? english : translations[english]?.[index - 1] ?? english
}

function durationLabel(seconds) {
  if (seconds == null) return ''
  const parts = [Math.floor(seconds / 60) % 60, seconds % 60]
  if (seconds >= 3600) parts.unshift(Math.floor(seconds / 3600))
  return parts.map((part, i) => String(part).padStart(i ? 2 : 1, '0')).join(':')
}

function videoUrl({ id, format }) {
  if (format === 'short') return `https://www.youtube.com/shorts/${id}`
  return `https://www.youtube.com/watch?v=${id}${format === 'song' ? `&list=${songPlaylistId}` : ''}`
}

function formatVideoMarkdown(video) {
  const duration = video.duration != null ? ` (${durationLabel(video.duration)})` : ''
  const detail = video.description ? `: ${video.description}` : ''
  return `- [${video.title}](${videoUrl(video)})${duration}${detail}`
}

export function sitemap() {
  const entries = Object.keys(metadata).flatMap(file => languages.map(lang =>
    `  <url><loc>${url(file, lang)}</loc></url>`))
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('\n')}
</urlset>\n`
}

export function renderHomeMarkdown({ games }) {
  return [
    '# Nihongo Grove — Learn Japanese through play',
    '',
    `Canonical URL: ${site}`,
    `Languages: [English](${site}) · [Español](${url('index.html', 'es')}) · [Português](${url('index.html', 'pt')})`,
    '',
    'Practice hiragana, katakana, vocabulary and listening with free Japanese games in your browser. Get the illustrated Anki deck and watch grammar lessons with Aoba. No account required.',
    '',
    '## Games',
    '',
    ...games.map(item => `- [${item.title}](${new URL(item.url).href}): ${item.description}`),
    '',
    '## Study materials',
    '',
    `- [Anki decks](${decksUrl}): Learn 320 Japanese words with illustrated flashcards and audio.`,
    `- [YouTube videos](${site}videos.html): Learn Japanese grammar with Aoba through lessons, Shorts and songs.`,
    '',
    '## Common questions',
    '',
    ...faqs.flatMap(({ question, answer }) => [`### ${question}`, '', answer, '']),
    '## Official links',
    '',
    `- [X (@nihongogrove)](${xUrl})`,
    `- [Instagram (@nihongogrove)](${instagramUrl})`,
    `- [YouTube (@NihongoGrove)](${youtubeUrl})`,
    `- [Game source on GitHub](${sourceUrl})`,
    `- [Privacy and cookies](${site}privacy.html)`,
    `- [Sabino Lab (Credits)](${creditsUrl})`,
    ''
  ].join('\n')
}

export function renderVideosMarkdown(videos) {
  const lessons = videos.filter(v => v.format === 'lesson')
  const songs = videos.filter(v => v.format === 'song')
  const shorts = videos.filter(v => v.format === 'short')
  const lines = [
    '# Japanese Grammar Lessons, Shorts & Songs | Nihongo Grove',
    '',
    `Canonical URL: ${site}videos.html`,
    `Languages: [English](${site}videos.html) · [Español](${url('videos.html', 'es')}) · [Português](${url('videos.html', 'pt')})`,
    '',
    `Explore word order and sentence endings with Aoba’s lessons, Shorts and songs on the [@NihongoGrove YouTube channel](${youtubeUrl}).`,
    ''
  ]
  if (lessons.length) lines.push('## Full lessons', '', ...lessons.map(formatVideoMarkdown), '')
  if (songs.length) lines.push(`## Songs ([View playlist](${songPlaylistUrl}))`, '', ...songs.map(formatVideoMarkdown), '')
  if (shorts.length) lines.push('## Shorts', '', ...shorts.map(formatVideoMarkdown), '')
  return lines.join('\n')
}

export function renderLlmsTxt({ games }, videos) {
  const lessons = videos.filter(v => v.format === 'lesson').length
  const songs = videos.filter(v => v.format === 'song').length
  const shorts = videos.filter(v => v.format === 'short').length
  return [
    '# Nihongo Grove',
    '',
    '> Free browser-based Japanese learning games, an illustrated 320-word Anki flashcard deck with audio, and Aoba’s YouTube grammar videos. Published in English, Spanish (Español) and Portuguese (Português) with no account required.',
    '',
    '## Portal Pages',
    `- [Home (English)](${site}): Overview of Nihongo Grove games, study materials and common questions.`,
    `- [Home (Español)](${url('index.html', 'es')}): Juegos, tarjetas y vídeos de japonés gratis.`,
    `- [Home (Português)](${url('index.html', 'pt')}): Jogos, cartões e vídeos de japonês grátis.`,
    `- [Home (Markdown)](${site}index.html.md): Plain-text Markdown version of the homepage.`,
    `- [Video library](${site}videos.html): Curated Japanese grammar lessons (${lessons}), songs (${songs}) and Shorts (${shorts}) with Aoba (also in [Español](${url('videos.html', 'es')}) and [Português](${url('videos.html', 'pt')})).`,
    `- [Video library (Markdown)](${site}videos.html.md): Plain-text Markdown version of the video library.`,
    `- [Full LLM reference](${site}llms-full.txt): Self-contained Markdown reference covering all games, translations, synced videos and FAQs.`,
    `- [Privacy and cookies](${site}privacy.html): Local progress storage, language preference sharing and opt-in analytics policy.`,
    '',
    '## Free Japanese Learning Games',
    ...games.map(item => `- [${item.title}](${new URL(item.url).href}): ${item.description}`),
    '',
    '## Study Materials',
    `- [Anki decks](${decksUrl}): Free illustrated 320-word Japanese Anki flashcard deck with native audio.`,
    `- [YouTube channel (@NihongoGrove)](${youtubeUrl}): Japanese grammar lessons, Shorts and songs with Aoba.`,
    `- [Aoba’s Grammar Songs playlist](${songPlaylistUrl}): Songs teaching Japanese grammar patterns.`,
    '',
    '## Official Profiles & Source',
    `- [X (@nihongogrove)](${xUrl}): Official X profile for Nihongo Grove.`,
    `- [Instagram (@nihongogrove)](${instagramUrl}): Official Instagram profile for Nihongo Grove.`,
    `- [Game source](${sourceUrl}): Open-source code for Kana Rain and Kotoba Bloom (MIT license).`,
    `- [Portal source](${portalSourceUrl}): Open-source portal repository (MIT license).`,
    `- [Sabino Lab](${creditsUrl}): Creator credits.`,
    ''
  ].join('\n')
}

export function renderLlmsFullTxt({ games }, videos) {
  const lessons = videos.filter(v => v.format === 'lesson')
  const songs = videos.filter(v => v.format === 'song')
  const shorts = videos.filter(v => v.format === 'short')
  const lines = [
    '# Nihongo Grove — Complete Reference',
    '',
    '> Free browser-based Japanese learning games, an illustrated 320-word Anki flashcard deck with audio, and Aoba’s YouTube grammar videos. Published in English, Spanish (Español) and Portuguese (Português) with no account required.',
    '',
    '## Overview',
    '',
    `- Website: ${site} (Español: ${url('index.html', 'es')}, Português: ${url('index.html', 'pt')})`,
    '- Cost: 100% free; no subscription, paywall or login.',
    '- Platforms: Any modern desktop or mobile web browser (touch and keyboard controls).',
    '- Languages: English (en), Spanish / Español (es), Portuguese / Português (pt).',
    '- Privacy: Progress is stored locally in the browser; analytics are opt-in and off by default.',
    `- License: Open-source code under the MIT License; created by Sabino Lab (${creditsUrl}).`,
    '',
    '## Free Japanese Learning Games',
    ''
  ]
  for (const item of games) {
    lines.push(`### ${item.title}`)
    lines.push(`- URL: ${new URL(item.url).href}`)
    lines.push(`- English: ${item.description}`)
    if (item.translations?.es?.description) lines.push(`- Español: ${item.translations.es.description}`)
    if (item.translations?.pt?.description) lines.push(`- Português: ${item.translations.pt.description}`)
    lines.push('')
  }
  lines.push(
    '## Study Materials',
    '',
    '### Anki decks',
    `- URL: ${decksUrl}`,
    '- English: Learn 320 Japanese words with illustrated flashcards and audio.',
    '- Español: Aprende 320 palabras en japonés con tarjetas ilustradas y audio.',
    '- Português: Aprenda 320 palavras em japonês com cartões ilustrados e áudio.',
    '',
    '### Video library',
    `- URL: ${site}videos.html (Español: ${url('videos.html', 'es')}, Português: ${url('videos.html', 'pt')})`,
    `- YouTube channel: ${youtubeUrl}`,
    `- Songs playlist: ${songPlaylistUrl}`,
    '- Description: Learn Japanese grammar with Aoba through lessons, Shorts and songs.',
    ''
  )
  if (lessons.length) lines.push('#### Full lessons', ...lessons.map(formatVideoMarkdown), '')
  if (songs.length) lines.push('#### Songs', ...songs.map(formatVideoMarkdown), '')
  if (shorts.length) lines.push('#### Shorts', ...shorts.map(formatVideoMarkdown), '')
  lines.push('## Common Questions', '')
  for (const { question, answer } of faqs) {
    lines.push(`### ${question}`, '', answer, '')
  }
  lines.push(
    '## Official Profiles & Repositories',
    '',
    `- Website: ${site}`,
    `- X: ${xUrl}`,
    `- Instagram: ${instagramUrl}`,
    `- YouTube: ${youtubeUrl}`,
    `- Game source: ${sourceUrl}`,
    `- Portal source: ${portalSourceUrl}`,
    `- Privacy policy: ${site}privacy.html`,
    `- Credits: ${creditsUrl}`,
    ''
  )
  return lines.join('\n')
}

function structuredData(file, lang, catalog) {
  const i = languages.indexOf(lang)
  const canonical = url(file, lang)
  const orgId = site + '#organization'
  const website = {
    '@type': 'WebSite', '@id': site + '#website', name: 'Nihongo Grove', url: site,
    inLanguage: languages, publisher: { '@id': orgId },
    about: { '@type': 'Language', name: 'Japanese', alternateName: '日本語', sameAs: 'https://www.wikidata.org/wiki/Q5287' }
  }
  const organization = {
    '@type': ['Organization', 'EducationalOrganization'],
    '@id': orgId,
    name: 'Nihongo Grove',
    url: site,
    logo: { '@type': 'ImageObject', url: site + 'assets/icon.png', width: 180, height: 180 },
    image: { '@type': 'ImageObject', url: site + 'assets/grove-share.jpg', width: 1200, height: 630 },
    description: translate('Nihongo Grove is a collection of free games and study materials for people learning Japanese.', lang),
    founder: { '@type': 'Organization', name: 'Sabino Lab', url: creditsUrl },
    sameAs
  }
  const page = {
    '@type': catalog ? 'CollectionPage' : 'WebPage',
    '@id': canonical + '#page', url: canonical, name: metadata[file].titles[i],
    description: metadata[file].descriptions[i], inLanguage: lang,
    isPartOf: { '@id': website['@id'] }, about: { '@id': orgId }
  }
  if (catalog) {
    const items = catalog.map((item, index) => {
      const copy = item.translations?.[lang]
      const name = copy?.title ?? item.title
      const entry = { '@type': 'ListItem', position: index + 1 }
      if (item.format) {
        // The library links to YouTube. It is not a dedicated watch page.
        return { ...entry, name, url: item.url, image: site + 'assets/videos/' + item.id + '.jpg' }
      }
      return { ...entry, item: {
        '@type': ['VideoGame', 'WebApplication', 'LearningResource'],
        name, url: item.url, description: copy?.description ?? item.description,
        applicationCategory: 'EducationalApplication',
        gamePlatform: 'Web browser',
        operatingSystem: 'Any',
        inLanguage: [...languages, 'ja'],
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        publisher: { '@id': orgId }
      } }
    })
    page.mainEntity = { '@type': 'ItemList', numberOfItems: items.length, itemListElement: items }
  }
  const graph = [website, page, organization]
  if (file === 'index.html') {
    graph.push({
      '@type': 'FAQPage',
      '@id': canonical + '#faq',
      inLanguage: lang,
      mainEntity: faqs.map(({ question, answer }) => ({
        '@type': 'Question',
        name: translate(question, lang),
        acceptedAnswer: { '@type': 'Answer', text: translate(answer, lang) }
      }))
    })
  } else {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Nihongo Grove', item: url('index.html', lang) },
        { '@type': 'ListItem', position: 2, name: translate(file === 'videos.html' ? 'Japanese grammar videos' : 'Privacy and cookies', lang), item: canonical }
      ]
    })
  }
  return json({ '@context': 'https://schema.org', '@graph': graph })
}

// Templates and catalog copy are translated at build time. Keep the alternate
// text on the corresponding nodes so changing languages preserves open dialogs.
export function localizedPage(html, file, lang, catalog) {
  const locale = languages.indexOf(lang)
  if (locale === -1) throw new Error('Unknown language')
  const { titles, descriptions, markdown } = metadata[file]
  const urls = languages.map(code => url(file, code))
  const alternates = [...languages, 'x-default'].map((code, index) =>
    `<link rel="alternate" hreflang="${code}" href="${urls[index] ?? urls[0]}">`).join('\n  ')
  const markdownLink = markdown ? `<link rel="alternate" type="text/markdown" href="${site}${markdown}">` : ''
  const choices = languages.map((code, index) =>
    `<a href="/${path(file, code)}" lang="${code}" hreflang="${code}">${names[index]}</a>`).join(' · ')
  const doc = parse(html
    .replace('<!-- head -->', () => readFileSync('head.html', 'utf8').trim())
    .replace('<!-- markdown -->', () => markdownLink)
    .replace('<!-- alternates -->', () => alternates)
    .replace('<!-- languages -->', () => `<noscript>${choices}</noscript>`))
  const fields = {
    canonical: urls, 'og:url': urls, 'og:title': titles, 'twitter:title': titles,
    description: descriptions, 'og:description': descriptions, 'twitter:description': descriptions,
    'og:image:alt': imageAlt, 'twitter:image:alt': imageAlt, 'og:locale': locales
  }
  const messages = []

  function visit(node) {
    if (!node.tagName || ['svg', 'style', 'noscript'].includes(node.tagName)) return
    const attr = name => node.attrs.find(a => a.name === name)
    const bindings = []
    function bind(key, values) {
      if (typeof key === 'number') node.childNodes[key].value = values[locale]
      else attr(key).value = values[locale]
      if (!values.every(value => value === values[0])) bindings.push([key, ...values])
    }
    if (node.tagName === 'html') attr('lang').value = lang
    if (node.tagName === 'title') {
      bind(0, titles)
    } else if (node.tagName === 'meta') {
      const values = fields[attr('name')?.value ?? attr('property')?.value]
      if (values) bind('content', values)
    } else if (node.tagName === 'link' && attr('rel').value === 'canonical') {
      bind('href', urls)
    } else if (node.tagName === 'script') {
      if (attr('type')?.value !== 'application/ld+json') return
      node.childNodes[0].value = structuredData(file, lang, catalog)
    } else if (attr('data-catalog')) {
      const en = node.childNodes[0].value
      const values = [en, attr('data-es')?.value ?? en, attr('data-pt')?.value ?? en]
      // Preserve language changes within a video title, including without scripts.
      // Serialize the text first so the catalog can never supply its own HTML.
      const parts = values.map(text => text.split(japanese))
      if (parts.some(runs => runs.length > 1)) {
        node.childNodes[0].value = values[locale]
        node.childNodes = parseFragment(serialize(node).replace(japanese, '<span lang="ja">$1</span>')).childNodes
        if (values.some(text => text !== en)) bindings.push(['parts', ...parts])
      } else bind(0, values)
      if (attr('lang')) bind('lang', languages.map(code => attr('data-' + code) ? code : 'en'))
      node.attrs = node.attrs.filter(a => a.name === 'lang')
    } else if (attr('data-copy')) {
      const values = [serialize(node), ...translations[attr('data-copy').value]]
      node.childNodes = parseFragment(values[locale]).childNodes
      bindings.push(['html', ...values])
    } else {
      for (const { name, value } of node.attrs) {
        if ((name === 'aria-label' || name === 'title') && Object.hasOwn(translations, value)) {
          bind(name, [value, ...translations[value]])
        }
      }
      node.childNodes.forEach((child, index) => {
        if (child.nodeName !== '#text') return visit(child)
        const text = child.value
        const key = text.trim()
        if (Object.hasOwn(translations, key)) bind(index, [text, ...translations[key].map(message => text.replace(key, () => message))])
      })
    }
    if (bindings.length) {
      node.attrs.push({ name: 'data-i18n', value: String(messages.length) })
      messages.push(bindings)
    }
  }
  visit(doc.childNodes.find(node => node.tagName === 'html'))
  return serialize(doc).replace('</body>', () =>
    `<script id="translations" type="application/json">${json(messages)}</script>\n</body>`)
}
