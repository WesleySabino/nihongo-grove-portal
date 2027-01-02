import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, render, renderLibrary, renderPrivacy } from '../build.mjs'
import {
  faqs,
  languages,
  renderHomeMarkdown,
  renderLlmsFullTxt,
  renderLlmsTxt,
  renderVideosMarkdown
} from '../seo.mjs'

const catalog = JSON.parse(readFileSync('catalog.json', 'utf8'))
const translations = JSON.parse(readFileSync('translations.json', 'utf8'))
const gameRepository = /github\.com\/WesleySabino\/japanese-games/i

function extractJsonLd(html) {
  const match = html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)
  assert.ok(match, 'Missing JSON-LD script block')
  return JSON.parse(match[1])
}

test('footer uses X and Instagram SVGs with localized labels in all languages', () => {
  const expected = {
    en: ['Follow on X', 'Follow on Instagram'],
    es: ['Síguenos en X', 'Síguenos en Instagram'],
    pt: ['Siga no X', 'Siga no Instagram']
  }
  for (const lang of languages) {
    const [xLabel, igLabel] = expected[lang]
    for (const html of [render(catalog, lang), renderLibrary(catalog.videos, lang)]) {
      assert.ok(html.includes('<symbol id="x-logo" viewBox="0 0 24 24">'))
      assert.ok(html.includes('<symbol id="instagram-logo" viewBox="0 0 24 24">'))
      const footer = html.match(/<footer>([\s\S]+?)<\/footer>/)[1]
      assert.ok(footer.includes('href="https://x.com/nihongogrove"'))
      assert.ok(footer.includes('href="https://www.instagram.com/nihongogrove/"'))
      assert.ok(footer.includes('href="#x-logo"'))
      assert.ok(footer.includes('href="#instagram-logo"'))
      assert.ok(footer.includes(`title="${xLabel}"`))
      assert.ok(footer.includes(`>${xLabel}</span>`))
      assert.ok(footer.includes(`title="${igLabel}"`))
      assert.ok(footer.includes(`>${igLabel}</span>`))
    }
  }
})

test('pages publish AI discovery metadata, EducationalOrganization, BreadcrumbList and localized FAQPage parity', () => {
  for (const lang of languages) {
    const home = render(catalog, lang)
    const videos = renderLibrary(catalog.videos, lang)
    const privacy = renderPrivacy(lang)

    for (const html of [home, videos, privacy]) {
      assert.doesNotMatch(html, gameRepository)
      assert.ok(html.includes('<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">'))
      assert.ok(html.includes('<link rel="describedby" href="https://nihongogrove.top/llms.txt">'))
    }
    assert.ok(home.includes('<link rel="alternate" type="text/markdown" href="https://nihongogrove.top/index.html.md">'))
    assert.ok(videos.includes('<link rel="alternate" type="text/markdown" href="https://nihongogrove.top/videos.html.md">'))

    const homeLd = extractJsonLd(home)
    const org = homeLd['@graph'].find(node => Array.isArray(node['@type']) && node['@type'].includes('EducationalOrganization'))
    assert.ok(org)
    assert.ok(org.sameAs.includes('https://x.com/nihongogrove'))
    assert.ok(org.sameAs.includes('https://www.instagram.com/nihongogrove/'))
    assert.ok(org.sameAs.includes('https://www.youtube.com/@NihongoGrove'))

    const faqNode = homeLd['@graph'].find(node => node['@type'] === 'FAQPage')
    assert.equal(faqNode.inLanguage, lang)
    assert.equal(faqNode.mainEntity.length, faqs.length)
    for (const { question, answer } of faqs) {
      const idx = languages.indexOf(lang)
      const q = idx === 0 ? question : translations[question][idx - 1]
      const a = idx === 0 ? answer : translations[answer][idx - 1]
      assert.ok(home.includes(q), `Missing ${lang} FAQ question: ${q}`)
      assert.ok(home.includes(a), `Missing ${lang} FAQ answer: ${a}`)
      assert.ok(faqNode.mainEntity.some(item => item.name === q && item.acceptedAnswer.text === a))
    }

    assert.ok(extractJsonLd(videos)['@graph'].some(node => node['@type'] === 'BreadcrumbList'))
    assert.ok(extractJsonLd(privacy)['@graph'].some(node => node['@type'] === 'BreadcrumbList'))
  }
})

test('robots.txt allows AI and search bots and build emits llms.txt, llms-full.txt and Markdown mirrors', async t => {
  const robots = readFileSync('public/robots.txt', 'utf8')
  for (const agent of ['Googlebot', 'Google-Extended', 'OAI-SearchBot', 'GPTBot', 'ChatGPT-User', 'Claude-SearchBot', 'ClaudeBot', 'Claude-User', 'PerplexityBot', 'GrokBot', 'xAI-SearchBot', 'Meta-ExternalAgent', 'Meta-WebIndexer', '*']) {
    assert.match(robots, new RegExp(`User-agent: ${agent.replace('*', '\\*')}\\r?\\nAllow: /`))
  }
  assert.ok(robots.includes('Sitemap: https://nihongogrove.top/sitemap.xml'))

  const output = mkdtempSync(join(tmpdir(), 'grove-ai-'))
  t.after(() => {
    try { rmSync(output, { recursive: true, force: true, maxRetries: 5 }) } catch {}
  })
  await build(output)

  const llms = readFileSync(join(output, 'llms.txt'), 'utf8')
  const llmsFull = readFileSync(join(output, 'llms-full.txt'), 'utf8')
  const homeMd = readFileSync(join(output, 'index.html.md'), 'utf8')
  const videosMd = readFileSync(join(output, 'videos.html.md'), 'utf8')

  assert.equal(llms, renderLlmsTxt(catalog, catalog.videos))
  assert.equal(llmsFull, renderLlmsFullTxt(catalog, catalog.videos))
  assert.equal(homeMd, renderHomeMarkdown(catalog))
  assert.equal(videosMd, renderVideosMarkdown(catalog.videos))

  for (const doc of [llms, llmsFull, homeMd, videosMd]) {
    assert.doesNotMatch(doc, gameRepository)
  }

  for (const doc of [llms, llmsFull, homeMd]) {
    assert.ok(doc.includes('https://www.instagram.com/nihongogrove/'))
    assert.ok(doc.includes('https://x.com/nihongogrove'))
    assert.ok(doc.includes('https://kana-rain.nihongogrove.top/'))
    assert.ok(doc.includes('https://kotoba-bloom.nihongogrove.top/'))
    assert.ok(doc.includes('https://midnight-yatai.nihongogrove.top/'))
    assert.ok(doc.includes('https://decks.nihongogrove.top/'))
    assert.ok(doc.includes('https://nihongogrove.top/es/'))
    assert.ok(doc.includes('https://nihongogrove.top/pt/'))
  }
  assert.ok(llmsFull.includes(catalog.videos[0].title))
  assert.ok(videosMd.includes(catalog.videos[0].title))
  assert.ok(videosMd.includes(catalog.videos[1].title))
})
