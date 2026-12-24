// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { StyleSheet } from "react-native";

/** Estilos del composer del chat (fase A5): portados 1:1 del modo
 *  `chat-composer` de `TitleBarTabs.styles.ts` (el navbar inferior ya no actúa
 *  como composer; ahora es una franja propia de `ChatScreen`). */
export const styles = StyleSheet.create({
  // Franja inferior de la pantalla del chat (equivalente al `bar` del navbar:
  // borde superior + fondo del tema + safe-area inferior vía padding dinámico).
  bar: {},
  column: {
    gap: 6,
    marginHorizontal: 12,
    paddingTop: 4,
    paddingBottom: 8,
  },
  inputRow: { alignItems: "center", gap: 6, padding: 6, minHeight: 50, borderWidth: 1, borderRadius: 14 },
  pillBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  pillInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: "400",
    paddingHorizontal: 4,
    paddingVertical: 8,
  },
});
