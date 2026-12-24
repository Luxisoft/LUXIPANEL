/**
 * expo-types — tipos, constantes y helpers PUROS del módulo Expo (sin React ni
 * RN), extraídos de ExpoScreen para compartirlos con sus subcomponentes
 * (diálogos) sin duplicarlos.
 */
import type { PillKind } from "../../../components/server/badges";
import { nativeText } from "../../../i18n/native-text";

export const GUARDS = ["NO_CREDENTIALS", "FINGERPRINT_PENDING", "PANEL_UNAVAILABLE", "DIRECT_AUTH_REQUIRED"];

/** Formas defensivas: el panel puede devolver claves alternativas. */
export type ExpoConfig = { tokenSet?: boolean; tokenPreview?: string | null; hasToken?: boolean; preview?: string | null };
export type ExpoProject = {
  path: string;
  name?: string | null;
  slug?: string | null;
  projectId?: string | null;
  androidPackage?: string | null;
  iosBundleIdentifier?: string | null;
  /** Packages the test server needs, when the panel reports them. */
  runtime?: { expoInstalled?: boolean; ngrokInstalled?: boolean } | null;
};
export type ExpoBuild = {
  id: string;
  platform?: string | null;
  status?: string | null;
  profile?: string | null;
  createdAt?: string | null;
  url?: string | null;
  artifactUrl?: string | null;
  appVersion?: string | null;
  appName?: string | null;
};
/** Variable de entorno EAS (forma defensiva: el panel puede omitir campos). */
export type ExpoEnvVar = {
  id?: string | null;
  name: string;
  value?: string | null;
  scope?: string | null;
  visibility?: string | null;
  environments?: string[];
};

/** App that opens the live address. */
export type DevClientKind = "expoGo" | "devClient";
/** Test server (Metro with a tunnel) of a project, as started or as reported while it runs. */
export type DevClientSession = {
  status?: string | null;
  url?: string | null;
  client?: DevClientKind | null;
  /** Stable reason when it gave no address, plus its technical detail. */
  messageCode?: string | null;
  detail?: string | null;
};
export type ExpoInstallStatus = { done?: boolean; ok?: boolean; log?: string; message?: string };

/**
 * Estado de credenciales de tienda (POST /api/expo/store-credentials). Tres
 * fuentes independientes por plataforma (forma defensiva: el panel puede omitir
 * campos): `cloudKeys` = claves que EAS mantiene en la cuenta; `projectFile` =
 * archivo referenciado por el perfil submit de eas.json; `localFile` = un
 * archivo que el panel dejó preparado en el servidor.
 */
export type StoreGoogleKey = { clientEmail?: string | null; projectIdentifier?: string | null; updatedAt?: string | null };
export type StoreAppleKey = { keyIdentifier?: string | null; issuerIdentifier?: string | null; name?: string | null; updatedAt?: string | null };
export type StoreGoogleProjectFile = { path?: string | null; clientEmail?: string | null };
export type StoreAppleProjectFile = { path?: string | null; keyId?: string | null; issuerId?: string | null };
export type ExpoStoreCredentials = {
  google?: { cloudKeys?: StoreGoogleKey[]; projectFile?: StoreGoogleProjectFile | null; localFile?: boolean };
  apple?: { cloudKeys?: StoreAppleKey[]; projectFile?: StoreAppleProjectFile | null; localFile?: boolean };
};
/** Salida cruda de un comando EAS (device:create / webhook:create). */
export type ExpoCliResult = { ok?: boolean; url?: string | null; stdout?: string | null; stderr?: string | null; exitCode?: number | null };

export const VISIBILITIES = ["plaintext", "sensitive", "secret"] as const;
export const ENV_TARGETS = ["production", "preview", "development"] as const;

/** Las variables sensibles/secretas nunca exponen su valor. */
export function envDisplayValue(v: ExpoEnvVar): string {
  const vis = (v.visibility ?? "").toLowerCase();
  if (vis === "secret" || vis === "sensitive") return "••••••";
  return v.value ?? "—";
}

export function visibilityKind(vis: string | null | undefined): PillKind {
  const v = (vis ?? "").toLowerCase();
  if (v === "secret") return "danger";
  if (v === "sensitive") return "amber";
  return "sky"; // plaintext / public
}

export function hasToken(c: ExpoConfig): boolean {
  return c.tokenSet === true || c.hasToken === true;
}
export function tokenPreview(c: ExpoConfig): string {
  return c.tokenPreview ?? c.preview ?? "";
}

export function statusKind(status: string | null | undefined): PillKind {
  const s = (status ?? "").toLowerCase();
  if (s === "finished") return "ok";
  if (s === "errored" || s === "error" || s === "failed") return "danger";
  if (s === "canceled" || s === "cancelled") return "neutral";
  if (["new", "in-queue", "in-progress", "pending", "building", "queued"].includes(s)) return "amber";
  return "sky";
}

const BUILD_LABELS: Record<string, string> = { new: "Nuevo", "in-queue": "En cola", "in-progress": "En curso", finished: "Finalizado", errored: "Con error", canceled: "Cancelado", cancelled: "Cancelado" };
const LABELS: Record<string, string> = {
  development: "Desarrollo", production: "Producción", project: "Proyecto", account: "Cuenta",
  plaintext: "texto plano", public: "texto plano", sensitive: "sensible", secret: "secreto",
};
const ENV_LABELS: Record<string, string> = { production: "producción", preview: "vista previa", development: "desarrollo" };
const labelIn = (labels: Record<string, string>) => (value: string | null | undefined) => value ? labels[value] ? nativeText(labels[value]) : value : "—";
export const buildStatusLabel = labelIn(BUILD_LABELS), profileLabel = labelIn(LABELS), scopeLabel = labelIn(LABELS), visibilityLabel = labelIn(LABELS), environmentLabel = labelIn(ENV_LABELS);

export type BuildFilters = { status: string; platform: string; profile: string; from: Date | null; to: Date | null };
export const NO_BUILD_FILTERS: BuildFilters = { status: "", platform: "", profile: "", from: null, to: null };
/** Range in local days, both included. */
export function filterBuilds(builds: ExpoBuild[], f: BuildFilters): ExpoBuild[] {
  const start = f.from ? new Date(f.from).setHours(0, 0, 0, 0) : -Infinity, end = f.to ? new Date(f.to).setHours(23, 59, 59, 999) : Infinity;
  return builds.filter(build => {
    if (f.status && build.status !== f.status || f.platform && build.platform !== f.platform || f.profile && build.profile !== f.profile) return false;
    if (!f.from && !f.to) return true;
    const time = Date.parse(build.createdAt ?? "");
    return time >= start && time <= end;
  });
}
/** Logs exist once the build leaves the queue. */
export const buildHasLogs = (build: ExpoBuild) => !["new", "in-queue"].includes(build.status ?? "");

export type StoreRow = { id: string; platform: string; source: string; detail: string; updatedAt: string | null; kind: PillKind };
/** One row per credential: kept by EAS, referenced by the project, or uploaded from the panel. */
export function storeRows(credentials: ExpoStoreCredentials | null): StoreRow[] {
  const rows: StoreRow[] = [];
  const add = (platform: string, source: string, kind: PillKind, detail: string, updatedAt: string | null = null) => rows.push({ id: `${platform}|${source}|${detail}|${rows.length}`, platform, source, kind, detail, updatedAt });
  const ids = (key?: string | null, issuer?: string | null, name?: string | null) => [name, key && `Key ${key}`, issuer && `Issuer ${issuer}`].filter(Boolean).join(" · ");
  const google = credentials?.google, apple = credentials?.apple;
  const project = nativeText("Proyecto"), panel = nativeText("Panel");
  for (const key of google?.cloudKeys ?? []) add("Google Play", "EAS", "ok", key.clientEmail ?? nativeText("(clave de servicio)"), key.updatedAt ?? null);
  if (google?.projectFile) add("Google Play", project, "sky", google.projectFile.clientEmail ?? google.projectFile.path ?? "—");
  if (google?.localFile) add("Google Play", panel, "amber", nativeText("google-service-account.json (sin asignar)"));
  for (const key of apple?.cloudKeys ?? []) add("App Store Connect", "EAS", "ok", ids(key.keyIdentifier, key.issuerIdentifier, key.name) || nativeText("(clave API)"), key.updatedAt ?? null);
  if (apple?.projectFile) add("App Store Connect", project, "sky", ids(apple.projectFile.keyId, apple.projectFile.issuerId) || `${apple.projectFile.path} (${nativeText("IDs sin configurar")})`);
  if (apple?.localFile) add("App Store Connect", panel, "amber", nativeText(".p8 subido (sin asignar)"));
  return rows;
}

export type LogLine = { phase?: string | null; level?: number | null; msg: string };
export type BuildLogs = { error?: { errorCode?: string | null; message?: string | null; docsUrl?: string | null } | null; lines: LogLine[]; truncated?: boolean };
export const logText = (line: LogLine) => `${line.phase ? `[${line.phase}] ` : ""}${line.msg}`;
/** Level 40 is a warning and 50 an error. */
export const filterLogs = (lines: LogLine[], query: string, errorsOnly: boolean) => {
  const text = query.trim().toLowerCase();
  return lines.filter(line => (!errorsOnly || (line.level ?? 0) >= 40) && (!text || `${line.phase ?? ""} ${line.msg}`.toLowerCase().includes(text)));
};

/** Same statuses the panel accepts to cancel. */
export const buildCancellable = (build: ExpoBuild) => ["new", "in-queue", "in-progress"].includes((build.status ?? "").toLowerCase());

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  try {
    return d.toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" } as Intl.DateTimeFormatOptions);
  } catch {
    return d.toISOString().slice(0, 16).replace("T", " ");
  }
}
