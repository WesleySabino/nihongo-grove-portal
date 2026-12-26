import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { renderLibrary } from '../build.mjs'
import { channelId, uploads, mergeSongs, playlistSongs, songPlaylistId } from '../channel.mjs'

const { videos } = JSON.parse(readFileSync('catalog.json', 'utf8'))
const lesson = videos[0]
const short = { id: 'testShort-1', format: 'short', title: '橋 & 箸 <はし>', duration: 80 }

test('the offline library includes the channel lesson, a local poster and a no-script watch URL', () => {
  const html = renderLibrary(videos)
  assert.ok(html.includes('href="https://www.youtube.com/@NihongoGrove"'))
  assert.ok(html.includes('href="https://www.youtube.com/watch?v=EniWxmikcfU"'))
  assert.ok(html.includes('>7:20</span>'))
  assert.ok(!html.includes('<iframe'))
  for (const { id } of videos) {
    assert.ok(html.includes(`src="assets/videos/${id}.jpg"`))
    assert.equal(readFileSync(`public/assets/videos/${id}.jpg`).readUInt16BE(), 0xffd8)
  }
})

test('video translations apply to exact titles, prefer editorial overrides and mark English fallbacks', () => {
  const translations = JSON.parse(readFileSync('video-titles.json', 'utf8'))
  for (const [index, lang] of ['es', 'pt'].entries()) {
    const html = renderLibrary(videos, lang)
    for (const { title } of videos) {
      const translated = translations[title][index]
      assert.ok(html.includes('>' + translated + '</span>'))
      assert.ok(html.includes('"name":' + JSON.stringify(translated)))
    }
  }
  const custom = { ...lesson, translations: { es: { title: 'Lección de prueba' } } }
  assert.ok(renderLibrary([custom], 'es').includes('>Lección de prueba</span>'))
  const changed = { ...custom, title: 'An updated video' }
  assert.match(renderLibrary([changed], 'pt'), /<span lang="en"[^>]*>An updated video<\/span>/)
  assert.match(renderLibrary([changed], 'es'), /<span lang="es"[^>]*>Lección de prueba<\/span>/)
})

test('Shorts and lessons have separate shelves, including when the channel has only Shorts', () => {
  const older = { ...lesson, id: 'abcde_fghij', duration: 3662 }
  const html = renderLibrary([short, lesson, older])
  assert.equal(html.match(/data-video="/g).length, 3)
  assert.match(html, /data-shelf="short"/)
  assert.ok(html.includes('href="https://www.youtube.com/shorts/testShort-1"'))
  assert.ok(html.includes('<span lang="ja">橋</span> &amp; <span lang="ja">箸</span> &lt;<span lang="ja">はし</span>&gt;'))
  assert.ok(html.includes('>1:20</span>'))
  assert.ok(html.includes('>1:01:02</span>'))
  assert.ok(!renderLibrary([{ ...short, duration: null }]).includes('class="duration"'))
})

test('invalid, duplicate, malformed and empty video entries cannot be published', () => {
  for (const invalid of [{ id: '../bad/path' }, { format: 'custom' }, { title: ' ' }, { duration: -1 }]) {
    assert.throws(() => renderLibrary([{ ...lesson, ...invalid }]))
  }
  assert.throws(() => renderLibrary([]))
  assert.throws(() => renderLibrary([lesson, lesson]))
})

test('full channel sync keeps older uploads, identifies Shorts by tab and preserves translations', () => {
  const entry = {
    playlist_channel_id: channelId,
    playlist_webpage_url: 'https://www.youtube.com/@NihongoGrove/videos',
    id: lesson.id, title: 'Updated title', duration: 25
  }
  const batch = Array.from({ length: 52 }, (_, index) => ({ ...entry, id: String(index).padStart(11, '0') }))
  const clip = { ...entry, id: short.id, duration: null, playlist_webpage_url: 'https://www.youtube.com/@NihongoGrove/shorts' }
  const result = uploads([entry, ...batch, clip, clip,
    { ...entry, id: 'upcoming001', live_status: 'is_upcoming' },
    { ...entry, id: 'hidden00001', availability: 'private' }], videos)
  assert.equal(result.length, 54)
  assert.equal(result[0].format, 'lesson')
  assert.equal(result[0].title, entry.title)
  assert.deepEqual(result[0].translations, lesson.translations)
  assert.equal(result.at(-1).format, 'short')
  assert.equal(result.at(-1).duration, null)
  assert.equal(renderLibrary(result).match(/data-video="/g).length, 54)
  assert.throws(() => uploads([{ ...entry, playlist_channel_id: 'other' }]))
  assert.throws(() => uploads([]))
})

test('the library groups lessons before Songs and Shorts', () => {
  const song = { ...lesson, id: 'testSong-01', format: 'song' }
  const html = renderLibrary([song, lesson, short, { ...lesson, id: 'olderLesson' }])
  const shelves = [...html.matchAll(/<section data-shelf="(\w+)"/g)].map(match => match[1])
  assert.deepEqual(shelves, ['lesson', 'lesson', 'song', 'short'])
})

test('Songs follow playlist order, skip hidden releases and replace duplicate channel cards', () => {
  const playlist = {
    id: songPlaylistId, channel_id: channelId,
    entries: [short, { title: null }, { ...lesson, availability: 'private' },
      { title: '[Deleted video]' }, { ...lesson, live_status: 'is_upcoming' }, lesson, short]
  }
  const songs = playlistSongs(playlist)
  assert.deepEqual(songs.map(song => song.id), [short.id, lesson.id])
  const merged = mergeSongs([lesson, short], songs)
  assert.deepEqual(merged, songs)
  const html = renderLibrary(merged)
  assert.equal(html.match(/data-format="song"/g).length, 2)
  assert.ok(!html.includes('data-shelf="lesson"'))
  assert.match(html, /data-shelf="song"/)
  assert.ok(html.includes(`href="https://www.youtube.com/playlist?list=${songPlaylistId}"`))
  assert.ok(html.includes(`watch?v=${short.id}&amp;list=${songPlaylistId}`))
  assert.throws(() => playlistSongs({ ...playlist, channel_id: 'other' }))
  assert.throws(() => playlistSongs({ ...playlist, id: 'other' }))
  assert.deepEqual(mergeSongs([lesson], []), [lesson])
})
