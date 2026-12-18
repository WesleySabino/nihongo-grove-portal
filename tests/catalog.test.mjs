import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { render, renderLibrary } from '../build.mjs'

const catalog = JSON.parse(readFileSync('catalog.json', 'utf8'))
const html = render(catalog)

test('the live catalog has its game links and no missing artwork or internal targets', () => {
  for (const domain of ['kana-rain', 'kotoba-bloom', 'midnight-yatai']) {
    assert.ok(html.includes(`href="https://${domain}.nihongogrove.top/"`))
  }
  for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(html.includes(`id="${id}"`))
  const files = html + readFileSync('public/styles.css', 'utf8')
  for (const [path] of files.matchAll(/assets\/[\w.\/-]+/g)) assert.ok(existsSync(`public/${path}`), path)
})

test('Midnight Yatai has a direct play link, local artwork and translated copy', () => {
  const url = 'https://midnight-yatai.nihongogrove.top/'
  const game = catalog.games.find(item => item.url === url)
  const cards = html.match(/<a class="game" [^>]+>[\s\S]+?<\/a>/g).filter(card => card.includes(url))
  assert.equal(cards.length, 1)
  const [card] = cards
  assert.ok(card.includes('aria-label="Play Midnight Yatai"'))
  assert.ok(card.includes('src="assets/yatai.webp"'))
  assert.ok(card.includes(game.description))
  for (const code of ['es', 'pt']) {
    const text = game.translations[code].description
    assert.notEqual(text, game.description)
    assert.ok(card.includes(`data-${code}="${text}"`))
  }
  assert.ok(readFileSync('public/privacy.html', 'utf8').includes(`href="${url}"`))
  assert.ok(readFileSync('public/assets/nihongo-language.js', 'utf8').includes(new URL(url).hostname))
})

test('the portal only counts the exact Midnight Yatai link after opt-in', () => {
  const url = catalog.games.find(game => game.title === 'Midnight Yatai').url
  const script = readFileSync('public/assets/nihongo-analytics.js', 'utf8')
  for (const consent of ['unknown', 'denied', 'accepted']) {
    let click
    const window = { dataLayer: [], addEventListener() {}, setInterval() {} }
    const document = {
      readyState: 'loading', cookie: consent === 'unknown' ? '' : 'ng_analytics_consent=' + consent,
      addEventListener(type, listener) { if (type === 'click') click = listener },
      createElement: () => ({}), head: { appendChild() {} }
    }
    runInNewContext(script, { window, document, navigator: {}, URL, location: new URL('https://nihongogrove.top/') })
    const follow = href => click({ target: { closest: () => ({ href }) } })
    const opens = () => window.dataLayer.filter(entry => entry[1] === 'app_open').map(entry => entry[2].target_app)
    for (const other of [url + '?test', url + '#test', url + 'other/', 'https://wesleysabino.github.io/midnight-yatai-pages/', url.replace('https:', 'http:')]) {
      follow(other)
    }
    assert.deepEqual(opens(), [])
    follow(url)
    assert.deepEqual(opens(), consent === 'accepted' ? ['yatai'] : [])
  }
})

test('the header and study card link straight to the deck site without scripts', () => {
  const destination = 'href="https://decks.nihongogrove.top/"'
  for (const page of [html, renderLibrary(catalog.videos)]) {
    const nav = page.match(/<nav\b[^>]*>([\s\S]+?)<\/nav>/)[1]
    assert.ok(nav.includes(destination))
    assert.ok(nav.includes('Anki decks'))
  }
  const card = html.match(/<a [^>]*id="decks"[^>]*>[\s\S]+?<\/a>/)[0]
  assert.ok(card.includes(destination))
  assert.ok(card.includes('assets/decks.webp'))
  assert.ok(card.includes('Get the free deck'))
  assert.doesNotMatch(card, /target=|download=|Coming soon/)
})

test('the video library is still reachable from the header and study materials', () => {
  assert.equal(html.match(/href="videos.html"/g).length, 2)
  assert.ok(!html.includes('href="https://youtu'))
})

test('invalid content is rejected before deployment', () => {
  const sample = catalog.games[0]
  assert.throws(() => render({ ...catalog, games: [] }))
  assert.throws(() => render({ ...catalog, games: [{ ...sample, cover: '../private' }] }))
  assert.throws(() => renderLibrary([sample]))
  assert.throws(() => render({ games: [{ ...sample, url: 'javascript:void(0)' }] }))
  assert.throws(() => render({ games: [{ ...sample, title: ' ' }] }))
})

test('translated catalog entries use escaped text with English as a fallback', () => {
  const item = { ...catalog.games[0], title: 'Trees & flowers', description: 'Practice <ten> words.',
    translations: { es: { title: 'Árboles', description: 'Flores <de> "verano"' }, pt: { title: 'Árvores' } } }
  const result = render({ games: [item] })
  assert.match(result, /data-es="Árboles" data-pt="Árvores">Trees &amp; flowers</)
  assert.ok(result.includes('Practice &lt;ten&gt; words.'))
  assert.ok(result.includes('data-es="Flores &lt;de&gt; &quot;verano&quot;">Practice &lt;ten&gt; words.<'))
  assert.throws(() => render({ games: [{ ...item, translations: { es: { title: ' ' } } }] }))
})

test('the portal serves consent and language assets locally, including the privacy page', () => {
  for (const page of [html, renderLibrary(catalog.videos), readFileSync('public/privacy.html', 'utf8')]) {
    assert.match(page, /select data-language/)
    assert.match(page, /data-analytics-settings/)
    assert.ok(page.includes('assets/nihongo-language.js'))
    assert.ok(page.includes('assets/nihongo-analytics.js'))
    assert.ok(!page.includes('googletagmanager.com'))
  }
})
