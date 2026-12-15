import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('the packaged site has independent, byte-identical recovery paths and rejects empty files', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'grove-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  for (const path of ['build.mjs', 'assets.mjs', 'channel.mjs', 'catalog.json', 'layout.html', 'index.html', 'videos.html', 'public']) {
    cpSync(path, join(cwd, path), { recursive: true })
  }
  const build = () => execFileSync(process.execPath, ['build.mjs'], { cwd, stdio: 'pipe' })
  build()
  const file = path => readFileSync(join(cwd, 'dist', path))
  for (const path of ['index.html', 'videos.html', 'privacy.html']) {
    const html = file(path).toString()
    assert.ok(!html.includes('<script defer src='))
    assert.ok(!html.includes('rel="stylesheet"'))
    assert.ok(html.includes(file('assets/nihongo-language.js').toString()), path)
    assert.ok(html.includes(file('assets/nihongo-language.css').toString()), path)
    if (path === 'privacy.html') continue
    assert.ok(html.indexOf("addEventListener('error'") < html.indexOf('<img '))
    assert.match(html, /url\(data:image\/webp;base64,/)
    const images = html.match(/<(?:img|source media=)[^>]*>/g)
    for (const tag of images) {
      const [, primary, backup] = tag.match(/src(?:set)?="(media\/[^"]+)" data-backup="(assets\/[^"]+)"/)
      assert.ok(file(primary).length)
      assert.deepEqual(file(primary), file(backup))
    }
  }
  writeFileSync(join(cwd, 'public/assets/happy.webp'), '')
  assert.throws(build, /Empty asset: assets\/happy.webp/)
})
