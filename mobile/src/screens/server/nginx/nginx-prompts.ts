// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { nativeText } from "../../../i18n/native-text";

export const overviewPrompt = () => nativeText("Revisa NGINX en el servidor conectado con nginx.status y nginx.list_sites. Si tienes permiso, ejecuta nginx.test_config y lee errores recientes. Explica evidencias, prioriza problemas y propón pasos sin aplicar cambios.");
export const sitePrompt = (site: string, lines: string) => nativeText("Diagnostica el sitio NGINX {site} del servidor conectado. Usa nginx.inspect_site y nginx.tail_error_log con site={site} y lines={lines}. Explica evidencias y propón pasos sin aplicar cambios.", { site, lines });
/** The lines are never sent: the assistant reads them with its own tool. */
export const logsPrompt = (type: "error" | "access", site: string, lines: string) => nativeText("Analiza las últimas {lines} líneas del registro {type} de NGINX para {site}. Usa {tool}; explica causas y propón pasos sin aplicar cambios.",
  { type, lines, site: site || nativeText("global (omite el parámetro site)"), tool: type === "access" ? "nginx.tail_access_log" : "nginx.tail_error_log" });
