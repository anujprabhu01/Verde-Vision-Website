import { build } from 'esbuild'
import { readFile, cp, mkdir } from 'node:fs/promises'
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
        if (file.endsWith('tsx')) {
          code = 'import websiteYard from ' + JSON.stringify(path.resolve('website-yard.json')) + ';\n' + code
          change('dpr = Math.min(devicePixelRatio || 1, 2);',
            'dpr = Math.min(devicePixelRatio || 1, rendererRef.current === "canvas" ? 1.5 : 2);')
          // Let the dashboard run its normal timed growth, including the
          // block and tile meshes. The website only controls the entrance.
          change('const seen = embed && !interactive ?', 'const seen = embed ?')
          change('let onScreen = true;', 'let onScreen = false;')
          change(
            'const growth = cam.growth;',
            `$&
            const host=wrap.closest('.yard-view');
            const entrance=host.entrance;
            let eligibleSince=0;
            let intro=!!entrance && !entrance.finished && !reducedMotion;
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
          // Some devices continue streaming textures after the scene can be drawn.
          change(
            'if (!holdRef.current && (isLight(layer) ? layer.ready : layer !== undefined)) {',
            `eligibleSince ||= tick;
            if (tick - eligibleSince > 850 || (isLight(layer) ? layer.ready : layer !== undefined)) {`,
          )
          change('|| (!!cam.waiting && !holdRef.current)', '|| (!!cam.waiting && !!eligibleSince)')
          change('const start = performance.now() + 170;', 'const start = performance.now() + 60;')
          change('far: Math.min(1, Math.max(0, 1 - back(p)))', 'far: Math.random()')
          change(
            'const sh = shiftRef.current;',
            `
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
for (const folder of ['plants', 'materials'])
  await cp(dash + '/public/' + folder, out + '/' + folder, { recursive: true })
