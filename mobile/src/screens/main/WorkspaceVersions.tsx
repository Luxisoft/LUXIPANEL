import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, Linking, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MarkdownView } from "../../components/MarkdownView";
import { PanelText as Text } from "../../components/ui/PanelText";
import { Select } from "../../components/ui/Select";
import { blockedMessage, branchColor, projectLink, releasesApi, versionTag, type CommunityFeed, type Contributors, type PanelBranch, type PanelBranchDetails, type PanelReleaseDetails, type PanelReleaseStatus } from "../../features/app/panel-releases";
import { Ti, type TiName } from "../../features/app/Ti";
import { nativeText } from "../../i18n/native-text";
import { localizeServerError } from "../../lib/server-error-localization";
import { withAlpha, type ThemeTokens } from "../../theme/colors";
import { WorkspacePanel } from "./WorkspacePanel";

type Tab = "notes" | "comments" | "activity";
const TABS: { key: Tab; text: string; icon: TiName }[] = [{ key: "notes", text: "Notas", icon: "notes" }, { key: "comments", text: "Comentarios", icon: "messages" }, { key: "activity", text: "Actividad", icon: "activity" }];

/** Community and versions: releases, branches, notes, comments and activity of the project. */
export function WorkspaceVersions({ panelId, language, colors, onClose, onStatus }: {
  panelId: string; language: string; colors: ThemeTokens; onClose: () => void; onStatus: (status: PanelReleaseStatus) => void;
}) {
  const t = useCallback((text: string, params?: Record<string, string>) => nativeText(text, params, language), [language]);
  const insets = useSafeAreaInsets();
  const api = useRef(releasesApi(panelId));
  const alive = useRef(true), installing = useRef(false);
  const [status, setStatus] = useState<PanelReleaseStatus | null>(null);
  const [failure, setFailure] = useState(""), [error, setError] = useState(""), [notice, setNotice] = useState(""), [busy, setBusy] = useState(false);
  const [branch, setBranch] = useState("releases"), [selected, setSelected] = useState(""), [tab, setTab] = useState<Tab>("notes"), [help, setHelp] = useState(false);
  const [details, setDetails] = useState<PanelReleaseDetails | null>(null), [translated, setTranslated] = useState<PanelReleaseDetails | null>(null);
  const [translating, setTranslating] = useState(false), [original, setOriginal] = useState(false);
  const [feed, setFeed] = useState<CommunityFeed | null>(null), [people, setPeople] = useState<Contributors | null>(null);
  const report = useRef(onStatus);
  report.current = onStatus;
  const load = useCallback(async (fresh: boolean) => {
    try {
      const next = await api.current.status(fresh);
      if (!alive.current) return null;
      setStatus(next); setFailure(""); report.current(next);
      return next;
    } catch { if (alive.current) setFailure(t("No se pudo cargar esta información.")); return null; }
  }, [t]);
  useEffect(() => {
    alive.current = true;
    void load(true);
    void api.current.feed().then(value => { if (alive.current) setFeed(value); }).catch(() => {});
    void api.current.contributors().then(value => { if (alive.current) setPeople(value); }).catch(() => { if (alive.current) setPeople({ items: [], unavailable: true }); });
    const timer = setInterval(() => { if (!installing.current) void load(false); }, 30_000);
    return () => { alive.current = false; clearInterval(timer); };
  }, [load]);

  const installed = versionTag(status?.installed?.tag ?? status?.currentVersion ?? "");
  const running = busy || status?.operation?.status === "running";
  const releases = status?.releases ?? [], branches = status?.branches ?? [], current = branches.find(row => row.name === branch);
  const tag = selected || status?.latest?.tag || "";
  const update = !!status?.updateAvailable && !!status.latest && !status.error && !failure;
  useEffect(() => {
    let live = true;
    setDetails(null); setTranslated(null); setOriginal(false); setTranslating(false);
    if (!tag || branch !== "releases") return;
    void (async () => {
      try {
        const value = await api.current.details(tag);
        if (!live) return;
        setDetails(value);
        if (language === "en") return;
        setTranslating(true);
        try { const next = await api.current.translate(tag, language); if (live) setTranslated(next); }
        catch { if (live) setTranslated({ ...value, translation: "unavailable" }); }
        finally { if (live) setTranslating(false); }
      } catch { if (live) setError(t("No se pudo cargar esta información.")); }
    })();
    return () => { live = false; };
  }, [tag, branch, language, t]);

  const install = async (target: { tag: string } | { branch: string; commit: string }) => {
    if (installing.current || running || !status?.canInstall) return;
    installing.current = true; setBusy(true); setError(""); setNotice("");
    try {
      const check = await api.current.preflight();
      if (!alive.current) return;
      if (!check.ok) { setError(blockedMessage(check, t)); return; }
      const next = await load(true);
      if (!next) return;
      if ("branch" in target) {
        const row = next.branches?.find(item => item.name === target.branch);
        if (!row || next.branchesError) { setError(next.branchesError ? localizeServerError(next.branchesError, language) : t("No se pudieron consultar los cambios de esta rama.")); return; }
        if (row.commit !== target.commit) { setNotice(t("La rama cambió. Ya se muestran las novedades más recientes; revísalas antes de actualizar.")); return; }
        if (!canUpdateBranch(next, row)) return;
      } else if (!next.updateAvailable || next.latest?.tag !== target.tag || next.operation?.status === "running") return;
      const result = await api.current.install(target);
      if (!alive.current) return;
      if (result.code === "RELEASE_BRANCH_CHANGED") { setNotice(t("La rama cambió. Ya se muestran las novedades más recientes; revísalas antes de actualizar.")); void load(true); return; }
      if (!result.ok) throw new Error(result.error);
      setStatus(previous => previous ? { ...previous, operation: { status: "running" } } : previous);
    } catch (cause) { if (alive.current) setError(localizeServerError((cause as Error).message || t("No se pudo cargar esta información."), language)); }
    finally { installing.current = false; if (alive.current) setBusy(false); }
  };
  const markRead = async (id: string) => {
    try {
      await api.current.read(id);
      if (alive.current) setFeed(previous => previous ? { ...previous, items: previous.items.map(item => item.id === id ? { ...item, read: true } : item) } : previous);
    } catch { if (alive.current) setError(t("No se pudo cargar esta información.")); }
  };

  const muted = { color: colors.textMuted, fontSize: 13 } as const;
  const card = { borderWidth: 1, borderColor: colors.border, borderRadius: 12, backgroundColor: colors.bgCardSolid, padding: 12, gap: 12 } as const;
  const action = (label: string, icon: TiName, onPress: () => void, kind: "primary" | "secondary" = "secondary", disabled = false, external = false) => <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
    style={{ minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: kind === "primary" ? colors.actionPrimary : colors.border, backgroundColor: kind === "primary" ? colors.actionPrimary : colors.bgCardSolid, opacity: disabled ? 0.5 : 1 }}>
    <Ti name={icon} size={18} color={kind === "primary" ? "#ffffff" : colors.textPrimary} />
    <Text style={{ color: kind === "primary" ? "#ffffff" : colors.textPrimary, fontSize: 13, fontWeight: "600", flexShrink: 1 }}>{label}</Text>
    {external ? <Ti name="arrow-up-right" size={15} color={colors.textMuted} /> : null}
  </Pressable>;
  const link = (url: string | undefined, label: string, icon: TiName = "brand-github") => url && projectLink(url) ? action(label, icon, () => void Linking.openURL(url), "secondary", false, true) : null;
  const heading = (icon: TiName, label: string, aside?: string) => <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
    <Ti name={icon} size={18} color={colors.textMuted} /><Text style={{ flex: 1, color: colors.textPrimary, fontSize: 14, fontWeight: "600" }}>{label}</Text>
    {aside ? <Text style={{ ...muted, fontSize: 11, backgroundColor: colors.bgInput, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}>{aside}</Text> : null}
  </View>;
  const chip = (label: string, value?: string) => <View style={{ flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 }}>
    {value ? <Ti name="circle-check" size={14} color={colors.success} /> : null}<Text style={{ ...muted, fontSize: 12 }}>{label}</Text>{value ? <Text style={{ color: colors.textPrimary, fontSize: 12, fontWeight: "600" }}>{value}</Text> : null}
  </View>;
  const markdown = (text: string) => <MarkdownView text={text} tokens={colors} fontSize={13} copyLabel={t("Copiar")} copiedLabel={t("Copiado")} />;
  const shown = !original && translated?.translation === "translated" ? translated : details;
  const release = shown ?? releases.find(row => row.tag === tag);
  const translation = <>
    {translating ? <View style={{ flexDirection: "row", gap: 8 }}><Ti name="language" size={14} color={colors.textMuted} /><Text style={{ ...muted, fontSize: 12 }}>{t("Traduciendo con IA…")}</Text></View> : null}
    {translated?.translation === "unavailable" ? <Text style={{ ...muted, fontSize: 12 }}>{t(translated.translationReason === "insufficient_balance" ? "El proveedor de IA no tiene saldo API suficiente para traducir. Se muestra el texto original." : "La traducción IA no está disponible. Se muestra el texto original.")}</Text> : null}
  </>;
  const toggle = translated?.translation === "translated" ? action(t(original ? "Ver traducción" : "Ver original"), "language", () => setOriginal(value => !value)) : null;
  const discussion = details?.discussionUrl?.toLowerCase();
  const activity = discussion ? (feed?.items ?? []).filter(item => item.url.split("#")[0]?.toLowerCase() === discussion) : [];
  // `error` is already written for the person; only server messages are translated.
  const serverError = status?.operation?.error || (error ? "" : failure), feedback = serverError ? localizeServerError(serverError, language) : error;

  return <WorkspacePanel colors={colors} language={language} icon="brand-github" title={t("Comunidad y versiones")} onClose={onClose}
    actions={<Pressable accessibilityRole="button" accessibilityLabel={t("Significado de los colores")} accessibilityState={{ expanded: help }} onPress={() => setHelp(value => !value)} style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center" }}><Ti name="help-circle" size={19} color={colors.textMuted} /></Pressable>}>
    <View style={{ borderBottomWidth: 1, borderColor: colors.border }}>
      <View style={{ flexDirection: "row", gap: 8, paddingHorizontal: 12, paddingVertical: 8 }}>
        {branch === "releases" ? <View style={{ flex: 1, gap: 4 }}><Text style={{ ...muted, fontSize: 11 }}>{t("Versión")}</Text>
          {releases.length ? <Select accessibilityLabel={t("Versión")} value={tag} options={releases.map(row => ({ value: row.tag, label: row.tag }))} onChange={setSelected} /> : <Text style={{ color: colors.textPrimary, paddingVertical: 8 }}>{installed}</Text>}</View> : null}
        <View style={{ flex: 1, gap: 4 }}><Text style={{ ...muted, fontSize: 11 }}>{t("Rama")}</Text>
          <Select accessibilityLabel={t("Rama")} value={branch} onChange={value => { setBranch(value); setTab("notes"); setError(""); setNotice(""); }} options={[{ value: "releases", label: t("Versiones publicadas") }, ...branches.map(row => ({ value: row.name, label: `${row.name}${row.updateAvailable ? " •" : ""}` }))]} /></View>
      </View>
      {help ? <View style={{ paddingHorizontal: 16, paddingBottom: 12, gap: 6 }}>
        {["releases", ...branches.map(row => row.name)].map(name => <View key={name} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: branchColor(name) }} /><Text style={{ ...muted, fontSize: 12, flex: 1 }}>{name === "releases" ? t("Verde: nueva versión publicada de LUXIPANEL.") : t("{branch}: nuevos cambios disponibles.", { branch: name })}</Text></View>)}
      </View> : null}
      {branch === "releases" ? <View accessibilityRole="tablist" style={{ flexDirection: "row", paddingHorizontal: 12 }}>
        {TABS.map(item => <Pressable key={item.key} accessibilityRole="tab" accessibilityLabel={t(item.text)} accessibilityState={{ selected: tab === item.key }} onPress={() => setTab(item.key)}
          style={{ flex: 1, minHeight: 46, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderBottomWidth: 2, borderColor: tab === item.key ? colors.brand : "transparent" }}>
          <Ti name={item.icon} size={17} color={tab === item.key ? colors.brand : colors.textMuted} /><Text numberOfLines={1} style={{ color: tab === item.key ? colors.brand : colors.textMuted, fontSize: 13, fontWeight: "500", flexShrink: 1 }}>{t(item.text)}</Text>
        </Pressable>)}
      </View> : null}
    </View>
    {running || feedback || notice ? <View accessibilityRole={running || !feedback ? undefined : "alert"} style={{ flexDirection: "row", alignItems: "center", gap: 8, padding: 12, backgroundColor: withAlpha(!running && feedback ? colors.danger : colors.brand, 0.08) }}>
      {running ? <ActivityIndicator size="small" color={colors.brand} /> : <Ti name={feedback ? "alert-circle" : "refresh"} size={17} color={feedback ? colors.danger : colors.brand} />}
      <Text style={{ flex: 1, color: !running && feedback ? colors.danger : colors.textSecondary, fontSize: 13 }}>{running ? t("Actualizando…") : feedback || notice}</Text>
    </View> : null}
    <ScrollView key={`${branch}:${tab}`} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      {!status && !failure ? <ActivityIndicator color={colors.brand} /> : null}
      {branch !== "releases" && status && current ? <BranchChanges key={`${current.name}:${current.commit}`} branch={current} status={status} language={language} colors={colors} running={running} load={() => api.current.branch(current.name, current.commit)} onInstall={() => void install({ branch: current.name, commit: current.commit })} parts={{ t, action, chip, heading, muted, card }} /> : null}
      {status?.branchesError ? <Text style={muted}>{localizeServerError(status.branchesError, language)}</Text> : null}
      {branch === "releases" && tab === "notes" && status ? <>
        {chip(t("Instalada"), installed)}
        {update && tag === status.latest?.tag ? <View style={{ flexDirection: "row", gap: 10, alignItems: "center", padding: 14, borderWidth: 1, borderRadius: 12, borderColor: withAlpha(colors.brand, 0.3), backgroundColor: withAlpha(colors.brand, 0.07) }}><Ti name="sparkles" color={colors.brand} /><Text style={{ flex: 1, color: colors.textPrimary, fontSize: 13 }}>{t("Nueva versión disponible")}: {status.latest?.tag}</Text></View> : null}
        {release ? <>{heading("notes", t("Notas de versión"))}<View style={card}>{markdown(release.notes || t("Sin novedades"))}</View></> : status.error ? <Text style={muted}>{localizeServerError(status.error, language)}</Text> : <Text style={muted}>{t("Cargando…")}</Text>}
        {translation}
        {status.canInstall && update && tag === status.latest?.tag ? action(running ? t("Actualizando…") : t("Actualizar a {version}", { version: tag }), "download", () => void install({ tag }), "primary", running) : null}
        {link(details?.url, t("Abrir en GitHub"))}{toggle}
      </> : null}
      {branch === "releases" && tab === "comments" ? <>
        {heading("messages", t("Comentarios"), tag)}{translation}{toggle}
        {shown?.comments.map(comment => <View key={comment.id} style={card}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center", backgroundColor: colors.bgInput }}><Text style={{ color: colors.textPrimary, fontWeight: "600" }}>{comment.author.slice(0, 1).toUpperCase()}</Text></View>
            <View style={{ flex: 1 }}><Text style={{ color: colors.textPrimary, fontSize: 13, fontWeight: "600" }}>@{comment.author}</Text><Text style={{ ...muted, fontSize: 11 }}>{new Date(comment.updatedAt).toLocaleString(language)}</Text></View>
          </View>
          <Text selectable style={{ color: colors.textPrimary, fontSize: 14, lineHeight: 22 }}>{comment.body}</Text>{link(comment.url, t("Abrir en GitHub"))}
        </View>)}
        {!details ? <Text style={muted}>{t("Cargando…")}</Text> : !details.comments.length ? <Text style={muted}>{t(details.commentsUnavailable ? "No se pudo cargar esta información." : "Sin novedades")}</Text> : null}
        {link(details?.discussionUrl, t("Ver todos los comentarios en GitHub"), "messages")}
      </> : null}
      {branch === "releases" && tab === "activity" ? <>
        {heading("activity", t("Actividad de la comunidad"), tag)}
        {feed?.error ? <Text style={muted}>{localizeServerError(feed.error, language)}</Text> : null}
        {!activity.length ? <Text style={muted}>{t("Sin novedades")}</Text> : null}
        {activity.map(item => <View key={item.id} style={[card, !item.read && { borderStartWidth: 3, borderStartColor: colors.brand }]}>
          <Text style={{ ...muted, fontSize: 12 }}>@{item.author} · {new Date(item.updatedAt).toLocaleString(language)}</Text><Text style={{ color: colors.textPrimary, fontSize: 14 }}>{item.title}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{link(item.url, t("Abrir en GitHub"))}{!item.read ? action(t("Marcar leído"), "checks", () => void markRead(item.id)) : null}</View>
        </View>)}
      </> : null}
    </ScrollView>
    <View style={{ borderTopWidth: 1, borderColor: colors.border, paddingTop: 10, paddingBottom: Math.max(10, insets.bottom), gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 16 }}><Ti name="users" size={15} color={colors.textMuted} /><Text style={{ ...muted, fontSize: 12, flex: 1 }}>{t("Contribuidores")}</Text>{people?.items.length ? <Text style={{ ...muted, fontSize: 12 }}>{people.items.length}</Text> : null}</View>
      {people?.items.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
        {people.items.map(person => <Pressable key={person.login} accessibilityRole="link" accessibilityLabel={`@${person.login}`} onPress={() => { if (/^https:\/\/github\.com\/[\w-]+$/i.test(person.url)) void Linking.openURL(person.url); }} style={{ minHeight: 40, flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingStart: 6, paddingEnd: 12 }}>
          <Image source={{ uri: person.avatarUrl || undefined }} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.bgInput }} /><Text style={{ color: colors.textPrimary, fontSize: 12 }}>@{person.login}</Text>
        </Pressable>)}
      </ScrollView> : <Text style={{ ...muted, fontSize: 12, paddingHorizontal: 16 }}>{t(!people ? "Cargando…" : people.unavailable ? "No se pudieron cargar los contribuidores." : "Sin novedades")}</Text>}
    </View>
  </WorkspacePanel>;
}

const canUpdateBranch = (status: PanelReleaseStatus, branch: PanelBranch) => !!status.canInstall && status.comparisonKnown === true && branch.updateAvailable && branch.ahead > 0 && !branch.error && !status.branchesError && status.installed?.commit !== branch.commit && status.operation?.status !== "running";

type Parts = {
  t: (text: string, params?: Record<string, string>) => string;
  action: (label: string, icon: TiName, onPress: () => void, kind?: "primary" | "secondary", disabled?: boolean, external?: boolean) => React.ReactNode;
  chip: (label: string, value?: string) => React.ReactNode; heading: (icon: TiName, label: string) => React.ReactNode;
  muted: object; card: object;
};
function BranchChanges({ branch, status, language, colors, running, load, onInstall, parts: { t, action, chip, heading, muted, card } }: {
  branch: PanelBranch; status: PanelReleaseStatus; language: string; colors: ThemeTokens; running: boolean; load: () => Promise<PanelBranchDetails>; onInstall: () => void; parts: Parts;
}) {
  const [details, setDetails] = useState<PanelBranchDetails | null>(null), [failed, setFailed] = useState(false);
  useEffect(() => { let live = true; load().then(value => { if (live) setDetails(value); }, () => { if (live) setFailed(true); }); return () => { live = false; }; }, []);
  const same = status.installed?.commit === branch.commit, version = status.installed?.tag || status.currentVersion, notes = details?.notes ?? [];
  return <>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{version ? chip(t("Instalada"), versionTag(version)) : null}{branch.updateAvailable && !branch.error ? chip(t("nuevo")) : null}</View>
    {details?.installable && !failed && canUpdateBranch(status, branch) ? action(running ? t("Actualizando…") : t("Actualizar desde {branch}", { branch: branch.name }), "download", onInstall, "primary", running) : null}
    <Text style={muted}>{t(same ? "Esta revisión ya está instalada." : "Las ramas pueden incluir cambios en desarrollo. Solo se instala al pulsar Actualizar.")}</Text>
    {!same && status.comparisonKnown !== false && !branch.updateAvailable && !branch.error ? <Text style={muted}>{t("No hay cambios nuevos respecto al código local.")}</Text> : null}
    {failed || branch.error ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{branch.error ? localizeServerError(branch.error, language) : t("No se pudieron consultar los cambios de esta rama.")}</Text> : null}
    {!details && !failed ? <Text style={muted}>{t("Cargando…")}</Text> : null}
    {details && !details.installable ? <Text style={muted}>{t("Esta rama no contiene una instalación completa del panel.")}</Text> : null}
    {heading("notes", t("Notas de versión"))}
    {notes.map(note => { const commit = /^([a-f0-9]{40}):\d+$/.exec(note.id)?.[1]; return <View key={note.id} style={card}>
      <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: "600" }}>{note.title}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
        {note.date && Number.isFinite(Date.parse(note.date)) ? <Text style={[muted, { fontSize: 12 }]}>{new Date(note.date).toLocaleString(language, { dateStyle: "long", timeStyle: "short" })}</Text> : null}
        {commit ? <Pressable accessibilityRole="link" accessibilityLabel={`${t("Abrir en GitHub")}: ${commit.slice(0, 8)}`} onPress={() => void Linking.openURL(`https://github.com/Luxisoft/LUXIPANEL/commit/${commit}`)} style={{ minHeight: 32, flexDirection: "row", alignItems: "center", gap: 4 }}><Ti name="git-commit" size={14} color={colors.brand} /><Text style={{ color: colors.brand, fontSize: 12 }}>{commit.slice(0, 8)}</Text></Pressable> : null}
      </View>
      {note.changes.map((change, index) => <View key={index} style={{ flexDirection: "row", gap: 8 }}><Text style={muted}>•</Text><Text style={{ flex: 1, color: colors.textPrimary, fontSize: 13, lineHeight: 21 }}>{change}</Text></View>)}
    </View>; })}
    {details && !notes.length ? <Text style={muted}>{t("Todavía no hay una descripción pública de estas novedades.")}</Text> : null}
    {details?.notesIncomplete && notes.length ? <Text style={[muted, { fontSize: 12 }]}>{t("Algunos cambios aún no tienen notas explicativas.")}</Text> : null}
  </>;
}
