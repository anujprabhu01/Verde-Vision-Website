export const windowsDesktop = /^Win/i.test(navigator.platform) ||
  navigator.userAgentData?.platform === 'Windows' ||
  (location.hostname === '127.0.0.1' && new URLSearchParams(location.search).get('review') === 'windows')

// Keep the final frame over the canvas until the lit yard has been drawn.
// The video is a sibling of the canvases, under their shared edge gradients.
export function setupEntrance(frame, videoOnly = false, onComplete) {
  const section = frame.closest('.yard')
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const skip = motion.matches || window.websiteScene || navigator.connection?.saveData || section.dataset.introSeen
  section.dataset.introSeen = 'true'
  const clip = skip ? null : document.createElement('video')
  const events = new AbortController()
  const options = { signal: events.signal }
  let visible = false
  let complete = !clip
  let ready = false
  let timeout, removal, loadingFrame

  function release() {
    if (!clip) return
    clip.remove()
    clip.removeAttribute('src')
    clip.load()
  }
  function reveal() {
    if (!ready || !complete) return
    cancelAnimationFrame(loadingFrame)
    observer.disconnect()
    events.abort()
    clearTimeout(timeout)
    section.classList.remove('building')
    if (clip) {
      clip.pause()
      clip.classList.add('departing')
      removal = setTimeout(release, 520)
    }
  }
  frame.viewerReady = () => {
    ready = true
    delete frame.viewerReady
    reveal()
  }
  function finish() {
    if (complete) return
    complete = true
    clip.pause()
    onComplete?.()
    clearTimeout(timeout)
    reveal()
  }
  function watchdog() {
    clearTimeout(timeout)
    if (visible && !document.hidden && !complete) timeout = setTimeout(finish, 4500)
  }
  function playWhenVisible() {
    if (complete) return
    watchdog()
    if (!visible || document.hidden) clip.pause()
    else clip.play().catch(() => {
      if (visible && !document.hidden && clip.paused) finish()
    })
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= 0.38
    playWhenVisible()
  }, { threshold: 0.38 })
  if (clip) {
    clip.className = 'yard-intro'
    clip.setAttribute('aria-hidden', 'true')
    clip.muted = true
    clip.playsInline = true
    clip.preload = 'auto'
    clip.poster = '/assets/capabilities/yard-intro.webp?v=2'
    clip.addEventListener('ended', finish, options)
    clip.addEventListener('error', finish, options)
    clip.addEventListener('timeupdate', watchdog, options)
    document.addEventListener('visibilitychange', playWhenVisible, options)
    motion.addEventListener('change', finish, options)
    clip.src = videoOnly
      ? '/assets/capabilities/yard-intro-cpu.mp4'
      : windowsDesktop
        ? '/assets/capabilities/yard-intro-win.mp4'
        : '/assets/capabilities/yard-intro.mp4?v=2'
    frame.append(clip)
    // Deep links can position the yard beneath the opening cover.
    const cover = document.getElementById('loader')
    function observeAfterCover() {
      if (cover?.isConnected) loadingFrame = requestAnimationFrame(observeAfterCover)
      else observer.observe(frame)
    }
    observeAfterCover()
  } else {
    onComplete?.()
  }
  return () => {
    events.abort()
    cancelAnimationFrame(loadingFrame)
    observer.disconnect()
    delete frame.viewerReady
    clearTimeout(timeout)
    clearTimeout(removal)
    release()
  }
}

// Avoid starting the scene at all on software rasterizers. Probe once, on
// desktop only, then release the temporary context before mounting React.
export function needsVideoOnly() {
  const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' })
  if (!gl) return true
  try {
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const gpu = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
    return !gl.getExtension('EXT_color_buffer_float') || /swiftshader|llvmpipe|software|basic render|microsoft warp/i.test(gpu)
  } finally {
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}

export function showRecordedYard(container) {
  const frame = document.createElement('div')
  frame.className = 'yard-view'
  const still = new Image()
  still.alt = 'Completed backyard design with a pool, seating and desert plants.'
  still.className = 'yard-intro yard-finished'
  still.src = '/assets/capabilities/yard-finished.webp'
  frame.append(still)
  container.replaceChildren(frame)
  setupEntrance(frame, true)
  // Keep the video's last frame visible until its full-detail still is decoded.
  still.decode().then(() => frame.viewerReady(), () => {
    if (!frame.querySelector('video')) still.src = '/assets/capabilities/dashboard-yard.webp'
  })
}
