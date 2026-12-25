// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useState } from "react";
import { View } from "react-native";
import { callServerApi } from "../../../api/serverApi";
import { Checkbox } from "../../../components/server/Form";
import { ModuleLoading } from "../../../components/server/ModuleLoading";
import type { ServerActions } from "../../../components/server/use-server-actions";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { moduleSection } from "../../../components/ui/ModuleUi";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Ti } from "../../../features/app/Ti";
import { useServerResource } from "../../../hooks/useServerApi";
import { nativeText } from "../../../i18n/native-text";
import type { ThemeTokens } from "../../../theme/colors";

type Environment = { connectedUser?: string; targetUser?: string; home?: string; keys?: { path: string; name: string; hasPublic?: boolean }[]; listing?: string };
type HostBlock = { host: string; identityFile?: string; identitiesOnly?: boolean };
type TestResult = { authenticated?: boolean; githubUser?: string; keyUsed?: string; raw?: string };
type Status = { text: string; failed?: boolean };

/** Which SSH key each Linux user presents to GitHub: look, test, choose, and fix its permissions. */
export function GitSshDrawer({ ops, tokens, language, onClose }: { ops: ServerActions; tokens: ThemeTokens; language: string; onClose: () => void }) {
  const [user, setUser] = useState("");
  const query = `user=${encodeURIComponent(user)}`, base = "/api/files/git/ssh", get = (path: string) => callServerApi(ops.panelId, ops.token, "GET", `${base}/${path}`);
  const users = useServerResource<{ user: string }[]>(() => get("users"), [ops.panelId, ops.token]);
  const env = useServerResource<Environment>(() => get(`env?${query}`), [ops.panelId, ops.token, user]);
  const config = useServerResource<{ hosts?: HostBlock[]; path?: string }>(() => get(`config?${query}`), [ops.panelId, ops.token, user]);
  const [host, setHost] = useState("github.com");
  const [testKey, setTestKey] = useState("");
  const [verbose, setVerbose] = useState(false);
  const [result, setResult] = useState<TestResult | null>(null);
  const [hostName, setHostName] = useState("");
  const [alias, setAlias] = useState("");
  const [onlyThis, setOnlyThis] = useState(true);
  const [configKey, setConfigKey] = useState("");
  const [repo, setRepo] = useState("");
  const [repoKey, setRepoKey] = useState("");
  const [repoValue, setRepoValue] = useState<string | null>(null);
  const [status, setStatus] = useState<{ config?: Status; repo?: Status }>({});
  const who = user ? { user } : {};
  const keys = env.data?.keys ?? [], options = keys.map(key => ({ value: key.path, label: `${key.name}${key.hasPublic ? " (+.pub)" : ""}` }));
  const pick = (value: string) => value || keys[0]?.path || "";
  const changeUser = (next: string) => { setUser(next); setTestKey(""); setConfigKey(""); setRepoKey(""); setResult(null); setRepoValue(null); setStatus({}); };
  /** The answer stays next to its button, as in the web. */
  const inPlace = (where: "config" | "repo", run: () => Promise<string>) => void ops.attempt(async () => {
    try { const text = await run(); setStatus(last => ({ ...last, [where]: { text } })); }
    catch (cause) { setStatus(last => ({ ...last, [where]: { text: cause instanceof Error ? cause.message : String(cause), failed: true } })); }
  });
  const repoPath = () => { if (!repo.trim()) throw new Error(nativeText("Indica la ruta del repositorio.")); return repo.trim(); };
  const readRepo = async () => { const value = await ops.send<{ value?: string }>("GET", `${base}/repo-key?path=${encodeURIComponent(repoPath())}&${query}`); setRepoValue(value?.value || nativeText("(sin core.sshCommand — usa la config / agente)")); };
  const applyRepo = (unset: boolean) => inPlace("repo", async () => {
    const path = repoPath(), key = pick(repoKey);
    if (!unset && !key) throw new Error(nativeText("Selecciona una llave."));
    await ops.send("POST", `${base}/repo-key`, { path, ...who, ...(unset ? { unset: true } : { identityFile: key }) }, nativeText("No se pudo aplicar."));
    await readRepo();
    return unset ? nativeText("core.sshCommand eliminado.") : "core.sshCommand ✓";
  });
  const saveConfig = () => inPlace("config", async () => {
    const identityFile = pick(configKey);
    if (!identityFile) throw new Error(nativeText("Selecciona una llave (IdentityFile)."));
    const saved = await ops.send<{ path?: string }>("POST", `${base}/config`, { ...who, ...(alias.trim() ? { host: alias.trim() } : null), identitiesOnly: onlyThis, ...(hostName.trim() ? { hostName: hostName.trim() } : null), identityFile }, nativeText("No se pudo guardar."));
    await config.reload();
    return `${nativeText("Config escrita en")} ${saved?.path ?? "~/.ssh/config"}`;
  });
  const test = () => void ops.attempt(async () => setResult(await ops.send<TestResult>("POST", `${base}/test`, { ...who, ...(host.trim() ? { host: host.trim() } : null), ...(testKey ? { identityFile: testKey } : null), verbose }, nativeText("Error al probar la conexión."))));

  const plain = { autoCapitalize: "none", autoCorrect: false } as const;
  const title = (text: string, detail?: string) => <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{text}{detail ? <Text style={{ color: tokens.textMuted, fontFamily: "monospace", fontSize: 11 }}>  {detail}</Text> : null}</Text>;
  const mono = (text: string) => <Text selectable style={{ color: tokens.textSecondary, fontFamily: "monospace", fontSize: 11 }}>{text}</Text>;
  const fact = (label: string, value?: string) => <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{label} <Text style={{ color: tokens.textPrimary, fontWeight: "600" }}>{value || "?"}</Text></Text>;
  const answer = (value?: Status) => value ? <Text style={{ color: value.failed ? tokens.danger : tokens.success, fontSize: 12 }}>{value.text}</Text> : null;
  const keySelect = (value: string, onChange: (path: string) => void) => <Select value={pick(value)} onChange={onChange} options={options} placeholder={nativeText("Sin llaves detectadas")} disabled={!options.length} accessibilityLabel="IdentityFile" />;
  const button = (label: string, run: () => void, primary = false) => <Button size="sm" variant={primary ? "primary" : "secondary"} label={label} disabled={ops.busy} onPress={run} />;
  const block = config.data?.hosts?.find(item => /github\.com/i.test(item.host)) ?? config.data?.hosts?.[0];
  return <FormDrawer visible title="GitHub · SSH" language={language} onClose={onClose}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <View style={{ flex: 1 }}><Select value={user} onChange={changeUser} options={[{ value: "", label: nativeText("Usuario actual") }, ...(users.data ?? []).map(item => ({ value: item.user, label: item.user }))]} /></View>
      <Button size="sm" variant="secondary" label={nativeText("Actualizar")} icon={<Ti name="refresh" size={15} />} loading={env.loading} onPress={() => { void users.reload(); void env.reload(); void config.reload(); }} />
    </View>
    <View style={moduleSection(tokens, 10)}>
      {title(nativeText("Entorno SSH"))}
      {env.error ? answer({ text: nativeText("No se pudo inspeccionar el servidor."), failed: true }) : !env.data ? <ModuleLoading /> : <>
        {fact(nativeText("Conectado:"), env.data.connectedUser)}{fact(nativeText("Objetivo:"), env.data.targetUser)}{fact("HOME:", env.data.home)}
        <Text style={{ color: keys.length ? tokens.textSecondary : tokens.warning, fontSize: 12 }}>{keys.length ? keys.map(key => key.name).join(" · ") : nativeText("Sin llaves detectadas")}</Text>
        {env.data.listing ? mono(env.data.listing) : null}
      </>}
    </View>
    <View style={moduleSection(tokens, 10)}>
      {title(nativeText("Probar conexión"))}
      <Input value={host} onChangeText={setHost} placeholder="github.com" accessibilityLabel="Host" {...plain} />
      <Select value={testKey} onChange={setTestKey} options={[{ value: "", label: nativeText("Llave automática (agente / config)") }, ...options]} />
      <Checkbox value={verbose} onChange={setVerbose} label={nativeText("Verboso")} />
      <View style={{ flexDirection: "row" }}>{button(nativeText("Probar"), test, true)}</View>
      {result ? <>
        <StatusBadge tone={result.authenticated ? "success" : "danger"} label={result.authenticated ? [nativeText("Autenticado"), result.githubUser].filter(Boolean).join(" · ") : nativeText("No autenticado")} />
        {result.keyUsed ? mono(`${nativeText("llave:")} ${result.keyUsed}`) : null}{result.raw ? mono(result.raw) : null}
      </> : null}
    </View>
    <View style={moduleSection(tokens, 10)}>
      {title(nativeText("Configurar llave"), "~/.ssh/config")}
      {block ? mono(`Host ${block.host}${block.identityFile ? ` → IdentityFile ${block.identityFile}` : ""}${block.identitiesOnly ? " · IdentitiesOnly" : ""}`) : config.data ? mono(config.data.path ?? "~/.ssh/config") : null}
      <Input value={hostName} onChangeText={setHostName} placeholder="github.com" accessibilityLabel="HostName" {...plain} />
      {/* The alias and this choice only exist in the app. */}
      <Input value={alias} onChangeText={setAlias} placeholder={nativeText("Alias de host")} accessibilityLabel={nativeText("Alias de host")} {...plain} />
      {keySelect(configKey, setConfigKey)}
      <Checkbox value={onlyThis} onChange={setOnlyThis} label={nativeText("Usar solo esta identidad")} />
      <View style={{ flexDirection: "row", gap: 8 }}>
        {button(nativeText("Guardar"), saveConfig, true)}
        {button(nativeText("Permisos"), () => inPlace("config", async () => { await ops.send("POST", `${base}/fix-permissions`, who, nativeText("No se pudo ajustar.")); return nativeText("Permisos ajustados (700 ~/.ssh · 600 llaves/config · 644 .pub)."); }))}
      </View>
      {answer(status.config)}
    </View>
    <View style={moduleSection(tokens, 10)}>
      {title(nativeText("Por repositorio"), "core.sshCommand")}
      <Input value={repo} onChangeText={setRepo} placeholder={nativeText("/ruta/del/repo")} accessibilityLabel={nativeText("Por repositorio")} {...plain} />
      {keySelect(repoKey, setRepoKey)}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {button(nativeText("Ver"), () => inPlace("repo", async () => { await readRepo(); return ""; }))}{button(nativeText("Aplicar"), () => applyRepo(false), true)}{button(nativeText("Quitar"), () => applyRepo(true))}
      </View>
      {repoValue !== null ? mono(repoValue) : null}{answer(status.repo)}
    </View>
  </FormDrawer>;
}
