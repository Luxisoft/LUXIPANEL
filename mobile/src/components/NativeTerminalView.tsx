// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/**
 * Renderer NATIVO del emulador de terminal (`terminal-emulator.ts`). Pinta la
 * grilla cols×rows con texto SVG nativo colocado por columnas, un cursor de
 * bloque y el fondo del terminal. Sin layout de párrafos, wraps ni elipsis.
 *
 * Cada fila es un SVG propio identificado por su línea del búfer: si su
 * contenido no cambia no se vuelve a pintar, y al desplazarse solo se mueve.
 */
import React, { useEffect, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import Svg, { G, Rect, Text as SvgText } from "react-native-svg";
import {
  ANSI_DARK_PALETTE,
  ANSI_LIGHT_PALETTE,
  resolveAnsiColor,
} from "./ansi-parser";
import type { CursorState, RenderRow, RenderSpan, TerminalEmulator } from "../lib/terminal-emulator";

export interface TerminalMetrics {
  /** Ancho de un carácter monospace (px). */
  cellWidth: number;
  /** Alto de una fila (px) = lineHeight. */
  cellHeight: number;
  fontSize: number;
  fontFamily?: string;
}

/** Resuelve fg/bg de un span (con inverse aplicado) a hex concretos. */
function resolveSpanColors(
  span: RenderSpan,
  palette: Record<string, string>,
  defaultFg: string,
  defaultBg: string,
): { color: string; background?: string } {
  let fg = resolveAnsiColor(span.fg, palette) ?? defaultFg;
  let bg = resolveAnsiColor(span.bg, palette);
  if (span.inverse) {
    const newFg = bg ?? defaultBg;
    const newBg = resolveAnsiColor(span.fg, palette) ?? defaultFg;
    fg = newFg;
    bg = newBg;
  }
  return { color: fg, background: bg };
}

const TermRow = React.memo(function TermRow({ row, metrics, palette, defaultFg, defaultBg, width: rowWidth }: {
  row: RenderRow; metrics: TerminalMetrics; palette: Record<string, string>; defaultFg: string; defaultBg: string; width: number;
}) {
  return <Svg width={rowWidth} height={metrics.cellHeight} pointerEvents="none">
    {row.spans.map((span, index) => {
      const { color, background } = resolveSpanColors(span, palette, defaultFg, defaultBg);
      const left = span.column * metrics.cellWidth;
      // The engine groups ASCII cells, and keeps Unicode graphemes separate.
      // Explicit glyph positions prevent bold/fallback font advances from
      // shifting later columns or making RN truncate the end of a Codex line.
      const x = /^[\x20-\x7e]+$/.test(span.text)
        ? Array.from(span.text, (_char, column) => left + column * metrics.cellWidth)
        : left;
      const width = span.columns * metrics.cellWidth;
      return <G key={index}>
        {background ? <Rect x={left} y={0} width={width} height={metrics.cellHeight} fill={background} /> : null}
        {!span.invisible && span.text.trim() ? <SvgText
          x={x} y={metrics.cellHeight / 2} alignmentBaseline="central"
          fontFamily={metrics.fontFamily ?? (Platform.OS === "ios" ? "Menlo" : "monospace")}
          fontSize={metrics.fontSize} fontWeight={span.bold ? "700" : "400"}
          fontStyle={span.italic ? "italic" : "normal"}
          fill={color} opacity={span.dim ? 0.65 : 1}
          fontVariantLigatures="none"
        >{span.text}</SvgText> : null}
        {!span.invisible && span.underline ? <Rect x={left} y={metrics.cellHeight - 2} width={width} height={1} fill={color} /> : null}
        {!span.invisible && span.strike ? <Rect x={left} y={metrics.cellHeight / 2} width={width} height={1} fill={color} /> : null}
      </G>;
    })}
  </Svg>;
}, (a, b) => a.row.key === b.row.key && a.width === b.width && a.metrics === b.metrics && a.defaultFg === b.defaultFg && a.defaultBg === b.defaultBg);

export function NativeTerminalView({
  rows,
  cursor,
  cols,
  rowCount,
  metrics,
  isDark,
}: {
  rows: RenderRow[];
  cursor: CursorState;
  cols: number;
  rowCount: number;
  metrics: TerminalMetrics;
  isDark: boolean;
}) {
  const palette = isDark ? ANSI_DARK_PALETTE : ANSI_LIGHT_PALETTE;
  const defaultFg = isDark ? "#e6edf3" : "#1f2937";
  const defaultBg = isDark ? "#0b1220" : "#f4f4f5";

  const gridWidth = cols * metrics.cellWidth;
  const gridHeight = rowCount * metrics.cellHeight;

  return (
    <View style={[styles.wrap, { width: gridWidth, height: gridHeight, backgroundColor: defaultBg }]}>
      {rows.map((row, y) => (
        <View key={row.id} pointerEvents="none" style={[styles.row, { top: y * metrics.cellHeight, width: gridWidth, height: metrics.cellHeight }]}>
          <TermRow row={row} metrics={metrics} palette={palette} defaultFg={defaultFg} defaultBg={defaultBg} width={gridWidth} />
        </View>
      ))}
      {cursor.visible && cursor.y < rowCount && cursor.x < cols ? (
        <View
          pointerEvents="none"
          style={[
            styles.cursor,
            {
              left: cursor.x * metrics.cellWidth,
              top: cursor.y * metrics.cellHeight,
              width: metrics.cellWidth,
              height: metrics.cellHeight,
              backgroundColor: isDark ? "rgba(167,139,250,0.7)" : "rgba(124,58,237,0.55)",
            },
          ]}
        />
      ) : null}
    </View>
  );
}

const FRAME_MS = 32;
/** Repaints with the output: at once for the echo of a key, at most one frame per interval in a burst. */
export function TerminalScreen({ emulator, ...grid }: { emulator: TerminalEmulator; cols: number; rowCount: number; metrics: TerminalMetrics }) {
  const [, repaint] = useState(0);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null, painted = 0;
    const paint = () => { timer = null; painted = Date.now(); repaint(count => (count + 1) & 0xffff); };
    emulator.onChange = () => { timer ??= setTimeout(paint, Math.max(0, painted + FRAME_MS - Date.now())); };
    paint();
    return () => { emulator.onChange = undefined; if (timer) clearTimeout(timer); };
  }, [emulator]);
  return <NativeTerminalView rows={emulator.getRenderRows()} cursor={emulator.getCursor()} {...grid} isDark />;
}

const styles = StyleSheet.create({
  wrap: { position: "relative", overflow: "hidden" },
  row: { position: "absolute", left: 0 },
  cursor: { position: "absolute", borderRadius: 1 },
});

export default NativeTerminalView;
