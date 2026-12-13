import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { render } from '../build.mjs'

const catalog = JSON.parse(readFileSync('catalog.json', 'utf8'))
const html = render(catalog)

test('the live catalog has its game links and no missing artwork or internal targets', () => {
  for (const domain of ['kana-rain', 'kotoba-bloom']) {
    assert.ok(html.includes(`href="https://${domain}.nihongogrove.top/"`))
  }
  for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(html.includes(`id="${id}"`))
  const files = html + readFileSync('public/styles.css', 'utf8')
  for (const [path] of files.matchAll(/assets\/[\w.\/-]+/g)) assert.ok(existsSync(`public/${path}`), path)
})

test('future decks and videos are clickable only once published', () => {
  const item = { title: 'Trees & flowers', description: 'Practice <ten> words.', url: 'https://example.org/deck.apkg' }
  const video = { ...item, url: 'https://youtu.be/example' }
  const empty = render({ ...catalog, decks: [], videos: [] })
  assert.equal(empty.match(/Coming soon/g).length, 2)
  assert.ok(!empty.includes('href="https://youtu'))
  const single = render({ ...catalog, decks: [item], videos: [] })
  assert.equal(single.match(/Coming soon/g).length, 1)
  assert.ok(single.includes('href="https://example.org/deck.apkg">Trees &amp; flowers</a>'))
  assert.ok(single.includes('Practice &lt;ten&gt; words.'))
  const both = render({ ...catalog, decks: [item], videos: [video] })
  assert.ok(!both.includes('Coming soon'))
  assert.ok(both.includes('href="https://youtu.be/example"'))
})

test('invalid content is rejected before deployment', () => {
  const sample = catalog.games[0]
  assert.throws(() => render({ ...catalog, games: [] }))
  assert.throws(() => render({ ...catalog, games: [{ ...sample, cover: '../private' }] }))
  assert.throws(() => render({ ...catalog, videos: [sample] }))
  assert.throws(() => render({ ...catalog, decks: [{ ...sample, url: 'javascript:void(0)' }] }))
  assert.throws(() => render({ ...catalog, decks: [{ ...sample, title: ' ' }] }))
})
