import { createElement, forwardRef, useEffect, useMemo } from "react";
import { CRTEffect } from "./CRTEffect.js";

/**
 * <CRT /> for @react-three/postprocessing's <EffectComposer>. Takes any CRT_DEFAULTS key as a prop,
 * plus blendFunction and opacity (opacity is the mix with the clean picture).
 */
export const CRT = forwardRef(function CRT({ blendFunction, opacity = 1, ...props }, ref) {
  const effect = useMemo(() => new CRTEffect({ blendFunction }), [blendFunction]);
  useEffect(() => {
    effect.set(props);
  });
  useEffect(() => {
    effect.blendMode.opacity.value = opacity;
  }, [effect, opacity]);
  useEffect(() => () => effect.dispose(), [effect]);
  return createElement("primitive", { ref, object: effect, dispose: null });
});
