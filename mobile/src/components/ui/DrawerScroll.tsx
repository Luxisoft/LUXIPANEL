// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { createContext, useContext } from "react";
import { ScrollView, type ScrollViewProps } from "react-native";

/** Space covered at the foot of a drawer: the system bar and the floating menu. */
export const DrawerBottomContext = createContext(0);
export const useDrawerBottom = () => useContext(DrawerBottomContext);

/** The list reaches the edge of the drawer; only its last row stops above what covers it. */
export function DrawerScroll({ contentContainerStyle, ...props }: ScrollViewProps) {
  return <ScrollView keyboardShouldPersistTaps="handled" {...props} contentContainerStyle={[contentContainerStyle, { paddingBottom: useDrawerBottom() + 16 }]} />;
}
