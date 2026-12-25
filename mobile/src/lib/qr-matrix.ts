// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import * as QRCode from "qrcode/lib/core/qrcode";

/** One SVG path with every dark module, inside the quiet zone scanners need. */
export function qrPath(value: string, quiet = 4): { size: number; path: string } {
  const { size, data } = QRCode.create(value, { errorCorrectionLevel: "M" }).modules;
  let path = "";
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (data[y * size + x]) path += `M${x + quiet} ${y + quiet}h1v1h-1z`;
  return { size: size + quiet * 2, path };
}
