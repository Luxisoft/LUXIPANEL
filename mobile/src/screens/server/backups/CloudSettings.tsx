// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { callServerApi } from "../../../api/serverApi";
import { DialogFooter, Field, InfoBox } from "../../../components/server/Form";
import type { ServerActions } from "../../../components/server/use-server-actions";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { Ti } from "../../../features/app/Ti";
import { useServerResource } from "../../../hooks/useServerApi";
import { useTheme } from "../../../hooks/useTheme";
import { nativeText as t } from "../../../i18n/native-text";
import { getThemeTokens } from "../../../theme/colors";
import { IconAction } from "../module-kit";
import type { Storage } from "./backup-logic";

const PROVIDERS = [{ value: "s3", label: "Amazon S3" }, { value: "r2", label: "Cloudflare R2" }];
const path = (storage: Storage) => `/api/backups/storages/${encodeURIComponent(String(storage.id))}`;

export function CloudSettings({ storages, error, hidden, actions, onEdit, onChanged }: { storages: Storage[] | null; error?: string | null; hidden: string[]; actions: ServerActions; onEdit: (storage: Partial<Storage>) => void; onChanged: () => unknown }) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const muted = { color: tokens.textMuted, fontSize: 12 } as const;
  const rows = (storages ?? []).filter(item => String(item.id) !== "local");
  const remove = (storage: Storage) => actions.ask({
    title: t("Eliminar storage"), message: t("¿Eliminar el storage \"{name}\"?", { name: storage.name ?? "" }), confirmLabel: t("Eliminar"),
    run: async () => { await actions.send("DELETE", path(storage), undefined, t("Error al eliminar")); actions.notify(t("Storage eliminado")); await onChanged(); },
  });
  return <View style={{ gap: 12 }}>
    <View style={{ gap: 4 }}><Text style={{ color: tokens.textPrimary, fontSize: 15, fontWeight: "700" }}>{t("Destinos en la nube")}</Text><Text style={muted}>{t("Destinos en la nube para tus backups (S3 / Cloudflare R2).")}</Text></View>
    <Button size="sm" label={t("Añadir destino")} icon={<Ti name="plus" size={16} />} style={{ alignSelf: "flex-start" }} onPress={() => onEdit({})} />
    {rows.map(storage => <View key={String(storage.id)} style={{ flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: tokens.border, borderRadius: 8, padding: 10 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "600" }}>{storage.name}</Text>
        <Text style={muted}>{[storage.provider?.toUpperCase(), storage.bucket].filter(Boolean).join(" · ")}</Text>
        {storage.prefix ? <Text style={muted}>{storage.prefix}</Text> : null}
      </View>
      {hidden.includes("edit") ? null : <IconAction icon="pencil" label={`${t("Editar storage")} ${storage.name ?? ""}`} onPress={() => onEdit(storage)} />}
      {hidden.includes("delete") ? null : <IconAction icon="trash" danger label={`${t("Eliminar storage")} ${storage.name ?? ""}`} onPress={() => remove(storage)} />}
    </View>)}
    {!rows.length ? <Text style={muted}>{error ? t("No se pudieron cargar los destinos.") : storages ? t("No hay destinos de nube configurados.") : t("Cargando…")}</Text> : null}
  </View>;
}

/** A destination only names the bucket: its key is the one kept in Settings → Credentials. */
export function StorageDrawer({ edit, onClose, actions, onSaved, onCredentials }: { edit: Partial<Storage> | null; onClose: () => void; actions: ServerActions; onSaved: () => unknown; onCredentials?: (provider: string) => void }) {
  const { panelId, token } = actions, tokens = getThemeTokens(useTheme().theme === "dark");
  const [draft, setDraft] = useState({ name: "", provider: "s3", bucket: "", prefix: "" });
  useEffect(() => { if (edit) setDraft({ name: edit.name ?? "", provider: edit.provider ?? "s3", bucket: edit.bucket ?? "", prefix: edit.prefix ?? "" }); }, [edit]);
  const creds = useServerResource<{ provider: string; configured: boolean }[]>(() => callServerApi(panelId, token, "GET", "/api/backups/provider-creds"), [panelId, token], { enabled: !!edit });
  const set = (patch: Partial<typeof draft>) => setDraft(old => ({ ...old, ...patch }));
  const configured = creds.data ? !!creds.data.find?.(item => item.provider === draft.provider)?.configured : undefined;
  const save = async () => {
    const body = { name: draft.name.trim(), provider: draft.provider, bucket: draft.bucket.trim(), prefix: draft.prefix.trim() };
    await actions.send(edit?.id ? "PUT" : "POST", edit?.id ? path(edit as Storage) : "/api/backups/storages", body, t("Error al guardar storage"));
    onClose();
    actions.notify(edit?.id ? t("Storage actualizado") : t("Storage creado"));
    await onSaved();
  };
  const provider = PROVIDERS.find(item => item.value === draft.provider)?.label ?? draft.provider;
  return <FormDrawer visible={!!edit} onClose={onClose} title={edit?.id ? t("Editar storage") : t("Nuevo storage")} footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} submitLabel={t("Guardar")} disabled={!configured || !draft.name.trim() || !draft.bucket.trim()} onSubmit={save} />}>
    <Field label={t("Nombre")}><Input value={draft.name} onChangeText={name => set({ name })} placeholder={t("Mi bucket R2")} /></Field>
    <Field label={t("Proveedor")}><Select value={draft.provider} onChange={value => set({ provider: value })} options={PROVIDERS} /></Field>
    {configured === true ? <InfoBox>{t("Usando la credencial central de Ajustes → Credenciales (solo defines el bucket).")}</InfoBox> : configured === false ? <InfoBox tone="warn"><View style={{ gap: 8 }}>
      <Text style={{ color: tokens.textSecondary, fontSize: 12 }}>{t("No hay credencial de {provider} configurada. Regístrala en Ajustes → Credenciales para usar este destino.", { provider })}</Text>
      {onCredentials ? <Button size="sm" variant="secondary" label={t("Ir a Ajustes → Credenciales")} style={{ alignSelf: "flex-start" }} onPress={() => onCredentials(draft.provider)} /> : null}
    </View></InfoBox> : creds.error ? <InfoBox tone="danger">{creds.error}</InfoBox> : null}
    <Field label="Bucket"><Input value={draft.bucket} onChangeText={bucket => set({ bucket })} autoCapitalize="none" autoCorrect={false} /></Field>
    <Field label={t("Prefijo (carpeta)")}><Input value={draft.prefix} onChangeText={prefix => set({ prefix })} placeholder="backups/" autoCapitalize="none" autoCorrect={false} /></Field>
  </FormDrawer>;
}
