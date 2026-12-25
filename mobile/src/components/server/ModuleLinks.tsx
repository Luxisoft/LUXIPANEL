// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useContext } from "react";
import { View } from "react-native";
import { Ti, type TiName } from "../../features/app/Ti";
import { NativeModuleContext } from "../../screens/main/native-module-visibility";
import { Button } from "../ui/Button";

/** Shortcuts to other modules, in the order given; without them outside the workspace. */
export function ModuleLinks({ links }: { links: { label: string; icon: TiName; module: string; view?: string }[] }) {
  const open = useContext(NativeModuleContext)?.openModule;
  if (!open) return null;
  return <View style={{ gap: 10 }}>
    {links.map(link => <Button key={link.label} variant="secondary" label={link.label} icon={<Ti name={link.icon} size={16} />} onPress={() => open(link.module, link.view)} />)}
  </View>;
}
