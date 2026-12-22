// Pick once so rotation keeps the same graphics resources.
export const mobileYard = matchMedia('(max-width: 900px), (pointer: coarse)').matches
export function graphicsError(canvas) {
  canvas.dispatchEvent(new Event('yard-unavailable', { bubbles: true }))
}
