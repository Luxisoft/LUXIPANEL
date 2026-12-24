// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Linking, View } from "react-native";
import { callServerApi, unwrap } from "../../../api/serverApi";
import { DialogFooter, Field } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { Collapsible } from "../../../components/ui/Collapsible";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Ti } from "../../../features/app/Ti";
import { nativeText } from "../../../i18n/native-text";
import { loadSessionState } from "../../../lib/session-state";
import { clearSavedChanges } from "../../../lib/unsaved-changes";
import { NativeOperationCard } from "../NativeOperationCard";
import { Card, Detail, errorOf, useTokens } from "../service-bits";
import { REVIEW, type DevModule, type Issue, type Validation } from "./module-types";

type Session = { panelId: string; token: string };
export const devDate = (value?: string | null) => value && !Number.isNaN(Date.parse(value)) ? new Date(value).toLocaleString(loadSessionState().language) : "—";
export const ReviewBadge = ({ status }: { status: string }) => <StatusBadge tone={REVIEW[status]?.[1]} label={nativeText(REVIEW[status]?.[0] ?? status)} />;
const closeFooter = (onClose: () => void) => <Button variant="secondary" label={nativeText("Cerrar")} onPress={onClose} />;

function IssueList({ title, issues }: { title: string; issues?: Issue[] }) {
  const tokens = useTokens();
  if (!issues?.length) return null;
  return <Card><Text style={{ color: tokens.textPrimary, fontSize: 12, fontWeight: "600" }}>{nativeText(title)}</Text>
    {issues.map((issue, index) => <Text key={index} selectable style={{ color: tokens.textSecondary, fontSize: 12 }}>{`${issue.path || "—"}: ${issue.message}`}</Text>)}</Card>;
}
export function ValidationResult({ value }: { value: Validation }) {
  return <><StatusBadge tone={value.valid ? "success" : "danger"} label={nativeText(value.valid ? "Manifest válido" : "Manifest inválido")} /><IssueList title="Errores" issues={value.errors} /><IssueList title="Avisos" issues={value.warnings} /></>;
}

export type RunKind = "checks" | "test" | "preview";
const RUNS: Record<RunKind, [string, string]> = {
  checks: ["Validación del módulo", "/api/module-dev/checks/run"], test: ["Resultado de las pruebas", "/api/module-dev/tests/run"], preview: ["Vista previa de la instalación", "/api/module-dev/preview/install"],
};
type RunData = {
  validation?: Validation; notes?: string[]; command?: string; exitCode?: number | null; passed?: boolean; timedOut?: boolean; durationMs?: number; stdout?: string; stderr?: string;
  moduleId?: string; files?: number; bytes?: number; warnings?: string[];
};
/** Runs the operation when it opens and shows its result. */
export function RunDrawer({ panelId, token, kind, code, projectId, onClose, onInstalled }: Session & { kind: RunKind; code: string; projectId: string; onClose: () => void; onInstalled: () => void }) {
  const tokens = useTokens();
  const [result, setResult] = useState<{ data?: RunData; error?: string } | null>(null);
  useEffect(() => {
    let alive = true;
    void callServerApi(panelId, token, "POST", RUNS[kind][1], { projectId }, { timeoutMs: 11 * 60_000 }).then(response => {
      if (kind === "preview" && response.ok) onInstalled();
      const data = unwrap<RunData>(response);
      if (alive) setResult(response.ok && data ? { data } : { error: response.error || nativeText("La operación falló") });
    });
    return () => { alive = false; };
  }, []);
  const output = (label: string, text?: string) => text ? <Detail label={label} value={text} mono /> : null;
  const data = result?.data;
  return <FormDrawer visible onClose={onClose} title={`${nativeText(RUNS[kind][0])} — ${code}`} footer={closeFooter(onClose)}>
    {!result ? <View style={{ flexDirection: "row", gap: 8 }}><ActivityIndicator color={tokens.brand} /><Text style={{ color: tokens.textMuted }}>{nativeText("Ejecutando…")}</Text></View> : null}
    {result?.error ? <Text accessibilityRole="alert" style={{ color: tokens.danger }}>{result.error}</Text> : null}
    {data ? <View style={{ gap: 12 }}>
      {kind === "checks" ? <><ValidationResult value={data.validation ?? { valid: false }} />{data.notes?.length ? <Detail label={nativeText("Notas")} value={data.notes.map(note => `• ${note}`).join("\n")} /> : null}</>
        : kind === "test" ? <>
          <StatusBadge tone={data.passed ? "success" : "danger"} label={nativeText(data.passed ? "Pruebas superadas" : data.timedOut ? "Tiempo agotado" : "Pruebas fallidas")} />
          <Detail label={nativeText("Comando")} value={data.command || "—"} mono />
          <Detail label={nativeText("Código de salida")} value={String(data.exitCode ?? "—")} />
          <Detail label={nativeText("Duración")} value={`${((data.durationMs ?? 0) / 1000).toFixed(1)} s`} />
          {output("stdout", data.stdout)}{output("stderr", data.stderr)}
        </> : <>
          <Text style={{ color: tokens.textSecondary, fontSize: 13 }}>{`${nativeText("Módulo {code} instalado en preview ({files} archivos). Solo tú puedes verlo e invocarlo.", { code: data.moduleId || code, files: data.files ?? 0 })} (${((data.bytes ?? 0) / 1024).toFixed(1)} KB)`}</Text>
          <IssueList title="Avisos" issues={data.warnings?.map(message => ({ path: "", message }))} />
        </>}
    </View> : null}
  </FormDrawer>;
}

/** Runs one tool of an installed preview with the given input. */
export function PreviewToolDrawer({ panelId, token, moduleId, onClose }: Session & { moduleId: string; onClose: () => void }) {
  return <FormDrawer visible onClose={onClose} title={`${nativeText("Probar herramienta")} — ${moduleId}`} footer={closeFooter(onClose)}>
    <NativeOperationCard embedded panelId={panelId} token={token} title={nativeText("Ejecutar herramienta de prueba")} method="POST" initial={{ input: {} }}
      fields={[{ key: "name", label: nativeText("Nombre de herramienta"), required: true }, { key: "input", label: nativeText("Parámetros de la herramienta (JSON)"), type: "json" }]}
      path={values => `/api/module-dev/preview/${encodeURIComponent(moduleId)}/tool/${encodeURIComponent(String(values.name))}`} toBody={values => ({ input: values.input })}
      actionLabel={nativeText("Probar herramienta")} confirmation={nativeText("Ejecutar la herramienta del módulo en vista previa con los parámetros indicados.")} />
  </FormDrawer>;
}

type Row = Record<string, unknown>;
const first = (row: Row, ...keys: string[]) => { for (const key of keys) { const value = row[key]; if (typeof value === "number" || (typeof value === "string" && value)) return String(value); } return ""; };
/** Versions and review events of one module. */
export function ReviewsDrawer({ panelId, token, module, onClose }: Session & { module: DevModule; onClose: () => void }) {
  const tokens = useTokens();
  const [state, setState] = useState<{ versions?: Row[]; events?: Row[]; stale?: boolean; module?: { reviewStatus?: string }; error?: string } | null>(null);
  useEffect(() => {
    let alive = true;
    void callServerApi(panelId, token, "GET", `/api/module-dev/modules/${encodeURIComponent(module.code)}/reviews`).then(response => {
      if (alive) setState(response.ok ? unwrap(response) ?? {} : { error: response.error || nativeText("La operación falló") });
    });
    return () => { alive = false; };
  }, []);
  const title = (text: string) => <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{nativeText(text)}</Text>;
  const muted = { color: tokens.textMuted, fontSize: 12 } as const;
  const pr = (url: string) => /^https:\/\//.test(url) ? <Button size="sm" variant="ghost" icon={<Ti name="git-pull-request" />} label="PR" onPress={() => void Linking.openURL(url)} /> : null;
  return <FormDrawer visible onClose={onClose} title={module.code} footer={closeFooter(onClose)}>
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><ReviewBadge status={state?.module?.reviewStatus ?? module.reviewStatus} />{module.prUrl ? pr(module.prUrl) : null}</View>
      {!state ? <Text style={muted}>{nativeText("Cargando eventos…")}</Text> : state.error ? <Text accessibilityRole="alert" style={{ color: tokens.danger }}>{state.error}</Text> : <>
        {state.stale ? <Text style={{ color: tokens.warning, fontSize: 12 }}>{nativeText("Datos en caché — el servidor de licencias no responde.")}</Text> : null}
        {state.versions?.length ? <>{title("Versiones")}{state.versions.map((version, index) => { const status = first(version, "reviewStatus", "status"); return <View key={index} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          <Text style={{ color: tokens.textPrimary, fontFamily: "monospace", fontSize: 12 }}>{first(version, "version", "semver") || "—"}</Text>{status ? <ReviewBadge status={status} /> : null}<Text style={muted}>{devDate(first(version, "createdAt", "created_at", "submittedAt"))}</Text>{pr(first(version, "prUrl", "pr_url"))}
        </View>; })}</> : null}
        {state.events?.length ? <>{title("Eventos de revisión")}{state.events.map((event, index) => {
          const detail = event.detail ?? event.notes ?? event.message, result = first(event, "result", "status"), reviewer = first(event, "reviewer", "reviewerName", "reviewerId", "actor");
          return <Card key={index}>
            <Text style={{ color: tokens.textPrimary, fontSize: 12, fontWeight: "600" }}>{first(event, "kind", "type") || nativeText("Evento")}{result ? ` · ${nativeText("Resultado")}: ${result}` : ""}</Text>
            <Text style={muted}>{devDate(first(event, "createdAt", "created_at", "at"))}{reviewer ? ` · ${nativeText("Revisor")}: ${reviewer}` : ""}</Text>
            {detail ? <Collapsible title={nativeText("Detalle")}><Text selectable style={{ color: tokens.textSecondary, fontFamily: "monospace", fontSize: 11 }}>{typeof detail === "string" ? detail : JSON.stringify(detail, null, 2)}</Text></Collapsible> : null}
          </Card>;
        })}</> : <Text style={muted}>{nativeText("Sin eventos de revisión todavía.")}</Text>}
      </>}
    </View>
  </FormDrawer>;
}

/** Sends a module to review, or sends it again once corrected. */
export function PullRequestDrawer({ panelId, token, code, prUrl, resubmit, onClose, onSent }: Session & { code: string; prUrl?: string | null; resubmit: boolean; onClose: () => void; onSent: () => void }) {
  const tokens = useTokens();
  const [url, setUrl] = useState(prUrl ?? "");
  const send = async () => {
    if (!/^https:\/\/.+/.test(url.trim())) throw new Error(nativeText("Indica la URL https del Pull Request."));
    const response = resubmit ? await callServerApi(panelId, token, "POST", `/api/module-dev/modules/${encodeURIComponent(code)}/resubmit`, { prUrl: url.trim() })
      : await callServerApi(panelId, token, "POST", "/api/module-dev/modules/submit", { moduleId: code, prUrl: url.trim() });
    if (!response.ok) throw errorOf(response.error, "La operación falló");
    clearSavedChanges(panelId);
    onSent();
  };
  return <FormDrawer visible onClose={onClose} title={nativeText(resubmit ? "Reenviar módulo corregido" : "Enviar módulo a revisión")} footer={<DialogFooter onCancel={onClose} cancelLabel={nativeText("Cancelar")} submitLabel={nativeText("Confirmar")} onSubmit={send} />}>
    <Text style={{ color: tokens.textMuted, fontFamily: "monospace", fontSize: 12, marginBottom: 12 }}>{code}</Text>
    <Field label={nativeText("URL del Pull Request")}><Input value={url} onChangeText={setUrl} keyboardType="url" autoCapitalize="none" autoCorrect={false} placeholder="https://github.com/Luxisoft/LUXIPANEL/pull/…" /></Field>
  </FormDrawer>;
}

/** App-only: checks a manifest pasted by hand, before any project is linked. */
export function ManifestCheck({ panelId, token }: Session) {
  const tokens = useTokens();
  const [text, setText] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState(""), [result, setResult] = useState<Validation | null>(null);
  const run = async () => {
    setError(""); setResult(null);
    let manifest: unknown;
    try { manifest = JSON.parse(text); } catch { setError(nativeText("El manifest no es JSON válido.")); return; }
    if (!manifest || Array.isArray(manifest) || typeof manifest !== "object") { setError(nativeText("El manifest debe ser un objeto JSON.")); return; }
    setBusy(true);
    const response = await callServerApi(panelId, token, "POST", "/api/module-dev/manifest/validate", { manifest });
    setBusy(false);
    if (response.ok) setResult(unwrap<Validation>(response)); else setError(response.error || nativeText("No se pudo validar el manifest."));
  };
  return <View style={{ gap: 10 }}>
    <Text style={{ color: tokens.textPrimary, fontWeight: "600" }}>{nativeText("Validar manifest")}</Text>
    <Input draft={false} value={text} onChangeText={setText} multiline autoCapitalize="none" autoCorrect={false} placeholder="{ … }" style={{ minHeight: 120, fontFamily: "monospace" }} />
    <Button variant="secondary" label={nativeText("Validar")} loading={busy} disabled={!text.trim()} onPress={() => void run()} />
    {error ? <Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 12 }}>{error}</Text> : null}
    {result ? <ValidationResult value={result} /> : null}
  </View>;
}
