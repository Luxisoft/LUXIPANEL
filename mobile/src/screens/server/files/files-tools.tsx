// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** Security, web exposure, cleanup and images of a folder, each in its own drawer. */
import React, { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { Checkbox, Field, InfoBox } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Ti } from "../../../features/app/Ti";
import { nativeText } from "../../../i18n/native-text";
import { EmptyState, useModuleText } from "../module-kit";
import { FileCard, icon, Note, Pill, reasonOf, Row, saveToPhone, useAsk, useFiles, useLoad, type DrawerProps } from "./files-ui";
import { baseName, fmtBytes, query, type CleanupScan, type ExposureScan, type ImageCapabilities, type ImageOp, type LargeImage, type MalwareScan, type QuarantineEntry, type ScanRisk } from "./files-types";

type FolderTool = DrawerProps & { dir: string };
const RiskPill = ({ risk }: { risk?: ScanRisk }) => <Pill kind={risk === "high" ? "danger" : "warn"} label={risk === "high" ? nativeText("alto") : nativeText("medio")} />;
const Loading = ({ text }: { text: string }) => <View style={{ paddingVertical: 24, gap: 10, alignItems: "center" }}><ActivityIndicator /><Note>{text}</Note></View>;

export function SecurityDrawer({ panelId, token, dir, onClose, onChanged, onOpenFile }: FolderTool & { onOpenFile: (path: string, line?: number) => void }) {
  const { t, tokens, language, read, send, attempt, notify, ask, busy, node } = useFiles(panelId, token);
  const assistant = useAsk(panelId, token);
  const scan = useLoad(() => read<MalwareScan>(`/api/files/malware/scan?${query({ path: dir })}`), [dir]);
  const quarantine = useLoad(() => read<QuarantineEntry[]>("/api/files/malware/quarantine"), []);
  const findings = scan.data?.findings ?? [], kept = quarantine.data ?? [];
  const isolate = (path: string, name: string, reason = "") => ask({
    title: t("Poner en cuarentena"), message: t("¿Mover \"{name}\" a cuarentena? Se respalda antes (recuperable) y se bloquea su ejecución.", { name }), confirmLabel: t("Cuarentena"),
    run: async () => { await send("POST", "/api/files/malware/quarantine", { path, reason }); notify(t("Archivo en cuarentena")); onChanged?.(); void scan.reload(); void quarantine.reload(); },
  });
  const remove = (path: string, name: string) => ask({
    title: t("Eliminar archivo"), message: t("¿Eliminar \"{name}\"? Se respalda antes (recuperable desde Historial).", { name }), confirmLabel: t("Eliminar"),
    run: async () => { await send("DELETE", "/api/files", { path }); notify(t("Archivo eliminado")); onChanged?.(); void scan.reload(); },
  });
  return <><FormDrawer visible onClose={onClose} title={t("Seguridad de archivos")} language={language}>
    <Row><Text numberOfLines={1} style={{ flex: 1, color: tokens.textMuted, fontSize: 12 }}>{dir}</Text>
      <Button size="sm" variant="secondary" label={t("Reanalizar")} icon={icon("refresh")} loading={scan.loading} onPress={() => void scan.reload()} /></Row>
    <Text style={{ color: tokens.textPrimary, fontWeight: "700" }}>{t("Análisis heurístico")}</Text>
    {scan.error ? <Note danger>{scan.error}</Note> : !scan.data ? <Loading text={t("Analizando {path}…", { path: dir })} /> : !findings.length ? <Note>{t("✓ Sin patrones sospechosos.")}</Note> : <>
      {scan.data.truncated ? <Note>{t("Lista recortada ({n}+).", { n: findings.length })}</Note> : null}
      {findings.map((item, index) => {
        const name = item.name || baseName(item.path);
        return <FileCard key={`${item.path}:${index}`} name={name + (item.line ? ` · L${item.line}` : "")} path={item.path} detail={item.reason} badge={<RiskPill risk={item.risk} />} leading={<Ti name="alert-triangle" size={16} color={item.risk === "high" ? tokens.danger : tokens.warning} />}>
          {item.snippet ? <Note mono>{item.snippet}</Note> : null}
          <Row end>
            <Button size="sm" variant="secondary" label={t("Ver código")} onPress={() => { onClose(); onOpenFile(item.path, item.line); }} />
            {assistant ? <Button size="sm" variant="secondary" label={t("Analizar con IA")} onPress={() => assistant(t("Analiza si este archivo es malicioso y explica por qué. Motivo detectado: \"{reason}\". Archivo: \"{path}\"{lineSuffix}. Revisa su contenido y dime si es un webshell/backdoor y qué hacer.", { reason: item.reason ?? "", path: item.path, lineSuffix: item.line ? t(" (línea {line})", { line: item.line }) : "" }))} /> : null}
            <Button size="sm" variant="secondary" label={t("Cuarentena")} onPress={() => isolate(item.path, name, item.reason)} />
            <Button size="sm" variant="danger" label={t("Eliminar")} onPress={() => remove(item.path, name)} />
          </Row>
        </FileCard>;
      })}
    </>}
    <Row><Text style={{ flex: 1, color: tokens.textPrimary, fontWeight: "700" }}>{t("Cuarentena")}</Text>
      <Button size="sm" variant="ghost" label={t("Actualizar")} loading={quarantine.loading} onPress={() => void quarantine.reload()} /></Row>
    {quarantine.error ? <Note danger>{quarantine.error}</Note> : quarantine.data && !kept.length ? <Note>{t("Cuarentena vacía.")}</Note> : kept.map(item => <FileCard key={item.id} name={item.name || baseName(item.originalPath ?? item.id)} path={item.originalPath} detail={item.quarantinedAt ? new Date(item.quarantinedAt).toLocaleString(language) : undefined}>
      <Row end>
        <Button size="sm" variant="secondary" disabled={busy} label={t("Restaurar")} onPress={() => void attempt(async () => { await send("POST", `/api/files/malware/quarantine/${encodeURIComponent(item.id)}/restore`); notify(t("Restaurado a su ubicación original")); onChanged?.(); await quarantine.reload(); })} />
        <Button size="sm" variant="danger" label={t("Eliminar")} onPress={() => ask({ title: t("Eliminar de cuarentena"), message: t("¿Eliminar definitivamente el archivo en cuarentena?"), confirmLabel: t("Eliminar"), run: async () => { await send("DELETE", `/api/files/malware/quarantine/${encodeURIComponent(item.id)}`); notify(t("Eliminado")); await quarantine.reload(); } })} />
      </Row>
    </FileCard>)}
  </FormDrawer>{node}</>;
}

function ProbeText({ seen }: { seen?: { text: string; open?: boolean } }) {
  const { tokens } = useModuleText();
  return seen ? <Text style={{ fontSize: 12, color: seen.open === undefined ? tokens.textMuted : seen.open ? tokens.danger : tokens.success }}>{seen.text}</Text> : null;
}

export function ExposureDrawer({ panelId, token, onClose, onChanged }: DrawerProps) {
  const { t, tokens, language, read, send, attempt, notify, ask, busy, node } = useFiles(panelId, token);
  const [probes, setProbes] = useState<Record<string, { text: string; open?: boolean }>>({});
  const [custom, setCustom] = useState("");
  const scan = useLoad(() => read<ExposureScan>("/api/files/exposure/scan", t("Error al escanear")), []);
  const findings = scan.data?.findings ?? [], roots = scan.data?.rootsScanned ?? [];
  const probe = async (path: string) => {
    const put = (value: { text: string; open?: boolean }) => setProbes(old => ({ ...old, [path]: value }));
    put({ text: t("Probando…") });
    try {
      const result = await read<{ accessible?: boolean; status?: number; error?: string }>(`/api/files/exposure/probe?${query({ path })}`, t("Error al probar"));
      put(result?.accessible ? { open: true, text: t("⚠ ACCESIBLE públicamente (HTTP {status})", { status: result.status ?? "" }) } : { open: false, text: t("No accesible ({detail})", { detail: result?.error || `HTTP ${result?.status}` }) });
    } catch (cause) { put({ text: reasonOf(cause) }); }
  };
  return <><FormDrawer visible onClose={onClose} title={t("Exposición web")} language={language}>
    <Row><View style={{ flex: 1 }}><Note>{t("Archivos sensibles dentro de raíces públicas (NGINX)")}</Note></View><Button size="sm" variant="secondary" label={t("Reescanear")} icon={icon("refresh")} loading={scan.loading} onPress={() => void scan.reload()} /></Row>
    <Row><View style={{ flex: 1 }}><Input value={custom} onChangeText={setCustom} placeholder={t("Ruta del archivo")} autoCapitalize="none" autoCorrect={false} /></View><Button size="sm" variant="secondary" label={t("Probar acceso")} disabled={!custom.trim()} onPress={() => void probe(custom.trim())} /></Row>
    {custom.trim() ? <ProbeText seen={probes[custom.trim()]} /> : null}
    {scan.error ? <Note danger>{scan.error}</Note> : !scan.data ? <Loading text={t("Escaneando raíces públicas…")} /> : !roots.length ? <EmptyState icon="world" text={t("No se detectaron raíces públicas de NGINX que sirvan archivos.")} /> : <>
      <Note>{t("{roots} raíz(es) pública(s) · {findings} archivo(s) sensible(s)", { roots: roots.length, findings: findings.length })}{scan.data.truncated ? ` · ${t("lista recortada")}` : ""}</Note>
      {!findings.length ? <Note>{t("✓ No se encontraron archivos sensibles expuestos.")}</Note> : findings.map(item => {
        const name = item.name || baseName(item.path), seen = probes[item.path];
        return <FileCard key={item.path} name={name} path={item.url || item.path} detail={item.reason} badge={<RiskPill risk={item.risk} />} leading={<Ti name="alert-triangle" size={16} color={item.risk === "high" ? tokens.danger : tokens.warning} />}>
          <ProbeText seen={seen} />
          <Row>
            <Button size="sm" variant="secondary" label={t("Probar acceso")} onPress={() => void probe(item.path)} />
            <Button size="sm" variant="secondary" disabled={busy} label={t("Bloquear (.htaccess)")} onPress={() => void attempt(async () => { await send("POST", "/api/files/exposure/block", { path: item.path }, t("No se pudo bloquear")); notify(t("Regla .htaccess añadida (Apache)")); })} />
            <Button size="sm" variant="secondary" disabled={busy} label={t("Descargar")} onPress={() => void attempt(() => saveToPhone(panelId, token, `/api/files/download?${query({ path: item.path })}`, name))} />
            <Button size="sm" variant="danger" label={t("Eliminar")} onPress={() => ask({ title: t("Eliminar archivo expuesto"), message: t("¿Eliminar \"{name}\"? Se respaldará antes de borrar (recuperable desde Historial).", { name }), confirmLabel: t("Eliminar"),
              run: async () => { await send("DELETE", "/api/files", { path: item.path, recursive: name === ".git" }, t("No se pudo eliminar")); notify(t("Archivo eliminado")); onChanged?.(); void scan.reload(); } })} />
          </Row>
        </FileCard>;
      })}
    </>}
  </FormDrawer>{node}</>;
}

export function CleanupDrawer({ panelId, token, dir, onClose, onChanged }: FolderTool) {
  const { t, tokens, language, read, send, notify, ask, node } = useFiles(panelId, token);
  const assistant = useAsk(panelId, token);
  const [marked, setMarked] = useState<Set<string>>(new Set());
  const scan = useLoad(() => read<CleanupScan>(`/api/files/cleanup/scan?${query({ path: dir })}`), [dir]);
  const items = scan.data?.items ?? [];
  useEffect(() => { setMarked(new Set((scan.data?.items ?? []).filter(item => item.classification === "safe").map(item => item.path))); }, [scan.data]);
  const remove = () => {
    const chosen = items.filter(item => marked.has(item.path));
    if (!chosen.length) { notify(t("Selecciona elementos a eliminar"), true); return; }
    ask({ title: t("Eliminar para liberar espacio"), message: t("¿Eliminar {n} elemento(s)? Se respalda cada uno antes (recuperable desde Historial).", { n: chosen.length }), confirmLabel: t("Eliminar"), run: async () => {
      let done = 0;
      for (const item of chosen) try { await send("DELETE", "/api/files", { path: item.path, recursive: item.kind === "dir" }); done++; } catch { /* the summary counts it */ }
      notify(t("{done}/{total} eliminados", { done, total: chosen.length }), done < chosen.length);
      onChanged?.(); await scan.reload();
    } });
  };
  return <><FormDrawer visible onClose={onClose} title={t("Limpieza inteligente")} language={language}
    footer={items.length ? <View style={{ flex: 1, gap: 8 }}><Note>{t("Hasta {size} recuperables", { size: fmtBytes(scan.data?.reclaimableBytes ?? 0) })}{scan.data?.truncated ? ` · ${t("lista recortada")}` : ""}</Note><Button variant="danger" label={t("Eliminar seleccionados")} icon={icon("trash")} disabled={scan.loading} onPress={remove} /></View> : undefined}>
    <Row><Text numberOfLines={1} style={{ flex: 1, color: tokens.textMuted, fontSize: 12 }}>{dir}</Text>
      {assistant ? <Button size="sm" variant="secondary" label={t("IA")} icon={icon("robot")} onPress={() => assistant(t("Estoy limpiando la carpeta \"{path}\" para liberar espacio. Revisa qué archivos/carpetas son seguros de borrar (regenerables) y cuáles debo conservar, y dame recomendaciones.", { path: dir }))} /> : null}
      <Button size="sm" variant="secondary" label={t("Reanalizar")} icon={icon("refresh")} loading={scan.loading} onPress={() => void scan.reload()} /></Row>
    {scan.error ? <Note danger>{scan.error}</Note> : !scan.data ? <Loading text={t("Analizando {path}…", { path: dir })} /> : !items.length ? <Note>{t("✓ Nada que limpiar.")}</Note> : items.map(item => <FileCard key={item.path} name={`${item.name || baseName(item.path)} · ${fmtBytes(item.sizeBytes ?? 0)}`} path={item.path} detail={item.reason}
      leading={item.classification === "keep" ? <Ti name={item.kind === "dir" ? "folder" : "file"} size={18} color={tokens.textMuted} /> : <Checkbox value={marked.has(item.path)} onChange={on => setMarked(old => { const next = new Set(old); if (on) next.add(item.path); else next.delete(item.path); return next; })} />}
      badge={<Pill kind={item.classification === "safe" ? "ok" : item.classification === "review" ? "warn" : "neutral"} label={item.classification === "safe" ? t("seguro") : item.classification === "review" ? t("revisar") : t("conservar")} />} />)}
  </FormDrawer>{node}</>;
}

type ImageResult = { beforeBytes?: number; afterBytes?: number; dest?: string; outputs?: unknown[] };
export function imageBody(path: string, op: ImageOp, quality: string, width: string, widths: string): { path: string; op: ImageOp; quality?: number; width?: number; widths?: number[] } | string {
  if (op === "webp" || op === "compress") {
    const value = Math.round(Number(quality));
    return value >= 1 && value <= 100 ? { path, op, quality: value } : nativeText("La calidad debe estar entre 1 y 100.");
  }
  if (op === "resize") {
    const value = Math.round(Number(width));
    return value >= 1 && value <= 10_000 ? { path, op, width: value } : nativeText("El ancho debe estar entre 1 y 10000 px.");
  }
  const list = widths.split(",").map(item => Math.round(Number(item.trim()))).filter(item => item >= 1 && item <= 10_000).slice(0, 8);
  return list.length ? { path, op, widths: list } : nativeText("Indica al menos un ancho válido.");
}

/** One image (`file`) or the heavy ones of a folder (`dir`). */
export function ImagesDrawer({ panelId, token, dir, file, onClose, onChanged }: DrawerProps & { dir?: string; file?: string }) {
  const { t, tokens, language, read, send, attempt, notify, busy, node } = useFiles(panelId, token);
  const [target, setTarget] = useState(file ?? ""), [quality, setQuality] = useState("80"), [width, setWidth] = useState("1280"), [widths, setWidths] = useState("480, 768, 1280"), [result, setResult] = useState("");
  const caps = useLoad(() => read<ImageCapabilities>("/api/files/images/capabilities"), []);
  const heavy = useLoad(async () => dir ? await read<LargeImage[]>(`/api/files/images/scan?${query({ path: dir })}`) ?? [] : [], [dir]);
  const tools = caps.data ? [caps.data.magick && "ImageMagick", caps.data.cwebp && "cwebp", caps.data.jpegoptim && "jpegoptim", caps.data.optipng && "optipng"].filter(Boolean).join(", ") : null;
  const process = (op: ImageOp) => void attempt(async () => {
    const body = imageBody(target, op, quality, width, widths);
    if (typeof body === "string") throw new Error(body);
    setResult(t("Procesando…"));
    try {
      const data = await send<ImageResult>("POST", "/api/files/images/process", body);
      const before = data?.beforeBytes ?? 0, after = data?.afterBytes ?? 0, saved = before ? Math.round((before - after) / before * 100) : 0;
      setResult(before && after ? `${fmtBytes(before)} → ${fmtBytes(after)} (${saved >= 0 ? "-" : "+"}${Math.abs(saved)}%)` : data?.dest ? t("Creado: {name}", { name: baseName(data.dest) }) : Array.isArray(data?.outputs) ? t("{n} variante(s) generada(s)", { n: data.outputs.length }) : t("Hecho."));
      notify(t("Imagen procesada")); onChanged?.(); if (dir) void heavy.reload();
    } catch (cause) { setResult(""); throw cause; }
  });
  const back = dir && target ? () => { setTarget(""); setResult(""); } : onClose;
  return <><FormDrawer visible onClose={back} title={t("Optimizar imágenes")} language={language}>
    <Note>{target || dir}</Note>
    {tools === null ? null : tools ? <Note>{t("Herramientas disponibles: {tools}.", { tools })}</Note> : <InfoBox tone="warn">{t("⚠ No hay herramientas de imagen instaladas (ImageMagick/cwebp). Las acciones fallarán.")}</InfoBox>}
    {target ? <>
      <Field label={t("Calidad")}><Input value={quality} onChangeText={setQuality} keyboardType="number-pad" /></Field>
      <Row><Button size="sm" disabled={busy} label={t("A WebP")} onPress={() => process("webp")} /><Button size="sm" variant="secondary" disabled={busy} label={t("Comprimir")} onPress={() => process("compress")} /></Row>
      <Field label={t("Ancho px")}><Input value={width} onChangeText={setWidth} keyboardType="number-pad" /></Field>
      <Row><Button size="sm" variant="secondary" disabled={busy} label={t("Redimensionar")} onPress={() => process("resize")} /></Row>
      <Field label={t("Anchos adaptables (px)")}><Input value={widths} onChangeText={setWidths} autoCapitalize="none" /></Field>
      <Row><Button size="sm" variant="secondary" disabled={busy} label={t("Adaptables")} onPress={() => process("responsive")} /></Row>
      {result ? <Text accessibilityLiveRegion="polite" style={{ color: tokens.textPrimary, fontSize: 13 }}>{result}</Text> : null}
    </> : heavy.error ? <Note danger>{heavy.error}</Note> : !heavy.data ? <Loading text={t("Buscando imágenes pesadas…")} /> : !heavy.data.length ? <Note>{t("✓ Sin imágenes pesadas.")}</Note> : heavy.data.map(image => <FileCard key={image.path} leading={<Ti name="photo" size={16} color={tokens.textMuted} />} name={image.name || baseName(image.path)} path={image.path} detail={fmtBytes(image.sizeBytes ?? 0) + (image.width && image.height ? ` · ${image.width}×${image.height}` : "")}
      badge={<Button size="sm" variant="secondary" label={t("Optimizar")} onPress={() => { setResult(""); setTarget(image.path); }} />} />)}
  </FormDrawer>{node}</>;
}
