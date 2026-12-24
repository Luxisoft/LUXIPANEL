// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { nativeText } from "../../../i18n/native-text";
import type { FirewallRule } from "../native-firewall-logic";

export const analyzePrompt = () => nativeText("Realiza un análisis general de seguridad del firewall del servidor conectado. Revisa el estado de UFW y de Fail2ban (usa las herramientas firewall.ufw_status y firewall.fail2ban_status), identifica riesgos, puertos expuestos y configuraciones débiles, y entrégame recomendaciones priorizadas con los comandos para aplicarlas.");
export const rulesPrompt = () => nativeText("Analiza el firewall UFW del servidor conectado: revisa su estado y las reglas actuales (usa la herramienta firewall.ufw_status) y sugiéreme reglas UFW inteligentes para mejorar la seguridad sin romper los servicios en uso. Para cada regla propuesta explica el porqué e incluye el comando `ufw` exacto para aplicarla.");
export const bansPrompt = () => nativeText("Analiza Fail2ban en el servidor conectado: revisa las jails configuradas y las IPs baneadas (usa la herramienta firewall.fail2ban_status) y sugiéreme baneos y mejoras de configuración para protegerlo de ataques de fuerza bruta. Indica jail, IP/rango y motivo, y los comandos para aplicarlo.");
export const rulePrompt = (rule: FirewallRule, proto: string) => nativeText("Analiza esta regla UFW existente del servidor conectado. Explica qué tráfico permite o bloquea, evalúa sus riesgos y sugiere si debe mantenerse, ajustarse o reemplazarse. Si propones cambios, incluye los comandos exactos.\n\nRegla #{number}\nAcción: {action}\nDestino/puerto: {to}\nOrigen: {from}\nProtocolo: {proto}\nComentario: {comment}",
  { number: rule.number, action: rule.action || "—", to: rule.to || "—", from: rule.from || "—", proto, comment: rule.comment || "—" });
