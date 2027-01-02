import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import sharp from 'sharp'
import { build } from '../build.mjs'
import { prepareAssets } from '../assets.mjs'
import { languages } from '../seo.mjs'

test('packaged assets have responsive sizes, explicit dimensions and independent recovery paths', async t => {
  const output = mkdtempSync(join(tmpdir(), 'grove-'))
  t.after(() => rmSync(output, { recursive: true, force: true }))
  // Release file handles so the test can overwrite and remove built images on Windows.
  sharp.cache(false)
  await build(output)
  const file = path => readFileSync(join(output, path))
  const icon = file('favicon.ico')
  assert.equal(icon.readUInt16LE(2), 1, 'ICO file type')
  assert.equal(icon.readUInt16LE(4), 3, 'Three fallback icon sizes')
  for (const [index, size] of [16, 32, 48].entries()) {
    const entry = 6 + 16 * index // ICO header followed by 16-byte directory entries
    const offset = icon.readUInt32LE(entry + 12)
    const length = icon.readUInt32LE(entry + 8)
    const { width, height } = await sharp(icon.subarray(offset, offset + length)).metadata()
    assert.deepEqual([width, height], [size, size])
  }
  const checked = new Set()
  for (const lang of languages) {
    for (const name of ['index', 'videos', 'privacy']) {
      const path = (lang === 'en' ? '' : lang + '/') + name + '.html'
      const html = file(path).toString()
      assert.doesNotMatch(html, /<script [^>]*src=|rel="stylesheet"|data-size=/)
      assert.ok(html.includes(file('assets/nihongo-language.js').toString()), path)
      assert.ok(html.includes(file('assets/nihongo-language.css').toString()), path)
      assert.ok(gzipSync(html).length < 32 * 1024, path)
      const icons = [...html.matchAll(/<link rel="icon" href="([^"]+)"/g)]
      assert.equal(icons.length, 1, 'Leave /favicon.ico available for legacy clients without downloading both icons')
      const favicon = icons[0][1]
      assert.deepEqual(file(favicon), file('assets/mark.svg'))
      if (name === 'privacy') continue
      assert.ok(html.includes(`src="${favicon}"`), 'Reuse the visible logo for the tab icon')
      const listener = html.indexOf("addEventListener('error'")
      assert.ok(listener >= 0 && listener < html.indexOf('<img '))
      assert.match(html, /<picture><source type="image\/avif"[^>]+><img [^>]+fetchpriority="high"/)
      for (const tag of html.match(/<img [^>]*>/g)) {
        assert.match(tag, /width="\d+" height="\d+"/)
        assert.match(tag, /alt="/)
        const [, primary, backup] = tag.match(/src="(\/media\/[^"]+)" data-backup="(\/assets\/[^"]+)"/)
        assert.ok(file(primary).length)
        assert.deepEqual(file(primary), file(backup))
      }
      for (const [, srcset] of html.matchAll(/<source type="image\/avif" srcset="([^"]+)" sizes="[^"]+"/g)) {
        let last = 0
        for (const choice of srcset.split(', ')) {
          const [, src, width] = choice.match(/^(\/media\/[a-f0-9]+\.avif) (\d+)w$/)
          assert.ok(+width > last, choice)
          last = +width
          if (checked.has(src)) continue
          checked.add(src)
          const metadata = await sharp(file(src)).metadata()
          assert.equal(metadata.width, +width)
        }
      }
      for (const [, preload] of html.matchAll(/rel="preload" href="(\/media\/[^"]+\.woff2)"/g)) {
        assert.ok(html.includes('url(' + preload + ')'))
        assert.ok(file(preload).length < 35 * 1024)
      }
    }
  }
  assert.ok(checked.size > 0)
  writeFileSync(join(output, 'assets/happy.webp'), '')
  await assert.rejects(prepareAssets(output, ['<img src="assets/happy.webp">']), /Empty asset: assets\/happy.webp/)
})
