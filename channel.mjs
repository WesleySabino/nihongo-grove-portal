import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export const channelId = 'UCvQet2QXmtj8JANdPzF9X4w'

export const songPlaylistId = 'PLDejqTv0Fd4s'
export const songPlaylistUrl = `https://www.youtube.com/playlist?list=${songPlaylistId}`

function unavailable(row) {
  return row.live_status === 'is_upcoming' || ['private', 'premium_only', 'subscriber_only', 'needs_auth'].includes(row.availability)
}

// The channel root follows YouTube's paginated Videos, Shorts and Live tabs.
// Use the source tab, since a brief landscape video can still be a full lesson.
export function uploads(rows, editorial = []) {
  const videos = new Map()
  for (const row of rows) {
    const { id, title, duration, playlist_webpage_url: tab } = row
    if (row.playlist_channel_id !== channelId || !/^[\w-]{11}$/.test(id) || !title?.trim()) {
      throw new Error('Unexpected entry in the channel listing')
    }
    if (unavailable(row)) continue
    const short = tab?.endsWith('/shorts') || row.url?.includes('/shorts/')
    if (videos.has(id) && !short) continue
    const copy = editorial.find(item => item.id === id)
    videos.set(id, {
      ...copy, id, title, format: short ? 'short' : 'lesson',
      duration: duration > 0 ? Math.round(duration) : null
    })
  }
  if (!videos.size) throw new Error('YouTube returned no public uploads')
  return [...videos.values()]
}

export function playlistSongs({ id, channel_id, entries }) {
  if (id !== songPlaylistId || channel_id !== channelId || !Array.isArray(entries)) {
    throw new Error('Unexpected songs playlist')
  }
  const songs = new Map()
  for (const row of entries) {
    // YouTube includes placeholders for hidden releases, sometimes with a null title.
    if (!row?.title?.trim() || unavailable(row) || /^\[(Private|Deleted) video\]$/i.test(row.title)) continue
    if (!/^[\w-]{11}$/.test(row.id)) throw new Error('Invalid song ID')
    songs.set(row.id, {
      id: row.id, title: row.title, format: 'song',
      duration: row.duration > 0 ? Math.round(row.duration) : null
    })
  }
  return [...songs.values()]
}

export function mergeSongs(channel, songs) {
  const ids = new Set(songs.map(song => song.id))
  return [...channel.filter(video => !ids.has(video.id)), ...songs]
}

function listing(url, mode) {
  const data = execFileSync('yt-dlp', [
    '--ignore-config', '--flat-playlist', mode, '--skip-download',
    '--abort-on-error', '--no-cache-dir', '--socket-timeout', '20',
    url
  ], { encoding: 'utf8', timeout: 150000, maxBuffer: 64 * 1024 * 1024 })
  return data.trim()
}

async function sync() {
  const { videos: editorial } = JSON.parse(readFileSync('catalog.json', 'utf8'))
  const scheduled = process.env.GITHUB_EVENT_NAME === 'schedule'
  const previous = await fetch('https://nihongogrove.top/videos.json', { signal: AbortSignal.timeout(10000) })
    .then(response => response.ok ? response.json() : null).catch(() => null)
  const fallback = previous?.length ? previous : editorial
  let channel
  try {
    const data = listing(`https://www.youtube.com/channel/${channelId}`, '--dump-json')
    channel = uploads(data.split('\n').map(line => JSON.parse(line)), editorial)
  } catch (error) {
    // A scheduled outage must never replace the live archive with the initial snapshot.
    if (scheduled) throw error
    console.warn('::warning::Channel unavailable. Reusing the last published catalog or the local snapshot.')
    channel = fallback.filter(video => video.format !== 'song')
  }
  let songs
  try {
    songs = playlistSongs(JSON.parse(listing(songPlaylistUrl, '--dump-single-json')))
  } catch (error) {
    if (scheduled) throw error
    console.warn('::warning::Playlist unavailable. Reusing the last known songs.')
    const source = fallback.some(video => video.format === 'song') ? fallback : editorial
    songs = source.filter(video => video.format === 'song')
  }
  const videos = mergeSongs(channel, songs)
  const json = JSON.stringify(videos)
  const publish = !scheduled || json !== JSON.stringify(previous)
  mkdirSync('.channel', { recursive: true })
  writeFileSync('.channel/videos.json', json)
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `publish=${publish}\n`)
  console.log(`Videos: ${videos.length}, Shorts: ${videos.filter(v => v.format === 'short').length}, songs: ${songs.length}`)
}

async function poster({ id, format }) {
  const path = `.channel/posters/${id}.jpg`
  if (existsSync(path)) return
  // YouTube does not provide every thumbnail size for every upload.
  const sizes = format === 'short' ? ['oardefault', 'hqdefault'] : ['maxresdefault', 'hqdefault']
  for (const size of sizes) {
    try {
      const response = await fetch(`https://i.ytimg.com/vi/${id}/${size}.jpg`, { signal: AbortSignal.timeout(12000) })
      if (!response.ok) continue
      const bytes = Buffer.from(await response.arrayBuffer())
      if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9) continue
      writeFileSync(path, bytes)
      return
    } catch (error) {
      console.warn(`Could not fetch ${size} for ${id}: ${error.message}`)
    }
  }
  const local = `public/assets/videos/${id}.jpg`
  if (!existsSync(local)) throw new Error(`Could not fetch a thumbnail for ${id}`)
  writeFileSync(path, readFileSync(local))
}

export async function fetchPosters(videos) {
  mkdirSync('.channel/posters', { recursive: true })
  for (let i = 0; i < videos.length; i += 5) {
    await Promise.all(videos.slice(i, i + 5).map(poster))
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await sync()
