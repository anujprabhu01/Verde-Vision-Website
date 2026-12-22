import { windowsDesktop, setupEntrance, needsVideoOnly, showRecordedYard } from './entrance'
import { useState, useRef, useLayoutEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { LivingBlueprint } from '@/lib/viewer/LivingBlueprint'
import { allowed, catalog, pool, item } from './sample'

import websiteYard from './website-yard.json'

const demo = window.websiteScene
const scene = demo || websiteYard
const sample = scene.project
const shapes = {
  rectangle: ['Rectangle', 'M3 7H29V23H3Z'],
  oval: ['Oval', 'M3 15a13 8 0 1 0 26 0a13 8 0 1 0 -26 0'],
  kidney: ['Kidney', 'M4 12C10 3 28 4 29 15Q28 29 17 21C10 17 9 27 4 22Q0 18 4 12Z'],
  ell: ['L-shaped', 'M3 6H13V13H29V24H3Z'],
  freeform: ['Freeform', 'M3 13Q5 1 16 8C29 4 34 20 25 22Q21 24 16 21C8 27 0 22 3 13'],
}
const finishes = {
  Travertine: 'travertine',
  'Paving Stones 081': 'paver',
  'Sierra Blend Cobble': 'sierra',
  Flagstone: 'flagstone',
  Concrete: 'concrete',
  'Decomposed Granite': 'dg',
  'Artificial Turf': 'turf',
}
const tools = {
  Plants: [
    'MexicanFencePost',
    'FernLeafLavender',
    'AgaveAmericana',
    'AZBoulder1',
    'YellowBells',
    'AgaveTruncata',
    'GoldenBarrel',
  ],
  Pools: Object.keys(shapes),
  Hardscapes: Object.keys(finishes),
  Furniture: [
    'VVSofaAcaciaCushioned',
    'VVChairTeakAdirondack',
    'VVFirepitConcreteRound',
    'VVLoungerAluminumSling',
    'VVPergolaAluminumLouvered',
    'VVBenchTeak3seat',
    'VVTableAcaciaDining',
  ],
  Lighting: ['NightPathlight', 'NightUplight', 'NightFloodlight'],
}
const icons = {
  Undo: 'M8 5 3 10l5 5M3 10h11a5 5 0 0 1 0 10h-3',
  Redo: 'M16 5l5 5-5 5M21 10H10a5 5 0 0 0 0 10h3',
  Reset: 'M3 4v6h6M3 10a9 9 0 1 1 1 7',
  Remove: 'M3 6h18M6 6l1 15h10l1-15M10 3h4M10 10v7m4-7v7',
  Cancel: 'M5 5l14 14M5 19 19 5',
  'Zoom in': 'M5 12h14M12 5v14',
  'Zoom out': 'M5 12h14',
}
function Button({ name, children, ...props }) {
  return (
    <button aria-label={name} title={name} {...props}>
      {icons[name] && (
        <svg
          width="21"
          height="21"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d={icons[name]} />
        </svg>
      )}
      {children}
    </button>
  )
}
function Yard() {
  const [stack, setStack] = useState([sample]),
    [pos, setPos] = useState(0)
  const [tab, setTab] = useState('Plants'),
    [tool, pick] = useState(null),
    [selected, select] = useState(null)
  const [version, reset] = useState(0)
  const [inviting, invite] = useState(true)
  const frame = useRef()
  // Keep shader compilation and scene uploads out of Windows video playback.
  const [mountViewer, setMountViewer] = useState(!windowsDesktop || !!demo)
  useLayoutEffect(() => setupEntrance(frame.current, false, () => setMountViewer(true)), [])
  const project = stack[pos]
  const [warning, warn] = useState('')
  function clear() {
    invite(false)
    warn('')
    pick(null)
    select(null)
  }
  function save(change) {
    const next = [...stack.slice(0, pos + 1), { ...project, ...change }].slice(-41)
    setStack(next)
    setPos(next.length - 1)
    clear()
  }
  function choose(key) {
    clear()
    if (shapes[key]) {
      const pools = [pool(key)]
      if (project.placements.some((p) => !allowed({ pools }, p.positionX, p.positionZ)))
        return warn('Move objects away from the pool before changing its shape')
      save({ pools })
    } else if (finishes[key])
      save({
        hardscapeAreas: [{ ...project.hardscapeAreas[0], style: key }, ...project.hardscapeAreas.slice(1)],
      })
    else pick(key === tool ? null : key)
  }
  function startOver() {
    clear()
    setStack([sample])
    setPos(0)
    setTab('Plants')
    invite(true)
    reset(version + 1)
  }
  const placing = tool && item(tool, 0, 0)
  const designer = {
    placing: placing ? { model: placing.plantModelName, scale: placing.scaleX } : null,
    onPlace(x, z) {
      if (!allowed(project, x, z)) return warn('Choose a spot in the yard outside the pool and house')
      if (placing) save({ placements: [...project.placements, item(tool, x, z)] })
    },
    onMove(moves) {
      if (moves.some((m) => !allowed(project, m.x, m.z)))
        return warn('Move within the yard, outside the pool and house')
      save({
        placements: project.placements.map((p) => {
          const move = moves.find((m) => m.id === p.id)
          return move ? { ...p, positionX: move.x, positionZ: move.z } : p
        }),
      })
    },
  }
  const hint = selected ? 'Drag to move' : tool ? 'Choose a spot in the yard' : ''
  return (
    <div
      className="yard-ui"
      onKeyDown={(e) => {
        if (e.key === 'Escape') clear()
      }}
    >
      <div ref={frame} className="yard-view">
        {mountViewer && <LivingBlueprint
          key={version}
          renderer="webgl"
          project={project}
          projectName={project.projectName}
          showPrices={false}
          embed
          interactive
          editing
          look={scene.look}
          shift={[0, 22]}
          selectedId={selected}
          onSelectInstance={(id) => {
            warn('')
            if (id) invite(false)
            select(id)
          }}
          designer={designer}
        />}
        <span
          className="plant-target"
          hidden={!!demo || tool !== 'AgaveAmericana' || pos !== 0}
          aria-hidden="true"
        >
          +
        </span>
      </div>
      <div className="yard-guide" role="img" aria-label="Drag to rotate the yard 360 degrees">
        <svg width="50" height="50" viewBox="0 0 52 52" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 19.5 A22 22 0 0 1 47 19.5 l-7 -3.5 M47 19.5 l2 -7.5" />
            <path d="M47 32.5 A22 22 0 0 1 5 32.5 l7 3.5 M5 32.5 l-2 7.5" />
          </g>
          <text x="26" y="31" textAnchor="middle" fill="currentColor" fontSize="14" fontWeight="600">360°</text>
        </svg>
      </div>
      <span className="yard-feedback" role="status">{warning || hint}</span>
      <div className="yard-settings glass">
        {selected && (
          <Button
            name="Remove"
            onClick={() => save({ placements: project.placements.filter((p) => p.id !== selected) })}
          />
        )}
        {(selected || tool) && <Button name="Cancel" onClick={clear} />}

        <Button name="Reset" onClick={startOver}>
          <span>Reset</span>
        </Button>
      </div>
      <div className="yard-zoom glass">
        {[1, -1].map((dir) => (
          <Button
            key={dir}
            name={dir > 0 ? 'Zoom in' : 'Zoom out'}
            onClick={() => {
              const cv = frame.current.querySelector('canvas:last-of-type'),
                r = cv.getBoundingClientRect()
              cv.dispatchEvent(
                new WheelEvent('wheel', {
                  ctrlKey: true,
                  deltaY: -dir * 110,
                  clientX: r.x + r.width / 2,
                  clientY: r.y + r.height / 2,
                }),
              )
            }}
          />
        ))}
      </div>
      <div className="yard-dock glass">
        <div className="yard-tabs">
          {Object.keys(tools)
            .filter((t) => !demo || (t !== 'Pools' && (t !== 'Hardscapes' || project.hardscapeAreas.length)))
            .map((t) => (
              <button
                key={t}
                aria-pressed={tab === t}
                onClick={() => {
                  clear()
                  setTab(t)
                }}
              >
                {t}
              </button>
            ))}
        </div>
        <div className="yard-items">
          <Button
            name="Undo"
            disabled={!pos}
            onClick={() => {
              clear()
              setPos(pos - 1)
            }}
          />
          <Button
            name="Redo"
            disabled={pos === stack.length - 1}
            onClick={() => {
              clear()
              setPos(pos + 1)
            }}
          />
          <div className="yard-options" key={tab}>
            {tools[tab].map((k) => {
              const label = k === 'AZBoulder1' ? 'Large boulder' : catalog[k]?.name || shapes[k]?.[0] || k
              return (
                <Button
                  key={k}
                  name={label}
                  className={inviting && k === 'AgaveAmericana' ? 'plant-cue' : undefined}
                  aria-pressed={
                    k === tool || k === project.pools[0]?.shape || k === project.hardscapeAreas[0]?.style
                  }
                  onClick={() => choose(k)}
                >
                  {shapes[k] ? (
                    <svg viewBox="0 0 32 30">
                      <path fill="#4b949a" stroke="#346b71" d={shapes[k][1]} />
                    </svg>
                  ) : (
                    <img
                      alt=""
                      src={
                        '/playground-dist/' +
                        (catalog[k] ? 'plants/' + catalog[k].thumbnail : 'materials/yard_' + finishes[k]) +
                        '.webp'
                      }
                    />
                  )}
                </Button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
const container = document.querySelector('#yard-root')
if (!demo && needsVideoOnly()) {
  showRecordedYard(container)
} else {
  const root = createRoot(container)
  function start() {
    container.closest('.yard').classList.add('building')
    root.render(<Yard />)
  }
  container.addEventListener('yard-unavailable', () => {
    root.render(
      <div className="yard-error" role="status">
        <span>The 3D yard couldn’t start on this device.</span>
        <button type="button" onClick={start}>Try again</button>
      </div>,
    )
  })
  start()
}
