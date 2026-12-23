// SPDX-License-Identifier: AGPL-3.0-only
// Internal component migrated from src/components/settings/SettingsModulesPanel.astro.
import { SlotFragment as Fragment } from "../view-context";
import {
  useViewContext,
  splitSlots,
  classList,
  cssStyle,
} from "../view-context";

export default function components_settings_SettingsModulesPanel(props: any) {
  const context = useViewContext();
  const slots = splitSlots(props.children);
  const Astro = context.forView(props, slots);
  const document = context.scope.document;
  const window = context.scope.window;

  const { t } = Astro.props;

  return (
    <Fragment>
      <div id="panel-modules" className="tab-panel hidden space-y-4">
        <p className="text-xs text-muted-foreground">
          <strong>{t.settings.modules.sectionDescBold}</strong>
          {t.settings.modules.managedInPre}
          <a href="/panel/modules" className="underline">
            {t.settings.modules.modulesLink}
          </a>
          {t.settings.modules.managedInPost}
          {t.settings.modules.sectionDesc2}
        </p>
        <div id="cache-modules-status" role="status" className="text-xs text-muted-foreground">
          {t.settings.modules.loading}
        </div>
        <div id="cache-modules-list"></div>
      </div>
    </Fragment>
  );
}
