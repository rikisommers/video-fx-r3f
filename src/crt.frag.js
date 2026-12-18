// CRT screen, ported from the screen stage of FilmLook's Analog Video effect (github.com/rikisommers/video-fx, crates/core/src/analog/screen.rs).
// Works on the composer's linear-light buffer. Screen coordinates run top-down, as in the Rust code.
export default /* glsl */ `
uniform sampler2D nearBuffer;
uniform sampler2D farBuffer;

uniform float lines;
uniform float maskType;
uniform float maskPitch;
uniform float maskStrength;
uniform vec3 maskMean;
uniform vec3 maskShift;
uniform float scanlines;
uniform float beamSoftness;
uniform float phosphorBloom;
uniform float flicker;
uniform float overscan;
uniform float fps;

uniform float scanBands;
uniform float refresh;
uniform float shutter;
uniform vec2 bandDir;
uniform float persistence;

uniform float convergence;
uniform vec2 convergenceDir;

uniform float glow;
uniform float spectralBloom;
uniform float curvature;
uniform float lineStretch;
uniform float fisheye;
uniform float vignette;
uniform float moire;
uniform float rainbow;
uniform float outside;

const float CRT_PI = 3.14159265;
const float CRT_TAU = 6.28318531;

float crtLuma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

float hash11(float n) {
  return fract(sin(n * 12.9898 + 78.233) * 43758.5453);
}

float stripe(float phase, float c) {
  float d = mod(phase - (c + 0.5) / 3.0 + 0.5, 1.0) - 0.5;
  float s = max(cos(abs(d) * 3.0 * CRT_PI), 0.0);
  return s * s;
}

// Brightness of phosphor colour c at screen pixel (x, y); pitch p. Must match maskAt in CRTEffect.js.
float maskAt(float x, float y, float p, float c, float shift) {
  float xs = x / p - shift;
  if (maskType > 0.5 && maskType < 1.5 || maskType > 2.5 && maskType < 3.5) {
    float col = floor(xs);
    float stagger = mod(col, 2.0) > 0.5 ? 0.5 : 0.0;
    float slotH = maskType > 2.5 ? 1.0 : 1.6;
    float v = fract(y / (p * slotH) + stagger);
    return stripe(fract(xs), c) * smoothstep(0.0, 0.08, v) * (1.0 - smoothstep(0.78, 0.86, v));
  }
  if (maskType > 1.5 && maskType < 2.5) {
    float rowH = p * 0.577;
    float row = floor(y / rowH);
    float stagger = mod(row, 2.0) > 0.5 ? 0.5 : 0.0;
    float fx = mod(xs + stagger - (c + 0.5) / 3.0, 1.0) - 0.5;
    float fy = fract(y / rowH) - 0.5;
    float r2 = fx * fx * 9.0 + fy * fy * 2.56;
    return max(1.0 - r2, 0.0);
  }
  if (maskType > 3.5) {
    float fx = fract(xs);
    float sub = floor(fx * 3.0);
    float gx = fract(fx * 3.0);
    float gy = fract(y / p);
    return abs(sub - c) < 0.5
      ? smoothstep(0.0, 0.1, gx) * (1.0 - smoothstep(0.85, 0.95, gx)) * (1.0 - smoothstep(0.82, 0.92, gy))
      : 0.0;
  }
  return stripe(fract(xs), c);
}

// The picture at screen pixel (x, y) (top-down), softened sideways by the beam spot.
vec3 picture(float x, float y, float sigma) {
  vec2 uv = vec2(x, resolution.y - y) * texelSize;
  if (sigma < 0.3) return texture2D(inputBuffer, uv).rgb;
  vec3 s = vec3(0.0);
  float wsum = 0.0;
  for (int i = -2; i <= 2; i++) {
    float o = float(i) * 0.75;
    float w = exp(-0.5 * o * o);
    s += w * texture2D(inputBuffer, uv + vec2(o * sigma * texelSize.x, 0.0)).rgb;
    wsum += w;
  }
  return s / wsum;
}

// Light emitted by colour c at screen point s (-1..1, top-down): the picture on its scan lines,
// the beam profile, the phosphor mask, flicker and the camera's scan bands.
float emit(vec2 s, float c, float frame, float ripple0) {
  float W = resolution.x;
  float H = resolution.y;
  float scale = H / 1080.0;
  vec2 p = (s + 1.0) * 0.5 * vec2(W, H);
  float pitch = H / lines;
  float hsig = beamSoftness * pitch * 0.6;

  // The picture lives on the scan lines: read the two nearest line centres and blend.
  float lp = p.y / pitch - 0.5;
  float k = floor(lp);
  float t = lp - k;
  vec3 a = picture(p.x, (k + 0.5) * pitch, hsig);
  vec3 b = picture(p.x, (k + 1.5) * pitch, hsig);
  vec3 pic = mix(a, b, t);
  float v = c < 0.5 ? pic.r : c < 1.5 ? pic.g : pic.b;

  // A brighter beam is a wider spot.
  float f = fract(p.y / pitch) - 0.5;
  float lum = clamp(crtLuma(pic), 0.0, 1.0);
  float sigma = 0.17 + 0.2 * sqrt(lum) + 0.15 * beamSoftness;
  float beam = exp(-(f * f) / (2.0 * sigma * sigma)) / min(sigma * 2.5066, 1.0);
  float ripple = ripple0 * (1.0 + flicker * 0.03 * sin(CRT_TAU * 2.0 * p.y / H + frame / fps * 40.0));
  float g = (1.0 + (beam - 1.0) * scanlines) * ripple;

  if (maskStrength > 0.0) {
    float shift = c < 0.5 ? maskShift.x : c < 1.5 ? maskShift.y : maskShift.z;
    float mean = c < 0.5 ? maskMean.x : c < 1.5 ? maskMean.y : maskMean.z;
    float m = maskAt(p.x, p.y, maskPitch, c, shift);
    g *= 1.0 + (m / mean - 1.0) * maskStrength;
  }

  if (scanBands > 0.0) {
    float lit = clamp(refresh / shutter, 0.02, 1.0);
    float phase = fract(frame * refresh / fps);
    float avg = lit + (1.0 - lit) * persistence;
    float u = (p.y / H) * bandDir.y + (p.x / W) * bandDir.x;
    float d = mod(u - phase, 1.0);
    float on = smoothstep(0.0, 0.04, d) * (1.0 - smoothstep(lit, lit + 0.04, d));
    float e = (on + (1.0 - on) * persistence) / avg;
    float kb = 1.0 + (e - 1.0) * min(scanBands, 1.0);
    if (scanBands > 1.0) kb *= pow(e, scanBands - 1.0);
    g *= kb;
  }
  return v * g;
}

vec2 toUv(vec2 s) {
  return vec2((s.x + 1.0) * 0.5, 1.0 - (s.y + 1.0) * 0.5);
}

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  float W = resolution.x;
  float H = resolution.y;
  float scale = H / 1080.0;
  float frame = floor(time * fps);
  float ripple0 = 1.0 + flicker * 0.08 * (hash11(frame) + hash11(frame + 0.37) - 1.0) * 1.7;

  // The view: faceplate curvature, lens, overscan, scan linearity.
  float k = curvature * 0.18;
  float fish = fisheye * 0.12;
  float zoom = 1.0 - 0.2 * overscan;
  float stretch = lineStretch * 0.25;
  vec2 o0 = vec2(uv.x * 2.0 - 1.0, (1.0 - uv.y) * 2.0 - 1.0);
  float r2 = pow(o0.x * aspect / 1.78, 2.0) + o0.y * o0.y;
  vec2 s = o0 * (1.0 + fish * r2) * (1.0 + k * r2) * zoom;
  s.x += stretch * s.x * max(1.0 - s.x * s.x, 0.0);

  // Convergence: red and blue land off green, more toward the edges.
  float conv = convergence * scale / (0.5 * W);
  float rad = length(s);
  vec2 off = convergenceDir * conv * 0.5;
  vec2 sr = s * (1.0 + conv * rad) + off;
  vec2 sb = s * (1.0 - conv * rad) - off;

  bool extend = outside > 1.5;
  vec2 lim = vec2(1.0);
  vec3 col = vec3(
    emit(extend ? clamp(sr, -lim, lim) : sr, 0.0, frame, ripple0),
    emit(extend ? clamp(s, -lim, lim) : s, 1.0, frame, ripple0),
    emit(extend ? clamp(sb, -lim, lim) : sb, 2.0, frame, ripple0)
  );

  // Phosphor bloom: small spread of the bright phosphors.
  vec3 near = texture2D(nearBuffer, toUv(clamp(s, -lim, lim))).rgb;
  vec3 far = texture2D(farBuffer, toUv(clamp(s, -lim, lim))).rgb;
  if (phosphorBloom > 0.0) col = col * (1.0 - 0.3 * phosphorBloom) + phosphorBloom * 0.55 * near;

  float cover = 1.0;
  if (!extend) {
    float soft = 0.006 + 0.03 * k;
    cover = smoothstep(0.0, soft, 1.0 - abs(s.x)) * smoothstep(0.0, soft, 1.0 - abs(s.y));
  }
  float shade = 1.0 - vignette * 0.5 * min(pow(r2 * 0.5, 2.0), 1.0);
  col *= shade;

  // Moiré and rainbow: the beat between the mask and the camera's pixels, bent by the glass.
  if (moire > 0.0 || rainbow > 0.0) {
    vec2 px = vec2(uv.x * W, (1.0 - uv.y) * H);
    float fb = 1.0 / (maskPitch * 7.0);
    float drift = frame / fps * 0.15;
    float warp = 1.0 + 0.35 * dot(o0, o0);
    float base = (px.x * 0.99 + px.y * 0.14) * warp;
    float l0 = crtLuma(col);
    if (moire > 0.0) col *= 1.0 + moire * 0.4 * cos(CRT_TAU * (fb * base + drift));
    if (rainbow > 0.0 && l0 > 1e-4) {
      float ph = CRT_TAU * (fb * 0.35 * base + drift * 0.7) + 0.6 * o0.y;
      float wgt = rainbow * min(sqrt(l0), 1.0) * 0.6;
      vec3 tint = 1.0 + wgt * cos(ph + vec3(0.0, CRT_TAU / 3.0, 2.0 * CRT_TAU / 3.0));
      vec3 n = col * tint;
      col = n * (crtLuma(col) / max(crtLuma(n), 1e-6));
    }
  }

  // Glass glow and spectral bloom (red spreads furthest, blue least).
  if (glow > 0.0) col = col * (1.0 - 0.15 * glow) + glow * (0.1 * near + 0.08 * far) * shade;
  if (spectralBloom > 0.0) {
    vec3 spec = vec3(far.r * 1.25, mix(near.g, far.g, 0.75), mix(near.b, far.b, 0.45) * 0.75);
    col += spectralBloom * 0.22 * spec * shade;
  }

  float alpha = inputColor.a;
  if (outside > 0.5 && outside < 1.5) alpha *= cover; else col *= cover;
  outputColor = vec4(max(col, 0.0), alpha);
}
`;
