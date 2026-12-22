# Local playground

Run from the website root with a separate dashboard checkout and its npm dependencies installed.
The packaged viewer and desktop video use dashboard revision 12549db. The default checkout is ~/verde-vision-dashboard-terra.

    npm --prefix tools/playground ci
    npm --prefix tools/playground run build
    python3 -m http.server 8047 --bind 127.0.0.1

Open http://127.0.0.1:8047/#in-action. Set DASHBOARD_DIR to an absolute path to use another checkout.
Rebuild after edits. Commit the packaged playground-dist/yard.js, plants and materials with viewer changes.
The static website serves these directly. Editor builds and studies stay local.

The site imports the actual LivingBlueprint canvas, catalog, and pool geometry. The embed
adapter in build.mjs adjusts camera controls, scrolling and opening animation in memory. Recheck the adapter when updating dashboard revisions. The sample
project, toolbar, and undo history run in the browser. No project credentials are needed.
The muted loop in assets/capabilities/garden-pool.mp4 combines recordings from different yards. It is independent of the editable sample.

## Desktop intro

The desktop recording and the viewer must use the same project, materials and saved camera.
After a scene change, regenerate both yard-intro MP4s, the first-frame poster and
yard-finished.webp in assets/capabilities. For the current 8:3 recording the camera
uses 90% of the saved zoom and zero vertical shift. The .yard-intro rule restores
the live scale and 22px offset. The recording excludes the toolbar and CSS gradients.

Accelerated desktops play yard-intro.mp4 over the live scene until it is ready.
Software renderers play yard-intro-cpu.mp4 and keep the completed still without
editing controls. Mobile loads only dashboard-yard.webp for the viewer.
Check the camera match, reduced motion, scrolling away and back, and edits after
playback whenever the viewer is rebuilt.

## Local website scene editor and library

Use the website root on http://127.0.0.1:8048. The local editor and its preview
handshake use these exact loopback origins. In another terminal from the website root:

    npm --prefix tools/playground run editor
    python3 -m http.server 8049 --bind 127.0.0.1 --directory playground-dist/editor

Open http://127.0.0.1:8049/ on desktop. The dashboard fixture uses a blank
lot, no account and a browser-local draft. Draw the house, open Design, choose Add
and switch to 3D. Preview on website sends the scene to a separate local website tab.
Save website scene exports the plan, rendered project, look and current camera.
Import scene replaces the draft after confirmation. In 3D, Restore view recalls
the last imported or exported camera. Underlay files, addresses and price lists
are excluded. Use a fictional property and avoid private content in custom labels.

Library builds need the local Terra studio, its approved model cache, and Blender.
From the website root after building the playground:

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/playground/plants.py
    npm --prefix tools/playground run library

The conversion skips unsupported material layouts. Only the .bin, .mesh,
.webp, .json, pools, Three.js module and license are needed in the library output.
Keep the .tex intermediates and editor local. Rebuild .bin files after source model
changes by removing the matching generated .bin before running Blender.
