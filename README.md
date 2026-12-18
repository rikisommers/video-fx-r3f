# video-fx-r3f

A CRT screen as a post-processing effect for [React Three Fiber](https://github.com/pmndrs/react-three-fiber)
and plain three.js, built on [postprocessing](https://github.com/pmndrs/postprocessing).

- Scan lines with a beam that widens on bright parts of the picture
- Five phosphor masks (aperture grille, slot, shadow mask, fine slot, square grid), with brightness kept
- Curvature, overscan, line stretch, fisheye, vignette
- Beam and phosphor convergence
- Glow, coloured (spectral) bloom, phosphor bloom
- Moiré and rainbow interference
- Flicker, and the bands a camera sees when it films a refreshing screen
- Ten looks to start from

It is the screen stage of the Analog Video effect in
[video-fx](https://github.com/rikisommers/video-fx), an OpenFX plugin, rewritten as one shader pass
plus two blur passes for glow and bloom.

## Install

```sh
npm install github:rikisommers/video-fx-r3f
```

It uses your project's own `three`, `postprocessing` and (for the component) `react` and
`@react-three/fiber`. With React Three Fiber you will usually also want
`@react-three/postprocessing` for `<EffectComposer>`:

```sh
npm install postprocessing @react-three/postprocessing
```

The package is plain ES modules with type definitions; there is nothing to build.

## React Three Fiber

```jsx
import { EffectComposer } from "@react-three/postprocessing";
import { CRT, CRT_PRESETS } from "video-fx-r3f";

<EffectComposer>
  {/* put it last: it is the screen everything else is shown on */}
  <CRT {...CRT_PRESETS["Arcade Monitor"]} lines={240} />
</EffectComposer>
```

Every control below is a prop. `opacity` mixes with the clean picture, `blendFunction` sets the blend.

## Plain three.js

```js
import { EffectComposer, EffectPass, RenderPass } from "postprocessing";
import { CRTEffect, CRT_PRESETS } from "video-fx-r3f/vanilla";

const crt = new CRTEffect({ ...CRT_PRESETS["Tube Close-up"], lines: 240 });
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new EffectPass(camera, crt));
crt.set({ curvature: 0.4 }); // change controls at any time
```

`video-fx-r3f/vanilla` doesn't import React.

## Controls

Sizes are in pixels of a 1080-line frame and scale with the canvas height.

| Control | Default | Range | What it does |
| --- | --- | --- | --- |
| `lines` | 480 | 120–1080 | Scan lines on the screen. 240 reads as a console on a TV. |
| `maskType` | 0 | 0–4 | Aperture grille, slot, shadow mask, fine slot, square grid (`MASK_TYPES`). |
| `maskScale` | 0.3 | 0–1 | Mask spacing. |
| `mask` | 0.35 | 0–1 | Mask strength. |
| `scanlines` | 0.6 | 0–1 | Visibility of the gaps between lines. |
| `beamSoftness` | 0 | 0–1 | Size of the beam spot. |
| `phosphorBloom` | 0 | 0–1 | Small spread of bright phosphors. |
| `flicker` | 0 | 0–1 | Tube shimmer. |
| `overscan` | 0 | 0–1 | Picture past the screen edges. |
| `fps` | 30 | 1–120 | Rate at which flicker and scan bands step. |
| `scanBands` | 0 | 0–2 | Bands from a camera filming the screen. |
| `refresh` | 60 | 24–120 | Screen refresh, Hz. |
| `shutter` | 100 | 24–500 | Camera shutter, 1/x s: shorter shows a narrower lit band. |
| `bandAngle` | 0 | −90–90 | Band tilt, degrees. |
| `persistence` | 0.35 | 0–1 | Phosphor glow outside the lit band. |
| `convergence` | 1 | 0–8 | Red and blue beams off green, more toward the edges. |
| `convergenceAngle` | 0 | −180–180 | Direction of the misconvergence. |
| `phosphorConvergence` | 0 | 0–1 | Mask stripes off their beams. |
| `glow` | 0.4 | 0–3 | Broad glow in the glass. |
| `spectralBloom` | 0 | 0–1 | Coloured bloom, red spreading furthest. |
| `curvature` | 0.2 | 0–1 | Faceplate bulge. |
| `lineStretch` | 0 | −1–1 | Scan linearity. |
| `fisheye` | 0 | −1–2 | Lens of the camera filming the screen. |
| `vignette` | 0.35 | 0–1 | Darkening toward the corners. |
| `moire` | 0 | 0–1 | Mask-against-camera interference. |
| `rainbow` | 0 | 0–1 | Pastel interference colour in bright areas. |
| `outside` | 0 | 0–2 | Beyond the curved screen: black, transparent, extend edges (`OUTSIDE`). |

With `dpr={2}` the mask is finer on screen; raise `maskScale` to compensate.

## Looks

`CRT_PRESETS`: Default, Tube Close-up, Arcade Monitor, Phosphor Haze, Shutter Scan, Iridescent,
Flicker TV, Spectrum Edge, Shadow Mask, Flat Panel Grid. Each lists only what it changes from
`CRT_DEFAULTS`, so spread it and override what you like.

## Demo

```sh
npm install
npm run dev
```

A test card and a moving object, with a control panel and the looks. Open your own image or video
from the corner; `?look=Shutter%20Scan` in the URL starts with that look.

## Licence

MIT
