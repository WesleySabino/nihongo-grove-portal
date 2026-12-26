// Listen before the parser reaches the first image, including the responsive hero.
document.addEventListener('error', event => {
  const image = event.target
  if (!(image instanceof HTMLImageElement)) return
  const source = image.closest('picture')?.querySelector('source')
  if (source && image.currentSrc.endsWith('.avif')) {
    source.remove() // Retry with the original WebP or JPEG.
  } else if (image.dataset.backup) {
    image.src = image.dataset.backup
    delete image.dataset.backup
  } else {
    image.style.visibility = 'hidden'
  }
}, true)
