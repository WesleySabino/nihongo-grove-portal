// Listen before the parser reaches the first image, including the responsive hero.
document.addEventListener('error', event => {
  const image = event.target
  if (!(image instanceof HTMLImageElement)) return
  const source = image.closest('picture')?.querySelector('source')
  if (source && matchMedia(source.media).matches) {
    if (source.dataset.backup) {
      source.srcset = source.dataset.backup
      delete source.dataset.backup
    } else {
      source.remove() // Try the full-size picture.
    }
  } else if (image.dataset.backup) {
    image.src = image.dataset.backup
    delete image.dataset.backup
  } else {
    image.style.visibility = 'hidden'
  }
}, true)
