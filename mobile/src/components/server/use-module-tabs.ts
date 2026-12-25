// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { useContext, useState } from "react";
import { NativeModuleContext } from "../../screens/main/native-module-visibility";
import { workspaceModuleViews } from "../../screens/main/workspace-module-views";
import { nativeText } from "../../i18n/native-text";

/** Views of a module that this person can open; a view they cannot open falls back to the first one. */
export function useModuleTabs(moduleId: string, allowed: (id: string) => boolean = () => true) {
  const context = useContext(NativeModuleContext);
  const [local, setLocal] = useState<string>();
  const tabs = (workspaceModuleViews[moduleId] ?? []).filter(view => allowed(view.id)).map(view => ({ key: view.id, label: nativeText(view.es) }));
  const chosen = context?.selectView ? context.selectedView : local ?? context?.selectedView;
  const tab = tabs.some(item => item.key === chosen) ? chosen! : tabs[0]?.key ?? "";
  return { tabs, tab, setTab: context?.selectView ?? setLocal };
}
