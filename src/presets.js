// Screen looks, taken from the CRT side of the Analog Video looks in github.com/rikisommers/video-fx.
// Each lists only what it changes from CRT_DEFAULTS.
export const CRT_PRESETS = {
  "Default": {},
  "Tube Close-up": {
    mask: 0.65, maskScale: 0.6, scanlines: 0.75, glow: 0.6, curvature: 0.4, vignette: 0.55,
    convergence: 2, rainbow: 0.15, spectralBloom: 0.25,
  },
  "Arcade Monitor": {
    maskType: 1, mask: 0.7, maskScale: 0.5, scanlines: 0.9, beamSoftness: 0.3,
    phosphorBloom: 0.5, curvature: 0.15, glow: 0.5,
  },
  "Phosphor Haze": {
    glow: 1.3, spectralBloom: 0.6, rainbow: 0.45, curvature: 0.3, vignette: 0.5,
  },
  "Shutter Scan": {
    scanBands: 1.3, refresh: 60, shutter: 120, persistence: 0.25, moire: 0.25,
    curvature: 0.15, glow: 0.5, maskScale: 0.45, fps: 24,
  },
  "Iridescent": {
    rainbow: 0.85, moire: 0.3, spectralBloom: 0.8, glow: 0.9, curvature: 0.3,
  },
  "Flicker TV": { flicker: 0.7, glow: 0.6, curvature: 0.35, vignette: 0.5 },
  "Spectrum Edge": { spectralBloom: 1, rainbow: 0.5, glow: 0.7, curvature: 0.2 },
  "Shadow Mask": {
    maskType: 2, mask: 0.6, maskScale: 0.45, scanlines: 0.5, convergence: 3,
    phosphorConvergence: 0.3, curvature: 0.35, glow: 0.5, vignette: 0.45,
  },
  "Flat Panel Grid": {
    maskType: 4, mask: 0.55, maskScale: 0.35, scanlines: 0.2, curvature: 0, vignette: 0.1,
    convergence: 0, glow: 0.25,
  },
};
