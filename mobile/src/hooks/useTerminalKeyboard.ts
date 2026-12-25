// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { useCallback, useEffect, useRef, useState } from "react";
import { Dimensions, Keyboard, Platform, View, type ViewInstance } from "react-native";
import { terminalKeyboardOverlap } from "../lib/terminal-layout";

/** Anchor the accessory bar to the visible keyboard without relying on the
 * keyboard mode of the installed development client or subtracting IME twice. */
export function useTerminalKeyboard(enabled = true) {
  const surfaceRef = useRef<ViewInstance>(null);
  const [frame, setFrame] = useState<number | null>(() => Keyboard.metrics?.()?.screenY ?? null);
  const [overlap, setOverlap] = useState(0);
  const raf = useRef<number | null>(null);
  const measure = useCallback(() => {
    if (raf.current !== null) cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      raf.current = null;
      const apply = (y: number, height: number) => setOverlap(terminalKeyboardOverlap({ y, height }, frame));
      // The app draws edge to edge, so on Android the root view starts at the top
      // of the screen, like Keyboard.screenY. measureInWindow may or may not
      // subtract the status bar depending on the Android version.
      if (Platform.OS === "android") surfaceRef.current?.measure((_x, _y, _width, height, _pageX, pageY) => apply(pageY, height));
      else surfaceRef.current?.measureInWindow((_x, y, _width, height) => apply(y, height));
    });
  }, [frame]);

  useEffect(() => {
    if (!enabled) { setFrame(null); setOverlap(0); return; }
    const change = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillChangeFrame" : "keyboardDidShow", event => {
      setFrame(event.endCoordinates.height > 0 ? event.endCoordinates.screenY : null);
    });
    const hide = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => {
      setFrame(null);
      setOverlap(0);
    });
    return () => { change.remove(); hide.remove(); };
  }, [enabled]);

  useEffect(() => {
    measure();
    const dimensions = Dimensions.addEventListener("change", measure);
    return () => {
      dimensions.remove();
      if (raf.current !== null) cancelAnimationFrame(raf.current);
    };
  }, [measure]);

  return { surfaceRef, onSurfaceLayout: measure, keyboardOpen: frame !== null, overlap };
}
