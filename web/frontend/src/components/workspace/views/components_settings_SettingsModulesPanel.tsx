// SPDX-License-Identifier: AGPL-3.0-only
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
  const [before, after] = String(t.settings.modules.intro).split("{link}");

  return (
    <Fragment>
      <div id="panel-modules" className="tab-panel hidden space-y-4">
        <p className="max-w-prose text-sm text-muted-foreground">
          {before}
          <a href="/panel/modules" className="underline">{t.settings.modules.modulesLink}</a>
          {after}
        </p>
        <div id="cache-modules-status" role="status" className="empty:hidden text-xs text-muted-foreground">
          {t.settings.modules.loading}
        </div>
        <div id="cache-modules-list" className="flex flex-col gap-3"></div>
      </div>
    </Fragment>
  );
}
