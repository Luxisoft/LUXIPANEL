import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AppState, StyleSheet, View, useWindowDimensions, type ViewInstance } from "react-native";
import Animated, { cancelAnimation, Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { installThemeTransition, cancelThemeTransition } from "../hooks/useTheme";
import { useAmbientMotion } from "../hooks/useAmbientMotion";
import { getThemeTokens } from "./colors";
import { createThemeTransition, revealGeometry, THEME_COVER_MS, THEME_REVEAL_MS } from "./theme-transition";

type Cover = { color: string; x: number; y: number; radius: number };
const nextFrame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));

/** The live tree is never duplicated, remounted or replaced by the transition. */
export function ThemeTransitionProvider({ children }: { children: React.ReactNode }) {
  const ref = useRef<ViewInstance>(null);
  const dimensions = useWindowDimensions();
  const allowed = useAmbientMotion();
  const allowedRef = useRef(allowed);
  allowedRef.current = allowed;
  // Controls report their position in the window; the cover is drawn in this surface.
  const surface = useRef({ left: 0, top: 0, width: dimensions.width, height: dimensions.height });
  const [cover, setCover] = useState<Cover | null>(null);
  const finished = useRef<(() => void) | null>(null);
  const scale = useSharedValue(0), opacity = useSharedValue(1);
  const coordinator = useRef<ReturnType<typeof createThemeTransition> | null>(null);
  if (!coordinator.current) coordinator.current = createThemeTransition({
    cover: (next, origin) => new Promise<void>(resolve => {
      const { left, top, width, height } = surface.current;
      cancelAnimation(scale); cancelAnimation(opacity);
      scale.value = 0; opacity.value = 1;
      finished.current = resolve;
      setCover({ color: getThemeTokens(next === "dark").bgPrimary, ...revealGeometry(width, height, origin && { x: origin.x - left, y: origin.y - top }) });
    }),
    settle: async () => { await nextFrame(); await nextFrame(); },
    reveal: () => new Promise<void>(resolve => {
      finished.current = resolve;
      opacity.value = withTiming(0, { duration: THEME_REVEAL_MS, easing: Easing.out(Easing.quad) }, () => runOnJS(resolve)());
    }),
    hide: () => {
      cancelAnimation(scale); cancelAnimation(opacity);
      finished.current?.(); finished.current = null;
      setCover(null);
    },
  });
  // The cover grows on the UI thread as soon as it is mounted.
  useLayoutEffect(() => {
    const done = finished.current;
    if (cover && done) scale.value = withTiming(1, { duration: THEME_COVER_MS, easing: Easing.out(Easing.quad) }, () => runOnJS(done)());
  }, [cover, scale]);
  useEffect(() => installThemeTransition((apply, origin, next) => {
    if (!allowedRef.current) { apply(); return; }
    void coordinator.current!.run(apply, next, origin);
  }, () => coordinator.current!.cancel()), []);
  useEffect(() => { coordinator.current!.cancel(); }, [dimensions.width, dimensions.height, allowed]);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", state => { if (state !== "active") coordinator.current!.cancel(); });
    return () => { subscription.remove(); coordinator.current!.cancel(); };
  }, []);
  const animated = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ scale: scale.value }] }));
  return <View ref={ref} collapsable={false} style={styles.fill}
    onLayout={() => ref.current?.measureInWindow((left, top, width, height) => { if (width > 0 && height > 0) surface.current = { left, top, width, height }; })}>
    {children}
    {cover && <View testID="theme-cover" style={styles.overlay} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[{ position: "absolute", left: cover.x - cover.radius, top: cover.y - cover.radius, width: cover.radius * 2, height: cover.radius * 2, borderRadius: cover.radius, backgroundColor: cover.color }, animated]} />
    </View>}
  </View>;
}

/** Async authentication/profile changes discard the transition of the old context. */
export function ThemeTransitionScope({ value }: { value: string }) {
  useLayoutEffect(() => { cancelThemeTransition(); }, [value]);
  return null;
}
const styles = StyleSheet.create({ fill: { flex: 1 }, overlay: { ...StyleSheet.absoluteFill, overflow: "hidden", zIndex: 100000, elevation: 1000 } });
