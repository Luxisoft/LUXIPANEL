import React from "react";
import { View } from "react-native";
import { Checkbox, Field } from "../../../components/server/Form";
import { Collapsible } from "../../../components/ui/Collapsible";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { getPermissionLabelMessages } from "../../../lib/permission-label-messages";
import { formatPermissionLabel, permissionModuleLabel } from "../../../lib/permission-labels";
import { useModuleText } from "../module-kit";
import { toggle, type Policy, type PolicyCatalog, type Surface } from "./hosting-types";

const FIELDS = ["sidebar", "views", "actions"] as const;
type Grants = Pick<Policy, "sidebar" | "views" | "actions">;

/** Permissions of one module. Actions reserved for administrators stay off. */
export function SurfacePermissions({ surface, catalog, policy, onChange, titles }: { surface: Surface; catalog: PolicyCatalog; policy: Grants; onChange: (field: keyof Grants, ids: string[]) => void; titles?: Record<keyof Grants, string> }) {
  const { language, tokens } = useModuleText(), messages = getPermissionLabelMessages(language);
  return <View style={{ gap: 12 }}>{FIELDS.filter(field => surface[field].length).map(field => <View key={field} style={{ gap: 10 }}>
    {titles ? <Text style={{ color: tokens.textMuted, fontSize: 12, fontWeight: "600" }}>{titles[field]}</Text> : null}
    {surface[field].map(id => { const reserved = field === "actions" && !!catalog.actionMetadata?.[id]?.adminOnly; return <Checkbox key={id} label={formatPermissionLabel(id, catalog, messages, field)} disabled={reserved} value={!reserved && policy[field].includes(id)} onChange={on => onChange(field, toggle(policy[field], id, on))} />; })}
  </View>)}</View>;
}

export function PolicyMatrix({ surfaces, catalog, policy, onChange }: { surfaces: Surface[]; catalog: PolicyCatalog; policy: Grants; onChange: (field: keyof Grants, ids: string[]) => void }) {
  const { language } = useModuleText(), messages = getPermissionLabelMessages(language);
  return <View style={{ gap: 8 }}>{surfaces.map(surface => <Collapsible key={surface.module} title={permissionModuleLabel(surface.module, catalog, messages)}><SurfacePermissions surface={surface} catalog={catalog} policy={policy} onChange={onChange} /></Collapsible>)}</View>;
}

export function CommandGroups({ catalog, value, onChange }: { catalog: PolicyCatalog; value: string[]; onChange: (value: string[]) => void }) {
  const { language } = useModuleText(), messages = getPermissionLabelMessages(language);
  return <View style={{ gap: 10 }}>{catalog.commandGroups.map(id => <Checkbox key={id} label={formatPermissionLabel(id, catalog, messages, "commands")} value={value.includes(id)} onChange={on => onChange(toggle(value, id, on))} />)}</View>;
}

/** One value per line; blank lines are dropped when saving, not while typing. */
export function LinesField({ label, value, onChange }: { label: string; value: string[]; onChange: (value: string[]) => void }) {
  return <Field label={label}><Input multiline accessibilityLabel={label} value={value.join("\n")} autoCapitalize="none" autoCorrect={false} spellCheck={false} onChangeText={text => onChange(text.split("\n"))} /></Field>;
}

export function TextField({ label, hint, value, onChange, numeric, decimal, ...props }: { label: string; hint?: string; value: string; onChange: (value: string) => void; numeric?: boolean; decimal?: boolean } & Pick<React.ComponentProps<typeof Input>, "placeholder" | "maxLength" | "editable" | "secureTextEntry" | "secureToggle" | "keyboardType" | "multiline">) {
  return <Field label={label} hint={hint}><Input {...props} accessibilityLabel={label} value={value} onChangeText={numeric && !decimal ? text => onChange(text.replace(/\D/g, "")) : onChange} autoCapitalize="none" autoCorrect={false} keyboardType={decimal ? "decimal-pad" : numeric ? "number-pad" : props.keyboardType} /></Field>;
}
