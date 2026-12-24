// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { Checkbox, DialogFooter } from "../../../components/server/Form";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Ti } from "../../../features/app/Ti";
import { useTheme } from "../../../hooks/useTheme";
import { nativeText as t } from "../../../i18n/native-text";
import { getThemeTokens } from "../../../theme/colors";
import { recordValues, type ColumnInfo, type RecordValues } from "./database-logic";

/** One field per column. NULL is said apart from an empty text; `initial` is null for a new record. */
export function RecordDrawer({ open, title, columns, initial, onClose, onSave }: { open: boolean; title: string; columns: ColumnInfo[]; initial: RecordValues | null; onClose: () => void; onSave: (values: RecordValues) => Promise<unknown> }) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const [values, setValues] = useState<RecordValues>({});
  useEffect(() => { if (open) setValues(initial ?? recordValues(columns, [])); }, [open]);
  const set = (name: string, value: string | null) => setValues(old => ({ ...old, [name]: value }));
  return <FormDrawer visible={open} onClose={onClose} title={title} footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} submitLabel={t("Guardar")} onSubmit={() => onSave(values)} />}>
    {columns.map(column => <View key={column.name} style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{column.name}</Text>
        {column.isPrimaryKey ? <View accessibilityLabel={t("Clave primaria")}><Ti name="key" size={14} color={tokens.warning} /></View> : null}
        <Text numberOfLines={1} style={{ flex: 1, color: tokens.textMuted, fontSize: 12 }}>{column.dataType}</Text>
        {column.nullable ? <Checkbox label="NULL" value={values[column.name] === null} onChange={on => set(column.name, on ? null : "")} /> : null}
      </View>
      <Input accessibilityLabel={column.name} value={values[column.name] ?? ""} editable={values[column.name] !== null} placeholder={!initial && values[column.name] === undefined ? column.default ?? undefined : undefined} onChangeText={value => set(column.name, value)} autoCapitalize="none" autoCorrect={false} />
    </View>)}
  </FormDrawer>;
}
