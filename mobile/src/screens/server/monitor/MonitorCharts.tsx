import React, { useState } from "react";
import { Pressable, View } from "react-native";
import Svg, { Circle, G, Line, Path, Polyline } from "react-native-svg";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { withAlpha } from "../../../theme/colors";
import { useModuleText } from "../module-kit";
import type { Gap, Point } from "./monitor-types";

export type ChartLine = { key: string; color: string; points: Point[]; dashed?: boolean; peaks?: boolean };
export type ChartGap = Gap & { origin: number; previous?: boolean };
const PAD = 8;

/** Lines over time. A missing reading breaks the line; a tap returns the nearest point. */
export function TimeChart({ height, span, lines, maxY, gaps = [], gapLines = [], label, xLabels, yLabel, onPoint }: {
  height: number; span: number; lines: ChartLine[]; maxY?: number; gaps?: ChartGap[]; /** Pairs of points joined in red across a gap. */ gapLines?: { from: Point; to: Point; previous?: boolean }[];
  label: string; xLabels?: string[]; yLabel?: (value: number) => string; onPoint?: (point: Point, line: ChartLine) => void;
}) {
  const { tokens } = useModuleText();
  const [width, setWidth] = useState(0);
  const inner = Math.max(1, width - PAD * 2), tall = height - PAD * 2;
  const top = maxY ?? Math.max(1, ...lines.flatMap(line => line.points.map(point => point.y ?? 0))) * 1.1;
  const at = (point: Point) => ({ x: PAD + Math.min(1, Math.max(0, point.x / span)) * inner, y: PAD + tall - Math.min(1, Math.max(0, (point.y ?? 0) / top)) * tall });
  const pieces = (points: Point[]) => points.reduce<Point[][]>((parts, point) => { if (point.y === null) parts.push([]); else parts[parts.length - 1].push(point); return parts; }, [[]]).filter(part => part.length);
  const press = (x: number, y: number) => {
    let best: { point: Point; line: ChartLine; distance: number } | null = null;
    for (const line of lines) for (const point of line.points) if (point.y !== null) {
      const spot = at(point), distance = Math.hypot(spot.x - x, (spot.y - y) / 2);
      if (!best || distance < best.distance) best = { point, line, distance };
    }
    if (best && best.distance < 40) onPoint?.(best.point, best.line);
  };
  return <View>
    <Pressable disabled={!onPoint} accessibilityRole="image" accessibilityLabel={label} onLayout={event => setWidth(event.nativeEvent.layout.width)} onPress={event => press(event.nativeEvent.locationX, event.nativeEvent.locationY)} style={{ height }}>
      {width ? <Svg width={width} height={height} pointerEvents="none">
        {[0, 25, 50, 75, 100].map(step => <Line key={step} x1={PAD} x2={PAD + inner} y1={PAD + tall * step / 100} y2={PAD + tall * step / 100} stroke={withAlpha(tokens.textMuted, 0.2)} strokeWidth={0.5} />)}
        {lines.map(line => <G key={line.key}>
          {line.peaks ? line.points.map((point, index) => { const spot = at(point); return <Path key={index} d={`M${spot.x} ${spot.y - 5} l4.5 8 h-9 z`} fill={line.color} />; })
            : pieces(line.points).map((part, index) => { const spots = part.map(at); return <G key={index}>
              {spots.length > 1 ? <Polyline points={spots.map(spot => `${spot.x.toFixed(1)},${spot.y.toFixed(1)}`).join(" ")} fill="none" stroke={line.color} strokeWidth={line.dashed ? 1.5 : 2} strokeDasharray={line.dashed ? [6, 4] : undefined} strokeLinejoin="round" /> : null}
              <Circle cx={spots[spots.length - 1].x} cy={spots[spots.length - 1].y} r={2.5} fill={line.color} />
            </G>; })}
        </G>)}
        {gapLines.map((gap, index) => { const from = at(gap.from), to = at(gap.to); return <Line key={index} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="#ef4444" opacity={gap.previous ? 0.5 : 1} strokeWidth={2} strokeDasharray={[6, 4]} />; })}
        {gaps.filter(gap => !gap.before || !gap.after).map((gap, index) => <Line key={index} x1={PAD + (gap.fromTs - gap.origin) / span * inner} x2={PAD + (gap.toTs - gap.origin) / span * inner} y1={height - 4} y2={height - 4} stroke="#ef4444" opacity={gap.previous ? 0.5 : 1} strokeWidth={2} strokeDasharray={[6, 4]} />)}
      </Svg> : null}
      {yLabel ? <Text pointerEvents="none" style={{ position: "absolute", left: PAD, top: 0, color: tokens.textMuted, fontSize: 10 }}>{yLabel(top)}</Text> : null}
    </Pressable>
    {xLabels ? <View style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: PAD }}>{xLabels.map((text, index) => <Text key={index} style={{ color: tokens.textMuted, fontSize: 10 }}>{text}</Text>)}</View> : null}
  </View>;
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  const { tokens } = useModuleText();
  return <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 14, rowGap: 4 }}>
    {items.map(item => <View key={item.label} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: item.color }} /><Text style={{ color: tokens.textMuted, fontSize: 11 }}>{item.label}</Text>
    </View>)}
  </View>;
}

/** Ring with one segment per part; only the track is drawn when there is no data. */
export function Doughnut({ size = 116, stroke = 15, parts, center }: { size?: number; stroke?: number; parts: { value: number; color: string }[]; center: string }) {
  const { tokens } = useModuleText();
  const radius = (size - stroke) / 2, half = size / 2, length = 2 * Math.PI * radius, total = parts.reduce((sum, part) => sum + Math.max(0, part.value), 0);
  let covered = 0;
  return <View style={{ alignItems: "center", justifyContent: "center", height: size + 8 }}>
    <Svg width={size} height={size}>
      <Circle cx={half} cy={half} r={radius} stroke={withAlpha(tokens.textMuted, 0.15)} strokeWidth={stroke} fill="none" />
      {total > 0 ? parts.map((part, index) => {
        const share = Math.max(0, part.value) / total, start = covered;
        covered += share;
        return share ? <G key={index} rotation={-90 + start * 360} originX={half} originY={half}><Circle cx={half} cy={half} r={radius} stroke={part.color} strokeWidth={stroke} fill="none" strokeDasharray={[share * length, length]} /></G> : null;
      }) : null}
    </Svg>
    <Text numberOfLines={1} style={{ position: "absolute", color: tokens.textPrimary, fontSize: 14, fontWeight: "700" }}>{center}</Text>
  </View>;
}

export function Meter({ value, color }: { value: number; color: string }) {
  const { tokens } = useModuleText();
  return <View style={{ height: 6, borderRadius: 3, overflow: "hidden", backgroundColor: withAlpha(tokens.textMuted, 0.15) }}>
    <View style={{ width: `${Math.min(100, Math.max(0, value))}%`, height: 6, borderRadius: 3, backgroundColor: color }} />
  </View>;
}
