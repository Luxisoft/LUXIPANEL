// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { isValidElement, type ReactNode } from "react";
import * as Clipboard from "expo-clipboard";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { nativeText } from "../i18n/native-text";

/** The text a cell shows, so exports never reveal more than the table does. */
export function cellText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(cellText).filter(Boolean).join(" ");
  if (!isValidElement<{ children?: ReactNode; label?: ReactNode }>(node)) return "";
  return cellText(node.props.children) || cellText(node.props.label);
}

/** Spreadsheets run cells that start with these characters as formulas. */
const csvCell = (text: string) => {
  const safe = /^[=+\-@\t\r]/.test(text) && !/^[+-]?\d+([.,]\d+)?$/.test(text) ? `'${text}` : text;
  return /[",;\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
export const toCsv = (cells: string[][]) => `\uFEFF${cells.map((line) => line.map(csvCell).join(",")).join("\r\n")}`;
export const toClipboardText = (cells: string[][]) => cells.map((line) => line.map((cell) => cell.replace(/[\t\r\n]+/g, " ")).join("\t")).join("\n");

export const copyCells = (cells: string[][]) => Clipboard.setStringAsync(toClipboardText(cells));

export async function shareCsv(name: string, cells: string[][]): Promise<void> {
  if (!FileSystem.cacheDirectory || !await Sharing.isAvailableAsync()) throw new Error(nativeText("No se puede compartir el archivo en este dispositivo."));
  const safeName = name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "table";
  const uri = `${FileSystem.cacheDirectory}${safeName}-${new Date().toISOString().slice(0, 10)}.csv`;
  await FileSystem.writeAsStringAsync(uri, toCsv(cells));
  await Sharing.shareAsync(uri, { mimeType: "text/csv" });
}
