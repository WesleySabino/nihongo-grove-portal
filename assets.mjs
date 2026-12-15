import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs'
import { extname } from 'node:path'

function read(path) {
  const bytes = readFileSync(`dist/${path}`)
  if (!bytes.length) throw new Error(`Empty asset: ${path}`)
  return bytes
}

// Pages has served cached 200 responses with no body, even with a new query string.
// Use a distinct content-addressed path and keep the original as a recovery URL.
function versioned(path) {
  const hash = createHash('sha256').update(read(path)).digest('hex').slice(0, 16)
  const file = `media/${hash}${extname(path)}`
  copyFileSync(`dist/${path}`, `dist/${file}`)
  return file
}

function stylesheet(path) {
  return read(path).toString()
    .replace('url(assets/drop.webp)', () => `url(data:image/webp;base64,${read('assets/drop.webp').toString('base64')})`)
    .replace(/url\((assets\/fonts\/[\w-]+\.woff2)\) format\('woff2'\)/g,
      (src, file) => `url(${versioned(file)}) format('woff2'), ${src}`)
}

// Ship the small UI scripts and styles with each document so even the recovery
// code works when an independent CSS or JS response arrives empty.
export function bundle(html) {
  mkdirSync('dist/media', { recursive: true })
  const scripts = []
  return html
    .replace(/<link rel="preload" href="(assets\/fonts\/[^"]+)"/g, (_, file) => `<link rel="preload" href="${versioned(file)}"`)
    .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, path) => `<style>${stylesheet(path)}</style>`)
    .replace(/<script src="images.js"><\/script>/, () => `<script>${read('images.js')}</script>`)
    .replace(/<script defer src="([^"]+)"([^>]*)><\/script>/g, (_, path, attributes) => {
      scripts.push(`<script${attributes}>\n${read(path)}\n</script>`)
      return ''
    })
    .replace(/<(img|source) (.*?)\b(src|srcset)="(assets\/[^"]+)"/g, (_, tag, attrs, key, path) =>
      `<${tag} ${attrs}${key}="${versioned(path)}" data-backup="${path}"`)
    .replace('<audio preload="none" loop src="assets/garden.mp3"></audio>', () =>
      `<audio preload="none" loop><source src="${versioned('assets/garden.mp3')}" type="audio/mpeg"><source src="assets/garden.mp3" type="audio/mpeg"></audio>`)
    .replace('</body>', () => scripts.join('\n') + '\n</body>')
}
