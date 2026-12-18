import type { ForwardRefExoticComponent, RefAttributes } from "react";
import type { BlendFunction, Effect } from "postprocessing";

export declare const MASK_TYPES: readonly string[];
export declare const OUTSIDE: readonly string[];

/** Every control. Sizes are in pixels of a 1080-line frame. */
export interface CRTOptions {
  /** Scan lines on the screen. Default 480. */
  lines?: number;
  /** Index into MASK_TYPES: 0 aperture grille, 1 slot, 2 shadow mask, 3 fine slot, 4 square grid. */
  maskType?: number;
  /** Mask spacing, 0..1. */
  maskScale?: number;
  /** Phosphor mask strength, 0..1. */
  mask?: number;
  /** Visibility of the gaps between lines, 0..1. */
  scanlines?: number;
  /** Size of the beam spot, 0..1. */
  beamSoftness?: number;
  /** Small spread of bright phosphors, 0..1. */
  phosphorBloom?: number;
  /** Tube shimmer, 0..1. */
  flicker?: number;
  /** Picture past the screen edges, 0..1. */
  overscan?: number;
  /** Rate at which flicker and scan bands step. Default 30. */
  fps?: number;
  /** Bands from a camera filming the refreshing screen, 0..2. */
  scanBands?: number;
  /** Screen refresh, Hz. */
  refresh?: number;
  /** Camera shutter, 1/x s. */
  shutter?: number;
  /** Band tilt, degrees. */
  bandAngle?: number;
  /** Phosphor glow outside the lit band, 0..1. */
  persistence?: number;
  /** Red and blue beams off green, pixels at 1080 lines. */
  convergence?: number;
  /** Degrees. */
  convergenceAngle?: number;
  /** Mask stripes off their beams, 0..1. */
  phosphorConvergence?: number;
  /** Broad glow in the glass, 0..3. */
  glow?: number;
  /** Coloured bloom, red spreading furthest, 0..1. */
  spectralBloom?: number;
  /** Faceplate bulge, 0..1. */
  curvature?: number;
  /** Scan linearity, -1..1. */
  lineStretch?: number;
  /** Lens of the camera filming the screen, -1..2. */
  fisheye?: number;
  /** 0..1. */
  vignette?: number;
  /** Mask-against-camera interference, 0..1. */
  moire?: number;
  /** Pastel interference colour, 0..1. */
  rainbow?: number;
  /** Index into OUTSIDE: 0 black, 1 transparent, 2 extend edges. */
  outside?: number;
}

export declare const CRT_DEFAULTS: Required<CRTOptions>;
export declare const CRT_PRESETS: Record<string, CRTOptions>;

export declare class CRTEffect extends Effect {
  constructor(options?: CRTOptions & { blendFunction?: BlendFunction });
  readonly values: Required<CRTOptions>;
  /** Set any controls at once. */
  set(values: CRTOptions): void;
}

export interface CRTProps extends CRTOptions {
  blendFunction?: BlendFunction;
  /** Mix with the clean picture, 0..1. */
  opacity?: number;
}

export declare const CRT: ForwardRefExoticComponent<CRTProps & RefAttributes<CRTEffect>>;
