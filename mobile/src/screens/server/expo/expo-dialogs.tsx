import { nativeText } from "../../../i18n/native-text";
import { FormDrawer } from "../../../components/ui/FormDrawer";
/**
 * Drawers of the Expo module: build, environment variables, store submit, OTA,
 * webhook and device registration.
 */
import React, { useCallback, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { useTheme } from "../../../hooks/useTheme";
import { getThemeTokens } from "../../../theme/colors";
import { getMessages } from "../../../i18n";
import { loadSessionState } from "../../../lib/session-state";
import { Field, InfoBox, DialogFooter, Checkbox } from "../../../components/server/Form";
import { Input } from "../../../components/ui/Input";
import { Select } from "../../../components/ui/Select";
import { Button } from "../../../components/ui/Button";
import { serverExpoApi, unwrap, callServerApi } from "../../../api/serverApi";
import { runServerMutation } from "../../../hooks/useServerApi";
import { IconDeviceMobile } from "./expo-icons";
import {
  type ExpoCliResult,
  type ExpoEnvVar,
  type ExpoProject,
  ENV_TARGETS,
  GUARDS,
  VISIBILITIES,
} from "./expo-types";

export function BuildDialog({
  panelId,
  token,
  path,
  name,
  profile: chosen,
  onClose,
  onLaunched,
}: {
  panelId: string;
  token: string;
  path: string;
  name: string;
  /** Set by the button of the project; without it the dialog asks for it. */
  profile?: "development" | "production";
  onClose: () => void;
  onLaunched: () => void;
}) {
  const language = loadSessionState().language;
  const t = getMessages(language).serverExpo;
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const [platform, setPlatform] = useState("android");
  const [profile, setProfile] = useState<string>(chosen ?? "production");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    const out = await runServerMutation(panelId, token, () => serverExpoApi.build(panelId, token, { path, platform, profile }));
    setBusy(false);
    if (out.ok) onLaunched();
    else throw new Error(out.error ?? t.toasts.error);
  };

  return (
    <FormDrawer
      visible
      onClose={onClose}
      title={chosen ? nativeText(chosen === "production" ? "Build prod" : "Build dev") : t.buildDialog.title}
      language={language}
      footer={<DialogFooter onCancel={onClose} cancelLabel={t.buildDialog.cancel} onSubmit={submit} submitLabel={t.buildDialog.launch} submitting={busy} />}
    >
      <Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "600", marginBottom: 14 }}>{name}</Text>
      <Field label={t.buildDialog.platform}>
        <Select
          value={platform}
          onChange={setPlatform}
          options={[
            { value: "android", label: t.buildDialog.android },
            { value: "ios", label: t.buildDialog.ios },
            { value: "all", label: t.buildDialog.all },
          ]}
        />
      </Field>
      {chosen ? null : <Field label={t.buildDialog.profile}>
        <Select
          value={profile}
          onChange={setProfile}
          options={[
            { value: "development", label: t.buildDialog.profileDev },
            { value: "preview", label: t.buildDialog.profilePreview },
            { value: "production", label: t.buildDialog.profileProd },
          ]}
        />
      </Field>}
    </FormDrawer>
  );
}

export function EnvDialog({
  panelId,
  token,
  project,
  mode,
  row,
  onClose,
  onSaved,
  onToast,
}: {
  panelId: string;
  token: string;
  project: ExpoProject;
  mode: "create" | "edit";
  row?: ExpoEnvVar;
  onClose: () => void;
  onSaved: (updated: boolean) => void;
  onToast: (m: string, e?: boolean) => void;
}) {
  const language = loadSessionState().language;
  const t = getMessages(language).serverExpo;
  const isEdit = mode === "edit";

  const [name, setName] = useState(row?.name ?? "");
  const [value, setValue] = useState(row?.value ?? "");
  const [visibility, setVisibility] = useState<string>(() => {
    const raw = row?.visibility === "public" ? "plaintext" : (row?.visibility ?? "plaintext");
    return (VISIBILITIES as readonly string[]).includes(raw) ? raw : "plaintext";
  });
  const [environments, setEnvironments] = useState<string[]>(
    row?.environments && row.environments.length > 0 ? row.environments : ["production"],
  );
  const [busy, setBusy] = useState(false);

  const toggleEnv = (target: string) =>
    setEnvironments((prev) => (prev.includes(target) ? prev.filter((x) => x !== target) : [...prev, target]));

  const valueIsMasked = isEdit && ((row?.visibility ?? "").toLowerCase() === "secret" || (row?.visibility ?? "").toLowerCase() === "sensitive");

  const submit = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      onToast(t.env.nameRequired, true);
      return;
    }
    if (environments.length === 0) {
      onToast(t.env.environmentRequired, true);
      return;
    }
    setBusy(true);
    const base = {
      path: project.path,
      ...(project.projectId ? { projectId: project.projectId } : {}),
    };
    const editId = isEdit ? (row?.id ?? null) : null;
    const op = editId
      ? () =>
          serverExpoApi.envUpdate(panelId, token, {
            ...base,
            id: editId,
            value,
            visibility,
            environments,
          })
      : () =>
          serverExpoApi.envSet(panelId, token, {
            ...base,
            name: trimmedName,
            value,
            visibility,
            environments,
          });
    const out = await runServerMutation(panelId, token, op);
    setBusy(false);
    if (out.ok) onSaved(isEdit);
    else throw new Error(out.error ?? t.toasts.error);
  };

  return (
    <FormDrawer
      visible
      onClose={onClose}
      title={isEdit ? t.env.dialogTitleEdit : t.env.dialogTitleNew}
      language={language}
      footer={<DialogFooter onCancel={onClose} cancelLabel={t.env.cancel} onSubmit={submit} submitLabel={t.env.save} submitting={busy} />}
    >
      <Field label={t.env.labelName}>
        <Input
          value={name}
          onChangeText={setName}
          placeholder={t.env.namePlaceholder}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!isEdit}
        />
      </Field>
      <Field label={t.env.labelValue} hint={valueIsMasked ? t.env.valueHintSecret : undefined}>
        <Input
          value={value}
          onChangeText={setValue}
          placeholder={t.env.valuePlaceholder}
          autoCapitalize="none"
          autoCorrect={false}
          multiline
          style={{ minHeight: 60 }}
        />
      </Field>
      <Field label={t.env.labelVisibility}>
        <Select
          value={visibility}
          onChange={setVisibility}
          options={[
            { value: "plaintext", label: t.env.visPlaintext },
            { value: "sensitive", label: t.env.visSensitive },
            { value: "secret", label: t.env.visSecret },
          ]}
        />
      </Field>
      <Field label={t.env.labelEnvironments}>
        <View style={{ gap: 10, marginTop: 2 }}>
          {ENV_TARGETS.map((target) => (
            <Checkbox key={target} value={environments.includes(target)} onChange={() => toggleEnv(target)} label={target} />
          ))}
        </View>
      </Field>
    </FormDrawer>
  );
}

/** Sends the last build of a platform to its store. The profile comes from `eas.json`. */
export function SubmitDialog({ panelId, token, path, platform, onClose, onSubmitted }: {
  panelId: string; token: string; path: string; platform: "android" | "ios"; onClose: () => void; onSubmitted: () => void;
}) {
  const language = loadSessionState().language;
  const t = getMessages(language).serverExpo;
  const [profile, setProfile] = useState("production");
  const submit = async () => {
    const out = await runServerMutation(panelId, token, () => serverExpoApi.submit(panelId, token, { path, platform, profile: profile.trim() || "production" }));
    if (!out.ok) throw new Error(out.error ?? t.toasts.error);
    onSubmitted();
  };
  return (
    <FormDrawer visible onClose={onClose} title={nativeText("Enviar a tiendas")} language={language}
      footer={<DialogFooter onCancel={onClose} cancelLabel={t.submitDialog.cancel} onSubmit={submit} submitLabel={nativeText("Enviar")} />}>
      <InfoBox tone="info">{nativeText(platform === "android" ? "¿Enviar el último build de Android a Google Play?" : "¿Enviar el último build de iOS a la App Store?")}</InfoBox>
      <Field label={t.submitDialog.profile} hint={t.submitDialog.profileHint}>
        <Input value={profile} onChangeText={setProfile} placeholder={t.submitDialog.profilePlaceholder} autoCapitalize="none" autoCorrect={false} />
      </Field>
    </FormDrawer>
  );
}

/**
 * OtaDialog — publica una actualización OTA (expo-updates) en una rama/canal
 * (`eas update`). POST /api/expo/update {path, branch, message?}.
 */
export function OtaDialog({
  panelId,
  token,
  path,
  onClose,
  onPublished,
  onToast,
}: {
  panelId: string;
  token: string;
  path: string;
  onClose: () => void;
  onPublished: () => void;
  onToast: (m: string, e?: boolean) => void;
}) {
  const language = loadSessionState().language;
  const t = getMessages(language).serverExpo;
  const [branch, setBranch] = useState("production");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const b = branch.trim();
    if (!b) {
      onToast(t.ota.branchRequired, true);
      return;
    }
    setBusy(true);
    const out = await runServerMutation(panelId, token, () =>
      serverExpoApi.update(panelId, token, { path, branch: b, ...(message.trim() ? { message: message.trim() } : {}) }),
    );
    setBusy(false);
    if (out.ok) onPublished();
    else throw new Error(out.error ?? t.toasts.error);
  };

  return (
    <FormDrawer
      visible
      onClose={onClose}
      title={t.ota.title}
      language={language}
      footer={<DialogFooter onCancel={onClose} cancelLabel={t.ota.cancel} onSubmit={submit} submitLabel={t.ota.publish} submitting={busy} />}
    >
      <InfoBox tone="info">{t.ota.intro}</InfoBox>
      <Field label={t.ota.branch}>
        <Input value={branch} onChangeText={setBranch} placeholder={t.ota.branchPlaceholder} autoCapitalize="none" autoCorrect={false} />
      </Field>
      <Field label={t.ota.message}>
        <Input value={message} onChangeText={setMessage} placeholder={t.ota.messagePlaceholder} multiline style={{ minHeight: 60 }} />
      </Field>
    </FormDrawer>
  );
}

/**
 * WebhookDialog — registra un webhook EAS (POST /api/expo/webhook {path, url,
 * event}) que EAS llamará cuando un build/envío cambie de estado.
 */
export function WebhookDialog({
  panelId,
  token,
  path,
  onClose,
  onSaved,
  onToast,
}: {
  panelId: string;
  token: string;
  path: string;
  onClose: () => void;
  onSaved: () => void;
  onToast: (m: string, e?: boolean) => void;
}) {
  const language = loadSessionState().language;
  const t = getMessages(language).serverExpo;
  const [url, setUrl] = useState("");
  const [event, setEvent] = useState("BUILD");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const u = url.trim();
    if (!u || !/^https?:\/\//i.test(u)) {
      onToast(t.credentials.webhook.urlRequired, true);
      return;
    }
    setBusy(true);
    const out = await runServerMutation(panelId, token, () =>
      callServerApi(panelId, token, "POST", "/api/expo/webhook", { path, url: u, event }),
    );
    setBusy(false);
    if (out.ok) onSaved();
    else throw new Error(out.error ?? t.toasts.error);
  };

  return (
    <FormDrawer
      visible
      onClose={onClose}
      title={t.credentials.webhook.title}
      language={language}
      footer={<DialogFooter onCancel={onClose} cancelLabel={t.credentials.webhook.cancel} onSubmit={submit} submitLabel={t.credentials.webhook.save} submitting={busy} />}
    >
      <InfoBox tone="info">{t.credentials.webhook.intro}</InfoBox>
      <Field label={t.credentials.webhook.labelUrl}>
        <Input value={url} onChangeText={setUrl} placeholder={t.credentials.webhook.urlPlaceholder} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
      </Field>
      <Field label={t.credentials.webhook.labelEvent}>
        <Select
          value={event}
          onChange={setEvent}
          options={[
            { value: "BUILD", label: t.credentials.webhook.eventBuild },
            { value: "SUBMIT", label: t.credentials.webhook.eventSubmit },
          ]}
        />
      </Field>
    </FormDrawer>
  );
}

/**
 * DeviceDialog — registra un dispositivo iOS para distribución interna
 * (`eas device:create`). POST /api/expo/device {path} devuelve la salida del CLI
 * con el enlace de registro → se llama con `callServerApi` directo + `unwrap`
 * para mostrarlo (no con `runServerMutation`, que descarta los datos).
 */
export function DeviceDialog({
  panelId,
  token,
  path,
  onClose,
  onToast,
}: {
  panelId: string;
  token: string;
  path: string;
  onClose: () => void;
  onToast: (m: string, e?: boolean) => void;
}) {
  const { theme } = useTheme();
  const tokens = getThemeTokens(theme === "dark");
  const language = loadSessionState().language;
  const t = getMessages(language).serverExpo;

  const [phase, setPhase] = useState<"idle" | "running" | "done" | "error">("idle");
  const [result, setResult] = useState<ExpoCliResult | null>(null);

  const run = useCallback(async () => {
    setPhase("running");
    setResult(null);
    const res = await callServerApi(panelId, token, "POST", "/api/expo/device", { path });
    if (res.code && GUARDS.includes(res.code)) {
      setPhase("error");
      onToast(t.credentials.device.error, true);
      return;
    }
    if (!res.ok) {
      setPhase("error");
      onToast(res.error ?? t.credentials.device.error, true);
      return;
    }
    setResult(unwrap<ExpoCliResult>(res) ?? {});
    setPhase("done");
  }, [panelId, token, path, onToast, t.credentials.device]);

  const output = (result?.stdout ?? result?.stderr ?? "").trim();

  return (
    <FormDrawer
      visible
      onClose={onClose}
      title={t.credentials.device.title}
      language={language}
      footer={
        <View style={{ flexDirection: "row", gap: 10, flex: 1 }}>
          <Button
            label={t.credentials.device.start}
            variant="secondary"
            icon={<IconDeviceMobile size={16} />}
            onPress={run}
            loading={phase === "running"}
            style={{ flex: 1 }}
          />
          <Button label={t.credentials.device.close} variant="ghost" onPress={onClose} style={{ flex: 1 }} />
        </View>
      }
    >
      <View style={{ gap: 12 }}>
        <InfoBox tone="info">{t.credentials.device.intro}</InfoBox>

        {phase === "running" ? (
          <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
            <ActivityIndicator color={tokens.brand} />
            <Text style={{ color: tokens.textSecondary, fontSize: 13, flex: 1 }}>{t.credentials.device.starting}</Text>
          </View>
        ) : null}

        {phase === "error" ? <InfoBox tone="danger">{t.credentials.device.error}</InfoBox> : null}

        {phase === "done" ? (
          <View style={{ gap: 10 }}>
            {result?.url ? (
              <View style={{ gap: 2 }}>
                <Text style={{ color: tokens.textMuted, fontSize: 11 }}>{t.credentials.device.url}</Text>
                <Text selectable style={{ color: tokens.textPrimary, fontSize: 12 }}>
                  {result.url}
                </Text>
              </View>
            ) : (
              <Text style={{ color: tokens.textSecondary, fontSize: 13 }}>{t.credentials.device.noUrl}</Text>
            )}
            {output ? (
              <View style={{ gap: 2 }}>
                <Text style={{ color: tokens.textMuted, fontSize: 11 }}>{t.credentials.device.output}</Text>
                <Text style={{ color: tokens.textMuted, fontSize: 11 }} numberOfLines={8}>
                  {output}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    </FormDrawer>
  );
}
