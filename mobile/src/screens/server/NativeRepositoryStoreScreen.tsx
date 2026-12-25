// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useContext, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { callServerApi } from "../../api/serverApi";
import { ConfirmDialog, DialogFooter, Field } from "../../components/server/Form";
import { ModuleGrid } from "../../components/server/ModuleLayouts";
import { ServerModuleScreen } from "../../components/server/ServerModuleScreen";
import { Button } from "../../components/ui/Button";
import { FormDrawer } from "../../components/ui/FormDrawer";
import { Input } from "../../components/ui/Input";
import { PanelText as Text } from "../../components/ui/PanelText";
import { Select } from "../../components/ui/Select";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { Ti } from "../../features/app/Ti";
import { runServerMutation, useServerResource } from "../../hooks/useServerApi";
import { nativeText } from "../../i18n/native-text";
import { loadSessionState } from "../../lib/session-state";
import { clearSavedChanges } from "../../lib/unsaved-changes";
import { NativeModuleContext } from "../main/native-module-visibility";
import { CloneButtons, RepoDetail, repoStatus, type CloneAction } from "./repository-store/RepoDetail";
import { Connection, LinkExisting, RepoPreferences, TransportSelect, type GitTools, type TokenState } from "./repository-store/RepoSettings";
import { DEFAULTS, hasUpdate, sameRepo, searchPath, SORTS, STACKS, VALID_NAME, type Clone, type Preferences, type Rate, type Repo, type StoreState } from "./repository-store/repo-query";
import { Card, errorOf, listOf, useGet, useKept, useNotice, useTokens } from "./service-bits";

const TABS = ["all", "saved", "cloned", "update"];
type Found = { items: Repo[]; total: number; rate?: Rate };

/** Public GitHub catalogue, bookmarks and the copies cloned on this server. */
export function NativeRepositoryStoreScreen({ panelId, token, onBack }: { panelId: string; token: string; onBack: () => void }) {
  const tokens = useTokens();
  const language = loadSessionState().language;
  const context = useContext(NativeModuleContext);
  const { notify, notice } = useNotice();
  const [chosenTab, setTab] = useState("");
  const [chosenSort, setSort] = useState("");
  const [stack, setStack] = useState("all"), [category, setCategory] = useState("all");
  const [query, setQuery] = useState(""), [text, setText] = useState(""), [page, setPage] = useState(1);
  const [detail, setDetail] = useState(""), [cloning, setCloning] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<{ action: "update" | "unlink"; clone: Clone } | null>(null);
  useEffect(() => { if (TABS.includes(context?.selectedView ?? "")) { setTab(context!.selectedView!); setDetail(""); } }, [context?.selectedView, context?.viewRevision]);
  const state = useGet<StoreState>(panelId, token, "/api/repository-store/state");
  const config = useGet<TokenState & { rateLimit?: Rate }>(panelId, token, "/api/repository-store/config");
  const tools = useGet<GitTools>(panelId, token, "/api/files/git/detect");
  const preferences: Preferences = { ...DEFAULTS, ...state.data?.preferences };
  const tab = chosenTab || preferences.defaultTab;
  const sort = chosenSort || (SORTS.some(([id]) => id === preferences.sort) ? preferences.sort : "relevance");
  const saved = listOf(state.data?.saved), clones = listOf(state.data?.clones);
  const canGit = !!tools.data?.git?.installed;
  const path = searchPath(text, stack, category, preferences, sort, page);
  const search = useServerResource<Found>(async () => {
    const response = await callServerApi(panelId, token, "GET", path);
    const body = response.data as { data?: { items?: Repo[]; total_count?: number }; rateLimit?: Rate } | undefined;
    return response.ok ? { ...response, data: { items: listOf(body?.data?.items).filter(repo => VALID_NAME.test(repo.full_name)), total: Math.min(Number(body?.data?.total_count ?? 0), 1000), rate: body?.rateLimit } } : response;
  }, [panelId, token, path], { enabled: tab === "all" && !detail && (!!state.data || !!state.error) });
  const found = useKept(search.data, panelId);
  useEffect(() => {
    if (query.trim() === text) return;
    const timer = setTimeout(() => { setPage(1); setText(query.trim()); }, 350);
    return () => clearTimeout(timer);
  }, [query]);
  const reload = async () => { await Promise.all([state.reload(), config.reload(), tools.reload(), tab === "all" && !detail ? search.reload() : null]); };

  const send = async (method: "POST" | "DELETE", url: string, body: unknown, done?: string) => {
    setBusy(true);
    const result = await runServerMutation(panelId, token, () => callServerApi(panelId, token, method, url, body));
    setBusy(false);
    if (result.ok) { if (done) notify(nativeText(done)); await state.reload(); }
    return result;
  };
  const save = async (name: string, on: boolean) => {
    const result = await send("POST", "/api/repository-store/saved", { fullNames: [name], saved: on }, on ? "Repositorio guardado" : "Guardado retirado");
    if (!result.ok) notify(result.error || nativeText("No se pudo guardar el cambio."), true);
  };
  const cloneAction = async (action: CloneAction, clone: Clone) => {
    if (action !== "check") { setConfirm({ action, clone }); return; }
    const result = await send("POST", `/api/repository-store/clones/${encodeURIComponent(clone.id)}/check`, {});
    if (!result.ok) notify(result.error || nativeText("La operación Git falló."), true);
  };

  const isSaved = (name: string) => saved.some(item => sameRepo(item, name));
  const copiesOf = (name: string) => clones.filter(clone => sameRepo(clone.fullName, name));
  const updates = clones.filter(hasUpdate);
  const term = query.trim().toLowerCase();
  const shownSaved = saved.filter(name => name.toLowerCase().includes(term));
  const shownClones = (tab === "update" ? updates : clones).filter(clone => clone.fullName.toLowerCase().includes(term));
  const amount = tab === "all" ? found?.total ?? 0 : tab === "saved" ? shownSaved.length : shownClones.length;
  const loading = tab === "all" ? search.loading || (state.loading && !state.data) : state.loading && !state.data;
  const pages = Math.max(1, Math.ceil((found?.total ?? 0) / preferences.pageSize));
  const rate = found?.rate ?? config.data?.rateLimit;
  const muted = { color: tokens.textMuted, fontSize: 12 } as const;
  const name = (fullName: string) => <Pressable accessibilityRole="link" onPress={() => setDetail(fullName)}><Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "600" }}>{fullName}</Text></Pressable>;
  const cloneState = (clone: Clone) => `${nativeText(clone.statusError ? "Comprobación fallida" : hasUpdate(clone) ? "Actualización disponible" : clone.checkedAt ? "Sin actualización pendiente" : "Sin comprobar")}${clone.checkedAt ? ` · ${new Date(clone.checkedAt).toLocaleString(language)}` : ""}`;
  const categories = STACKS.find(item => item.id === stack)?.categories ?? [];
  const stat = (label: string, value: number) => <Text style={muted}>{`${nativeText(label)} `}<Text style={{ color: tokens.textPrimary, fontWeight: "600" }}>{value}</Text></Text>;

  const settingsPages = [
    { key: "catalog", label: nativeText("Catálogo"), content: <RepoPreferences part="catalog" panelId={panelId} token={token} preferences={preferences} onSaved={async () => { setPage(1); setSort(""); await state.reload(); }} /> },
    { key: "cloning", label: nativeText("Clonación"), content: <View style={{ gap: 24 }}><RepoPreferences part="cloning" panelId={panelId} token={token} preferences={preferences} onSaved={state.reload} /><LinkExisting panelId={panelId} token={token} onLinked={state.reload} /></View> },
    { key: "connection", label: nativeText("Conexión"), content: <Connection panelId={panelId} token={token} onManage={context?.openModule ? () => context.openModule?.("settings", "credentials") : undefined} /> },
  ];
  return <>
    <ServerModuleScreen title={detail ? nativeText("Repositorio: {name}", { name: detail }) : "GitHub"} onBack={detail ? () => setDetail("") : onBack} settingsPages={settingsPages} activeTab={tab} onTabChange={next => { setTab(next); setDetail(""); }}
      tabs={[{ key: "all", label: nativeText("Catálogo"), count: found?.total }, { key: "saved", label: nativeText("Guardados"), count: state.data ? saved.length : undefined }, { key: "cloned", label: nativeText("Clonados"), count: state.data ? clones.length : undefined }, { key: "update", label: nativeText("Actualizaciones"), count: state.data ? updates.length : undefined }]}
      error={state.error ?? (tab === "all" && !detail ? search.error : null)} guardCode={state.guardCode} onRetry={() => void reload()} onRefresh={() => void reload()} refreshing={state.loading}>
      {detail ? <RepoDetail key={detail} panelId={panelId} token={token} name={detail} saved={isSaved(detail)} clones={copiesOf(detail)} canGit={canGit} busy={busy} onBack={() => setDetail("")} onSave={on => void save(detail, on)} onClone={() => setCloning(detail)} onAction={(action, clone) => void cloneAction(action, clone)} /> : <>
        {tab === "all" ? <Select accessibilityLabel={nativeText("Tecnologías")} value={stack} onChange={next => { setStack(next); setCategory("all"); setPage(1); }} options={STACKS.map(item => ({ value: item.id, label: nativeText(item.label) }))} /> : null}
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Select style={{ flex: 1 }} accessibilityLabel={nativeText("Orden inicial")} value={sort} onChange={next => { setSort(next); setPage(1); }} options={SORTS.map(([value, label]) => ({ value, label: nativeText(label) }))} />
          <Button size="sm" variant="secondary" icon={<Ti name="refresh" />} label={nativeText("Refrescar")} loading={search.loading && !!found} onPress={() => void reload()} />
        </View>
        <Card>
          <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{nativeText("Catálogo público de GitHub")}</Text>
          <Text style={muted}>{nativeText("El límite de búsquedas se consulta directamente a GitHub y se actualiza con cada respuesta.")}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            <StatusBadge tone={config.data?.tokenValid === false ? "danger" : config.data?.tokenConfigured ? "success" : "neutral"} label={nativeText(config.data?.tokenValid === false ? "Token inválido" : config.data?.tokenConfigured ? "Token configurado" : "Sin token")} />
            <Text style={[muted, { flexShrink: 1 }]}>{rate && Number.isFinite(rate.remaining) && Number.isFinite(rate.limit) ? `${nativeText("{remaining}/{limit} búsquedas restantes", { remaining: rate.remaining!, limit: rate.limit! })}${rate.resetAt ? ` · ${nativeText("Se restablece a las {time}", { time: new Date(rate.resetAt).toLocaleTimeString(language) })}` : ""}` : nativeText("Límite de búsqueda no disponible")}</Text>
          </View>
          {context?.openModule ? <Button size="sm" variant="secondary" style={{ alignSelf: "flex-start" }} icon={<Ti name="key" />} label={nativeText("Credenciales")} onPress={() => context.openModule?.("settings", "credentials")} /> : null}
        </Card>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>{stat("Resultados:", amount)}{stat("Clonados:", clones.length)}{stat("Con actualización verificada:", updates.length)}</View>
        <Input draft={false} value={query} onChangeText={setQuery} placeholder={nativeText("owner/repo, @owner o texto")} accessibilityLabel={nativeText("owner/repo, @owner o texto")} autoCapitalize="none" autoCorrect={false} />
        {tab === "all" && categories.length ? <Select accessibilityLabel={nativeText("Categoría")} value={category} onChange={next => { setCategory(next); setPage(1); }} options={[{ value: "all", label: nativeText("Todas las categorías") }, ...categories.map(([value, label]) => ({ value, label: nativeText(label) }))]} /> : null}
        {loading && !amount ? <ActivityIndicator color={tokens.brand} /> : null}
        <ModuleGrid columns={3}>
          {tab === "all" ? (found?.items ?? []).map(repo => <Card key={repo.id}>
            {name(repo.full_name)}
            <Text style={muted}>{repoStatus(copiesOf(repo.full_name).length, isSaved(repo.full_name))}</Text>
            <Text numberOfLines={3} style={{ color: tokens.textSecondary, fontSize: 12 }}>{repo.description || nativeText("Sin descripción")}</Text>
            <Text style={muted}>{[`★ ${Number(repo.stargazers_count ?? 0).toLocaleString(language)}`, `⑂ ${Number(repo.forks_count ?? 0).toLocaleString(language)}`, repo.language].filter(Boolean).join("   ")}</Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Button size="sm" variant="secondary" disabled={busy} label={nativeText(isSaved(repo.full_name) ? "Quitar guardado" : "Guardar")} onPress={() => void save(repo.full_name, !isSaved(repo.full_name))} />
              <Button size="sm" disabled={!canGit} label={nativeText("Clonar")} onPress={() => setCloning(repo.full_name)} />
            </View>
          </Card>) : tab === "saved" ? shownSaved.map(item => <Card key={item}>
            {name(item)}
            <Text style={muted}>{nativeText("Marcador sincronizado en este servidor")}</Text>
            <Text style={muted}>{nativeText("Guardado")}</Text>
            <Button size="sm" variant="secondary" style={{ alignSelf: "flex-start" }} disabled={busy} label={nativeText("Quitar guardado")} onPress={() => void save(item, false)} />
          </Card>) : shownClones.map(clone => <Card key={clone.id}>
            {name(clone.fullName)}
            <Text selectable style={[muted, { fontFamily: "monospace" }]}>{clone.path}</Text>
            <Text style={[muted, hasUpdate(clone) ? { color: tokens.warning } : null]}>{cloneState(clone)}</Text>
            <CloneButtons clone={clone} busy={busy} onAction={(action, item) => void cloneAction(action, item)} />
          </Card>)}
        </ModuleGrid>
        {!loading && !amount ? <View style={{ alignItems: "center", gap: 6, paddingVertical: 28 }}>
          <Ti name="brand-github" size={28} color={tokens.textMuted} />
          <Text style={{ color: tokens.textPrimary, fontWeight: "600" }}>{nativeText("No hay repositorios para este filtro")}</Text>
          <Text style={muted}>{nativeText("Prueba otra búsqueda, stack o categoría.")}</Text>
        </View> : null}
        {tab === "all" && pages > 1 ? <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <Button size="sm" variant="secondary" label={nativeText("Anterior")} disabled={page <= 1 || search.loading} onPress={() => setPage(page - 1)} />
          <Text style={[muted, { flexShrink: 1 }]}>{`${nativeText("Página {page} de {total}", { page, total: pages })}${found?.total === 1000 ? nativeText(" (límite GitHub)") : ""}`}</Text>
          <Button size="sm" variant="secondary" label={nativeText("Siguiente")} disabled={page >= pages || search.loading} onPress={() => setPage(page + 1)} />
        </View> : null}
      </>}
      {cloning ? <CloneDrawer panelId={panelId} token={token} name={cloning} preferences={preferences} onClose={() => setCloning("")} onCloned={() => { const cloned = cloning; setCloning(""); void save(cloned, true); }} /> : null}
      <ConfirmDialog visible={!!confirm} danger={confirm?.action === "unlink"} title={nativeText(confirm?.action === "update" ? "Actualizar" : "Desvincular")}
        message={confirm ? nativeText(confirm.action === "update" ? "¿Actualizar {path} mediante avance rápido de la rama actual?" : "¿Desvincular {path}? La carpeta y sus archivos quedarán intactos.", { path: confirm.clone.path }) : ""}
        confirmLabel={nativeText(confirm?.action === "update" ? "Actualizar" : "Desvincular")} cancelLabel={nativeText("Cancelar")} onCancel={() => setConfirm(null)}
        onConfirm={async () => {
          const { action, clone } = confirm!, url = `/api/repository-store/clones/${encodeURIComponent(clone.id)}`;
          const result = action === "update" ? await send("POST", `${url}/update`, {}) : await send("DELETE", url, undefined);
          if (!result.ok) throw errorOf(result.error, "La operación Git falló.");
          setConfirm(null);
        }} />
    </ServerModuleScreen>
    {notice}
  </>;
}

function CloneDrawer({ panelId, token, name, preferences, onClose, onCloned }: { panelId: string; token: string; name: string; preferences: Preferences; onClose: () => void; onCloned: () => void }) {
  const tokens = useTokens();
  const [dest, setDest] = useState(`${preferences.cloneParent.replace(/\/$/, "")}/${name.split("/")[1]}`);
  const [transport, setTransport] = useState(preferences.transport);
  const clone = async () => {
    const response = await callServerApi(panelId, token, "POST", "/api/repository-store/clones", { fullName: name, dest: dest.trim(), transport }, { timeoutMs: 5 * 60_000 });
    if (!response.ok) throw errorOf(response.error, "No se pudo clonar.");
    clearSavedChanges(panelId);
    onCloned();
  };
  return <FormDrawer visible onClose={onClose} title={nativeText("Clonar repositorio")} footer={<DialogFooter onCancel={onClose} cancelLabel={nativeText("Cancelar")} submitLabel={nativeText("Clonar")} disabled={!dest.trim()} onSubmit={clone} />}>
    <Text style={{ color: tokens.textPrimary, fontFamily: "monospace", marginBottom: 14 }}>{name}</Text>
    <Field label={nativeText("Nueva carpeta de destino")}><Input value={dest} onChangeText={setDest} autoCapitalize="none" autoCorrect={false} /></Field>
    <Field label={nativeText("Método")}><TransportSelect value={transport} onChange={setTransport} /></Field>
    <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{nativeText("Se creará una copia en el servidor conectado. No se cambiarán ramas de otros repositorios.")}</Text>
  </FormDrawer>;
}
