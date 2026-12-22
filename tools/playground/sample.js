import { PLANTS } from '@/lib/design-edit'
import { contains } from '@/lib/pool/geom'
import { placed } from '@/lib/pool/shapes'
import { uploadFields } from '@/lib/pool/build'

const id = () => crypto.randomUUID()
export const catalog = Object.fromEntries(PLANTS.map((p) => [p.sizes[0].modelName, p]))
export function item(model, x, z, degrees = 0, index = model === 'AZBoulder1' ? 2 : 1) {
  const sizes = catalog[model].sizes
  const { modelName, size, heightMultiplier: s } = sizes[Math.min(index, sizes.length - 1)]
  const a = (degrees * Math.PI) / 360
  return {
    id: id(),
    plantModelName: modelName,
    containerType: size,
    positionX: x,
    positionY: 0,
    positionZ: z,
    rotationX: 0,
    rotationY: Math.sin(a),
    rotationZ: 0,
    rotationW: Math.cos(a),
    scaleX: s,
    scaleY: s,
    scaleZ: s,
  }
}
// Keep alternative shapes inside the footprint of the authored pool.
import yard from './website-yard.json'
export function pool(shape) {
  const original = yard.project.pools[0]
  if (shape === original.shape) return original
  const xs = original.vertices.map((v) => v.positionX)
  const zs = original.vertices.map((v) => v.positionZ)
  const center = (a) => (Math.min(...a) + Math.max(...a)) / 2
  const span = (a) => Math.max(...a) - Math.min(...a)
  const recipe = placed(shape, [center(xs), center(zs)], 0, 0, [span(xs), span(zs)])
  recipe.finish = original.finish
  delete recipe.reached
  return { ...recipe, ...uploadFields(recipe) }
}

export function allowed(project, x, z) {
  const ring = (vertices) => vertices.map((v) => [v.positionX, v.positionZ])
  const inside = project.boundaryPoints?.length >= 3 ? contains(ring(project.boundaryPoints), [x, z]) : true
  const house = (project.featurePolygons || []).some(
    (f) => f.featureType === 'House' && contains(ring(f.vertices), [x, z]),
  )
  return inside && !house && !project.pools.some((p) => p.sheet?.stone && contains(p.sheet.stone, [x, z]))
}
