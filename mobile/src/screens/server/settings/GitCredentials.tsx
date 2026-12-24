// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useState } from "react";
import { View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { callServerApi, getDirect } from "../../../api/serverApi";
import { InfoBox } from "../../../components/server/Form";
import type { ServerActions } from "../../../components/server/use-server-actions";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { Ti, type TiName } from "../../../features/app/Ti";
import { useServerResource } from "../../../hooks/useServerApi";
import { nativeText } from "../../../i18n/native-text";
import { localizeServerError } from "../../../lib/server-error-localization";
import { withAlpha, type ThemeTokens } from "../../../theme/colors";
import { GitSshDrawer } from "./GitSshDrawer";

type Look = { ops: ServerActions; tokens: ThemeTokens; language: string };
type Stored = { id: string; label: string; type: "https" | "ssh"; host: string; username?: string };
type Detected = { gitCredentials?: { host: string; username?: string }[]; gh?: { authenticated?: boolean; accounts?: { host: string; user?: string }[] }; sshKeys?: { name: string }[]; gitConfig?: { userName?: string; userEmail?: string; credentialHelper?: string } };
/** What the form writes: a new credential, a stored one, or an entry of the server's own file. */
export type GitTarget = { kind: "new" } | { kind: "stored"; id: string } | { kind: "server"; host: string; username: string };
export type GitDraft = { label: string; type: "https" | "ssh"; host: string; username: string; secret: string };
const EMPTY: GitDraft = { label: "", type: "https", host: "", username: "", secret: "" };

export function gitRequest(target: GitTarget, draft: GitDraft): { method: "POST" | "PUT"; path: string; body: unknown } {
  const label = draft.label.trim(), host = draft.host.trim(), username = draft.username.trim(), { type, secret } = draft;
  if (target.kind === "server") {
    if (!host || !username || !secret) throw new Error(nativeText("Completa host, usuario y token"));
    return { method: "POST", path: "/api/files/git/server/https", body: { host, username, secret, matchHost: target.host, matchUser: target.username } };
  }
  if (!label || !host || (target.kind === "new" && !secret)) throw new Error(nativeText("Completa etiqueta, host y secreto"));
  return target.kind === "stored" ? { method: "PUT", path: `/api/files/git/credentials/${encodeURIComponent(target.id)}`, body: { label, type, host, username, ...(secret ? { secret } : null) } }
    : { method: "POST", path: "/api/files/git/credentials", body: { label, type, host, ...(username ? { username } : null), secret } };
}

export function GitCredentials({ ops, tokens, language }: Look) {
  const get = (path: string) => callServerApi(ops.panelId, ops.token, "GET", path);
  const stored = useServerResource<{ enabled?: boolean; credentials?: Stored[] }>(() => get("/api/files/git/credentials"), [ops.panelId, ops.token]);
  const detected = useServerResource<Detected>(() => get("/api/files/git/detect"), [ops.panelId, ops.token]);
  const [target, setTarget] = useState<GitTarget>({ kind: "new" });
  const [draft, setDraft] = useState<GitDraft>(EMPTY);
  const [identity, setIdentity] = useState<{ userName?: string; userEmail?: string }>({});
  const [ssh, setSsh] = useState(false);
  const set = (patch: Partial<GitDraft>) => setDraft(last => ({ ...last, ...patch }));
  const reset = () => { setTarget({ kind: "new" }); setDraft(EMPTY); };
  const failed = nativeText("No se pudo aplicar el cambio en el servidor");
  const save = () => ops.attempt(async () => {
    const { method, path, body } = gitRequest(target, draft);
    await ops.send(method, path, body, nativeText("No se pudo guardar"));
    ops.notify(target.kind === "new" ? nativeText("Credencial guardada") : nativeText("Credencial actualizada"));
    reset();
    await (target.kind === "server" ? detected : stored).reload();
  });
  const ask = (title: string, message: string, confirmLabel: string, run: () => Promise<unknown>, done: string, list: { reload: () => Promise<void> }) =>
    ops.ask({ title, message, confirmLabel, run: async () => { await run(); ops.notify(done); await list.reload(); } });
  const deleteTitle = nativeText("Eliminar credencial"), remove = nativeText("Eliminar"), deleted = nativeText("Credencial eliminada");

  const small = (text: string, color = tokens.textMuted) => <Text style={{ color, fontSize: 12 }}>{text}</Text>;
  const caption = (text: string) => <Text style={{ color: tokens.textMuted, fontSize: 11, fontWeight: "600" }}>{text}</Text>;
  const row = (key: string, tag: string, name: string, detail: string | undefined, actions: { label: string; danger?: boolean; run: () => void }[], marked = false) => <View key={key} style={{ gap: 6, paddingVertical: 8, borderBottomWidth: 1, borderColor: tokens.border, backgroundColor: marked ? withAlpha(tokens.brand, 0.06) : "transparent" }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <Text style={{ color: tokens.textMuted, fontSize: 10, fontWeight: "700" }}>{tag.toUpperCase()}</Text>
      <Text numberOfLines={1} style={{ flex: 1, color: tokens.textPrimary, fontSize: 13 }}>{name}{detail ? ` · ${detail}` : ""}</Text>
    </View>
    <View style={{ flexDirection: "row", gap: 8 }}>{actions.map(action => <Button key={action.label} size="sm" variant={action.danger ? "danger" : "secondary"} label={action.label} disabled={ops.busy} onPress={action.run} />)}</View>
  </View>;
  const heading = (icon: TiName, title: string, text: string, action: React.ReactNode) => <View style={{ gap: 8, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: tokens.border }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Ti name={icon} size={18} color={tokens.textPrimary} /><Text style={{ flex: 1, color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{title}</Text></View>
    {small(text)}{action}
  </View>;

  const list = stored.data?.credentials ?? [], found = detected.data, config = found?.gitConfig ?? {};
  const https = (found?.gitCredentials ?? []).filter(item => item.host), accounts = found?.gh?.authenticated ? (found.gh.accounts ?? []).filter(item => item.host) : [], keys = (found?.sshKeys ?? []).filter(item => item.name);
  const nothing = !https.length && !accounts.length && !keys.length && !config.credentialHelper && !config.userName && !config.userEmail;
  const plain = { autoCapitalize: "none", autoCorrect: false, autoComplete: "off" } as const;
  return <View style={{ gap: 14, paddingTop: 12, borderTopWidth: 1, borderColor: tokens.border }}>
    {heading("brand-github", nativeText("Conecta tu cuenta GitHub"), nativeText("Vincula tu cuenta para utilizar LUXIPANEL. Los aportes se atribuirán a tu identidad de GitHub."),
      <Button size="sm" variant="secondary" style={{ alignSelf: "flex-start" }} label={nativeText("Conectar cuenta")} icon={<Ti name="external-link" size={15} />} onPress={() => { const base = getDirect(ops.panelId)?.baseUrl; if (base) void WebBrowser.openBrowserAsync(`${base}/connect-github`); }} />)}
    {heading("key", "GitHub · SSH", nativeText("Diagnostica y configura la llave SSH que usa cada usuario Linux para GitHub"),
      <Button size="sm" variant="secondary" style={{ alignSelf: "flex-start" }} label={nativeText("Gestionar SSH")} icon={<Ti name="settings" size={15} />} onPress={() => setSsh(true)} />)}

    <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{nativeText("Credenciales Git")}</Text>
    {stored.error ? small(localizeServerError(stored.error), tokens.danger) : stored.data?.enabled === false ? <InfoBox tone="warn">{nativeText("Las credenciales están deshabilitadas: configura GIT_ENCRYPTION_KEY en el backend.")}</InfoBox>
      : stored.data && !list.length ? small(nativeText("Sin credenciales guardadas.")) : null}
    {list.map(item => row(item.id, item.type, item.label, [item.host, item.username].filter(Boolean).join(" · "), [
      { label: nativeText("Editar"), run: () => { setTarget({ kind: "stored", id: item.id }); setDraft({ label: item.label, type: item.type === "ssh" ? "ssh" : "https", host: item.host, username: item.username ?? "", secret: "" }); } },
      { label: remove, danger: true, run: () => ask(deleteTitle, nativeText("¿Eliminar esta credencial Git?"), remove, async () => { await ops.send("DELETE", `/api/files/git/credentials/${encodeURIComponent(item.id)}`, undefined, nativeText("No se pudo eliminar")); if (target.kind === "stored" && target.id === item.id) reset(); }, deleted, stored) },
    ], target.kind === "stored" && target.id === item.id))}

    {found ? nothing ? small(nativeText("No se detectaron credenciales git configuradas en el servidor.")) : <View style={{ gap: 12, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: withAlpha(tokens.success, 0.3), backgroundColor: withAlpha(tokens.success, 0.05) }}>
      {small(nativeText("Configuradas en el servidor (se usan automáticamente)"), tokens.success)}
      {https.length ? <View>{caption(nativeText("HTTPS (~/.git-credentials)"))}{https.map(item => { const host = item.host.toLowerCase(), username = item.username ?? ""; return row(`${host}/${username}`, "https", host, username, [
        { label: nativeText("Editar"), run: () => { setTarget({ kind: "server", host, username }); setDraft(last => ({ label: last.label.trim() || host, type: "https", host, username, secret: "" })); } },
        { label: remove, danger: true, run: () => ask(deleteTitle, nativeText("¿Eliminar esta credencial HTTPS del servidor (~/.git-credentials)?"), remove, async () => { await ops.send("POST", "/api/files/git/server/https/delete", { host, ...(username ? { username } : null) }, failed); if (target.kind === "server" && target.host === host) reset(); }, deleted, detected) },
      ], target.kind === "server" && target.host === host && target.username === username); })}</View> : null}
      {accounts.length ? <View>{caption(nativeText("GitHub CLI"))}{accounts.map(item => { const host = item.host.toLowerCase(); return row(`${host}/${item.user}`, "gh", host, item.user, [
        { label: nativeText("Cerrar sesión"), danger: true, run: () => ask(nativeText("Cerrar sesión"), nativeText("¿Cerrar la sesión de GitHub CLI para este host?"), nativeText("Cerrar sesión"), () => ops.send("POST", "/api/files/git/server/gh/logout", { host }, failed), nativeText("Sesión de gh cerrada"), detected) },
      ]); })}</View> : null}
      {keys.length ? <View>{caption(nativeText("Llaves SSH"))}{keys.map(item => row(item.name, "ssh", item.name, undefined, [
        { label: remove, danger: true, run: () => ask(deleteTitle, nativeText("Vas a ELIMINAR esta llave SSH del servidor. Es destructivo y puede romper accesos/deploys. ¿Continuar?"), remove, () => ops.send("POST", "/api/files/git/server/ssh/delete", { name: item.name }, failed), deleted, detected) },
      ]))}</View> : null}
      {caption(nativeText("Identidad git (global)"))}
      <Input value={identity.userName ?? config.userName ?? ""} onChangeText={userName => setIdentity(last => ({ ...last, userName }))} placeholder={nativeText("Nombre (user.name)")} />
      <Input value={identity.userEmail ?? config.userEmail ?? ""} onChangeText={userEmail => setIdentity(last => ({ ...last, userEmail }))} placeholder={nativeText("Email (user.email)")} keyboardType="email-address" {...plain} />
      <Button size="sm" variant="secondary" style={{ alignSelf: "flex-start" }} label={nativeText("Guardar")} disabled={ops.busy} onPress={() => void ops.attempt(async () => {
        await ops.send("POST", "/api/files/git/server/config", { userName: identity.userName ?? config.userName ?? "", userEmail: identity.userEmail ?? config.userEmail ?? "" }, failed);
        ops.notify(nativeText("Identidad git actualizada")); await detected.reload(); setIdentity({});
      })} />
      {config.credentialHelper ? small(`helper: ${config.credentialHelper}`) : null}
    </View> : null}

    <View style={{ gap: 10 }}>
      {target.kind === "server" ? null : <>
        <Input value={draft.label} onChangeText={label => set({ label })} placeholder={nativeText("Etiqueta (ej. GitHub personal)")} accessibilityLabel={nativeText("Etiqueta (ej. GitHub personal)")} />
        <Select value={draft.type} onChange={type => set({ type: type === "ssh" ? "ssh" : "https" })} options={[{ value: "https", label: nativeText("HTTPS (token de acceso)") }, { value: "ssh", label: nativeText("SSH (clave)") }]} />
      </>}
      <Input value={draft.host} onChangeText={host => set({ host })} placeholder={nativeText("host (github.com)")} accessibilityLabel={nativeText("host (github.com)")} {...plain} />
      <Input value={draft.username} onChangeText={username => set({ username })} placeholder={nativeText("usuario (opcional, https)")} accessibilityLabel={nativeText("usuario (opcional, https)")} {...plain} />
      <Input value={draft.secret} onChangeText={secret => set({ secret })} multiline={draft.type === "ssh"} secureTextEntry={draft.type !== "ssh"} secureToggle={draft.type !== "ssh"} {...plain}
        placeholder={target.kind === "stored" ? nativeText("Dejar en blanco para mantener el secreto actual") : target.kind === "server" ? nativeText("Token requerido para actualizar la entrada del servidor") : nativeText("Token de acceso (https) o clave privada SSH")} />
      {small(nativeText("Se cifra en reposo (AES-256-GCM); nunca se muestra de nuevo ni viaja en línea de comandos."))}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Button size="sm" label={target.kind === "new" ? nativeText("Guardar credencial") : target.kind === "stored" ? nativeText("Actualizar credencial") : nativeText("Actualizar en el servidor")} disabled={ops.busy || (target.kind !== "server" && stored.data?.enabled === false)} onPress={() => void save()} />
        {target.kind !== "new" ? <Button size="sm" variant="ghost" label={nativeText("Cancelar")} onPress={reset} /> : null}
      </View>
    </View>
    {ssh ? <GitSshDrawer ops={ops} tokens={tokens} language={language} onClose={() => setSsh(false)} /> : null}
  </View>;
}
