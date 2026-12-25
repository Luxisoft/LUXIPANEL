// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React from "react";
import { View } from "react-native";
import { Checkbox, Field } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { useTheme } from "../../../hooks/useTheme";
import { serverUserText } from "../../../i18n/server-user-messages";
import { loadSessionState } from "../../../lib/session-state";
import { PREFERENCE_CHOICES, preferenceChoiceLabel, useServerPreferences } from "../../../lib/use-server-preferences";
import { getThemeTokens } from "../../../theme/colors";

/** Messaging preferences, shared by the profile and by Messages itself. */
export function ChatPreferenceFields({ p }: { p: ReturnType<typeof useServerPreferences> }) {
  const colors = getThemeTokens(useTheme().theme === "dark");
  const t = serverUserText(loadSessionState().language);
  const heading = (label: string) => <Text style={{ color: colors.textPrimary, fontSize: 18, fontWeight: "700", marginTop: 12 }}>{label}</Text>;
  return <>
      {Object.entries(p.chat).map(([section, fields]) => (
        <View key={section} style={{ gap: 10 }}>
          {heading(t(`chat.settings.tabs.${section}`))}
          {Object.entries(fields).map(([key, value]) => (
            <Field key={key} label={t(`chat.settings.${section}.${key}`)}>
              {typeof value === "boolean" ? (
                <Checkbox
                  value={value}
                  onChange={(next) =>
                    p.setChat((previous) => ({
                      ...previous,
                      [section]: { ...previous[section], [key]: next },
                    }))
                  }
                />
              ) : PREFERENCE_CHOICES[key] ? (
                <Select
                  value={String(value)}
                  options={PREFERENCE_CHOICES[key].map((option) => ({
                    value: option,
                    label: preferenceChoiceLabel(section, key, option, t),
                  }))}
                  onChange={(next) =>
                    p.setChat((previous) => ({
                      ...previous,
                      [section]: {
                        ...previous[section],
                        [key]: typeof value === "number" ? Number(next) : next,
                      },
                    }))
                  }
                />
              ) : (
                <Input
                  value={String(value)}
                  onChangeText={(next) =>
                    p.setChat((previous) => ({
                      ...previous,
                      [section]: { ...previous[section], [key]: next },
                    }))
                  }
                />
              )}
            </Field>
          ))}
        </View>
      ))}
      <Checkbox
        value={p.presence.showOnline}
        label={t("chat.settings.presence.showOnline")}
        onChange={(showOnline) =>
          p.setPresence((previous) => ({ ...previous, showOnline }))
        }
      />
      <Input
        label={t("chat.settings.presence.statusMessage")}
        value={p.presence.statusMessage}
        maxLength={80}
        onChangeText={(statusMessage) =>
          p.setPresence((previous) => ({ ...previous, statusMessage }))
        }
      />
      <Button
        label={t("chat.save")}
        loading={p.busy}
        onPress={() => void p.saveChat()}
      />
  </>;
}
