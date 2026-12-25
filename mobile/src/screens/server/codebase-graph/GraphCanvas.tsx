// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useMemo, useRef, useState } from "react";
import { PanResponder, View, type GestureResponderEvent } from "react-native";
import { Canvas, createPicture, PaintStyle, Picture, PointMode, Skia, StrokeCap } from "@shopify/react-native-skia";
import { nativeText } from "../../../i18n/native-text";
import { useTokens } from "../service-bits";
import { IconButton } from "../obsidian/NoteTree";
import { boundsOf, colorOf, COLORS, FRONT, matches, nodeAt, projectNodes, type GraphLayout, type GraphNode, type Point, type View3D } from "./graph-model";

const FADED = COLORS.length;
const strokePaint = (color: string, width: number, alpha = 1) => {
  const paint = Skia.Paint();
  paint.setColor(Skia.Color(color)); paint.setStyle(PaintStyle.Stroke); paint.setStrokeWidth(width); paint.setStrokeCap(StrokeCap.Round); paint.setAlphaf(alpha); paint.setAntiAlias(true);
  return paint;
};
const spread = (event: GestureResponderEvent) => {
  const [a, b] = event.nativeEvent.touches;
  return b ? { distance: Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY), x: (a.pageX + b.pageX) / 2, y: (a.pageY + b.pageY) / 2 } : null;
};

/** The graph in 3D: one finger turns it, two move and zoom it, a tap opens a symbol. */
export function GraphCanvas({ layout, query, selected, onSelect }: { layout: GraphLayout; query: string; selected: GraphNode | null; onSelect: (node: GraphNode) => void }) {
  const tokens = useTokens();
  const [size, setSize] = useState({ width: 0, height: 0 }), [view, setView] = useState<View3D>(FRONT);
  const bounds = useMemo(() => boundsOf(layout.nodes), [layout]);
  const edges = useMemo(() => {
    const positions = new Map(layout.nodes.map((node, index) => [String(node.id), index]));
    return layout.edges.flatMap(edge => { const from = positions.get(String(edge.source)), to = positions.get(String(edge.target)); return from === undefined || to === undefined ? [] : [[from, to] as const]; });
  }, [layout]);
  const groups = useMemo(() => layout.nodes.map(node => matches(node, query) ? colorOf(node.label) : FADED), [layout, query]);
  const paints = useMemo(() => ({ edge: strokePaint("#7c789b", 1, 0.2), nodes: [...COLORS.map(color => strokePaint(color, 5)), strokePaint("#30303d", 4)], chosen: strokePaint(tokens.brand, 13, 0.6) }), [tokens.brand]);
  const points = useMemo(() => size.width ? projectNodes(layout.nodes, bounds, view, size.width, size.height) : [], [layout, bounds, view, size]);
  const picture = useMemo(() => createPicture(canvas => {
    const lines: Point[] = [], dots: Point[][] = paints.nodes.map(() => []);
    if (points.length) for (const [from, to] of edges) lines.push(points[from], points[to]);
    points.forEach((point, index) => dots[groups[index]].push(point));
    if (lines.length) canvas.drawPoints(PointMode.Lines, lines, paints.edge);
    const chosen = selected ? points[layout.nodes.indexOf(selected)] : undefined;
    if (chosen) canvas.drawPoints(PointMode.Points, [chosen], paints.chosen);
    // Matches of the search stay over the rest.
    for (const group of [FADED, ...COLORS.keys()]) if (dots[group].length) canvas.drawPoints(PointMode.Points, dots[group], paints.nodes[group]);
  }, size), [points, edges, groups, paints, selected, size]);

  const latest = useRef({ view, points, layout, onSelect });
  latest.current = { view, points, layout, onSelect };
  const next = useRef<View3D | null>(null), frame = useRef(0);
  // Many moves arrive in a frame: only the last one is drawn.
  const move = (value: View3D) => {
    next.current = value;
    frame.current ||= requestAnimationFrame(() => { frame.current = 0; setView(next.current!); });
  };
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const gestures = useMemo(() => {
    let start = FRONT, two: ReturnType<typeof spread> = null, from = { x: 0, y: 0 }, moved = false;
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: event => { start = next.current ?? latest.current.view; two = null; from = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY }; moved = false; },
      onPanResponderMove: event => {
        const now = spread(event), { pageX, pageY } = event.nativeEvent;
        // Starts again when a finger is added or lifted, so the graph does not jump.
        if (!!now !== !!two) { start = next.current ?? latest.current.view; two = now; from = { x: pageX, y: pageY }; moved = true; return; }
        if (now && two) move({ ...start, zoom: Math.min(40, Math.max(0.2, start.zoom * now.distance / Math.max(1, two.distance))), panX: start.panX + now.x - two.x, panY: start.panY + now.y - two.y });
        else {
          const x = pageX - from.x, y = pageY - from.y;
          moved ||= Math.hypot(x, y) > 6;
          if (moved) move({ ...start, yaw: start.yaw + x / 140, pitch: start.pitch + y / 140 });
        }
      },
      onPanResponderRelease: event => {
        if (moved) return;
        const { points: shown, layout: current, onSelect: open } = latest.current, index = nodeAt(shown, event.nativeEvent.locationX, event.nativeEvent.locationY);
        if (index >= 0) open(current.nodes[index]);
      },
    });
  }, []);
  const zoom = (factor: number) => move({ ...latest.current.view, zoom: Math.min(40, Math.max(0.2, latest.current.view.zoom * factor)) });
  return <View style={{ flex: 1 }}>
    <View {...gestures.panHandlers} accessible accessibilityRole="image" accessibilityLabel={nativeText("Grafo visual")} style={{ flex: 1, overflow: "hidden" }}
      onLayout={({ nativeEvent: { layout: { width, height } } }) => setSize(old => old.width === width && old.height === height ? old : { width, height })}>
      {size.width ? <Canvas pointerEvents="none" style={{ flex: 1 }}><Picture picture={picture} /></Canvas> : null}
    </View>
    <View style={{ position: "absolute", right: 8, top: 8, borderWidth: 1, borderColor: tokens.border, borderRadius: 8, backgroundColor: tokens.bgCardSolid }}>
      <IconButton icon="plus" label={nativeText("Acercar")} onPress={() => zoom(1.4)} />
      <IconButton icon="minus" label={nativeText("Alejar")} onPress={() => zoom(1 / 1.4)} />
      <IconButton icon="focus-centered" label={nativeText("Centrar")} onPress={() => move(FRONT)} />
    </View>
  </View>;
}
