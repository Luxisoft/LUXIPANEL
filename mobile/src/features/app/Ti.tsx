import React from "react";
import Svg, { Path } from "react-native-svg";
import paths from "./tabler-paths.json";

/** Every outline icon the web uses (Tabler 3.44.0, MIT), by its `ti-*` name without the prefix. */
export type TiName = keyof typeof paths;

export function Ti({ name, size = 18, color = "currentColor" }: { name: TiName; size?: number; color?: string }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    {paths[name].map((d, index) => <Path key={index} d={d} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />)}
  </Svg>;
}
