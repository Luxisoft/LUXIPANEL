# Frontend presentation conventions

Read `ARCHITECTURE.md` before modifying module views.

Module tabs use `ModuleContent` and `ModuleCard`. Follow Mail → Spam filters:
40 px outside above 1024 px, 16 px inside the outer card, 12 px inside nested
cards and between groups. At 1024 px and below decorative cards lose border and
padding and become sections divided by a line. Use the theme's
border, background and radius. Preserve native IDs, events and scope ownership.

Pure table tabs retain their fill layout. Mixed tabs keep cards and forms padded;
never remove padding/borders from the entire pane because it contains a table.
Do not add redundant module/tab headings or introductory descriptions.
Keep the ModuleShell frame: title bar (icon, active view, close), left menu (tabs
and settings) and content bar (search, filters, actions), with the React Bits
Rubber Segment animation.

Validate every affected tab, including mobile and mixed table/form views, with
`scripts/qa-module-drawers.mjs --content-review` (all registered views and every
body pane). Validate actual control insets, containers, native table semantics and
horizontal overflow, not just layout attributes. The fixture includes the real
drawer body and AI footer. Exercise Mail with `--mail-controller` and NGINX with
`--nginx-controller` after changing shared layouts. Run heavy checks serially; builds hold the shared assistant lock.

Files and Terminal are content exceptions: do not apply content cards, spacing
normalization or individual control extraction to either.

Mixed panes include fields outside `<form>` and explanatory code beside tables.
Keep native `<table>` formatting; apply flex to its viewport. A button group is
not a content card. Remove vacated source toolbar rows and wrapper padding so a
pane has one outer inset. Declare `role="tabpanel"` on controller-owned body panes
so shared layout and the audit cover them.

Module configuration drawers use the same frame: `DrawerNav` (left menu; a floating
button with a dropdown at 1024 px and below) and the active section in the title bar.
Never write the `<nav>` by hand: leave room for the button at the end of the scroll. Keep their IDs, events and responsive labels.
Main content normalization must exclude `dialog`, `[data-lxp-module-settings]`
and `[data-view-settings-modal]`, including portalled React settings. Shared
auxiliary drawer padding must not affect module settings. Validate settings
separately with `scripts/qa-module-drawers.mjs --settings-audit` and
`--react-settings-audit` for Chat/Assistant portal navigation.

Files and Terminal have no title bar or left menu on desktop: one bar holds their
tabs, settings and close. Tablet and phone use the shared frame. Keep their edge-to-edge
workspaces, live tab controls and mobile navigation. They must never use
ModuleContent cards, spacing normalization or individual native-control
extraction. Use hasOwnModuleLayout for these exclusions.
