import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { Book, Box, Briefcase, Bug, Cloud, Code, Cpu, Database, FileText, FlaskConical, Folder, FolderGit2, Globe, Layers, Mail, Package, Rocket, Server, Settings, Shield, Star, Terminal, Wrench, Zap, type LucideIcon } from "lucide-react-native";
import { useModuleText } from "../../../screens/server/module-kit";
import { Ti } from "../../../features/app/Ti";
import { Field } from "../../server/Form";
import { FormSheet } from "../../ui/FormSheet";

const ICONS: Record<string, LucideIcon> = { Folder, FolderGit2, Rocket, Code, Terminal, Database, Server, Cloud, Globe, Shield, Mail, Bug, Cpu, Box, Package, Wrench, Settings, FlaskConical, Book, FileText, Briefcase, Star, Zap, Layers };

export function ProjectIcon({ name, size, color }: { name?: string; size: number; color: string }) {
  const Icon = ICONS[name ?? ""] ?? Folder;
  return <Icon size={size} color={color} />;
}

export function ProjectIconSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { t, tokens, language } = useModuleText();
  const [open, setOpen] = useState(false);
  return <Field label={t("Icono")}>
    <Pressable accessibilityRole="button" accessibilityLabel={`${t("Icono")}: ${value}`} onPress={() => setOpen(true)}
      style={{ width: 72, height: 40, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderWidth: 1, borderColor: tokens.border, borderRadius: 8, backgroundColor: tokens.bgInput }}>
      <ProjectIcon name={value} size={18} color={tokens.brand} /><Ti name="chevron-down" size={14} color={tokens.textMuted} />
    </Pressable>
    <FormSheet visible={open} onClose={() => setOpen(false)} title={t("Icono")} language={language}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, padding: 16 }}>
        {Object.keys(ICONS).map(name => <Pressable key={name} accessibilityRole="button" accessibilityLabel={name} accessibilityState={{ selected: name === value }} onPress={() => { onChange(name); setOpen(false); }}
          style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 8, borderWidth: 1, borderColor: name === value ? tokens.brand : "transparent", backgroundColor: name === value ? tokens.brandDim : tokens.bgInput }}>
          <ProjectIcon name={name} size={20} color={name === value ? tokens.brand : tokens.textMuted} />
        </Pressable>)}
      </View>
    </FormSheet>
  </Field>;
}
