// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { nativeText } from "../../../i18n/native-text";

export type AuditEntry = { id?: string; eventType?: string; ip?: string | null; createdAt: string; severity?: string };

/** Words for an account event; the ones the panel does not know are shown readable. */
export function auditLabel(event?: string): string {
  switch (event) {
    case undefined: case "": return nativeText("Evento");
    case "login": return nativeText("Inicio de sesión");
    case "login_failed": return nativeText("Intento de login fallido");
    case "logout": return nativeText("Cierre de sesión");
    case "password_change": return nativeText("Cambio de contraseña");
    case "passkey_register": return nativeText("Passkey registrada");
    case "passkey_delete": return nativeText("Passkey eliminada");
    case "recovery_code_used": return nativeText("Código de recuperación usado");
    case "profile_update": return nativeText("Perfil actualizado");
    case "settings_update": return nativeText("Ajustes actualizados");
    case "2fa_enabled": return nativeText("2FA habilitado");
    case "2fa_disabled": return nativeText("2FA deshabilitado");
    default: return event.replace(/[_-]+/g, " ").replace(/^\w/, letter => letter.toUpperCase());
  }
}
export const auditOk = (entry: AuditEntry) => !entry.severity || entry.severity === "info";
