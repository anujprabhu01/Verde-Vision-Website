import { build } from 'esbuild'
import { createRequire } from 'node:module'
import { readFile, writeFile, mkdir, cp } from 'node:fs/promises'
import { resolve } from 'node:path'
const dash = resolve(process.env.DASHBOARD_DIR || process.env.HOME + '/verde-vision-dashboard-terra')
const req = createRequire(dash + '/package.json')
const dir = '../../playground-dist/editor'
await mkdir(dir, { recursive: true })
const plugin = {
  name: 'offline',
  setup(api) {
    api.onResolve({ filter: /^(next\/|.*\/actions$|@\/lib\/supabase\/client$)/ }, (a) => ({
      path: a.path,
      namespace: 'offline',
    }))
    api.onLoad({ filter: /.*/, namespace: 'offline' }, ({ path }) => ({
      contents:
        path === 'next/dynamic'
          ? 'export {LivingBlueprint as Viewer} from "@/lib/viewer/LivingBlueprint";import {LivingBlueprint} from "@/lib/viewer/LivingBlueprint";export default ()=>LivingBlueprint'
          : 'export default "a";export const useRouter=()=>({push:()=>location.reload()}), Architects_Daughter=()=>({variable:""}),createClient=()=>null,publishRevision=null,saveSitePlan=null,saveHouseLooks=null,clearSitePlan=null;',
      resolveDir: dash,
    }))
    api.onLoad({ filter: /\/(builder|LivingBlueprint)\.tsx$/ }, async ({ path }) => {
      let s = await readFile(path, 'utf8')
      if (path.endsWith('builder.tsx')) {
        s = s
          .replaceAll('<AddressSearch', '<LocalAddress')
          .replace(
            'const status = walked',
            `
 useLayoutEffect(()=>{
   window.restoreAngle=angle=>cam3d.current?.restore(angle);window.sceneNow=()=>({project:sheetDesign(null,doc,"Website yard"),camera:view==="3d"?cam3d.current?.capture():null,look})
   window.saveDemo(draft,view)
 })
 const status = walked`,
          )
          .replace('Sample plan — nothing is saved', 'Local website draft')
        s += ';function LocalAddress(){return null}'
      } else
        s = s.replace(
          'flatten: (north) => flattenRef',
          'restore:v=>Object.assign(camRef.current.tgt,v),capture:()=>({...camRef.current?.cur}), flatten: (north) => flattenRef',
        )
      return { contents: s, loader: 'tsx' }
    })
  },
}
await build({
  entryPoints: ['editor.jsx'],
  outfile: dir + '/app.js',
  bundle: true,
  jsx: 'automatic',
  alias: { '@': dash + '/src' },
  nodePaths: [dash + '/node_modules'],
  plugins: [plugin],
  format: 'esm',
  define: { 'process.env': '{}', 'process.env.NODE_ENV': '"production"' },
  minify: true,
})
const file = dash + '/src/app/globals.css'
const result = await req('postcss')([req('@tailwindcss/postcss')({ base: dash + '/src' })]).process(
  await readFile(file, 'utf8'),
  { from: file },
)
await writeFile(dir + '/theme.css', result.css)
await cp('editor.html', dir + '/index.html')
for (const folder of ['materials', 'plants', 'looks', 'pools'])
  await cp(dash + '/public/' + folder, dir + '/' + folder, { recursive: true })
