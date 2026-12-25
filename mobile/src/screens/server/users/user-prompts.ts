// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { nativeText } from "../../../i18n/native-text";
import type { ServerUser } from "./types";

/** Request for the assistant about what a system user did, with the web's own words. */
export function activityQuestion(user: ServerUser, connections: number, lastLogin: string): string {
  const username = user.username, homeDir = user.homeDir ?? "—";
  const displaySuffix = user.displayName ? ` (${user.displayName})` : "";
  return [
    nativeText('Investiga y resume la actividad del usuario del sistema "{username}"{displaySuffix} en este servidor durante los ÚLTIMOS 30 DÍAS.', { username, displaySuffix }),
    "",
    nativeText("Datos conocidos (módulo Usuarios de LUXIPANEL):"),
    nativeText("- Usuario Linux: {username}", { username }),
    nativeText("- UID/GID: {uidGid}", { uidGid: `${user.systemUid ?? user.uid ?? "—"}/${user.systemGid ?? user.gid ?? "—"}` }),
    nativeText("- Home: {homeDir}", { homeDir }),
    nativeText("- Grupos: {groupsLabel}", { groupsLabel: user.groups?.join(", ") || "—" }),
    nativeText("- Módulos del panel: {modulesLabel}", { modulesLabel: user.modules?.join(", ") || "—" }),
    nativeText("- Último acceso (panel): {lastLogin}", { lastLogin }),
    nativeText("- Conexiones activas ahora: {connections}", { connections }),
    "",
    nativeText("Por favor:"),
    nativeText("1. Revisa inicios de sesión y sesiones SSH/locales (p.ej. `last {username}`, `lastlog -u {username}`, `/var/log/auth.log` o `journalctl _COMM=sshd`), con IPs de origen y fallos de autenticación.", { username }),
    nativeText("2. Revisa uso de sudo y comandos relevantes si hay registro disponible."),
    nativeText("3. Revisa archivos modificados recientemente bajo su home ({homeDir}) y cambios que haya hecho.", { homeDir }),
    nativeText("4. Señala patrones inusuales o señales de riesgo (horarios raros, IPs desconocidas, escaladas de privilegios, fuerza bruta)."),
    nativeText("5. Acota TODO a los últimos 30 días."),
    "",
    nativeText("Usa las herramientas de servidor disponibles (terminal/SSH, logs) para obtener datos reales; no inventes. Entrega un resumen claro y conciso con los hallazgos y, si procede, recomendaciones."),
  ].join("\n");
}

/** Request for help with the user form. The password never leaves the form. */
export function userFormQuestion(editing: boolean, form: { username: string; displayName: string; email: string; groups: string[]; enabled: boolean }): string {
  const params = {
    username: form.username.trim() || nativeText("sin definir"),
    displayName: form.displayName.trim() || "—",
    email: form.email.trim() || "—",
    groups: form.groups.join(", ") || nativeText("ninguno"),
    enabled: form.enabled ? nativeText("Disponible") : nativeText("Bloqueado"),
  };
  return editing
    ? nativeText("Ayúdame a revisar la edición propuesta para este usuario Linux del servidor conectado. Explica el impacto de sus grupos y permisos, detecta riesgos y recomienda los ajustes necesarios. No solicites ni expongas contraseñas.\n\nUsuario: {username}\nNombre: {displayName}\nEmail: {email}\nGrupos: {groups}\nEstado: {enabled}", params)
    : nativeText("Ayúdame a crear correctamente este usuario Linux en el servidor conectado. Explica qué grupos y permisos convienen, detecta riesgos y recomienda los ajustes necesarios antes de guardarlo. No solicites ni expongas contraseñas.\n\nUsuario: {username}\nNombre: {displayName}\nEmail: {email}\nGrupos: {groups}\nEstado: {enabled}", params);
}

/** Only members of these groups may change the password of someone else; the server checks it again. */
export const mayChangePasswords = (me?: ServerUser) => !!me?.groups?.some(group => ["sudo", "wheel"].includes(group.trim().toLowerCase()));
