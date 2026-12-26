// Run with npm run lighthouse after building. Keep Lighthouse out of the Pages build.
import { execFile } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { promisify } from 'node:util'
import { gzipSync } from 'node:zlib'

const live = process.argv.includes('--live')
const directory = resolve('dist')
const sitemap = readFileSync(join(directory, 'sitemap.xml'), 'utf8')
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => new URL(match[1]))
if (!urls.length || urls.some(url => url.origin !== 'https://nihongogrove.top')) {
  throw new Error('Expected Nihongo Grove URLs in the built sitemap')
}

const types = {
  '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.avif': 'image/avif', '.woff2': 'font/woff2',
  '.css': 'text/css', '.js': 'text/javascript', '.txt': 'text/plain',
  '.xml': 'application/xml', '.json': 'application/json'
}

// Match the production host's gzip encoding and ten-minute cache lifetime.
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost/')
  const file = join(directory, url.pathname, url.pathname.endsWith('/') ? 'index.html' : '')
  if (!file.startsWith(directory + sep)) return res.writeHead(403).end()
  try {
    let body = readFileSync(file)
    const type = types[extname(file)] || 'application/octet-stream'
    if (/text|svg|json|xml/.test(type) && req.headers['accept-encoding']?.includes('gzip')) {
      body = gzipSync(body)
      res.setHeader('Content-Encoding', 'gzip')
    }
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': body.length, 'Cache-Control': 'max-age=600' })
    res.end(body)
  } catch {
    res.writeHead(404).end()
  }
})

const run = promisify(execFile)
const results = []
const categories = ['performance', 'accessibility', 'best-practices', 'seo']
const output = join('.lighthouse', live ? 'live' : 'local')
mkdirSync(output, { recursive: true })
if (!live) await new Promise(done => server.listen(0, '127.0.0.1', done))
let version
const started = new Date().toISOString()
try {
  for (const device of ['mobile', 'desktop']) {
    for (const { pathname: path, href } of urls) {
      const name = device + '-' + path.replace(/\/$/, '/home').slice(1).replace(/\.html$/, '').replaceAll('/', '-')
      const prefix = join(output, name)
      const url = live ? href : 'http://127.0.0.1:' + server.address().port + path
      console.log('Auditing', device, url)
      await run('lighthouse', [url, '--quiet', '--output=html', '--output=json', '--output-path=' + prefix,
        '--chrome-flags=--headless=new --disable-dev-shm-usage', ...(device === 'desktop' ? ['--preset=desktop'] : [])])
      const report = JSON.parse(readFileSync(prefix + '.report.json', 'utf8'))
      if (report.runtimeError) throw new Error(report.runtimeError.message)
      version = report.lighthouseVersion
      if (report.finalDisplayedUrl !== url) throw new Error('Unexpected redirect to ' + report.finalDisplayedUrl)
      const scores = Object.fromEntries(categories.map(key => [key, Math.round(report.categories[key].score * 100)]))
      const metric = key => report.audits[key].numericValue
      results.push({
        path, device, ...scores,
        lcpMs: Math.round(metric('largest-contentful-paint')), tbtMs: Math.round(metric('total-blocking-time')),
        cls: +metric('cumulative-layout-shift').toFixed(4), KiB: Math.round(metric('total-byte-weight') / 1024)
      })
      if (Object.values(scores).some(score => score < 100)) process.exitCode = 1
    }
  }
} finally {
  if (!live) server.close()
  console.table(results)
  const summary = { site: live ? 'https://nihongogrove.top' : 'local build', version, started, results }
  writeFileSync(join(output, 'summary.json'), JSON.stringify(summary, null, 2) + '\n')
}
