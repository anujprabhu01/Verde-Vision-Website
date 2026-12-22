import { createRoot } from 'react-dom/client'
import { SitePlanBuilder } from '@/app/dashboard/projects/[id]/site-plan/builder'
import { finishPlan } from '@/lib/site-plan/plan'
const storage = 'vv.scene.v1'
const el = (id) => document.getElementById(id)
const starter = {
  provider: 'trace',
  lookupAddress: '',
  startedFrom: 'plan',
  frame: { cx: 0, cz: 0, halfWidth: 28, halfHeight: 28 },
  underlay: { kind: 'satellite', opacity: 0, designOpacity: 0 },
  boundary: [
    [-16, -21],
    [16, -21],
    [16, 21],
    [-16, 21],
  ],
  features: [],
}
const draft = JSON.parse(localStorage.getItem(storage) || 'null') || starter
const saved = storage + '.camera'
let angle = JSON.parse(localStorage.getItem(saved) || 'null')
function remember(camera) {
  angle = Object.fromEntries(
    ['az', 'el', 'dist', 'fov', 'zoom', 'panX', 'panZ'].map((key) => {
      if (!Number.isFinite(camera[key])) throw Error('Invalid view')
      return [key, camera[key]]
    }),
  )
  localStorage.setItem(saved, JSON.stringify(angle))
}
el('restore').onclick = () => window.restoreAngle(angle)
let currentPlan = draft
window.saveDemo = (plan, view) => {
  el('restore').hidden = !angle || view !== '3d'
  el('preview').disabled = el('download').disabled = view !== '3d'
  el('hint').textContent = view === '3d' ? 'Frame the final view' : 'Draw the house, then open Design → 3D'
  if (!plan) return
  currentPlan = clean(plan)
  try {
    localStorage.setItem(storage, JSON.stringify(currentPlan))
  } catch {
    el('hint').textContent = 'Browser storage full'
  }
}
function clean({
  boundary,
  features,
  plants,
  pools,
  surfaces,
  houseLooks,
  boundarySmooth,
  boundaryLocked,
  mainHouseId,
  frame,
}) {
  return {
    ...starter,
    boundary,
    features,
    plants,
    pools,
    surfaces,
    houseLooks,
    boundarySmooth,
    boundaryLocked,
    mainHouseId,
    frame,
  }
}
function capture() {
  const { project, camera, look } = window.sceneNow()
  if (!camera?.dist || !project || camera.planT > 0.01)
    return alert('Wait for the 3D view to finish opening.')
  return { version: 1, plan: currentPlan, project, camera, look }
}
el('preview').onclick = () => {
  const scene = capture()
  if (!scene) return
  const origin = 'http://127.0.0.1:8048'
  const target = window.open(origin + '/?demo=local#in-action', '_blank')
  function deliver(e) {
    if (e.origin === origin && e.source === target && e.data === 'readyForYard') {
      target.postMessage(scene, origin)
      window.removeEventListener('message', deliver)
    }
  }
  window.addEventListener('message', deliver)
  setTimeout(() => window.removeEventListener('message', deliver), 30000)
}
el('download').onclick = () => {
  const scene = capture()
  if (!scene) return
  remember(scene.camera)
  el('restore').hidden = false
  const a = document.createElement('a')
  a.download = 'verde-website-yard.json'
  a.href = URL.createObjectURL(new Blob([JSON.stringify(scene)], { type: 'application/json' }))
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  el('hint').textContent = 'Website scene exported'
}
el('load').onchange = async (e) => {
  try {
    const scene = JSON.parse(await e.target.files[0].text())
    if (scene.version !== 1 || !scene.plan?.features || !scene.camera?.dist) throw Error()
    const plan = clean(scene.plan)
    finishPlan(plan)
    if (confirm('Replace the current local draft with this scene?')) {
      remember(scene.camera)
      localStorage.setItem(storage, JSON.stringify(plan))
      location.reload()
    }
  } catch {
    alert('Choose a Verde website scene JSON file.')
  }
}
createRoot(el('app')).render(
  <SitePlanBuilder
    projectId="fixture"
    projectName="Website yard"
    initial={finishPlan(draft)}
    readOnly={null}
    designReadOnly={null}
    walked={null}
    prices={{}}
    userId="fixture"
    planImageUrl={null}
    fixture
  />,
)
