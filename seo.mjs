import { readFileSync } from 'node:fs'
import { parse, serialize, parseFragment } from 'parse5'

const site = 'https://nihongogrove.top/'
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
    ]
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
    ]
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
const imageAlt = [
  'A little water spirit reads a book beside a red bridge in a sunny Japanese grove.',
  'Un pequeño espíritu del agua lee un libro junto a un puente rojo en un bosque japonés.',
  'Um pequeno espírito da água lê um livro perto de uma ponte vermelha em um bosque japonês.'
]
const path = (file, lang) => (lang === 'en' ? '' : lang + '/') + (file === 'index.html' ? '' : file)
const url = (file, lang) => site + path(file, lang)
const json = value => JSON.stringify(value).replaceAll('<', '\\u003c')
const japanese = /([\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}ー]+)/gu

export function sitemap() {
  const entries = Object.keys(metadata).flatMap(file => languages.map(lang =>
    `  <url><loc>${url(file, lang)}</loc></url>`))
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('\n')}
</urlset>\n`
}

function structuredData(file, lang, catalog) {
  const i = languages.indexOf(lang)
  const canonical = url(file, lang)
  const website = {
    '@type': 'WebSite', '@id': site + '#website', name: 'Nihongo Grove', url: site,
    inLanguage: languages, about: { '@type': 'Thing', name: 'Learning Japanese' },
    sameAs: ['https://www.youtube.com/@NihongoGrove', 'https://x.com/nihongogrove']
  }
  const page = {
    '@type': catalog ? 'CollectionPage' : 'WebPage',
    '@id': canonical + '#page', url: canonical, name: metadata[file].titles[i],
    description: metadata[file].descriptions[i], inLanguage: lang, isPartOf: { '@id': website['@id'] }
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
        '@type': 'VideoGame', name, url: item.url, description: copy?.description ?? item.description,
        isAccessibleForFree: true, gamePlatform: 'Web browser'
      } }
    })
    page.mainEntity = { '@type': 'ItemList', numberOfItems: items.length, itemListElement: items }
  }
  return json({ '@context': 'https://schema.org', '@graph': [website, page] })
}

// Templates and catalog copy are translated at build time. Keep the alternate
// text on the corresponding nodes so changing languages preserves open dialogs.
export function localizedPage(html, file, lang, catalog) {
  const locale = languages.indexOf(lang)
  if (locale === -1) throw new Error('Unknown language')
  const { titles, descriptions } = metadata[file]
  const urls = languages.map(code => url(file, code))
  const alternates = [...languages, 'x-default'].map((code, index) =>
    `<link rel="alternate" hreflang="${code}" href="${urls[index] ?? urls[0]}">`).join('\n  ')
  const choices = languages.map((code, index) =>
    `<a href="/${path(file, code)}" lang="${code}" hreflang="${code}">${names[index]}</a>`).join(' · ')
  const doc = parse(html
    .replace('<!-- head -->', () => readFileSync('head.html', 'utf8').trim())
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
        if (name === 'aria-label' && Object.hasOwn(translations, value)) bind(name, [value, ...translations[value]])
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
