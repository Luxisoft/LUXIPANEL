// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useContext, useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { FormSubmissionContext } from "../../../components/server/form-submission-context";
import { ModuleLoading } from "../../../components/server/ModuleLoading";
import { Checkbox, ConfirmDialog, DialogFooter, Field, InfoBox } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { sendToServer } from "../../../components/server/use-server-actions";
import { nativeText } from "../../../i18n/native-text";
import { localizeServerError } from "../../../lib/server-error-localization";
import { useModuleText } from "../module-kit";
import { Note, readServer, reasonOf, Row, type Notify, type Panel } from "./files-ui";
import { baseName, query, type Entry, type PrivacyStatus, type PublishCandidate, type Recommend } from "./files-types";

export type ApplyTo = "all" | "files" | "dirs";
export const validMode = (mode: string) => /^[0-7]{3,4}$/.test(mode);
/** "755" → rwxr-xr-x */
export const symbolic = (mode: string) => mode.slice(-3).split("").map(digit => { const n = Number(digit); return `${n & 4 ? "r" : "-"}${n & 2 ? "w" : "-"}${n & 1 ? "x" : "-"}`; }).join("");
/** Turns one box of the grid on or off, keeping a special first digit. */
export function toggleBit(mode: string, who: 0 | 1 | 2, bit: 4 | 2 | 1): string {
  const digits = (validMode(mode) ? mode : "000").split(""), at = digits.length - 3 + who;
  digits[at] = String(Number(digits[at]) ^ bit);
  return digits.join("");
}
/** Request that saves the permissions of an entry, alone or with what it contains. */
export function modeRequest(path: string, mode: string, recursive: ApplyTo | null, custom?: { files: string; dirs: string }) {
  return recursive ? { path: "/api/files/chmod-recursive", body: { path, fileMode: custom?.files || "644", dirMode: custom?.dirs || "755", applyTo: recursive } } : { path: "/api/files/chmod", body: { path, mode } };
}

const fetchRecommendation = (panelId: string, token: string, path: string) => readServer<Recommend>(panelId, token, `/api/files/permissions/recommend?${query({ path })}`, nativeText("No se pudieron cargar los permisos"));

export function PermissionsDrawer({ panelId, token, entry, canPrivacy, onClose, onDone, notify = () => {} }: Panel & { entry: Entry; canPrivacy?: boolean; onClose: () => void; onDone: (message: string) => void; notify?: Notify }) {
  const { t, tokens, language } = useModuleText();
  const [mode, setMode] = useState(/^[0-7]{3,4}$/.test(entry.mode ?? "") ? entry.mode! : ""), [advice, setAdvice] = useState<Recommend | null>(null), [error, setError] = useState("");
  const [recursive, setRecursive] = useState(false), [applyTo, setApplyTo] = useState<ApplyTo>("all"), [files, setFiles] = useState("644"), [dirs, setDirs] = useState("755");
  useEffect(() => {
    let alive = true;
    fetchRecommendation(panelId, token, entry.path).then(data => { if (alive && data) { setAdvice(data); setMode(old => old || data.mode || ""); } }, cause => { if (alive) setError(localizeServerError(reasonOf(cause))); });
    return () => { alive = false; };
  }, [panelId, token, entry.path]);
  const submit = async () => {
    if (!recursive && !validMode(mode)) throw new Error(t("El modo debe tener 3 o 4 cifras del 0 al 7."));
    if (recursive && !(validMode(files) && validMode(dirs))) throw new Error(t("El modo debe tener 3 o 4 cifras del 0 al 7."));
    const request = modeRequest(entry.path, mode, recursive ? applyTo : null, { files, dirs });
    const reply = await sendToServer(panelId, token, "PUT", request.path, request.body);
    if (!reply.ok) throw new Error(reply.error ?? t("Error al cambiar permisos"));
    onDone(recursive ? t("Permisos aplicados a la carpeta") : t("Permisos actualizados"));
  };
  const digits = (validMode(mode) ? mode : "000").slice(-3).split("").map(Number);
  const usual = files === "644" && dirs === "755";
  const people = [t("Usuario"), t("Grupo"), t("Otros")], rights = [[t("Lectura"), 4], [t("Escritura"), 2], [t("Ejecución"), 1]] as [string, 4 | 2 | 1][];
  const label = advice?.level === "danger" ? t("⚠ Permisos peligrosos") : advice?.level === "warning" ? t("Permisos mejorables") : t("✓ Permisos correctos");
  const radio = (value: ApplyTo, text: string) => <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: applyTo === value }} onPress={() => setApplyTo(value)} style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 36 }}>
    <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: applyTo === value ? tokens.brand : tokens.border, alignItems: "center", justifyContent: "center" }}>{applyTo === value ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: tokens.brand }} /> : null}</View>
    <Text style={{ flex: 1, color: tokens.textSecondary, fontSize: 13 }}>{text}</Text>
  </Pressable>;
  return <FormDrawer visible onClose={onClose} title={t("Permisos")} language={language} footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} onSubmit={submit} submitLabel={t("Guardar permisos")} />}>
    <Note>{entry.path}</Note>
    {error ? <Note danger>{error}</Note> : null}
    {advice ? <InfoBox tone={advice.level === "danger" ? "danger" : advice.level === "warning" ? "warn" : "info"}><View style={{ gap: 6 }}>
      <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{t("{label} · recomendado {recommended}", { label, recommended: advice.recommended ?? "—" })}</Text>
      {(advice.reasons ?? []).map(reason => <Note key={reason}>• {reason}</Note>)}
      {advice.recommended && advice.recommended !== mode ? <Button size="sm" variant="secondary" label={t("Corregir")} onPress={() => setMode(advice.recommended!)} style={{ alignSelf: "flex-start" }} /> : null}
    </View></InfoBox> : null}
    <View style={{ opacity: recursive ? 0.45 : 1 }}>
      <View style={{ flexDirection: "row", paddingBottom: 8 }}><View style={{ flex: 1.2 }} />{people.map(name => <Text key={name} style={{ flex: 1, textAlign: "center", color: tokens.textMuted, fontSize: 12, fontWeight: "600" }}>{name}</Text>)}</View>
      {rights.map(([name, bit]) => <View key={bit} style={{ flexDirection: "row", alignItems: "center", minHeight: 38, borderTopWidth: 1, borderColor: tokens.border }}>
        <Text style={{ flex: 1.2, color: tokens.textSecondary, fontSize: 13 }}>{name}</Text>
        {([0, 1, 2] as const).map(who => <View key={who} accessible accessibilityLabel={`${people[who]}: ${name}`} style={{ flex: 1, alignItems: "center" }}><Checkbox disabled={recursive} value={!!(digits[who] & bit)} onChange={() => setMode(toggleBit(mode, who, bit))} /></View>)}
      </View>)}
    </View>
    <Field label={t("Modo octal")} hint={validMode(mode) ? symbolic(mode) : undefined}><Input value={mode} onChangeText={setMode} placeholder="644" keyboardType="number-pad" maxLength={4} editable={!recursive} /></Field>
    {entry.isDir ? <>
      <Checkbox value={recursive} onChange={setRecursive} label={t("Aplicar a toda la carpeta (recursivo)")} />
      {recursive ? <View accessibilityRole="radiogroup">
        {radio("all", usual ? t("Archivos a 644 y carpetas a 755 (recomendado)") : t("Archivos y carpetas"))}
        {radio("files", files === "644" ? t("Solo archivos (644)") : t("Solo archivos"))}
        {radio("dirs", dirs === "755" ? t("Solo carpetas (755)") : t("Solo carpetas"))}
        <View style={{ flexDirection: "row", gap: 10, paddingTop: 10 }}>
          <View style={{ flex: 1 }}><Field label={t("Modo de los archivos")}><Input value={files} onChangeText={setFiles} keyboardType="number-pad" maxLength={4} /></Field></View>
          <View style={{ flex: 1 }}><Field label={t("Modo de las carpetas")}><Input value={dirs} onChangeText={setDirs} keyboardType="number-pad" maxLength={4} /></Field></View>
        </View>
      </View> : null}
      {canPrivacy ? <PrivacySection panelId={panelId} token={token} dir={entry.path} onToast={notify} /> : null}
    </> : null}
  </FormDrawer>;
}

/** User and password in front of a folder, and publishing it under a site of nginx. */
export function PrivacySection({ panelId, token, dir, onToast }: Panel & { dir: string; onToast: Notify }) {
  const { t, tokens } = useModuleText();
  const [status, setStatus] = useState<PrivacyStatus | null>(null), [sites, setSites] = useState<PublishCandidate[] | null>(null), [error, setError] = useState(""), [formError, setFormError] = useState("");
  const [username, setUsername] = useState(""), [password, setPassword] = useState(""), [realm, setRealm] = useState("");
  const [site, setSite] = useState(""), [urlPath, setUrlPath] = useState(`/${baseName(dir)}/`), [busy, setBusy] = useState<"" | "protect" | "publish">("");
  const [question, setQuestion] = useState<{ title: string; message: string; label: string; run: () => Promise<void> } | null>(null);
  const form = useContext(FormSubmissionContext), pending = useRef(false), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const reload = async () => {
    try {
      const next = await readServer<PrivacyStatus>(panelId, token, `/api/files/privacy?${query({ path: dir })}`);
      if (!alive.current) return;
      setStatus(next); setError("");
      if (next?.protected && !next.enforcement?.enforced && next.enforcement?.reason === "no-site") {
        const list = await readServer<PublishCandidate[]>(panelId, token, `/api/files/privacy/sites?${query({ path: dir })}`).catch(() => []);
        if (alive.current) { setSites(Array.isArray(list) ? list : []); setSite(old => old || (Array.isArray(list) ? list[0]?.domain : "") || ""); }
      }
    } catch (cause) { if (alive.current) setError(localizeServerError(reasonOf(cause))); }
  };
  useEffect(() => { void reload(); }, [panelId, token, dir]);
  const post = async (path: string, body: object, failure: string) => {
    const reply = await sendToServer(panelId, token, "POST", `/api/files/privacy/${path}`, body);
    if (!reply.ok) throw new Error(reply.error ?? failure);
  };
  const submit = async (kind: "protect" | "publish", work: () => Promise<void>) => {
    if (pending.current) return;
    pending.current = true; setBusy(kind); setFormError(""); form?.setPending(true);
    try { await work(); void reload(); } catch (cause) { if (alive.current) setFormError(localizeServerError(reasonOf(cause))); }
    finally { pending.current = false; if (alive.current) setBusy(""); form?.setPending(false); }
  };
  const protect = () => submit("protect", async () => {
    if (!username.trim() || !password) throw new Error(t("Indica usuario y contraseña"));
    await post("protect", { path: dir, username: username.trim(), password, ...(realm.trim() ? { realm: realm.trim() } : {}) }, t("No se pudo proteger la carpeta"));
    onToast(t("Carpeta protegida con contraseña")); setUsername(""); setPassword("");
  });
  const publish = () => submit("publish", async () => {
    const chosen = sites?.find(item => item.domain === site);
    if (!chosen) throw new Error(t("Elige un dominio nginx"));
    await post("publish", { path: dir, domain: chosen.domain, site: chosen.site, urlPath: urlPath.trim() || undefined, tls: true }, t("No se pudo publicar la carpeta"));
    onToast(t("Carpeta publicada"));
  });
  const isProtected = !!status?.protected, active = !!status?.enforcement?.enforced, url = status?.enforcement?.publicUrl, users = status?.users ?? [];
  const reason = status?.enforcement?.reason === "no-site" ? t("esta carpeta no pertenece a ningún sitio de nginx, así que no se puede aplicar") : t("nginx aún no la aplica");
  const domain = url?.replace(/^https?:\/\//, "").split("/")[0] ?? "";
  return <View style={{ gap: 12, borderTopWidth: 1, borderColor: tokens.border, paddingTop: 16 }}>
    <Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "700" }}>{t("Privacidad del directorio")}</Text>
    <Note>{t("Protege esta carpeta con usuario y contraseña (HTTP Basic vía .htaccess).")}</Note>
    {error ? <Note danger>{error}</Note> : !status ? <ModuleLoading label={t("Cargando…")} /> : <>
      <Text style={{ color: !isProtected ? tokens.textMuted : active ? tokens.success : tokens.warning, fontSize: 12 }}>
        {!isProtected ? t("Sin protección") : active ? `🔒 ${t("Activa en nginx")} · ${t("{n} usuario(s)", { n: users.length })}` : `⚠ ${t("Credenciales guardadas, pero NO activa")} — ${reason}`}</Text>
      {url ? <><Text selectable numberOfLines={2} style={{ color: tokens.brand, fontSize: 12 }}>{url}</Text><Row>
        <Button size="sm" variant="secondary" label={t("Copiar URL")} onPress={() => void Clipboard.setStringAsync(url).then(() => onToast(t("URL copiada")), () => onToast(t("No se pudo copiar"), true))} />
        <Button size="sm" variant="ghost" label={t("Retirar publicación")} onPress={() => setQuestion({ title: t("Retirar publicación"), message: t("¿Retirar la carpeta de {domain}? Los archivos no se borran.", { domain }), label: t("Retirar publicación"), run: async () => { await post("unpublish", { path: dir, domain }, t("No se pudo completar la operación.")); onToast(t("Publicación retirada")); } })} />
      </Row></> : null}
      {isProtected && !active && status.enforcement?.reason === "no-site" ? <View style={{ gap: 10 }}>
        <Note>{t("Esta carpeta no la sirve ningún sitio de nginx. Elige un dominio nginx para publicarla y obtener una URL con acceso por usuario y contraseña:")}</Note>
        {!sites ? <Note>{t("Cargando dominios…")}</Note> : !sites.length ? <Note>{t("No hay dominios nginx disponibles")}</Note> : <>
          <Select value={site} onChange={setSite} options={sites.map(item => ({ value: item.domain, label: item.domain }))} />
          <Input value={urlPath} onChangeText={setUrlPath} autoCapitalize="none" autoCorrect={false} />
          <Button size="sm" label={t("Publicar")} loading={busy === "publish"} disabled={!!busy} onPress={() => void publish()} />
          <Note>{t("Se intentará HTTPS automático (Certbot) si el sitio elegido aún no tiene TLS.")}</Note>
        </>}
      </View> : null}
      {users.map(user => <View key={user} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text numberOfLines={1} style={{ flex: 1, color: tokens.textSecondary, fontSize: 13 }}>{user}</Text>
        <Button size="sm" variant="danger" label={t("Quitar")} onPress={() => setQuestion({ title: t("Quitar usuario"), message: t("¿Quitar el acceso de \"{name}\" a esta carpeta?", { name: user }), label: t("Quitar"), run: async () => { await post("user/remove", { path: dir, username: user }, t("No se pudo eliminar el usuario")); onToast(t("Usuario eliminado")); } })} />
      </View>)}
      <Input value={realm} onChangeText={setRealm} placeholder={t("Mensaje al pedir acceso (opcional)")} />
      <Input value={username} onChangeText={setUsername} placeholder={t("Usuario")} autoCapitalize="none" autoCorrect={false} />
      <Input value={password} onChangeText={setPassword} placeholder={t("Contraseña")} secureTextEntry secureToggle autoCapitalize="none" />
      {formError ? <InfoBox tone="danger">{formError}</InfoBox> : null}
      <Button label={t("Proteger / añadir usuario")} loading={busy === "protect"} disabled={!!busy} onPress={() => void protect()} />
      {isProtected ? <Button variant="danger" label={t("Quitar protección")} onPress={() => setQuestion({ title: t("Quitar protección"), message: t("¿Quitar la protección? Cualquiera podrá abrir la carpeta si está publicada."), label: t("Quitar protección"), run: async () => { await post("unprotect", { path: dir }, t("No se pudo quitar la protección")); onToast(t("Protección eliminada")); } })} /> : null}
    </>}
    {question ? <ConfirmDialog visible title={question.title} message={question.message} confirmLabel={question.label} cancelLabel={t("Cancelar")} submitting={false} onCancel={() => setQuestion(null)} onConfirm={async () => { await question.run(); setQuestion(null); void reload(); }} /> : null}
  </View>;
}
