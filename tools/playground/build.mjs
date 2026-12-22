import { build } from 'esbuild'
import { readFile, writeFile, cp, mkdir, readdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { homedir } from 'node:os'

const dash = path.resolve(process.env.DASHBOARD_DIR || path.join(homedir(), 'verde-vision-dashboard-terra'))
const out = '../../playground-dist'
await mkdir(out, { recursive: true })

// Adapt the canvas-only embed at bundle time. Fail on upstream changes
// instead of silently breaking scrolling or the view controls.
function adapt(source, a, b) {
  if (!source.includes(a)) throw Error('Dashboard embed changed near ' + a)
  return source.replace(a, b)
}
const embed = {
  name: 'local-dashboard',
  setup(api) {
    api.onResolve({ filter: /^next\/link$/ }, () => ({ path: 'link', namespace: 'unused' }))
    api.onLoad({ filter: /.*/, namespace: 'unused' }, () => ({ contents: 'export default "a"' }))
    api.onLoad(
      { filter: /viewer\/(LivingBlueprint\.tsx|(?:gl|light)\/(?:layer|shaders)\.ts)$/ },
      async ({ path: file }) => {
        let code = await readFile(file, 'utf8')
        const change = (a, b) => {
          code = adapt(code, a, b)
        }
        if (file.endsWith('tsx') || file.endsWith('/light/layer.ts')) {
          code = 'import {mobileYard, graphicsError} from ' + JSON.stringify(path.resolve('profile.js')) + ';\n' + code
        }
        if (file.endsWith('tsx')) {
          code = 'import websiteYard from ' + JSON.stringify(path.resolve('website-yard.json')) + ';\n' + code
          change('dpr = Math.min(devicePixelRatio || 1, 2);',
            'dpr = Math.min(devicePixelRatio || 1, mobileYard ? 1.5 : 2);')
          change('if (!onScreen) {', 'if (!onScreen || document.hidden || (mobileYard && performance.now() - lastFrame < 32)) {')
          change('gs.failed = !gs.layer;', '$& if (gs.failed) graphicsError(glCv);')
          change('const gl = glLayer();', '$& if (!gl) return;')
          change('glDrawn = new Set(glDrew ?', 'if (!glDrew) return; $&')
          // Let the dashboard run its normal timed growth, including the
          // block and tile meshes. The website only controls the entrance.
          change('const seen = embed && !interactive ?', 'const seen = embed ?')
          change('let onScreen = true;', 'let onScreen = false;')
          change(
            'const growth = cam.growth;',
            `$&
            const host=wrap.closest('.yard-view');
            const entrance=host.entrance;
            let eligible=false;
            // Phones start with static meshes and the saved camera. Never queue
            // the construction or initial plant growth on these devices.
            let intro=!mobileYard && !!entrance && !entrance.finished && !reducedMotion;
            if(intro){
              cam.waiting=true;
              growth.yard={start:Infinity};
              for(const item of scene.instances) sprout(growth,item.id,Infinity,1);
            }
          `,
          )
          change(
            'if (cam.waiting && H > 0 && drawn)',
            `if (cam.waiting && entrance.visible && !entrance.finished && H > 0 && drawn && !document.documentElement.classList.contains("is-loading"))`,
          )
          // Keep the house animation in sync with the first lit frame.
          change(
            'if (!holdRef.current && (isLight(layer) ? layer.ready : layer !== undefined)) {',
            `eligible = true;
            if (isLight(layer) && layer.ready) {`,
          )
          change('|| (!!cam.waiting && !holdRef.current)', '|| (!!cam.waiting && eligible)')
          change('const start = performance.now() + 170;', 'const start = performance.now() + 60;')
          change('far: Math.min(1, Math.max(0, 1 - back(p)))', 'far: Math.random()')
          change(
            'const sh = shiftRef.current;',
            `
            if(mobileYard && entrance && !entrance.finished){
              const layer = glLayerRef.current?.layer;
              if (isLight(layer) && layer.ready) entrance.finish();
            }
            if(intro){
              const age = tick - (growth.yard?.start ?? Infinity);
              const t = entrance.finished ? 1 : clamp(age / 1650,0,1);
              const easeIn = t*t*(3-2*t);
              for (const v of [cur,tgt]){
                v.el = V3D.el + 23*(1-easeIn);
                v.az = V3D.az - 10*(1-easeIn);
                v.dist = V3D.dist*(1+.09*(1-easeIn));
              }
              if(entrance.finished || (!cam.waiting && tick>=growth.until)){
                finish(growth);
                cam.waiting=undefined;
                intro=false;
                entrance.finish();
              }
            }
            $&`,
          )
          // Keep the planting invitation tied to the ground as the camera moves.
          change(
            'function render() {\n      updateCam();',
            `$&
            const marker = host.querySelector('.plant-target');
            if (marker) {
              const [mx,mz] = localToScene(scene,8.35,13.65);
              const [x,y] = P(mx,0,mz);
              marker.style.left = x+'px';
              marker.style.top = y+'px';
            }`,
          )
          change('const onWheel = (e: WheelEvent) => {', '$& if(!e.ctrlKey && !e.metaKey) return;')
          change(
            'az: -30, el: 30, dist: R * 2.6',
            'az: 10, el: 34, dist: R * (wrap.clientWidth < 700 ? 2.35 : 1.56)',
          )
          change(
            'const cam = camRef.current;',
            `
            const final = { ...(window.websiteScene || websiteYard).camera };
            if(wrap.clientWidth < 700) final.zoom *= .5;
            if(final) {
              Object.assign(V3D,final);
              if(!camRef.current.websiteReady){
                camRef.current.websiteReady=true;
                Object.assign(camRef.current.cur,final);
                Object.assign(camRef.current.tgt,final);
              }
            }
            $&`,
          )
          change('dist: R * 10.2', 'dist: R * (wrap.clientWidth < 700 ? 12 : 8.5)')
          change('let lastMode: "3d" | "plan" = "3d";', 'let lastMode = tgt.planT === 1 ? "plan" : "3d";')
        }
        if (file.endsWith('/light/layer.ts')) {
          // Use the real context for capability checks. Avoid creating a
          // second probe context, and never substitute the older renderer.
          change(
            `if (canLight()) {
    const layer = createLightLayer(cv, small, look);
    if (layer) return layer;
  }
  return createGLLayer(cv);`,
            'return createLightLayer(cv, small, look);',
          )
          change('if (!context || !context.getExtension', 'if (!context || context.getParameter(context.MAX_VERTEX_TEXTURE_IMAGE_UNITS) < 2 || !context.getExtension')
          change('if (performance.now() - born > TOO_LONG) tired = true;', 'if (performance.now() - born > TOO_LONG && !document.hidden) throw new Error("Shader startup timed out");')
          change('const standIn = () => failed || (tired && fade < 1);', 'const standIn = () => false;')
          change('console.warn("Lit view:", e);', '$& graphicsError(cv);')
          change('lostAt = performance.now();',
            '$& setTimeout(() => { if (lost && !disposed && gl.isContextLost()) graphicsError(cv) }, AWAY_MS);')
          change('let ease = Math.max(', 'let ease = mobileYard ? 3 : Math.max(')
          change('const SH = lite ?', 'const SH = mobileYard ? 1024 : lite ?')
          change('const AT = lite ?', 'const AT = mobileYard ? 1024 : lite ?')
          change('sized(lite ? 2.4e6', 'sized(mobileYard ? 600000 : lite ? 2.4e6')
          change('sized(Math.max(EASE[ease].px', 'sized(mobileYard ? 340000 : Math.max(EASE[ease].px')
          change('EASE[ease].mirror : 2', 'EASE[ease].mirror : mobileYard ? 1 : 2')
          change('layers: () => (lite ?', 'layers: () => (mobileYard ? 12 : lite ?')
          change('const photos = gl.createTexture()', 'const side = mobileYard ? 512 : 1024; $&')
          change('slot, 1024, 1024, 1', 'slot, side, side, 1')
          change('l <= 10; l++) gl.texImage3D', '(side >> l) > 0; l++) gl.texImage3D')
          change('1024 >> l, 1024 >> l', 'side >> l, side >> l')
          change('/materials/${PHOTOS[i]}', '/materials/${mobileYard ? "mobile/" : ""}${PHOTOS[i]}')
        }
        if (file.endsWith('layer.ts')) code = code.replaceAll('/materials/', '/playground-dist/materials/')
        return { contents: code, loader: file.endsWith('tsx') ? 'tsx' : 'ts' }
      },
    )
  },
}
await build({
  entryPoints: ['yard.jsx'],
  outfile: out + '/yard.js',
  alias: { '@': dash + '/src' },
  nodePaths: [dash + '/node_modules'],
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  bundle: true,
  minify: true,
  plugins: [embed],
  logLevel: 'info',
})
// Strip whitespace-only lines from the bundled license footer.
const bundle = out + '/yard.js'
const js = await readFile(bundle, 'utf8')
await writeFile(bundle, js.replace(/^ +$/gm, ''))
for (const folder of ['plants', 'materials'])
  await cp(dash + '/public/' + folder, out + '/' + folder, { recursive: true })

// Avoid decoding full-resolution paving photos on phones.
const sharp = createRequire(path.join(dash, 'package.json'))('sharp')
const materials = out + '/materials'
await mkdir(materials + '/mobile', { recursive: true })
for (const file of await readdir(materials)) {
  if (!file.endsWith('.webp')) continue
  await sharp(materials + '/' + file).resize(512, 512).webp({ quality: 85 }).toFile(materials + '/mobile/' + file)
}
