// The yard builds once when enough of it is visible. Scrolling away or
// coming back never changes an edit or the position of the camera.
export function setupEntrance(frame) {
  const section = frame.closest('.yard')
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const entrance = {
    visible: false,
    finished: false,
    finish() {
      entrance.finished = true
      section.classList.remove('building')
      observer.disconnect()
    },
  }
  frame.entrance = entrance
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (entry.intersectionRatio >= 0.38) {
        entrance.visible = true
        observer.disconnect()
      }
    },
    { threshold: [0.38] },
  )
  function skipIfReduced() {
    if (motion.matches) entrance.finish()
  }
  observer.observe(frame)
  skipIfReduced()
  motion.addEventListener('change', skipIfReduced)
  return () => {
    observer.disconnect()
    motion.removeEventListener('change', skipIfReduced)
  }
}
