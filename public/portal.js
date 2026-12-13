const about = document.querySelector('.about')
const dialog = document.querySelector('dialog')
if (dialog.showModal) {
  about.hidden = false
  about.addEventListener('click', () => dialog.showModal())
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
    music.title = audio.paused ? 'Play background music' : 'Pause background music'
  }
  const play = async () => {
    try {
      await audio.play()
    } catch (error) {
      if (error.name === 'AbortError') return
      requested = false
      feedback.textContent = 'Music unavailable. Try playing it again.'
      update()
    }
  }
  audio.addEventListener('play', update)
  audio.addEventListener('pause', update)
  music.addEventListener('click', () => {
    feedback.textContent = ''
    requested = !requested
    if (requested) play()
    else audio.pause()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) audio.pause()
    else if (requested) play()
  })
}
