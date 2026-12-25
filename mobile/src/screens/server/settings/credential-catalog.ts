// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** Credentials that the modules need, in the order of the web. Texts are written in Spanish and translated on screen. */
import type { TiName } from "../../../features/app/Ti";
import { nativeText } from "../../../i18n/native-text";

export type Guide = { steps: string[]; links: { url: string; label: string }[] };
type Base = { id: string; label: string; icon: TiName; /** Any of these modules shows the card. */ gate?: string[]; guide: () => Guide };
export type TokenCredential = Base & {
  kind: "token"; base: string; field: string; setField: string; previewField?: string; test?: string; hint?: () => string; noteField?: string;
  extra?: { field: string; label: () => string; placeholder: () => string };
};
export type StorageField = { key: "accountId" | "accessKeyId" | "secretAccessKey" | "endpoint" | "region"; label: () => string; placeholder?: string };
export type StorageCredential = Base & { kind: "storage"; provider: "r2" | "s3"; hint: () => string; fields: StorageField[] };
export type Credential = TokenCredential | StorageCredential | (Base & { kind: "assistant" | "hcaptcha" });

const accessKey: StorageField = { key: "accessKeyId", label: () => nativeText("ID de clave de acceso") };
const secretKey: StorageField = { key: "secretAccessKey", label: () => nativeText("Clave de acceso secreta"), placeholder: "••••••••" };
const noGuide = () => ({ steps: [], links: [] });

export const CREDENTIALS: Credential[] = [
  { kind: "token", id: "cloudflare", label: "Cloudflare", icon: "brand-cloudflare", gate: ["cloudflare"], base: "/api/cloudflare/config", field: "apiToken", setField: "tokenSet", previewField: "tokenPreview", test: "/api/cloudflare/test", guide: () => ({
    steps: [nativeText("Entra a dash.cloudflare.com → «Mi perfil» → «Tokens de API»."), nativeText("Pulsa «Crear token»: usa la plantilla «Editar zona DNS» o crea uno personalizado con los permisos que necesites (Zona:Lectura, DNS:Editar, etc.)."),
      nativeText("Elige las zonas a las que dará acceso y crea el token."), nativeText("Copia el token (solo se muestra una vez) y pégalo en la pestaña «Configurar».")],
    links: [{ url: "https://dash.cloudflare.com/profile/api-tokens", label: nativeText("Tokens de API de Cloudflare") }] }) },
  { kind: "token", id: "expo", label: "Expo (EAS)", icon: "device-mobile", gate: ["expo"], base: "/api/expo/config", field: "token", setField: "tokenSet", previewField: "tokenPreview", guide: () => ({
    steps: [nativeText("Entra a expo.dev e inicia sesión → «Account settings» → «Access tokens»."), nativeText("Pulsa «Create token», ponle un nombre y copia el valor generado."), nativeText("Pégalo en la pestaña «Configurar».")],
    links: [{ url: "https://expo.dev/settings/access-tokens", label: nativeText("Access tokens de Expo") }] }) },
  { kind: "token", id: "repository-store", label: "Git / GitHub", icon: "brand-github", gate: ["repository-store", "files"], base: "/api/admin/repository-store/config", field: "token", setField: "tokenConfigured", guide: () => ({
    steps: [nativeText("Entra a github.com → «Settings» → «Developer settings» → «Personal access tokens»."), nativeText("Genera un token (classic o fine-grained) con permiso de lectura de repositorios (public_repo o Contents: Read)."),
      nativeText("Copia el token (empieza por ghp_ o github_pat_) y pégalo en «Configurar».")],
    links: [{ url: "https://github.com/settings/tokens", label: nativeText("Tokens de GitHub") }] }) },
  { kind: "token", id: "elevenlabs", label: "ElevenLabs", icon: "microphone", gate: ["assistant"], base: "/api/ai/integrations/elevenlabs", field: "apiKey", setField: "apiKeySet", previewField: "apiKeyPreview", test: "/api/ai/integrations/elevenlabs/test",
    hint: () => nativeText("Se usa para la traducción en tiempo real de las audiollamadas"), extra: { field: "defaultVoiceId", label: () => nativeText("Voice ID por defecto"), placeholder: () => nativeText("p. ej. 21m00Tcm4TlvDq8ikWAM") }, guide: () => ({
      steps: [nativeText("Entra a elevenlabs.io e inicia sesión."), nativeText("Abre «My Account» → «Clave APIs» y crea una clave nueva."), nativeText("Copia la clave (empieza por sk_) y pégala en «Configurar».")],
      links: [{ url: "https://elevenlabs.io/app/settings/api-keys", label: nativeText("Claves de API de ElevenLabs") }] }) },
  { kind: "token", id: "tolqia", label: "Tolqia", icon: "phone-call", gate: ["assistant"], base: "/api/chat/tolqia/config", field: "token", setField: "tokenSet", previewField: "tokenPreview", test: "/api/chat/tolqia/test", noteField: "accountSummary",
    hint: () => nativeText("Token de API de tu cuenta Tolqia (plan Plus o Premium) — habilita llamadas con traducción para los usuarios de este servidor"), guide: () => ({
      steps: [nativeText("Entra en tolqia.com e inicia sesión con tu cuenta (plan Plus o Premium)."), nativeText("Abre «Ajustes» › «API» y crea un token nuevo."), nativeText("Copia el token (empieza por tq_live_) y pégalo en «Configurar».")],
      links: [{ url: "https://tolqia.com/settings/api", label: nativeText("Crear token en tolqia.com → Ajustes › API") }, { url: "https://tolqia.com/docs", label: nativeText("Documentación") }] }) },
  { kind: "storage", id: "r2", label: "Cloudflare R2", icon: "brand-cloudflare", gate: ["backups"], provider: "r2", hint: () => nativeText("Credencial de cuenta R2 reutilizable por Backups: define las llaves una sola vez aquí y en Backups solo eliges el bucket."),
    fields: [{ key: "accountId", label: () => nativeText("ID de cuenta (Cloudflare)") }, accessKey, secretKey], guide: () => ({
      steps: [nativeText("Entra a dash.cloudflare.com → «R2» → «Manage R2 API Tokens»."), nativeText("Crea un «R2 API Token» (compatible S3) con permiso de lectura/escritura de objetos."), nativeText("Copia el Access Key ID y el Secret Access Key que muestra."),
        nativeText("Tu Account ID aparece en la página de R2 / resumen de la cuenta."), nativeText("Pega Account ID + Access Key ID + Secret en «Configurar» (el endpoint se deriva del Account ID).")],
      links: [{ url: "https://dash.cloudflare.com/?to=/:account/r2/api-tokens", label: nativeText("Tokens de API de R2") }] }) },
  { kind: "storage", id: "s3", label: "Amazon S3 / compatible", icon: "database", gate: ["backups"], provider: "s3", hint: () => nativeText("Credencial S3 reutilizable por Backups: define las llaves una sola vez aquí y en Backups solo eliges el bucket."),
    fields: [accessKey, secretKey, { key: "endpoint", label: () => nativeText("Endpoint (opcional)"), placeholder: "https://s3.amazonaws.com" }, { key: "region", label: () => nativeText("Región (opcional)"), placeholder: "us-east-1" }], guide: () => ({
      steps: [nativeText("En la consola de AWS: «IAM» → «Users» → tu usuario → «Security credentials» → «Create access key»."), nativeText("Copia el Access Key ID y el Secret Access Key."),
        nativeText("Si usas un servicio compatible con S3 (Wasabi, MinIO, etc.), anota su Endpoint y Región."), nativeText("Pega las llaves (y el Endpoint/Región si aplica) en «Configurar».")],
      links: [{ url: "https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_access-keys.html", label: nativeText("Claves de acceso de AWS") }] }) },
  { kind: "assistant", id: "assistant", label: "Agentes IA", icon: "robot-face", gate: ["assistant"], guide: noGuide },
  { kind: "hcaptcha", id: "hcaptcha", label: "hCaptcha", icon: "shield-check", guide: () => ({
    steps: [nativeText("Entra en dashboard.hcaptcha.com, crea un sitio y añade el dominio de este panel."), nativeText("Copia la clave del sitio y la clave secreta de tu cuenta."), nativeText("Pega las dos en la pestaña «Configurar» y pulsa «Guardar».")],
    links: [{ url: "https://dashboard.hcaptcha.com/", label: nativeText("Panel de hCaptcha") }] }) },
];

/** Without the list of modules nothing is hidden. Only administrators see more than the assistant's card. */
export const visibleCredentials = (enabled: ReadonlySet<string> | null, admin: boolean) =>
  CREDENTIALS.filter(card => (admin || card.kind === "assistant") && (!enabled || !card.gate || card.gate.some(id => enabled.has(id))));

/** `credentials:<card>` opens the tab with that card ready to fill in. */
export const credentialOfView = (view: string | undefined): string | null => {
  const id = view?.startsWith("credentials:") ? view.slice("credentials:".length) : "";
  return id === "git" || id === "github" ? "repository-store" : CREDENTIALS.some(card => card.id === id) ? id : null;
};
