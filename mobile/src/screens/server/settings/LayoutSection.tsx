// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useState } from "react";
import { Image, Pressable, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { getDirect } from "../../../api/serverApi";
import { Checkbox, InfoBox } from "../../../components/server/Form";
import type { ServerActions } from "../../../components/server/use-server-actions";
import { Button } from "../../../components/ui/Button";
import { Collapsible } from "../../../components/ui/Collapsible";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { Ti, type TiName } from "../../../features/app/Ti";
import { nativeText } from "../../../i18n/native-text";
import { withAlpha, type ThemeTokens } from "../../../theme/colors";
import { brandingSource } from "./branding-image";
import { ImageLibrary, uploadBrandingImage } from "./ImageLibrary";
import { composeBackdrop, composeShadowLayer, DEFAULT_EFFECT, effectKey, EFFECTS, LAYOUT_DEFAULTS, parseBackdrop, parseShadowString, type BackgroundScope, type EffectProp, type ShadowLayer } from "./layout-theme";
import { PaletteCards } from "./PaletteCards";
import { ColorField, Slider, useDraftText } from "./SettingControls";
import type { PanelSettings } from "./use-panel-settings";

type Look = { settings: PanelSettings; tokens: ThemeTokens };
const LOGO_KEYS = ["layout_logo", "layout_logo_primary", "layout_logo_sidebar", "layout_logo_login", "layout_logo_footer", "layout_favicon"];

function DraftInput({ value, onChange, valid, ...rest }: { value: string; onChange: (text: string) => void; valid?: (text: string) => boolean } & Omit<React.ComponentProps<typeof Input>, "value" | "onChange">) {
  return <Input {...rest} {...useDraftText(value, onChange, valid)} autoCapitalize="none" autoCorrect={false} />;
}
const isJson = (text: string) => { try { JSON.parse(text); return true; } catch { return false; } };

/** Addresses of images, kept as a JSON list. */
function ImageUrls({ label, value, onChange, tokens }: { label: string; value: string; onChange: (json: string) => void; tokens: ThemeTokens }) {
  const [blank, setBlank] = useState(false);
  let saved: string[] = [];
  try { const list = JSON.parse(value); if (Array.isArray(list)) saved = list.map(String); } catch { /* an unreadable value starts over */ }
  const rows = blank ? [...saved, ""] : saved;
  const write = (next: string[]) => { setBlank(false); onChange(JSON.stringify(next.filter(url => url.trim()))); };
  return <View style={{ gap: 8 }}>
    <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{label} {nativeText("(URLs de imagen)")}</Text>
    {rows.map((url, index) => <View key={index} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View style={{ flex: 1 }}><DraftInput value={url} placeholder="https://…/image.jpg" valid={text => /^(https?:\/\/|\/)\S+$/i.test(text.trim())} onChange={text => write(rows.map((item, at) => at === index ? text.trim() : item))} /></View>
      <Pressable accessibilityRole="button" accessibilityLabel={nativeText("Quitar")} hitSlop={6} onPress={() => write(rows.filter((_item, at) => at !== index))} style={{ padding: 6 }}><Ti name="x" size={16} color={tokens.textMuted} /></Pressable>
    </View>)}
    <Button size="sm" variant="secondary" style={{ alignSelf: "flex-start" }} label={nativeText("Añadir imagen")} icon={<Ti name="plus" size={15} />} disabled={blank} onPress={() => setBlank(true)} />
  </View>;
}

function EffectControl({ prop, value, onChange, tokens }: { prop: EffectProp; value: string; onChange: (value: string, now?: boolean) => void; tokens: ThemeTokens }) {
  switch (prop.control) {
    case "color": case "rgb01": return <ColorField label={prop.label} value={value} onChange={onChange} tokens={tokens} />;
    case "checkbox": return <Checkbox label={prop.label} value={value === "true"} onChange={next => onChange(String(next), true)} />;
    case "range": return <Slider label={prop.label} value={Number(value) || 0} min={prop.min ?? 0} max={prop.max ?? 1} step={prop.step ?? 0.01} onChange={next => onChange(String(next), true)} tokens={tokens} />;
    case "select": return <View style={{ gap: 6 }}><Text style={{ color: tokens.textMuted, fontSize: 12 }}>{prop.label}</Text><Select value={value} options={prop.options ?? []} accessibilityLabel={prop.label} onChange={next => onChange(next, true)} /></View>;
    case "items": return <ImageUrls label={prop.label} value={value} onChange={next => onChange(next, true)} tokens={tokens} />;
    case "json": return <DraftInput label={`${prop.label} ${nativeText("(JSON)")}`} value={value} onChange={onChange} valid={isJson} multiline />;
    case "number": return <DraftInput label={prop.label} value={value} onChange={text => onChange(text.trim())} keyboardType="numbers-and-punctuation"
      valid={text => text.trim() !== "" && Number.isFinite(Number(text)) && Number(text) >= (prop.min ?? -Infinity) && Number(text) <= (prop.max ?? Infinity)} />;
    default: return <DraftInput label={prop.label} value={value} onChange={onChange} />;
  }
}

function Background({ scope, settings, tokens }: Look & { scope: BackgroundScope }) {
  const key = (name: string) => `layout_${scope}_background_${name}`;
  const enabled = settings.on(key("enabled"), LAYOUT_DEFAULTS[key("enabled")] === "true");
  const type = settings.get(key("type"), DEFAULT_EFFECT);
  const effect = EFFECTS.find(item => item.id === type) ?? EFFECTS.find(item => item.id === DEFAULT_EFFECT)!;
  return <>
    <Checkbox value={enabled} onChange={next => settings.set(key("enabled"), next)} label={scope === "login" ? nativeText("Mostrar fondo animado en /login") : nativeText("Mostrar fondo animado en el panel")} />
    {!enabled ? <ColorField label={nativeText("Color de fondo cuando está desactivado")} value={settings.get(key("fallback_color"), LAYOUT_DEFAULTS[key("fallback_color")])} onChange={color => settings.set(key("fallback_color"), color)} tokens={tokens} /> : <>
      <View style={{ gap: 6 }}>
        <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{scope === "login" ? nativeText("Efecto activo en /login") : nativeText("Efecto activo del panel")}</Text>
        <Select value={effect.id} onChange={next => settings.set(key("type"), next, true)} options={EFFECTS.map(item => ({ value: item.id, label: item.id === DEFAULT_EFFECT ? `${item.label} (${nativeText("predeterminado")})` : item.label }))} />
      </View>
      <View key={effect.id} style={{ gap: 12, padding: 12, borderRadius: 8, borderWidth: 1, borderColor: tokens.border }}>
        <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{effect.label}</Text>
        {effect.webgpu ? <InfoBox tone="warn">{nativeText("Requiere WebGPU. Si el navegador no lo admite, se mostrará el fondo predeterminado.")}</InfoBox> : null}
        {effect.props.map(prop => { const name = effectKey(scope, prop); return <EffectControl key={name} prop={prop} tokens={tokens} value={settings.get(name, String(prop.default))} onChange={(value, now) => settings.set(name, value, now)} />; })}
      </View>
    </>}
  </>;
}

const EMPTY_LAYER: ShadowLayer = { x: 0, y: 0, blur: 0, spread: 0, color: "#000000", alpha: 0 };
function Shadow({ name, title, layers, settings, tokens }: Look & { name: string; title: string; layers: string[] }) {
  const parsed = parseShadowString(settings.get(name, LAYOUT_DEFAULTS[name]));
  const current = layers.map((_label, index) => parsed[index] ?? EMPTY_LAYER);
  const change = (index: number, patch: Partial<ShadowLayer>) => settings.set(name, current.map((layer, at) => composeShadowLayer(at === index ? { ...layer, ...patch } : layer)).join(", "), false);
  return <View style={{ gap: 12 }}>
    <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{title}</Text>
    {current.map((layer, index) => <View key={index} style={{ gap: 8, padding: 10, borderRadius: 8, borderWidth: 1, borderColor: tokens.border }}>
      <Text style={{ color: tokens.textSecondary, fontSize: 12, fontWeight: "600" }}>{layers[index]}</Text>
      <Slider label="X" value={layer.x} min={-50} max={50} step={1} unit="px" tokens={tokens} onChange={x => change(index, { x })} />
      <Slider label="Y" value={layer.y} min={-50} max={50} step={1} unit="px" tokens={tokens} onChange={y => change(index, { y })} />
      <Slider label="Blur" value={layer.blur} min={0} max={100} step={1} unit="px" tokens={tokens} onChange={blur => change(index, { blur })} />
      <Slider label="Spread" value={layer.spread} min={-50} max={50} step={1} unit="px" tokens={tokens} onChange={spread => change(index, { spread })} />
      <ColorField label={nativeText("Color")} value={layer.color} tokens={tokens} onChange={color => change(index, { color })} />
      <Slider label="Alpha" value={layer.alpha} min={0} max={1} step={0.01} tokens={tokens} onChange={alpha => change(index, { alpha })} />
    </View>)}
  </View>;
}

function Shape({ settings, tokens }: Look) {
  const radius = settings.get("layout_radius", LAYOUT_DEFAULTS.layout_radius);
  const backdrop = parseBackdrop(settings.get("layout_modal_backdrop", LAYOUT_DEFAULTS.layout_modal_backdrop));
  // A radius in pixels, written elsewhere, is shown on the same scale.
  const rem = (Number.parseFloat(radius) || 0) / (/px\s*$/i.test(radius) ? 16 : 1);
  return <>
    <Slider label={nativeText("Radio global")} value={rem} min={0} max={2} step={0.05} unit="rem" tokens={tokens} onChange={value => settings.set("layout_radius", `${value}rem`, true)} />
    <Text style={{ color: tokens.textMuted, fontSize: 11 }}>{nativeText("Ej: 0.5rem, 12px.")}</Text>
    <Shadow name="layout_shadow" title={nativeText("Sombra base")} layers={[nativeText("Capa 1"), nativeText("Capa 2")]} settings={settings} tokens={tokens} />
    <Shadow name="layout_modal_shadow" title={nativeText("Sombra modal")} layers={[nativeText("Sombra")]} settings={settings} tokens={tokens} />
    <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{nativeText("Overlay modal")}</Text>
    <ColorField label={nativeText("Color")} value={backdrop.color} tokens={tokens} onChange={color => settings.set("layout_modal_backdrop", composeBackdrop(color, backdrop.alpha))} />
    <Slider label="Alpha" value={backdrop.alpha} min={0} max={1} step={0.01} tokens={tokens} onChange={alpha => settings.set("layout_modal_backdrop", composeBackdrop(backdrop.color, alpha), true)} />
    <Text style={{ color: tokens.textMuted, fontSize: 11 }}>{nativeText("Fondo de diálogos.")}</Text>
  </>;
}

export function LayoutSection({ settings, ops, tokens, language }: Look & { ops: ServerActions; language: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const [library, setLibrary] = useState(false);
  const [broken, setBroken] = useState("");
  const logo = settings.get("layout_logo", LAYOUT_DEFAULTS.layout_logo);
  const setLogo = (url: string, now = true) => settings.set("layout_logo", url, now);
  const upload = () => ops.attempt(async () => {
    const url = await uploadBrandingImage(ops.panelId, ops.token);
    if (url) { setLogo(url); ops.notify(nativeText("Imagen subida correctamente")); }
  });
  const askLogos = () => ops.ask({ title: nativeText("Restaurar logos"), message: nativeText("¿Restaurar el logo a los valores por defecto de LUXIPANEL?"), confirmLabel: nativeText("Sí, restaurar"), run: async () => {
    // The separate logos only exist when the app assigned them.
    settings.setMany(Object.fromEntries(LOGO_KEYS.filter(key => key === "layout_logo" || settings.get(key)).map(key => [key, LAYOUT_DEFAULTS.layout_logo!])));
    ops.notify(nativeText("Logos restaurados a los valores por defecto"));
  } });
  const askStyles = () => ops.ask({ title: nativeText("Restablecer estilos"), message: nativeText("¿Restablecer los estilos de la interfaz a los valores por defecto de LUXIPANEL? Se perderán logos, colores, sombras y fondos personalizados."), confirmLabel: nativeText("Sí, restablecer"), run: async () => {
    settings.setMany(LAYOUT_DEFAULTS);
    ops.notify(nativeText("Estilos restablecidos a los valores por defecto"));
  } });
  const section = (key: string, icon: TiName, title: string, subtitle: string, children: React.ReactNode) => <Collapsible key={key} title={title} subtitle={subtitle} icon={<Ti name={icon} size={20} color={tokens.brand} />}
    open={open === key} onToggle={() => setOpen(last => last === key ? null : key)}>{children}</Collapsible>;
  const small = (icon: TiName, label: string, onPress: () => void, loading = false) => <Button size="sm" variant="secondary" label={label} icon={<Ti name={icon} size={15} />} loading={loading} onPress={onPress} />;
  return <View style={{ gap: 14 }}>
    {section("branding", "photo", nativeText("Branding y logos"), nativeText("Logo único aplicado a sidebar, login, header, footer y favicon."), <>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {small("refresh", nativeText("Restablecer estilos por defecto"), askStyles)}
        {small("refresh", nativeText("Restaurar logos"), askLogos)}
      </View>
      <DraftInput label={nativeText("URL del logo")} value={logo} onChange={text => setLogo(text.trim(), false)} placeholder="https://ejemplo.com/logo.png" keyboardType="url" />
      <View style={{ height: 88, borderRadius: 8, borderWidth: 1, borderColor: tokens.border, padding: 8, backgroundColor: withAlpha(tokens.textMuted, 0.06) }}>
        {broken !== logo && logo ? <Image source={brandingSource(ops.panelId, logo)} onError={() => setBroken(logo)} resizeMode="contain" accessibilityLabel="Logo" style={{ flex: 1 }} /> : null}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {small("upload", nativeText("Subir"), () => void upload(), ops.busy)}
        {small("photo", nativeText("Elegir"), () => setLibrary(true))}
        {small("refresh", nativeText("Predeterminado"), () => setLogo(LAYOUT_DEFAULTS.layout_logo!))}
      </View>
      <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{nativeText("Logo único que se usa en todos los sitios: sidebar, login, header del panel, footer y pantallas públicas.")}</Text>
    </>)}
    {section("login", "login", nativeText("Fondo de login"), nativeText("Efecto animado del fondo en /login y su color de reserva."), <>
      <Background scope="login" settings={settings} tokens={tokens} />
      {small("external-link", nativeText("Vista previa del acceso"), () => { const base = getDirect(ops.panelId)?.baseUrl; if (base) void WebBrowser.openBrowserAsync(`${base}/login`); })}
    </>)}
    {section("panel", "layout-dashboard", nativeText("Fondo del panel"), nativeText("Efecto animado del fondo dentro del panel y su color de reserva."), <Background scope="panel" settings={settings} tokens={tokens} />)}
    {section("shape", "square", nativeText("Forma y sombras"), nativeText("Radio global, sombras de tarjetas y modales del frontend."), <Shape settings={settings} tokens={tokens} />)}
    {section("palettes", "palette", nativeText("Tema de color"), nativeText("Elige una paleta predefinida; se aplica a todo el panel (claro y oscuro)."), <PaletteCards settings={settings} tokens={tokens} />)}
    {library ? <ImageLibrary ops={ops} tokens={tokens} language={language} selected={logo} onClose={() => setLibrary(false)} onPick={url => { setLogo(url); setLibrary(false); }}
      onAssign={(key, url) => { settings.set(key, url, true); setLibrary(false); }} /> : null}
  </View>;
}
