import { StrictMode, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useFrame } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { useControls, folder } from "leva";
import * as THREE from "three";
import { CRT, CRT_DEFAULTS, CRT_PRESETS, MASK_TYPES, OUTSIDE } from "../src/index.js";

/** A test card: colour bars, a grey ramp, fine lines and a circle, drawn once on a canvas. */
function testCard() {
  const c = document.createElement("canvas");
  c.width = 1280;
  c.height = 720;
  const g = c.getContext("2d");
  const bars = ["#c0c0c0", "#c0c000", "#00c0c0", "#00c000", "#c000c0", "#c00000", "#0000c0"];
  bars.forEach((b, i) => {
    g.fillStyle = b;
    g.fillRect((i * c.width) / 7, 0, c.width / 7 + 1, 430);
  });
  for (let i = 0; i < 16; i++) {
    const v = Math.round((i / 15) * 255);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect((i * c.width) / 16, 430, c.width / 16 + 1, 110);
  }
  g.fillStyle = "#000";
  g.fillRect(0, 540, c.width, 180);
  for (let x = 0; x < 640; x += 4) {
    g.fillStyle = "#fff";
    g.fillRect(40 + x, 570, 2, 120);
  }
  g.fillStyle = "#fff";
  g.font = "bold 84px system-ui, sans-serif";
  g.fillText("CRT 480", 720, 660);
  g.strokeStyle = "#fff";
  g.lineWidth = 6;
  g.beginPath();
  g.arc(640, 300, 200, 0, Math.PI * 2);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function Backdrop({ texture }) {
  return (
    <mesh position={[0, 0, -2]}>
      <planeGeometry args={[16, 9]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

function Spinner() {
  const ref = useRef();
  useFrame((_, dt) => {
    ref.current.rotation.x += dt * 0.4;
    ref.current.rotation.y += dt * 0.6;
  });
  return (
    <mesh ref={ref} position={[0, 0, 1]}>
      <torusKnotGeometry args={[0.9, 0.3, 200, 32]} />
      <meshStandardMaterial color="#ff5a1f" emissive="#3a0d00" roughness={0.3} metalness={0.2} />
    </mesh>
  );
}

const schema = () => ({
  look: {
    options: Object.keys(CRT_PRESETS),
    value: new URLSearchParams(location.search).get("look") ?? "Arcade Monitor",
  },
  Screen: folder({
    lines: { value: CRT_DEFAULTS.lines, min: 120, max: 1080, step: 1 },
    maskType: { options: Object.fromEntries(MASK_TYPES.map((n, i) => [n, i])), value: 0 },
    maskScale: { value: 0.3, min: 0, max: 1 },
    mask: { value: 0.35, min: 0, max: 1 },
    scanlines: { value: 0.6, min: 0, max: 1 },
    beamSoftness: { value: 0, min: 0, max: 1 },
    phosphorBloom: { value: 0, min: 0, max: 1 },
    flicker: { value: 0, min: 0, max: 1 },
    overscan: { value: 0, min: 0, max: 1 },
  }),
  Capture: folder({
    fps: { value: 30, min: 1, max: 120, step: 1 },
    scanBands: { value: 0, min: 0, max: 2 },
    refresh: { value: 60, min: 24, max: 120 },
    shutter: { value: 100, min: 24, max: 500 },
    bandAngle: { value: 0, min: -90, max: 90 },
    persistence: { value: 0.35, min: 0, max: 1 },
  }),
  Convergence: folder({
    convergence: { value: 1, min: 0, max: 8 },
    convergenceAngle: { value: 0, min: -180, max: 180 },
    phosphorConvergence: { value: 0, min: 0, max: 1 },
  }),
  Glass: folder({
    glow: { value: 0.4, min: 0, max: 3 },
    spectralBloom: { value: 0, min: 0, max: 1 },
    curvature: { value: 0.2, min: 0, max: 1 },
    lineStretch: { value: 0, min: -1, max: 1 },
    fisheye: { value: 0, min: -1, max: 2 },
    vignette: { value: 0.35, min: 0, max: 1 },
    moire: { value: 0, min: 0, max: 1 },
    rainbow: { value: 0, min: 0, max: 1 },
    outside: { options: Object.fromEntries(OUTSIDE.map((n, i) => [n, i])), value: 0 },
  }),
  mix: { value: 1, min: 0, max: 1 },
});

function App() {
  const card = useMemo(testCard, []);
  const [texture, setTexture] = useState(card);
  const [{ look, mix, ...crt }, set] = useControls(schema);

  // Picking a look sets every control: the look's values over the defaults.
  useEffect(() => {
    set({ ...CRT_DEFAULTS, ...CRT_PRESETS[look] });
  }, [look, set]);

  const open = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    if (file.type.startsWith("video")) {
      const v = Object.assign(document.createElement("video"), { src: url, loop: true, muted: true, playsInline: true });
      v.play();
      const t = new THREE.VideoTexture(v);
      t.colorSpace = THREE.SRGBColorSpace;
      setTexture(t);
    } else {
      new THREE.TextureLoader().load(url, (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        setTexture(t);
      });
    }
  };

  return (
    <>
      <Canvas camera={{ position: [0, 0, 3.9], fov: 60 }} dpr={[1, 2]}>
        <color attach="background" args={["#000"]} />
        <ambientLight intensity={0.6} />
        <directionalLight position={[3, 4, 5]} intensity={2.5} />
        <Backdrop texture={texture} />
        {texture === card && <Spinner />}
        <EffectComposer>
          <CRT {...crt} opacity={mix} />
        </EffectComposer>
      </Canvas>
      <label id="open">
        Show an image or video: <input type="file" accept="image/*,video/*" onChange={open} />
      </label>
    </>
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
