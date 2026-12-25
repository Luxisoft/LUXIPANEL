// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { callServerApi, type GatewayResponse } from "../../../api/serverApi";

export type GraphProject = { id: string; title: string; path?: string; parentId?: string | null; graphIndex?: { enabled?: boolean; status?: string; lastIndexedAt?: string } };
export type Catalog = { availability?: { available?: boolean; reason?: string }; projects?: GraphProject[] };
export type GraphIndex = { name: string; root_path: string };
export type GraphNode = { id: string | number; name?: string; qualified_name?: string; label?: string; file_path?: string; x: number; y: number; z: number };
export type GraphLayout = { nodes: GraphNode[]; edges: { source: string | number; target: string | number }[] };

/** The graph service answers through the panel, only to administrators and for its own server. */
export async function graphApi<T>(panelId: string, token: string, method: "GET" | "POST" | "DELETE", path: string, body?: unknown): Promise<GatewayResponse<T>> {
  const response = await callServerApi<T & { error?: unknown }>(panelId, token, method, `/cgraph/${path}`, body);
  // Without the service another page answers here, and it is not JSON.
  return response.ok && (!response.data || typeof response.data !== "object" || response.data.error) ? { ...response, ok: false } : response;
}
export async function graphTool<T>(panelId: string, token: string, name: string, args: Record<string, unknown>): Promise<GatewayResponse<T>> {
  const response = await graphApi<{ result?: { content?: { text?: string }[] } }>(panelId, token, "POST", "rpc", { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } });
  if (!response.ok) return response as GatewayResponse<T>;
  try { return { ...response, data: JSON.parse(response.data?.result?.content?.[0]?.text ?? "{}") as T }; }
  catch { return { ...response, ok: false, data: undefined }; }
}

const clean = (path: string) => path.replace(/\/+$/, "") || "/";
/** Projects without a visible parent, by title. */
export function rootProjects(projects: GraphProject[]): GraphProject[] {
  const ids = new Set(projects.map(project => project.id));
  return projects.filter(project => !project.parentId || !ids.has(project.parentId)).sort((a, b) => a.title.localeCompare(b.title));
}
/** Indexes made from the folder of the project or from one inside it. */
export function projectIndexes(project: GraphProject | undefined, indexes: GraphIndex[]): GraphIndex[] {
  if (!project?.path) return [];
  const root = clean(project.path), inside = root === "/" ? root : `${root}/`;
  return indexes.filter(index => index.name && index.root_path && (clean(index.root_path) === root || clean(index.root_path).startsWith(inside))).sort((a, b) => a.root_path.localeCompare(b.root_path));
}
export const indexLabel = (project: GraphProject, index: GraphIndex) => clean(index.root_path) === clean(project.path!) ? project.title : clean(index.root_path).slice(clean(project.path!).length).replace(/^\//, "");

export const COLORS = ["#8b5cf6", "#14b8a6", "#f59e0b", "#60a5fa", "#f472b6", "#a3e635"];
/** Each kind of symbol keeps the colour it has in the web. */
export const colorOf = (label = "") => [...label].reduce((sum, char) => sum + char.charCodeAt(0), 0) % COLORS.length;
export const matches = (node: GraphNode, query: string) => !query || `${node.name} ${node.qualified_name} ${node.file_path}`.toLowerCase().includes(query.toLowerCase());

export type View3D = { yaw: number; pitch: number; zoom: number; panX: number; panY: number };
export const FRONT: View3D = { yaw: 0, pitch: 0, zoom: 1, panX: 0, panY: 0 };
export type Bounds = { x: number; y: number; z: number; radius: number };
export function boundsOf(nodes: GraphNode[]): Bounds {
  const middle = (axis: "x" | "y" | "z") => {
    let low = Infinity, high = -Infinity;
    for (const node of nodes) { const value = node[axis] || 0; if (value < low) low = value; if (value > high) high = value; }
    return nodes.length ? (low + high) / 2 : 0;
  };
  const x = middle("x"), y = middle("y"), z = middle("z");
  let radius = 1;
  for (const node of nodes) radius = Math.max(radius, Math.hypot((node.x || 0) - x, (node.y || 0) - y, (node.z || 0) - z));
  return { x, y, z, radius };
}
export type Point = { x: number; y: number };
/** Screen position of every node, seen in perspective with the whole graph fitting at zoom 1. */
export function projectNodes(nodes: GraphNode[], bounds: Bounds, view: View3D, width: number, height: number): Point[] {
  const cosY = Math.cos(view.yaw), sinY = Math.sin(view.yaw), cosX = Math.cos(view.pitch), sinX = Math.sin(view.pitch);
  const distance = bounds.radius * 3, scale = Math.min(width, height) / 2 / bounds.radius * 0.9 * view.zoom;
  return nodes.map(node => {
    const x = (node.x || 0) - bounds.x, y = (node.y || 0) - bounds.y, z = (node.z || 0) - bounds.z;
    const turned = x * cosY + z * sinY, depth = z * cosY - x * sinY;
    const factor = scale * distance / (distance - (y * sinX + depth * cosX));
    return { x: width / 2 + view.panX + turned * factor, y: height / 2 + view.panY - (y * cosX - depth * sinX) * factor };
  });
}
/** Closest node to the finger, or -1 when none is within reach. */
export function nodeAt(points: Point[], x: number, y: number, reach = 24): number {
  let found = -1, best = reach;
  points.forEach((point, index) => { const distance = Math.hypot(point.x - x, point.y - y); if (distance <= best) { best = distance; found = index; } });
  return found;
}
