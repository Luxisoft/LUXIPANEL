// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { CodeBlock, CodeInput } from "../../../components/server/CodeBlock";
import { Checkbox, DialogFooter, Field } from "../../../components/server/Form";
import type { ServerActions } from "../../../components/server/use-server-actions";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { Select } from "../../../components/ui/Select";
import { nativeText as t } from "../../../i18n/native-text";
import { siteDraft, siteForm, sitePath, type SiteDraft, type SiteForm } from "./nginx-types";

/** What the drawers edit; `name` is empty for a new site. */
export type SiteEdit = { name: string; form?: SiteForm | null; revision?: string };
/** Line-by-line editor of a site or, with `global`, of nginx.conf. */
export type RawEdit = { name: string; content: string; revision?: string; create?: boolean; global?: boolean };
const generate = (actions: ServerActions, draft: SiteDraft) => actions.send<{ content?: string }>("POST", "/api/nginx/sites/preview", siteForm(draft), t("No se pudo previsualizar"));

export function SiteDrawer({ site, onClose, actions, canProxy, canAdvanced, onAdvanced, onSaved }: {
  site: SiteEdit | null; onClose: () => void; actions: ServerActions; canProxy: boolean; canAdvanced: boolean; onAdvanced: (raw: RawEdit) => void; onSaved: (created: string) => unknown;
}) {
  const [draft, setDraft] = useState(() => siteDraft()), [preview, setPreview] = useState("");
  useEffect(() => { if (site) { setDraft(siteDraft(site.form)); setPreview(""); } }, [site]);
  const set = (patch: Partial<SiteDraft>) => setDraft(old => ({ ...old, ...patch }));
  const save = async () => {
    const form = siteForm(draft);
    if (!form.domain) throw new Error(t("El dominio es obligatorio"));
    if (site?.name) await actions.send("PUT", sitePath(site.name), { mode: "form", form, expectedRevision: site.revision }, t("Error al guardar el sitio"));
    else await actions.send("POST", "/api/nginx/sites", { mode: "form", enabled: true, form }, t("Error al guardar el sitio"));
    onClose();
    actions.notify(site?.name ? t("Sitio actualizado") : t("Sitio creado"));
    await onSaved(site?.name ? "" : form.domain);
  };
  const advanced = () => actions.attempt(async () => {
    const domain = draft.domain.trim();
    if (!domain) throw new Error(t("Indica el dominio antes de pasar a avanzado"));
    const data = await generate(actions, draft);
    onClose();
    onAdvanced({ name: site?.name || domain, content: data?.content ?? "", revision: site?.revision, create: !site?.name });
  });
  const kinds = [{ value: "static", label: t("Estático") }, { value: "php", label: "PHP-FPM" }, ...(canProxy || draft.kind === "proxy" ? [{ value: "proxy", label: t("Proxy inverso") }] : [])];
  return <FormDrawer visible={!!site} onClose={onClose} title={site?.name ? t("Editar {name}", { name: site.name }) : t("Nuevo sitio")}
    footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} submitLabel={t("Guardar")} onSubmit={save}
      leading={canAdvanced ? <Button label={t("Avanzado")} variant="secondary" loading={actions.busy} onPress={() => void advanced()} style={{ flex: 1 }} /> : undefined} />}>
    <Field label={t("Tipo")}><Select value={draft.kind} onChange={kind => set({ kind: kind as SiteDraft["kind"] })} options={kinds} /></Field>
    <Field label={t("Dominio")}><Input value={draft.domain} onChangeText={domain => set({ domain })} placeholder={t("ejemplo.com")} autoCapitalize="none" autoCorrect={false} /></Field>
    <Field label={`${t("Alias")} ${t("(separados por espacio)")}`}><Input value={draft.aliases} onChangeText={aliases => set({ aliases })} placeholder={t("www.ejemplo.com, app.ejemplo.com")} autoCapitalize="none" autoCorrect={false} /></Field>
    {draft.kind === "proxy" ? null : <Field label={t("Raíz de documentos")}><Input value={draft.root} onChangeText={root => set({ root })} placeholder={t("/var/www/ejemplo.com")} autoCapitalize="none" autoCorrect={false} /></Field>}
    {draft.kind === "php" ? <Field label={t("Socket PHP-FPM")}><Input value={draft.phpSocket} onChangeText={phpSocket => set({ phpSocket })} autoCapitalize="none" autoCorrect={false} /></Field> : null}
    {draft.kind === "proxy" ? <Field label="proxy_pass"><Input value={draft.proxyPass} onChangeText={proxyPass => set({ proxyPass })} placeholder="http://127.0.0.1:3000" autoCapitalize="none" autoCorrect={false} /></Field> : null}
    <View style={{ gap: 12, marginBottom: 14 }}>
      <Checkbox label={t("Pasar cabeceras WebSocket")} value={draft.websocket} onChange={websocket => set({ websocket })} />
      <Checkbox label={t("Forzar HTTPS")} value={draft.forceHttps} onChange={forceHttps => set({ forceHttps })} />
    </View>
    {canAdvanced ? <Field label={`${t("Directivas extra")} ${t("(opcional)")}`}><CodeInput value={draft.extraDirectives} onChangeText={extraDirectives => set({ extraDirectives })} placeholder="client_max_body_size 50m;" minHeight={72} maxLength={8192} /></Field> : null}
    <Button size="sm" variant="secondary" label={t("Previsualizar")} loading={actions.busy} style={{ alignSelf: "flex-start" }} onPress={() => void actions.attempt(async () => {
      if (!draft.domain.trim()) throw new Error(t("El dominio es obligatorio"));
      setPreview((await generate(actions, draft))?.content ?? "");
    })} />
    {preview ? <CodeBlock text={preview} /> : null}
  </FormDrawer>;
}

export function RawDrawer({ edit, onClose, actions, onSaved }: { edit: RawEdit | null; onClose: () => void; actions: ServerActions; onSaved: () => unknown }) {
  const [name, setName] = useState(""), [content, setContent] = useState("");
  useEffect(() => { if (edit) { setName(edit.name); setContent(edit.content); } }, [edit]);
  const save = async () => {
    const failure = t("nginx -t falló o no se pudo guardar"), file = name.trim();
    if (edit?.create && !file) throw new Error(t("Indica el nombre del archivo"));
    if (edit?.global) await actions.send("PUT", "/api/nginx/config", { content }, failure);
    else if (edit?.create) await actions.send("POST", "/api/nginx/sites", { mode: "raw", name: file, enabled: true, content }, failure);
    else await actions.send("PUT", sitePath(edit!.name), { mode: "raw", content, expectedRevision: edit!.revision }, failure);
    onClose();
    actions.notify(t("Configuración guardada y validada"));
    await onSaved();
  };
  return <FormDrawer visible={!!edit} onClose={onClose} title={edit?.global ? t("Editar nginx.conf") : edit?.create ? t("Nuevo sitio (avanzado)") : t("Editar {name} (avanzado)", { name: edit?.name ?? "" })}
    footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} submitLabel={t("Guardar y validar")} disabled={!content.trim()} onSubmit={save} />}>
    {edit?.create ? <Field label={t("Nombre del archivo")}><Input value={name} onChangeText={setName} autoCapitalize="none" autoCorrect={false} /></Field> : null}
    <CodeInput value={content} onChangeText={setContent} label={edit?.global ? "nginx.conf" : name} minHeight={320} maxLength={262144} />
  </FormDrawer>;
}
