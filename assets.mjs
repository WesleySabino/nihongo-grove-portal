import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import sharp from 'sharp'

// Widths are CSS pixels. The browser chooses the closest encoded size for its DPR.
const card = '(max-width: 740px) min(90vw, 512px), min(29vw, 358px)'
const landscape = '(max-width: 740px) min(90vw, 512px), (max-width: 840px) 45vw, min(29vw, 364px)'
const profiles = {
  hero: [[672, 912, 1152, 1320, 1680, 2172], '(max-width: 740px) 159vw, min(96vw, 1792px)'],
  banner: [[672, 912, 1152, 1296], '(max-width: 740px) 159vw, min(82vw, 1296px)'],
  cover: [[384, 672, 960, 1140], card],
  happy: [[112, 200, 300], '(max-width: 740px) min(24vw, 139px), min(8vw, 98px)'],
  parasol: [[160, 288, 420], '(max-width: 740px) min(35vw, 200px), min(12vw, 142px)'],
  icon: [[104, 176, 300], '(max-width: 740px) min(23vw, 134px), min(11vw, 136px)'],
  featured: [[416, 672, 912, 1280], '(max-width: 740px) min(90vw, 512px), (max-width: 840px) 624px, min(48vw, 616px)'],
  video: [[384, 672, 960], landscape],
  short: [[224, 360, 512], '(max-width: 740px) min(44vw, 250px), (max-width: 840px) 29vw, min(21vw, 210px)']
}

const imageTag = /<img [^>]*?src="(assets\/[^"]+)"[^>]*>/g
const profileOf = tag => tag.match(/data-size="(\w+)"/)?.[1]
const hash = bytes => createHash('sha256').update(bytes).digest('hex').slice(0, 16)

// Reuse variants across language editions, local builds and scheduled channel syncs.
async function variant(path, source, width, quality) {
  const options = { quality, effort: 4 }
  const key = hash(JSON.stringify([source, width, options, sharp.versions]))
  const cache = `.channel/variants/${key}.avif`
  if (existsSync(cache)) {
    const cached = readFileSync(cache)
    if (cached.length) return cached
  }
  const bytes = await sharp(path).resize(width).avif(options).toBuffer()
  writeFileSync(cache, bytes)
  return bytes
}

export async function prepareAssets(output, pages) {
  mkdirSync(join(output, 'media'), { recursive: true })
  mkdirSync('.channel/variants', { recursive: true })
  function read(path) {
    const bytes = readFileSync(join(output, path))
    if (!bytes.length) throw new Error(`Empty asset: ${path}`)
    return bytes
  }

  // Pages has served cached 200 responses with no body, even with a new query string.
  // Keep a second, independent URL for the original of each image and font.
  function versioned(path) {
    const file = `media/${hash(read(path))}${extname(path)}`
    copyFileSync(join(output, path), join(output, file))
    return file
  }

  const images = new Map()
  const jobs = []
  for (const page of pages) {
    for (const [tag, path] of page.matchAll(imageTag)) {
      const profile = profileOf(tag)
      const key = path + ':' + profile
      if (images.has(key)) continue
      const image = { src: versioned(path) }
      images.set(key, image)
      if (!profile) continue
      if (!Object.hasOwn(profiles, profile)) throw new Error('Unknown image size: ' + profile)
      const [widths, sizes] = profiles[profile]
      const input = join(output, path)
      const { width, height } = await sharp(input).metadata()
      const targets = [...new Set(widths.map(w => Math.min(width, w)))]
      Object.assign(image, { width, height, sizes, sources: [] })
      for (const [index, w] of targets.entries()) {
        jobs.push(async () => {
          const quality = ['hero', 'banner', 'icon', 'parasol', 'happy'].includes(profile) && w <= 672 ? 56 : 49
          const bytes = await variant(input, image.src, w, quality)
          const file = `media/${hash(bytes)}.avif`
          writeFileSync(join(output, file), bytes)
          image.sources[index] = `${file} ${w}w`
        })
      }
    }
  }
  // Bound the peak memory even for a channel with hundreds of high-resolution posters.
  for (let i = 0; i < jobs.length; i += 3) await Promise.all(jobs.slice(i, i + 3).map(run => run()))

  function stylesheet(path, root) {
    return read(path).toString()
      .replace('url(assets/drop.webp)', () => `url(data:image/webp;base64,${read('assets/drop.webp').toString('base64')})`)
      .replace('url(assets/fonts/zen.woff2)', () => `url(data:font/woff2;base64,${read('assets/fonts/zen.woff2').toString('base64')})`)
      .replace(/url\((assets\/fonts\/[\w-]+\.woff2)\) format\('woff2'\)/g,
        (_, file) => `url(${root}${versioned(file)}) format('woff2'), url(${root}${file}) format('woff2')`)
  }

  // Ship the small UI scripts and styles with each document so even the recovery
  // code works when an independent CSS or JS response arrives empty.
  return function bundle(html) {
    const scripts = []
    const root = '/'
    let preload = ''
    return html
      // The tab icon and visible logo should share one cached response.
      .replace(/<link rel="(preload|icon)" href="(assets\/[^"]+)"/g,
        (_, rel, file) => `<link rel="${rel}" href="${root}${versioned(file)}"`)
      .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, path) => `<style>${stylesheet(path, root)}</style>`)
      .replace(/<script src="images.js"><\/script>/, () => `<script>${read('images.js')}</script>`)
      .replace(/<script defer="" src="([^"]+)"([^>]*)><\/script>/g, (_, path, attributes) => {
        scripts.push(`<script${attributes}>\n${read(path)}\n</script>`)
        return ''
      })
      .replace(imageTag, (tag, path) => {
        const image = images.get(path + ':' + profileOf(tag))
        const img = tag.replace(`src="${path}"`, `src="${root}${image.src}" data-backup="${root}${path}"`)
        if (!image.sources) return img
        const fallback = img.replace(/data-size="\w+"/, `width="${image.width}" height="${image.height}"`)
        const srcset = image.sources.map(src => root + src).join(', ')
        if (tag.includes('fetchpriority="high"') && !preload) {
          preload = `<link rel="preload" as="image" type="image/avif" imagesrcset="${srcset}" imagesizes="${image.sizes}" fetchpriority="high">`
        }
        return `<picture><source type="image/avif" srcset="${srcset}" sizes="${image.sizes}">${fallback}</picture>`
      })
      .replace('<!-- image preload -->', () => preload)
      .replace('</body>', () => scripts.join('\n') + '\n</body>')
  }
}
