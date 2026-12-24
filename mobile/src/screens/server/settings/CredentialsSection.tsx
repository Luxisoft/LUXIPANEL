// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useRef, useState } from "react";
import { Linking, Pressable, View, type TextInput, type TextInputInstance } from "react-native";
import { InfoBox } from "../../../components/server/Form";
import { ModuleLoading } from "../../../components/server/ModuleLoading";
import { sendToServer, type ServerActions } from "../../../components/server/use-server-actions";
import { Button } from "../../../components/ui/Button";
import { Collapsible } from "../../../components/ui/Collapsible";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Ti } from "../../../features/app/Ti";
import { nativeText } from "../../../i18n/native-text";
import type { ThemeTokens } from "../../../theme/colors";
import { AssistantCredentials } from "./AssistantCredentials";
import { visibleCredentials, type Credential, type Guide, type StorageCredential, type TokenCredential } from "./credential-catalog";
import { GitCredentials } from "./GitCredentials";
import type { CredentialState } from "./use-credential-state";
import type { PanelSettings } from "./use-panel-settings";

type Look = { ops: ServerActions; tokens: ThemeTokens; language: string };
/** Changes each time a link asks for the card, so its field is focused again. */
type CardProps = Look & { state: CredentialState; focus?: number };

const field = { autoCapitalize: "none", autoCorrect: false, autoComplete: "off" } as const;
function useAskedFocus(focus?: number) {
  const input = useRef<TextInputInstance>(null);
  useEffect(() => { if (focus) input.current?.focus(); }, [focus]);
  return input;
}

function askClear(ops: ServerActions, path: string, done: () => void) {
  ops.ask({ title: nativeText("Quitar credencial"), message: nativeText("¿Quitar esta credencial?"), confirmLabel: nativeText("Quitar"), run: async () => {
    await ops.send("DELETE", path, undefined, nativeText("Ocurrió un error"));
    ops.notify(nativeText("Credencial eliminada")); done();
  } });
}

function TokenCard({ card, ops, tokens, state, focus }: CardProps & { card: TokenCredential }) {
  const saved = state.token(card), input = useAskedFocus(focus);
  const [value, setValue] = useState("");
  const [extra, setExtra] = useState<string | null>(null);
  const storedExtra = card.extra ? String(saved.data[card.extra.field] ?? "") : "";
  const extraValue = extra ?? storedExtra;
  // The other field can be saved alone; without one, there is nothing to save until a token is typed.
  const canSave = !!value.trim() || (!!card.extra && extraValue !== storedExtra);
  const save = () => ops.attempt(async () => {
    await ops.send("PUT", card.base, { ...(value.trim() ? { [card.field]: value.trim() } : null), ...(card.extra ? { [card.extra.field]: extraValue.trim() } : null) }, nativeText("Ocurrió un error"));
    setValue(""); setExtra(null);
    ops.notify(nativeText("Credencial guardada"));
    await state.reload();
  });
  const test = () => ops.attempt(async () => {
    const reply = await sendToServer<{ ok?: boolean; valid?: boolean; message?: string }>(ops.panelId, ops.token, "POST", card.test!);
    if (!reply.ok || (reply.data?.valid ?? reply.data?.ok) === false) throw new Error(reply.data?.message || reply.error || nativeText("No se pudo validar la credencial"));
    ops.notify(nativeText("Conexión válida"));
    await state.reload();
  });
  const note = card.noteField ? saved.data[card.noteField] : undefined;
  const hint = (text: string) => <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{text}</Text>;
  return <>
    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
      <View style={{ flex: 1 }}><Input ref={input} label={nativeText("Token de acceso / clave API")} value={value} onChangeText={setValue} placeholder={nativeText("Pega el token…")} secureTextEntry secureToggle {...field} /></View>
      <Button size="sm" label={nativeText("Guardar")} icon={<Ti name="device-floppy" size={15} />} disabled={!canSave || ops.busy} onPress={() => void save()} />
    </View>
    {card.extra ? <Input label={card.extra.label()} value={extraValue} onChangeText={setExtra} placeholder={card.extra.placeholder()} {...field} /> : null}
    {card.hint ? hint(card.hint()) : null}
    {typeof note === "string" && note ? hint(note) : null}
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {card.test ? <Button size="sm" variant="secondary" label={nativeText("Probar")} icon={<Ti name="plug-connected" size={15} />} disabled={ops.busy} onPress={() => void test()} /> : null}
      {saved.configured ? <Button size="sm" variant="danger" label={nativeText("Quitar")} icon={<Ti name="trash" size={15} />} disabled={ops.busy} onPress={() => askClear(ops, card.base, () => void state.reload())} /> : null}
    </View>
  </>;
}

function StorageCard({ card, ops, tokens, state, focus }: CardProps & { card: StorageCredential }) {
  const saved = state.storage(card.provider), input = useAskedFocus(focus);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const value = (key: string) => draft[key] ?? (key === "secretAccessKey" ? "" : String(saved?.[key as "accountId"] ?? ""));
  const path = `/api/backups/provider-creds/${card.provider}`;
  const save = () => ops.attempt(async () => {
    const body = Object.fromEntries(card.fields.map(item => [item.key, value(item.key).trim()] as const).filter(([key, text]) => key !== "secretAccessKey" || text));
    await ops.send("PUT", path, body, nativeText("Ocurrió un error"));
    setDraft({});
    ops.notify(nativeText("Credencial guardada"));
    await state.reload();
  });
  return <>
    <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{card.hint()}</Text>
    {card.fields.map((item, index) => <Input key={item.key} ref={index ? undefined : input} label={item.label()} value={value(item.key)} placeholder={item.placeholder} onChangeText={text => setDraft(last => ({ ...last, [item.key]: text }))}
      {...field} {...(item.key === "secretAccessKey" ? { secureTextEntry: true, secureToggle: true } : null)} />)}
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      <Button size="sm" label={nativeText("Guardar")} icon={<Ti name="device-floppy" size={15} />} disabled={ops.busy} onPress={() => void save()} />
      {saved?.configured ? <Button size="sm" variant="danger" label={nativeText("Quitar")} icon={<Ti name="trash" size={15} />} disabled={ops.busy} onPress={() => askClear(ops, path, () => void state.reload())} /> : null}
    </View>
  </>;
}

/** The secret key is never read back: an empty field keeps the one already there. */
function HcaptchaCard({ settings, ops, tokens, focus }: Omit<CardProps, "state"> & { settings: PanelSettings }) {
  const input = useAskedFocus(focus);
  const [site, setSite] = useState<string | null>(null);
  const [secret, setSecret] = useState("");
  const siteKey = site ?? settings.get("hcaptcha_sitekey");
  const save = () => ops.attempt(async () => {
    const values = { hcaptcha_sitekey: siteKey.trim(), ...(secret.trim() ? { hcaptcha_secret: secret.trim() } : null) };
    await ops.send("PUT", "/api/settings/bulk", { settings: Object.entries(values).map(([key, value]) => ({ key, value, category: "security" })) }, nativeText("Error al guardar ajustes"));
    setSite(null); setSecret("");
    ops.notify(nativeText("Ajustes de hCaptcha guardados"));
    await settings.reload();
  });
  return <>
    <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{nativeText("Protege el inicio de sesión del panel con un desafío hCaptcha. Introduce las claves desde tu panel de hCaptcha.")}</Text>
    <Input ref={input} label={nativeText("Clave del sitio")} value={siteKey} onChangeText={setSite} placeholder={nativeText("Tu site key de hCaptcha")} {...field} />
    <Input label={nativeText("Clave secreta")} value={secret} onChangeText={setSecret} placeholder={nativeText("Introduce una nueva secret key")} secureTextEntry secureToggle {...field} />
    {settings.get("hcaptcha_secret") ? <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{nativeText("Ya hay una secret key configurada. Deja este campo vacío para conservarla.")}</Text> : null}
    <Button size="sm" style={{ alignSelf: "flex-start" }} label={nativeText("Guardar")} icon={<Ti name="device-floppy" size={15} />} disabled={ops.busy || !settings.data} onPress={() => void save()} />
  </>;
}

function HelpPane({ guide, tokens }: { guide: Guide; tokens: ThemeTokens }) {
  return <View style={{ gap: 10 }}>
    {guide.steps.map((step, index) => <View key={index} style={{ flexDirection: "row", gap: 8 }}>
      <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{index + 1}.</Text><Text style={{ flex: 1, color: tokens.textMuted, fontSize: 12, lineHeight: 18 }}>{step}</Text>
    </View>)}
    {guide.links.map(link => <Pressable key={link.url} accessibilityRole="link" accessibilityLabel={link.label} onPress={() => void Linking.openURL(link.url)} style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 4 }}>
      <Ti name="external-link" size={15} color={tokens.brand} /><Text style={{ color: tokens.brand, fontSize: 12 }}>{link.label}</Text>
    </Pressable>)}
  </View>;
}

/** Both panes stay mounted, so reading the help never loses what was pasted. */
function Panes({ guide, tokens, children }: { guide: Guide; tokens: ThemeTokens; children: React.ReactNode }) {
  const [help, setHelp] = useState(false);
  if (!guide.steps.length) return <>{children}</>;
  const tab = (label: string, on: boolean, value: boolean) => <Pressable accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={() => setHelp(value)}
    style={{ paddingVertical: 8, borderBottomWidth: 2, borderColor: on ? tokens.brand : "transparent" }}><Text style={{ color: on ? tokens.textPrimary : tokens.textMuted, fontSize: 12, fontWeight: "500" }}>{label}</Text></Pressable>;
  return <>
    <View accessibilityRole="tablist" style={{ flexDirection: "row", gap: 16, borderBottomWidth: 1, borderColor: tokens.border }}>{tab(nativeText("Configurar"), !help, false)}{tab(nativeText("Ayuda"), help, true)}</View>
    <View style={[{ gap: 12 }, help && { display: "none" }]}>{children}</View>
    {help ? <HelpPane guide={guide} tokens={tokens} /> : null}
  </>;
}

export function CredentialsSection({ state, settings, admin, asked, ops, tokens, language }: Look & { state: CredentialState; settings: PanelSettings; admin: boolean; asked: { id: string; revision: number } | null }) {
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { if (asked) setOpen(asked.id); }, [asked]);
  if (!state.ready) return <ModuleLoading />;
  const cards = visibleCredentials(state.enabled, admin);
  const status = (card: Credential): { set: boolean; preview?: string } | null => {
    if (card.kind === "token") { const saved = state.token(card); return { set: saved.configured, preview: saved.preview }; }
    if (card.kind === "storage") return { set: !!state.storage(card.provider)?.configured };
    if (card.kind === "hcaptcha") return { set: !!settings.get("hcaptcha_sitekey") && !!settings.get("hcaptcha_secret") };
    return null;
  };
  const body = (card: Credential) => {
    const focus = asked?.id === card.id && open === card.id ? asked.revision : undefined, common = { ops, tokens, language, state, focus };
    if (card.kind === "token") return <TokenCard card={card} {...common} />;
    if (card.kind === "storage") return <StorageCard card={card} {...common} />;
    return card.kind === "hcaptcha" ? <HcaptchaCard settings={settings} {...common} /> : <AssistantCredentials ops={ops} tokens={tokens} language={language} />;
  };
  return <View style={{ gap: 14 }}>
    <View style={{ gap: 2 }}>
      <Text style={{ color: tokens.textPrimary, fontSize: 15, fontWeight: "600" }}>{nativeText("Credenciales de módulos")}</Text>
      <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{nativeText("Administra los Access Tokens y claves API que los módulos necesitan para funcionar.")}</Text>
    </View>
    {!cards.length ? <InfoBox>{nativeText("No hay módulos que requieran credenciales habilitados en este servidor.")}</InfoBox> : null}
    {cards.map(card => {
      const now = status(card);
      return <Collapsible key={card.id} title={card.id === "assistant" ? nativeText("Agentes IA") : card.label} subtitle={now ? undefined : nativeText("Proveedores de IA (Claude, OpenAI, Gemini, …)")} icon={<Ti name={card.icon} size={22} color={tokens.textPrimary} />}
        badge={now ? <StatusBadge label={now.set ? [nativeText("Configurado"), now.preview].filter(Boolean).join(" · ") : nativeText("Sin configurar")} tone={now.set ? "success" : "neutral"} /> : undefined}
        open={open === card.id} onToggle={() => setOpen(last => last === card.id ? null : card.id)}>
        <Panes guide={card.guide()} tokens={tokens}>{body(card)}</Panes>
        {card.id === "repository-store" ? <GitCredentials ops={ops} tokens={tokens} language={language} /> : null}
      </Collapsible>;
    })}
  </View>;
}
