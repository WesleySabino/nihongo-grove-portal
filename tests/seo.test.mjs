import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parse } from 'parse5'
import { render, renderLibrary, renderPrivacy } from '../build.mjs'
import { languages, sitemap } from '../seo.mjs'

const origin = 'https://nihongogrove.top/'
const catalog = JSON.parse(readFileSync('catalog.json', 'utf8'))
const pages = [
  ['', lang => render(catalog, lang)],
  ['videos.html', lang => renderLibrary(catalog.videos, lang)],
  ['privacy.html', lang => renderPrivacy(lang)]
]

function elements(html) {
  const tree = parse(html, { scriptingEnabled: false })
  const nodes = []
  function collect(node) {
    if (node.tagName) nodes.push({
      tag: node.tagName, attributes: Object.fromEntries(node.attrs.map(a => [a.name, a.value])),
      text: content(node)
    })
    node.childNodes?.forEach(collect)
  }
  function content(node) {
    return node.value ?? node.childNodes?.map(content).join('') ?? ''
  }
  collect(tree)
  return nodes
}

test('the sitemap covers each indexable page and every translation has reciprocal alternates', () => {
  const listed = [...sitemap().matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1])
  const robots = readFileSync('public/robots.txt', 'utf8')
  assert.ok(robots.includes('Sitemap: ' + origin + 'sitemap.xml'))
  assert.equal(listed.length, pages.length * languages.length)
  const titles = new Set()
  const descriptions = new Set()
  for (const [file, generate] of pages) {
    const englishHeading = elements(generate('en')).find(n => n.tag === 'h1').text.trim()
    const urls = { en: origin + file, es: origin + 'es/' + file, pt: origin + 'pt/' + file, 'x-default': origin + file }
    for (const lang of languages) {
      const nodes = elements(generate(lang))
      const tags = name => nodes.filter(node => node.tag === name)
      const links = rel => tags('link').map(n => n.attributes).filter(a => a.rel === rel)
      const meta = name => tags('meta').find(({ attributes: a }) => (a.name ?? a.property) === name)?.attributes.content
      const title = tags('title')[0].text
      const description = meta('description')
      titles.add(title)
      descriptions.add(description)
      assert.equal(tags('html')[0].attributes.lang, lang)
      assert.equal(tags('h1').length, 1)
      if (lang !== 'en') assert.notEqual(tags('h1')[0].text.trim(), englishHeading)
      for (const heading of nodes.filter(n => /^h[1-6]$/.test(n.tag))) assert.ok(heading.text.trim())
      assert.equal(tags('title').length, 1)
      assert.ok(title.includes('Nihongo Grove') && description.length > 75)
      assert.doesNotMatch(meta('robots'), /noindex|nofollow/)
      assert.deepEqual(links('canonical').map(a => a.href), [urls[lang]])
      assert.ok(listed.includes(urls[lang]))
      assert.deepEqual(Object.fromEntries(links('alternate').filter(a => a.hreflang).map(a => [a.hreflang, a.href])), urls)
      assert.equal(meta('og:url'), urls[lang])
      assert.ok(meta('og:locale').startsWith(lang + '_'))
      for (const prefix of ['og:', 'twitter:']) {
        assert.equal(meta(prefix + 'title'), title)
        assert.equal(meta(prefix + 'description'), description)
        assert.equal(meta(prefix + 'image'), origin + 'assets/grove-share.jpg')
        assert.ok(meta(prefix + 'image:alt'))
      }
      const anchors = tags('a').map(n => n.attributes)
      for (const { href } of anchors) {
        assert.ok(href, 'All anchors must have an href even without scripts')
        const target = new URL(href, urls[lang])
        if (target.origin + '/' !== origin) continue
        assert.ok(listed.includes(target.origin + target.pathname), href)
        if (target.pathname === new URL(urls[lang]).pathname && target.hash) {
          assert.ok(nodes.some(n => n.attributes.id === target.hash.slice(1)), href)
        }
      }
      for (const code of languages) {
        const alternate = anchors.find(a => a.hreflang === code)
        assert.equal(new URL(alternate.href, urls[lang]).href, urls[code])
      }
      const ld = tags('script').find(n => n.attributes.type === 'application/ld+json')
      const [website, page] = JSON.parse(ld.text)['@graph']
      assert.equal(website.url, origin)
      assert.equal(page.isPartOf['@id'], website['@id'])
      assert.equal(page.name, title)
      assert.equal(page.url, urls[lang])
      assert.equal(page.inLanguage, lang)
      assert.equal(page.description, description)
      if (file !== 'privacy.html') {
        const cards = anchors.filter(a => a.class === 'game' || a['data-video'])
        const items = page.mainEntity.itemListElement
        assert.equal(items.length, cards.length)
        items.forEach(({ item, url, position }, i) => {
          assert.equal(position, i + 1)
          assert.equal(item?.url ?? url, cards[i].href)
          assert.equal(item?.name ?? items[i].name, tags('h3')[i].text)
        })
      }
    }
  }
  assert.equal(titles.size, listed.length)
  assert.equal(descriptions.size, listed.length)
})

test('catalog strings cannot close JSON scripts or add markup when rendered in any language', () => {
  const title = 'Cats & dogs です </script><img src="bad"> ${test} $&'
  const video = { ...catalog.videos[0], title, translations: { es: { title } } }
  for (const lang of languages) {
    const nodes = elements(renderLibrary([video], lang))
    assert.ok(!nodes.some(n => n.attributes.src === 'bad'))
    const scripts = nodes.filter(n => n.tag === 'script' && n.attributes.type?.includes('json'))
    assert.equal(scripts.length, 2)
    const [ld] = scripts.map(n => JSON.parse(n.text))
    assert.equal(ld['@graph'][1].mainEntity.itemListElement[0].name, title)
  }
})
