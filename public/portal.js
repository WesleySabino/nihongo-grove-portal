const { t } = window.NihongoLanguage
document.querySelector('.language').hidden = false
document.querySelector('[data-analytics-settings]').hidden = false
const catalog = [...document.querySelectorAll('[data-catalog]')].map(node => [node, node.textContent])
function translateCatalog() {
  for (const [node, fallback] of catalog) node.textContent = node.dataset[document.documentElement.lang] || fallback
  for (const link of document.querySelectorAll('a.game')) {
    link.setAttribute('aria-label', t('Play {0}', link.querySelector('h3').textContent))
  }
}
translateCatalog()
window.addEventListener('nihongo-language-change', translateCatalog)

const about = document.querySelector('.about')
const aboutDialog = document.querySelector('#about')
const watch = document.querySelector('#watch')
if (aboutDialog.showModal) {
  about.hidden = false
  about.addEventListener('click', () => aboutDialog.showModal())
}
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.addEventListener('click', event => {
    if (event.target === dialog) {
      const { top, bottom, left, right } = dialog.getBoundingClientRect()
      if (event.clientX < left || event.clientX > right ||
          event.clientY < top || event.clientY > bottom) dialog.close()
    }
  })
}

const music = document.querySelector('#music')
const audio = document.querySelector('audio')
const feedback = document.querySelector('#feedback')
let requested = false
if (audio.canPlayType('audio/mpeg')) {
  music.hidden = false
  const update = () => {
    music.setAttribute('aria-pressed', String(!audio.paused))
    music.title = t(audio.paused ? 'Play background music' : 'Pause background music')
  }
  const play = async () => {
    try {
      await audio.play()
    } catch (error) {
      if (error.name === 'AbortError') return
      requested = false
      feedback.textContent = t('Music unavailable. Try playing it again.')
      update()
    }
  }
  window.addEventListener('nihongo-language-change', () => {
    if (feedback.textContent) feedback.textContent = t('Music unavailable. Try playing it again.')
    update()
  })
  audio.addEventListener('play', update)
  audio.addEventListener('pause', update)
  music.addEventListener('click', () => {
    feedback.textContent = ''
    requested = !requested
    if (requested) play()
    else audio.pause()
  })
  const syncMusic = () => {
    if (document.hidden || watch?.open) audio.pause()
    else if (requested) play()
  }
  document.addEventListener('visibilitychange', syncMusic)
  watch?.addEventListener('close', syncMusic)
}

if (watch) {
  const filters = document.querySelector('.filters')
  const empty = document.querySelector('.empty')
  const cards = [...document.querySelectorAll('[data-video]')]
  let visible = cards
  let current = 0

  function filter(format) {
    for (const button of filters.children) {
      button.setAttribute('aria-pressed', String(button.dataset.filter === format))
    }
    for (const shelf of document.querySelectorAll('[data-shelf]')) {
      shelf.hidden = format !== 'all' && shelf.dataset.shelf !== format
    }
    visible = cards.filter(card => format === 'all' || card.dataset.format === format)
    empty.hidden = visible.length > 0
  }
  filters.hidden = false
  filters.querySelector('[data-filter=lesson]').hidden = !cards.some(card => card.dataset.format === 'lesson')
  for (const button of filters.children) {
    button.addEventListener('click', () => filter(button.dataset.filter))
  }
  empty.querySelector('button').addEventListener('click', () => {
    filter('lesson')
    filters.querySelector('[aria-pressed=true]').focus()
  })

  const player = watch.querySelector('.player')
  const controls = watch.querySelectorAll('[data-step]')
  function playVideo(index) {
    current = index
    const card = visible[index]
    const title = card.querySelector('h3').textContent
    watch.classList.toggle('portrait', card.dataset.format === 'short')
    watch.querySelector('h2').textContent = title
    watch.querySelector('a').href = card.href
    controls.forEach(button => {
      const next = current + Number(button.dataset.step)
      button.hidden = visible.length === 1
      button.disabled = next < 0 || next >= visible.length
    })
    const frame = document.createElement('iframe')
    frame.title = title
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'
    frame.allowFullscreen = true
    frame.referrerPolicy = 'strict-origin-when-cross-origin'
    frame.src = `https://www.youtube-nocookie.com/embed/${card.dataset.video}?autoplay=1&playsinline=1&rel=0&hl=${document.documentElement.lang}`
    audio.pause()
    player.replaceChildren(frame)
    if (!watch.open) watch.showModal()
  }
  if (watch.showModal) {
    for (const card of cards) {
      card.setAttribute('aria-haspopup', 'dialog')
      card.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        playVideo(visible.indexOf(card))
      })
    }
    for (const button of controls) {
      button.addEventListener('click', () => playVideo(current + Number(button.dataset.step)))
    }
    watch.addEventListener('close', () => player.replaceChildren())
    window.addEventListener('pagehide', () => watch.close())
  }
}
