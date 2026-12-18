import { HalfFloatType, Uniform, Vector2, Vector3, WebGLRenderTarget } from "three";
import { BlendFunction, Effect, EffectAttribute, KawaseBlurPass, KernelSize } from "postprocessing";
import fragmentShader from "./crt.frag.js";

export const MASK_TYPES = ["Aperture Grille", "Slot Mask", "Shadow Mask", "Fine Slot", "Square Grid"];
export const OUTSIDE = ["Black", "Transparent", "Extend Edges"];

/** Every control, with its default. Sizes are in pixels of a 1080-line frame. */
export const CRT_DEFAULTS = {
  lines: 480, // scan lines on the screen
  maskType: 0, // index into MASK_TYPES
  maskScale: 0.3, // mask spacing, 0..1
  mask: 0.35, // phosphor mask strength, 0..1
  scanlines: 0.6, // visibility of the gaps between lines, 0..1
  beamSoftness: 0, // size of the beam spot, 0..1
  phosphorBloom: 0, // small spread of bright phosphors, 0..1
  flicker: 0, // tube shimmer, 0..1
  overscan: 0, // picture past the screen edges, 0..1
  fps: 30, // the "camera" frame rate: flicker and scan bands step at this rate
  scanBands: 0, // bands from a camera filming the refreshing screen, 0..2
  refresh: 60, // screen refresh, Hz
  shutter: 100, // camera shutter, 1/x s
  bandAngle: 0, // degrees
  persistence: 0.35, // phosphor glow outside the lit band, 0..1
  convergence: 1, // red and blue beams off green, pixels at 1080
  convergenceAngle: 0, // degrees
  phosphorConvergence: 0, // mask stripes off their beams, 0..1
  glow: 0.4, // broad glow in the glass, 0..3
  spectralBloom: 0, // coloured bloom, red spreads furthest, 0..1
  curvature: 0.2, // faceplate bulge, 0..1
  lineStretch: 0, // scan linearity, -1..1
  fisheye: 0, // lens of the camera filming the screen, -1..2
  vignette: 0.35, // 0..1
  moire: 0, // mask-against-camera interference, 0..1
  rainbow: 0, // pastel interference colour, 0..1
  outside: 0, // index into OUTSIDE
};

const fract = (x) => x - Math.floor(x);
const mod = (x, y) => x - y * Math.floor(x / y);
const smooth = (e0, e1, x) => {
  const t = Math.min(Math.max((x - e0) / (e1 - e0), 0), 1);
  return t * t * (3 - 2 * t);
};
const stripe = (phase, c) => {
  const d = mod(phase - (c + 0.5) / 3 + 0.5, 1) - 0.5;
  return Math.max(Math.cos(Math.abs(d) * 3 * Math.PI), 0) ** 2;
};

/** The same mask as the shader's maskAt, to work out its mean brightness. */
function maskAt(kind, x, y, p, c, shift) {
  const xs = x / p - shift;
  if (kind === 1 || kind === 3) {
    const stagger = mod(Math.floor(xs), 2) > 0.5 ? 0.5 : 0;
    const v = fract(y / (p * (kind === 3 ? 1 : 1.6)) + stagger);
    return stripe(fract(xs), c) * smooth(0, 0.08, v) * (1 - smooth(0.78, 0.86, v));
  }
  if (kind === 2) {
    const rowH = p * 0.577;
    const stagger = mod(Math.floor(y / rowH), 2) > 0.5 ? 0.5 : 0;
    const fx = mod(xs + stagger - (c + 0.5) / 3, 1) - 0.5;
    const fy = fract(y / rowH) - 0.5;
    return Math.max(1 - (fx * fx * 9 + fy * fy * 2.56), 0);
  }
  if (kind === 4) {
    const fx = fract(xs);
    const gx = fract(fx * 3);
    const gy = fract(y / p);
    return Math.floor(fx * 3) === c
      ? smooth(0, 0.1, gx) * (1 - smooth(0.85, 0.95, gx)) * (1 - smooth(0.82, 0.92, gy))
      : 0;
  }
  return stripe(fract(xs), c);
}

/** Mean of the mask per colour over pixel centres, so the mask keeps overall brightness. */
function maskMean(kind, p, shift) {
  const n = Math.min(Math.max(Math.ceil(p * 8), 48), 160);
  const s = [0, 0, 0];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++)
      for (let c = 0; c < 3; c++) s[c] += maskAt(kind, i + 0.5, j + 0.5, p, c, shift[c]);
  return s.map((v) => Math.max(v / (n * n), 1e-3));
}

/**
 * A CRT screen: scan lines with a brightness-dependent beam, a phosphor mask, faceplate curvature,
 * convergence, glow and coloured bloom, the beat between mask and camera, and the bands a camera
 * sees when filming a refreshing screen. For the postprocessing library's EffectComposer/EffectPass.
 */
export class CRTEffect extends Effect {
  constructor(options = {}) {
    const { blendFunction = BlendFunction.NORMAL, ...rest } = options;
    const uniforms = new Map(
      [
        "lines", "maskType", "maskPitch", "maskStrength", "scanlines", "beamSoftness",
        "phosphorBloom", "flicker", "overscan", "fps", "scanBands", "refresh", "shutter",
        "persistence", "convergence", "glow", "spectralBloom", "curvature", "lineStretch",
        "fisheye", "vignette", "moire", "rainbow", "outside",
      ].map((k) => [k, new Uniform(0)]),
    );
    uniforms.set("maskMean", new Uniform(new Vector3(1, 1, 1)));
    uniforms.set("maskShift", new Uniform(new Vector3()));
    uniforms.set("bandDir", new Uniform(new Vector2(0, 1)));
    uniforms.set("convergenceDir", new Uniform(new Vector2(1, 0)));
    uniforms.set("nearBuffer", new Uniform(null));
    uniforms.set("farBuffer", new Uniform(null));
    super("CRTEffect", fragmentShader, {
      blendFunction,
      attributes: EffectAttribute.CONVOLUTION,
      uniforms,
    });

    // Blurred copies of the picture for glow and bloom.
    this.nearTarget = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
    this.farTarget = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
    this.nearBlur = new KawaseBlurPass({ kernelSize: KernelSize.SMALL, resolutionScale: 0.5 });
    this.farBlur = new KawaseBlurPass({ kernelSize: KernelSize.HUGE, resolutionScale: 0.25 });
    uniforms.get("nearBuffer").value = this.nearTarget.texture;
    uniforms.get("farBuffer").value = this.farTarget.texture;

    this.height = 1080;
    this.values = { ...CRT_DEFAULTS };
    this.set({ ...CRT_DEFAULTS, ...rest });
  }

  /** Set any controls at once, e.g. effect.set(CRT_PRESETS.arcadeMonitor). */
  set(values) {
    for (const [k, v] of Object.entries(values)) {
      if (k in CRT_DEFAULTS && v !== undefined) this.values[k] = v;
    }
    this.sync();
  }

  sync() {
    const v = this.values;
    const u = (k) => this.uniforms.get(k);
    const scale = this.height / 1080;
    for (const k of [
      "lines", "scanlines", "beamSoftness", "phosphorBloom", "flicker", "overscan", "fps",
      "scanBands", "refresh", "shutter", "persistence", "convergence", "glow", "spectralBloom",
      "curvature", "lineStretch", "fisheye", "vignette", "moire", "rainbow",
    ]) u(k).value = v[k];
    u("lines").value = Math.max(v.lines, 1);
    u("fps").value = Math.max(v.fps, 1);
    u("maskStrength").value = v.mask;
    u("maskType").value = v.maskType;
    u("outside").value = v.outside;
    const a = (v.bandAngle * Math.PI) / 180;
    u("bandDir").value.set(Math.sin(a), Math.cos(a));
    const c = (v.convergenceAngle * Math.PI) / 180;
    u("convergenceDir").value.set(Math.cos(c), Math.sin(c));

    // The mask needs at least three pixels per triad.
    const pitch = Math.max((3 + 9 * v.maskScale) * scale * (v.maskType === 3 ? 0.7 : 1), 3);
    const pc = v.phosphorConvergence * 0.25;
    const shift = [pc, 0, -pc];
    const key = `${v.maskType}|${pitch}|${pc}`;
    if (key !== this.maskKey) {
      this.maskKey = key;
      u("maskMean").value.fromArray(maskMean(v.maskType, pitch, shift));
    }
    u("maskPitch").value = pitch;
    u("maskShift").value.fromArray(shift);
  }

  update(renderer, inputBuffer) {
    if (this.values.glow > 0 || this.values.spectralBloom > 0 || this.values.phosphorBloom > 0) {
      this.nearBlur.render(renderer, inputBuffer, this.nearTarget);
      this.farBlur.render(renderer, inputBuffer, this.farTarget);
    }
  }

  setSize(width, height) {
    this.nearBlur.setSize(width, height);
    this.farBlur.setSize(width, height);
    this.nearTarget.setSize(Math.max(1, width >> 1), Math.max(1, height >> 1));
    this.farTarget.setSize(Math.max(1, width >> 2), Math.max(1, height >> 2));
    this.height = height;
    this.sync();
  }

  dispose() {
    this.nearTarget.dispose();
    this.farTarget.dispose();
    this.nearBlur.dispose();
    this.farBlur.dispose();
    super.dispose();
  }
}
