# Paridad de la app móvil con la web

Revisión de código del 2026-12-24. Referencia: la web a 1024 px o menos. Cada línea se comprueba en ambos lados antes de cambiarla; `[x]` = hecho en la app. No acredita pruebas en un teléfono.

## Marco, chat, mensajes y login

## UI/UX parity, web phone layout -> app: shell, chat, settings, Messenger, login

This was a static code review of both sides. I did not run the app or the web, and I changed nothing. `≈` marks an approximate line.

- W = `web/frontend/src/`, with FA = `W/components/floating-assistant/`
- M = `mobile/src/`, with NPW = `M/screens/main/NativePanelWorkspace.tsx`
- The web phone order comes from `web/frontend/public/scripts/chat-mobile-refine.20261222-2.js` plus `W/styles/panel-workspace.css:733-885`, not from the `PanelLayout.astro` source order.

### 1. Workspace shell

> Since 2026-12-24 versions, community and panel updates exist only on the web. The app is updated from Google Play and the App Store, so its version icon, drawer and release card were removed on purpose; do not restore them from the rows below.

**Top bar**
- [x] [high] Order is server, versions, messages, notifications, search (panel-workspace.css:772-784) -> notifications, messages, versions, server, search (NPW:664-670) -> reorder to match the web.
- [x] [medium] On a remote server, "Regresar" replaces the server selector (`W/layouts/PanelLayout.astro:310,340-352`) -> the selector stays, and return is only in the modules menu (NPW:965-971) -> show return in that slot and keep the footer entry.
- [x] [low] Messages icon is `ti-messages`, two bubbles (PanelLayout.astro ≈662) -> `MessageCircle` (NPW ≈666) -> use a two-bubble icon.
- [x] [low] The versions dot also signals branch updates, coloured per branch -> only `updateAvailable` (NPW ≈667) -> add branch updates.

**Conversations menu**
- [x] [high] Sign out is icon plus text in the header, and the footer is hidden in chat (panel-workspace.css:857-872) -> last row at the bottom (NPW:852-855) -> move it to the header.
- [x] [medium] New conversation icon is `ti-message-plus` (`FA/chat-pane/ChatSidebar.tsx:141`) -> `Plus` (NPW:825) -> use a message-plus icon.
- [x] [medium] New conversation keeps the current project, and the agent when history is filtered by one (ChatSidebar.tsx:137; `FA/chat-pane/use-chat-pane-actions.tsx:201-218`) -> `newChat("")` always makes a loose chat (NPW:824) -> keep the project and the filtered agent.
- [x] [medium] Project selector is an anchored dropdown with the subproject path and "Editar {project}" (`FA/chat-pane/use-project-picker.tsx:37-56`) -> a sheet with loose chats and root projects only (`M/components/account/ProjectsModal.tsx:219-246`) -> use an anchored dropdown and add the edit action.
- [x] [medium] History project rows have an edit action (`FA/chat-pane/project-tree-convos.tsx:175`) -> only toggle and new chat (`M/components/assistant/drawer/ProjectTreeConvos.tsx:39-52`) -> add edit.
- [x] [low] A history load error shows a centred Retry (ChatSidebar.tsx:128-134) -> inline text plus button (`M/components/assistant/drawer/ConversationsDrawer.tsx`) -> centre it.
- [x] [low] The light-theme rail has a mint accent and a corner glow (panel-workspace.css:27-50) -> `lightRail` has neither (NPW:116-125) -> add accent `#63e6ae` and the glow.

**Modules menu**
- [x] [high] Tools are Dev, Modules, Settings (`W/scripts/extracted/layouts/PanelLayout-define-vars-script1.ts` ≈353-376) -> `["modules","settings"]`, with Dev in the scrolling list (`M/screens/main/workspace-menu.ts:4`) -> put `module-dev` first in Tools.
- [x] [high] Only Dev opens a submenu; every other module opens directly (`W/scripts/extracted/layouts/workspace-module-nav.ts`, `hasSubmenu`) -> any module with more than one view opens a submenu (NPW ≈915-945) -> limit the submenu to `module-dev`.
- [x] [medium] Dev submenu is Mis módulos, Mapa proyecto, LOG (admin only), with icons -> Mis módulos, LOG, Mapa, without icons (`M/screens/main/workspace-module-views.ts`, "module-dev") -> reorder, add icons, and gate LOG to admins.
- [x] [medium] Labels are "Accesos/Access" and "Dev" (define-vars-script1.ts:175-193) -> "Usuarios" and "Dev de módulos" (`M/i18n/workspace-labels.json:7,25`, and every locale) -> change the labels.
- [x] [medium] No "Ajustes del asistente" here; it is the gear in the chat bar -> extra Tools row (NPW:959) -> remove it once the gear exists.
- [x] [low] The language control shows the full name (PanelLayout.astro ≈770-795) -> only the code (NPW:881) -> show the name.
- [x] [low] Project map uses `ti-sitemap` and codebase graph `ti-binary-tree` -> dashboard and brain icons (`M/features/app/luxipanel-modules.ts`) -> swap them.
- [x] [low] Hosting views are overview, sites, proxy, logs -> the app also lists `perf` and `status` (workspace-module-views.ts, "dns") -> remove the stale views here. `NativeNginxScreen.tsx:109` references `status`, so check it first.

**Top panels**
- [x] [high] Notifications have a subtitle, underlined tabs, centred states with a round icon, severity icons, row removal, "Clear all" and the real connection state (PanelLayout.astro:593-645; `W/scripts/extracted/layouts/notifications.js`) -> chips, plain empty text and a dot, none of the rest (`M/screens/main/WorkspaceTopPanels.tsx`) -> rebuild the panel to match.
- [x] [medium] Versions has release and branch selects, Notes/Comments/Activity tabs, translated notes, branch install and contributors (`W/components/panel-releases/CommunityActivity.tsx`, `BranchChanges.tsx`) -> version, update button and a flat activity list (`M/screens/main/WorkspaceCommunity.tsx`) -> add the tabs and selectors.
- [x] [medium] Conversation search is limited to the current project or loose chats, and shows that scope (`FA/chat-pane/ChatMain.tsx:241-260`) -> searches everything (WorkspaceTopPanels.tsx, `WorkspaceSearch`) -> scope it and label the scope.

### 2. Chat

**Bars and composer**
- [x] [high] Button row is menu, settings gear, agent, terminal, multimedia, modules (chat-mobile-refine `arrange()`; `FA/chat-pane/ChatNavbar.tsx:38-47`) -> no gear (NPW:671-677) -> add it after the menu.
- [x] [high] The input row has no "+" menu (`FA/chat-pane/reactbits/PromptBar.tsx`, `prompt-bar__input-row`) -> "+" with return, attach, paste, settings and audio (`M/components/assistant/ChatComposer.tsx:200-245`) -> remove it. Decision needed: whether to keep paste as a native exception.
- [x] [high] The info row sits below the button row and above the selectors (ChatMain.tsx:574-678) -> above the button row (`M/screens/ChatScreen.tsx:476` vs `:495`) -> move it below `bottomNavigation`.
- [x] [medium] On phone that row shows only back to leader, "Todos los agentes", copy ID, tokens and attachments; the rest is hidden by CSS (panel-workspace.css:743; ChatMain.tsx:499-546) -> no "Todos los agentes", plus project/loose pill, agent pill, ctx%, Compactar and timer (`M/components/assistant/ChatHeaderPills.tsx`) -> add the missing button and drop the project and agent pills. Decision needed: removing ctx%/Compactar loses a function.
- [x] [medium] Staged attachments appear in the info row (ChatMain.tsx:534-546) -> under the input (ChatComposer.tsx:304) -> move them up.
- [x] [high] Selectors are Provider, Approval, Model, Effort at 1.25/.85/1/.65 (ChatMain.tsx:454-471; panel-workspace.css:835) -> Approval, Provider, Model, Effort at 1.3/1/1.1/.95 (`M/components/assistant/NativePromptSelectors.tsx:43-59`) -> reorder and resize.
- [x] [medium] Codex has a Speed selector, Normal/Fast (ChatMain.tsx:454-471) -> none found -> add it first, for Codex only.
- [x] [low] Approval is a button that cycles modes and effort is a slider popover (ChatMain.tsx:478; PromptBar.tsx) -> both are Select menus -> match the controls.
- [x] [low] The queue button (`ti-clock-plus`) shows only when there is something to send -> `ListPlus` always shows while busy (ChatComposer.tsx:276) -> match icon and condition.
- [x] [low] The placeholder is always the simple text -> uses an attachment variant -> use the simple one.

**Content**
- [x] [high] A project with no agent or open chat shows agent cards with avatar, role, unread count and status (ChatMain.tsx:205,337-339; `FA/chat-pane/ProjectAgentShortcuts.tsx`) -> generic tiles (ChatScreen.tsx:426) -> port the cards.
- [x] [high] Opening a chat that never received its question puts it back in the composer with a notice (use-chat-pane-actions.tsx ≈174-186) -> nothing equivalent found in `M/features/assistant` -> port it, including the voice and truncated-preview exceptions.
- [x] [medium] Agent options are `[role] name` plus historical agents (ChatMain.tsx:447-451) -> name only (`M/screens/main/WorkspaceAgentSelect.tsx`) -> add both.
- [x] [medium] The agent empty state has an avatar, "Chat con X", a description and 4 suggestions -> sparkles and one line (ChatScreen.tsx:412) -> port it.
- [x] [low] Suggestion icons depend on keywords (`iconForSuggestion`) -> they rotate (`M/components/assistant/StartTiles.tsx`) -> port the mapping.
- [x] [medium] Users, Files, Mail, Cron, Expo, Obsidian, module-dev and credentials can send a question to the assistant (calls to `requestAssistant` in `W/scripts/extracted/pages/panel/`) -> I found only Nginx (`M/screens/server/NativeNginxScreen.tsx:91-109`) -> add a shared helper that opens a new chat and closes the module.

### 3. Assistant settings and projects

- [x] [high] Tabs are General, Modules, Stats, Access (`FA/AssistantSettingsModal.tsx:36-41`) -> General, Agents, Providers, Modules, Stats, Access (`M/components/assistant-settings/AssistantSettingsTab.tsx`, `sections`) -> remove Agents and Providers here, and only after agents exist in the project drawer and provider credentials are reachable elsewhere.
- [x] [high] General also holds chat/project settings, auto routing, voice, chat display, notifications and skills, in that order (`FA/AssistantPreferences.tsx`) -> only the two default-tab selects (`M/components/assistant-settings/GeneralSubTab.tsx`); routing, voice, notifications and skills are under Providers -> move them into General and add chat/project settings and chat display.
- [x] [medium] No translation block in General -> `TranslationSettings` under Providers -> remove it, after confirming nothing else needs it.
- [x] [low] In Stats, the provider strip is at the bottom on narrow phones, below 640px (`FA/StatsTab.tsx`; `FA/AssistantPanel.tsx`) -> at the top (`M/components/assistant-settings/DashboardSubTab.tsx`) -> move it down.
- [x] [high] The project drawer has General, Context, Skills, Structure and Agents, with delete/save in the footer (`FA/project-modal/ProjectModalView.tsx:52-57`) -> ProjectsModal only lists, creates by title and deletes (ProjectsModal.tsx:151,170) -> build the project drawer; Agents moves here.
- [x] [medium] New project opens that full form -> title field only (ProjectsModal.tsx, `creating`) -> use the same drawer.
- [x] [medium] The agent market exists (`FA/AgentMarket.tsx`) -> no match in `M` -> add it or record it as an exception.

### 4. Messenger

- [x] [medium] The title button shows icon plus short text, `newShort` (`W/components/messenger/MessengerChrome.tsx:35-37`) -> icon only (`M/components/server/NativeModuleHeader.tsx:30`) -> allow visible text in `titleAction`.
- [x] [medium] A live call shows on the row, and the call button turns green (`W/components/messenger/ConversationRow.tsx:73`, `MessageThread.tsx:107-124`) -> no call state (`M/screens/server/messaging/PersonRow.tsx`, `MessageThread.tsx`) -> add both; `activeCall` already exists in `M/api/serverUserApi.ts:194`.
- [x] [low] The empty-state icon sits in a 64px round background (`W/components/messenger/ConversationList.tsx:89`) -> bare icon (`M/screens/server/messaging/MessagingList.tsx`) -> add it.
- [x] [low] The attach button has a border (`W/components/messenger/Composer.tsx:118-127`) -> borderless -> add the border.

### 5. Login

- [x] [high] Tabs are Passkey, Password, Recovery (`W/pages/login.astro` ≈150-166) -> Password, Passkey, Recovery (`M/components/login/DirectLoginScreen.tsx:49`) -> reorder and keep Password selected by default.
- [x] [medium] The phone login is full screen without a card: header on top, form centred, footer at the bottom (`W/styles/extracted/pages/login-style1.css:376-420`) -> bordered card, radius 24 (DirectLoginScreen.tsx:77,148) -> remove the card.
- [x] [medium] Remember me appears only with password -> shown for every method (DirectLoginScreen.tsx:119) -> restrict it.
- [x] [low] Tab icons are inline and recovery uses `ti-shield-check` -> icon above text, `KeyRound` (DirectLoginScreen.tsx:50) -> match.
- [x] [low] The recovery warning is an amber box above the fields -> grey text below them (DirectLoginScreen.tsx:111) -> move and restyle.
- [x] [low] The password label is `sshPassphrase` with a key icon -> `labels.password` with a lock -> match.
- [x] [low] Submit is blue for passkey and amber for recovery, each with its icon -> always brand colour with an arrow -> match.

### Intentional native differences
- QR scanner entry in the left menu, and no QR tab on phone.
- Passkey and hCaptcha through the system browser.
- Connection manager and SSH fingerprint states.
- Edge swipes, pull to refresh and close buttons.
- Message edit and delete always visible, because the web relies on hover.

### Already aligned
- **Shell:** drawer widths, logo and clock, "Nueva conversación en {project}", New project, history auto-loading with no pager, no Settings in the left menu, Tools fixed at the bottom, theme/language/profile in the modules header, CLI usage under the top bar, dark left rail in light theme with a normal right menu.
- **Chat:** general empty state with 4 cards, shared AI selection, no floating console, Multimedia (dotted upload zone when empty, round buttons when there are files, server picker). In messages: copy, speak, quick replies, stopped and error states.
- **Settings:** the two Access views (filters, paging by 10, revoke) and the Modules tool rows.
- **Messenger:** People/Groups with counts, search, latest with pager, groups accordion, thread header order, gear before new, new-conversation tabs.

### Could not verify
- Real rendering, spacing and colours on a device.
- Field-by-field content of the agent editor, roles, teams, skills, voice and notification settings.
- Brand icon overrides in the web modules menu.
- Full message detail: process block, reasoning and modified-files styling.
- Module search results in the web super-search.
- Whether the web theme button or API key control is visible in the phone top bar.
- `chat-controller.ts` `openConversation` was only searched, not read in full.

## Módulos de operación

## UI/UX parity audit: web at phone width vs mobile app

This was a static code read only; neither the app nor the web was run, and I changed nothing.

- **Paths:** W = `web/frontend/src`, V = W`/components/workspace/views`, S = W`/scripts/extracted/pages/panel`, C = W`/config/tables`, M = `mobile/src/screens/server`.
- **Line numbers:** web config-table lines and those marked `~` come from an earlier pass, so confirm them when editing.
- **Endpoints:** every endpoint named below is already called by the web or exists in the backend. I found no difference that clearly needs a new one.

### Cross-module
- [x] [high] "Ask the assistant" footer sends the module, section and selected rows, then closes the module (W`/components/workspace/ModuleAiBar.tsx:41-88`, commits 984433ae and 00d36ebd) -> absent; Nginx only has a button (M`/NativeNginxScreen.tsx:91,109`) -> create a native `ModuleAiBar` reusing `askAssistant`. Use it in Firewall rules, Nginx, Mail, Cron and Files.
- [x] [high] Tables have search, selects, badges and sorting -> Firewall, Nginx, Backups, Cloudflare and Cron pass no `filters`, though `ServerDataTable` supports them -> add filters, `sortValue`, badges and row-action icons.
- [x] [medium] Every tab has an icon (W`/components/workspace/module-icons.ts:15-27`) -> `WorkspaceModuleView` has no icon field (`mobile/src/screens/main/workspace-module-views.ts:2`) -> add it with the same Tabler icons. Cron should use clock-play and robot, not clock and sparkles (M`/cron/CronScreen.tsx:288-289`).
- [x] [medium] No raw operation cards -> the app adds generic drawers at the end of modules (M`/native-extras/services.ts:4,23,28,36`, M`/native-extras/files.ts:6-58`) -> move each operation into its native UI, then remove the drawers.

### Files
- [x] [high] Toolbar: list/grid, refresh, show hidden, "⋮" menu with Projects, New file, Git, Compare, Security, Web exposure, Project map, History, Upload, New folder (W`/components/panel-files/FilesWorkspace.tsx:56-66,201-234,322`) -> Upload, New folder, Share, Privacy, Tools, Snapshots, Git (M`/files/FilesScreen.tsx:431-439`) -> same items and order. New file = PUT `/api/files/write` with empty content.
- [x] [high] Folder menu: Open, Project map, Terminal snippets, Create Expo app, Propose agents, Analyze security, Smart cleanup, Heavy images, Paste, Copy, Download ZIP, Permissions, Compress (S`/files/context-menu.ts`, `buildContextMenu`) -> one fixed list for files and folders; folders cannot be downloaded or copied (`FilesScreen.tsx:374-402`) -> build the menu by type. ZIP download uses `zip=true`.
- [x] [high] File menu: Edit/View, Optimize image, Versions, Copy, Paste, Download, Share, Extract (archives only), Permissions, Compress; then Tags and note, Open with assistant, Change history, Rename, Copy path; then Delete -> many missing, and Extract/View archive show on every row and fail with a toast (`FilesScreen.tsx:404-411`) -> same order, conditional items, hide by permission.
- [x] [high] Multi-select with Download ZIP, Compress ZIP, Delete (`FilesWorkspace.tsx:375-404`) -> no bulk actions (`FilesScreen.tsx:464-475`) -> add `bulkActions`.
- [x] [high] Manager tabs with "+", back button, open-files button with count (`FilesWorkspace.tsx:120-159`) -> one path, favorites select and breadcrumb (`FilesScreen.tsx:441-460`) -> add tabs, back and open files.
- [x] [high] Editor: file tabs, find bar, Diff, Save, AI chat with history, unsaved-changes dialog (`FilesWorkspace.tsx:544-785`), plus syntax validation -> one file, Save and a single prompt (`FilesScreen.tsx:476+`, M`/files/NativeEditorAssistant.tsx:28`) -> add them. Validation = POST `/api/files/validate`.
- [x] [high] Permissions dialog: rwx grid, symbolic/octal, recommendation with fix, recursive, folder privacy (V`/pages_panel_files_index.tsx:884-1160`) -> separate octal, owner, recursive and privacy screens (M`/files/files-dialogs.tsx:41-218`, M`/files/files-tools.tsx:430`) -> merge into one drawer.
- [x] [high] Git drawer: branch switch/create, Deploy, Clone, discard one/all, per-file diff, search and filters, stage-all (S`/files/git.ts:126-235`) -> list plus commit/pull/push (`FilesScreen.tsx:524-585`) -> add them. The button should also open outside a repo so Clone is reachable.
- [x] [medium] Projects view with rescan (`FilesWorkspace.tsx:452-485`) -> only a raw drawer (M`/native-extras/files.ts:23`) -> native Projects view.
- [x] [medium] Editable path with suggestions and copy button (`FilesWorkspace.tsx:164-193`) -> read-only breadcrumb -> add both.
- [x] [medium] Separate dialogs for Security, Exposure, Cleanup, Images, Replace -> one tabbed "Tools" drawer (`files-tools.tsx:54`) -> open each from its own menu item.
- [x] [medium] Share: expiry select 1h/24h/7d/30d (V`/pages_panel_files_index.tsx:2058-2064`) -> free expiry field (`files-dialogs.tsx:485`) -> use a select.
- [x] [medium] Media viewer with previous/next/download (V`/pages_panel_files_index.tsx:2188-2244`) -> images open as unreadable text -> native viewer.
- [x] [low] Phone list shows only checkbox, icon and name below `sm` -> app also shows Size by default (`FilesScreen.tsx:366`) -> hide it by default.
- [x] [low] Settings order General, Raíces, Atajos, Operación (V`/pages_panel_files_index.tsx:65-103`) -> Atajos before Raíces (`FilesScreen.tsx:423-428`) -> reorder.

### Terminal
- [x] [medium] The three panels sit behind a tab bar inside one right-hand panel (W`/components/floating-terminal/TerminalPanel.tsx:290-328`) -> one drawer per floating button, no switching (M`/NativeTerminalScreen.tsx:160-200`) -> add the tab bar.
- [x] [medium] History table with favorites (star), run, copy Codex command, delete (W`/components/floating-terminal/terminal-panel/HistoryPanel.tsx:161-267`) -> cards with run/delete only (`mobile/src/components/server-snippets/HistorialPanel.tsx:94-124`) -> add favorites and copy.
- [ ] [low] History order by drag handle plus arrows (`HistoryOrderTable.tsx:118-157`) -> buttons only (`TerminalPreferencesPanel.tsx:66-70`) -> optional drag.
- [x] [low] Snippet category select beside the search (`TerminalPanel.tsx:354-372`) -> below it (`mobile/src/components/ServerSnippetsTab.tsx:245-262`) -> same row.

### Mail
- [x] [high] Four tabs: Emails, Spam filters, Track delivery, Global filters (V`/pages_panel_mail_index.tsx`) -> Accounts and Inbox (M`/mail/MailScreen.tsx`, `tabs`); the other three map to `settings` in `workspace-module-views.ts` -> make them real tabs with counts; open Inbox from an account.
- [x] [high] 15 account row actions (C`/mail-table-config.ts`, `buildMailAccountsRowActions`) -> Edit, Forwards, Manage, Delete -> add Debug with AI, Change password, Toggle, Open inbox, Signatures, Set default, Contacts, Calendars, Autoresponder, Filters, Disk usage, Clone, same order.
- [x] [high] Bulk Add forward, Change quota, Delete accounts -> none in the accounts table -> add `bulkActions`.
- [x] [medium] Columns include Forwards; filters include Domain; usage summary in the pager -> all missing -> add.
- [x] [high] Create: user + domain select, password, quota, enabled, forwards (V`/components_panel_mail_MailAccountDialogs.tsx:24-160`) -> free address, no forwards (M`/mail/mail-ui.tsx`, `AccountDialog`) -> match.
- [x] [high] Edit: incoming/outgoing/login restrictions, plus addressing, forwards (same web file `:179-385`) -> quota and enabled only -> add.
- [x] [medium] Forwards dialog exposes "Keep copy" (`:428`) -> app stores it but never shows it (`mail-ui.tsx`, `ForwardsDialog`) -> show the checkbox.
- [x] [high] Track delivery: recipient, Run/All/Blocked, four status toggles, max results, column picker, detail drawer (V`/components_panel_mail_MailTrackDeliveryPanel.tsx:33-294`) -> raw card (`native-extras/services.ts:5`) -> native tab on GET `/api/mail/track-delivery`.
- [x] [high] Inbox: folder manager, search, sender/date filters, sort, paging, mark all read, forward, delete, move, edit draft, HTML body, attachments, PGP, credential dialogs (V`/pages_panel_mail__id__inbox.tsx:54-794`) -> first account only, 50 messages, plain text, reply only (`MailScreen.tsx`, `mail-ui.tsx:312`) -> add account choice and these features.
- [x] [high] Compose: draft, encrypt, CC and BCC, rich/plain toggle, attachments (V`/pages_panel_mail_compose.tsx:58-287`) -> From, To, CC, Subject, plain body -> add.
- [x] [medium] Spam: overview with sub-views, including calculated scores (V`/components_panel_mail_MailSpamFiltersPanel.tsx:103-408`) -> one flat form without calculated scores (M`/mail/mail-settings.tsx:141-219`) -> add the overview and scores.
- [x] [medium] Global filters: search, Actions column, test panel (V`/components_panel_mail_MailGlobalFiltersPanel.tsx:40-100`) -> no search or Actions column; test is in the extras drawer (`mail-settings.tsx:848-930`, `services.ts:10`) -> add all three.
- [x] [medium] Autoresponder: charset, local/domain, HTML, start and stop dates (V`/components_panel_mail_MailPimDialogs.tsx:287-427`) -> all missing (M`/mail/mail-manage.tsx`, `AutoresponderForm`) -> add.
- [x] [medium] Settings, Encryption: private keys table, view key, private import (V`/components_panel_mail_MailSettingsModal.tsx:699-915`) -> one table; import in extras (`mail-settings.tsx:596-700`) -> add.
- [x] [medium] Settings, Archive: archive browser by domain and direction (`:990-1034`) -> absent (`mail-settings.tsx:460-590`) -> add.
- [x] [low] Settings, Outbound: account or external block depending on mode, test in the same form (`:170-353`) -> raw operation cards (`mail-settings.tsx:127`) -> native form.

### Firewall
- [x] [high] Rules: Nº, Acción, Puerto, Protocolo, Origen, Dirección, Comentario; three filters; "Analizar con IA" and Delete; bulk delete with SSH warning (C`/firewall-table-config.ts:23-68`) -> Nº, Destino, Acción, Origen, Comentario; delete only (M`/NativeFirewallScreen.tsx:116-118`) -> port `ruleRow` from S`/firewall/rows.ts`.
- [x] [high] Actions: suggest rules (AI), Allow Cloudflare, New rule (V`/pages_panel_firewall_index.tsx:342-361`) -> only "Añadir regla" (`:87`) -> add. Endpoint POST `/api/firewall/cloudflare-allow`.
- [x] [high] Status card above the tabs with only the applicable Enable/Disable (`:172-212`) -> card inside Rules with both buttons -> move it and show one.
- [x] [high] Fail2ban: "Blocked IPs" and "Jails" sub-tabs as tables, unban single/bulk, states not installed/stopped/error (`:390-435`; C`/firewall-table-config.ts:70-99`) -> free-text Jail and IP (`:121-128`) -> use GET `/api/firewall/fail2ban` and POST `/api/firewall/fail2ban/start`.
- [x] [high] Ban drawer: IP, then jail select (`:590`) -> inline inputs (`:125-126`) -> drawer.
- [x] [high] Audit: scanner grid with install, start, per-scanner progress, reports list and drawer (`:246,662`; S`/firewall/index-script1.ts:556-702`) -> generic extras drawer -> native tab on `/api/security-audit/{scanners,scanners/:id/install,start,reports,report/:id}`.
- [x] [high] Rule drawer: Action | Protocol selects, Port | Source IP, Comment, Cancel/Add (`:472`) -> segmented controls, no Cancel, port required, protocol defaults to any (`:130-137`) -> same layout; port optional with a source IP; ranges need TCP or UDP.
- [x] [medium] Not-installed banner installs UFW and Fail2ban together (`:145`) -> UFW only, from the card (`:110`) -> match.
- [x] [medium] After denying an IP, a banner links to Cloudflare Access (`:323`) -> absent -> add.
- [x] [medium] Settings: UFW logging, Related (`:43-48`) -> extra "Reglas" section; log level always starts at `low` (`:37,88`) -> remove it and load the current level.
- [x] [medium] Audit tab hidden without permission (`:37-52`) -> always shown -> gate it.

### Nginx
- [x] [high] Tabs Resumen, Sitios, Tráfico (admin), Logs (V`/pages_panel_nginx_index.tsx:380-397`) -> six tabs (`workspace-module-views.ts`, `dns`) -> reduce to four; fold Rendimiento and Servicio into Resumen.
- [x] [high] Resumen: service Start/Stop/Restart/Reload/test, Sites, SSL, performance, config preview (`:432-701`) -> only Test/Reload/Restart (M`/NativeNginxScreen.tsx:109`) -> rebuild in that order.
- [x] [high] Sites columns Sitio, Dominios, Tipo, Root/Proxy, SSL, Renovación HTTPS, Estado, with filters (C`/nginx-table-config.ts:32-67`) -> four columns, no filters (`:121`) -> match, including labels "Habilitar HTTPS" and "Ver renovación HTTPS".
- [x] [high] Site drawer: aliases, WebSocket, force HTTPS, extra directives, Preview, Cancel/Advanced/Save; same form for editing (`:969-1155`) -> reduced create, raw editor for edit (`:129-149`) -> one form. Load with GET `/api/nginx/sites/:name/raw`; preview with POST `/api/nginx/sites/preview`.
- [x] [high] Tráfico: table Nombre, Tipo, Servidores, Balanceo, HTTPS, Archivo, plus "Nuevo reverse proxy" (`:760-783`) -> operation cards plus a three-column table (M`/NativeNginxTools.tsx:25-28`) -> table and action.
- [x] [high] Proxy drawer: Domain, server rows, balancing only with more than one server, WebSocket, force HTTPS (`:872-962`) -> long inline card (`NativeNginxTools.tsx:25`) -> drawer with those fields.
- [x] [high] Logs: Site, Type, Lines, Refresh, Diagnose, Auto 5s (`:791-862`) -> two raw cards (`NativeNginxTools.tsx:31-32`) -> one viewer.
- [x] [medium] HTTPS drawer: Site select, Email, Cancel / "Emitir y aplicar" (`:1290`) -> email only (`:137`) -> match.
- [x] [medium] Renewal drawer: site status, certificate list, three actions (`:1162`) -> raw cards, repeated under the Sites table (`:138`, `NativeNginxTools.tsx:33-35`) -> native drawer; remove the cards.
- [x] [low] "Create DNS record" banner after creating a site (S`/nginx/index-script1.ts:175`) -> absent -> add.
- [x] [low] Settings: Sitios, Pools de tráfico, Asistente IA -> Sitios, Upstreams, IA -> rename.

### Backups
- [x] [high] "Backup ahora" always visible; "Nueva" also in Schedules (V`/pages_panel_backups_index.tsx:319,415`) -> one action per tab (M`/NativeBackupsScreen.tsx:149`) -> show both.
- [x] [high] History: Nombre, Estado, Tamaño, Destino, Fecha; two filters; conditional actions including Ver error; bulk delete (C`/backups-table-config.ts`) -> other order, raw status codes, fixed actions (`:158-166`) -> match.
- [x] [high] Backup drawer: Full/Custom radio, databases All/Choose with search, Mail, Panel config, folder chips, Cancel/Start (`:460-520`; V`/components_backups_BackupSources.tsx`) -> flat checkboxes and path text (`:170-184`) -> port the selector. Block an empty database choice, because the server treats it as every database.
- [x] [high] Schedule drawer: frequency, destination, time/day, cron preview, custom cron, retention, sources (`:524-700`) -> raw cron text without destination or sources (`:185-194`) -> match.
- [x] [high] Folder browser drawer (`:707-775`) -> absent -> add using GET `/api/files/list`.
- [x] [medium] Schedules as rows with inline toggle/edit/delete (`:408-427`) -> table with row menu (`:167`) -> rows.
- [x] [medium] Progress polled every 3 s from GET `/api/backups/:jobId` (`:376`) -> static text (`:157`) -> poll.
- [x] [medium] Overview uses last completion and counts completed copies (`:341-364`) -> uses start time and counts all rows (`:152-156`) -> fix.
- [x] [medium] Local settings: Browse and one Save (`:144-194`) -> two fields with separate buttons (`:127-143`) -> match.
- [x] [medium] Cloud destinations as cards; credentials kept in Ajustes → Credenciales (`:216-224,778-885`) -> table plus a key editor (`:144`, M`/NativeStorageEditor.tsx:16-22`) -> cards, central notice; remove keys, endpoint and region.
- [x] [low] Confirm button always says "Eliminar" (`:197`) -> use the real action.

### Cron
- [x] [high] Jobs as cards with search, Linux user select, New (V`/pages_panel_cron_index.tsx:350-395`) -> Horario/Comando/Estado table (M`/cron/CronScreen.tsx:129,367`) -> add name, search, user select (`?user=`), Clone and Send to assistant.
- [x] [high] Agents: filters, bulk edit bar, actions Run, Logs, Pause, Clone, Edit, Delete (`:436-573`; S`/cron/agents.ts:228-275`) -> three columns, bulk state/delete, no edit or clone (`:139,384-392`) -> add. Bulk edit = POST `/api/cron/ai-jobs/bulk`.
- [x] [high] Agent drawer: saved agent, model, projects, category, tags, mode, next agent, rules, notify, approval, schedule builder (`:841-1085`) -> name, schedule, provider, prompt, enabled (M`/cron/cron-dialogs.tsx`, `AgentDialog`) -> add; edit = PUT `/api/cron/ai-jobs/:id`.
- [x] [high] Job drawer: Name, schedule builder, Command + Browse, Active (`:733-835`) -> schedule text, command, comment (`cron-dialogs.tsx`, `JobDialog`) -> port V`/components_cron_ScheduleBuilder.tsx`.
- [x] [medium] Service-stopped banner on the page (`:291`) -> only in settings (`CronScreen.tsx:312-329`) -> show on both tabs.
- [x] [low] Settings autosave -> Save button -> autosave.

### Databases
- [x] [medium] Buttons for running engines plus "Install MariaDB/PostgreSQL" (V`/pages_panel_databases_index.tsx:177-185`; S`/databases/engines.ts`) -> select of both (M`/NativeDatabasesScreen.tsx:173-175`) -> match.
- [x] [medium] Rows: 10/20/50/100, server sorting, load more -> 25/50/100/200, no sorting, Previous/Next (`:48,170,186`) -> match using `sortBy`/`sortDir`.
- [x] [medium] Export drawer: table checklist, "All", include data, Cancel (`:413-459`) -> include data only (`:151`) -> add the checklist (`tables` is already sent).
- [x] [medium] Structure has a Default column -> missing (`:187`) -> add.
- [x] [low] Table count per database, rows and size per table (S`/databases/navigation.ts`) -> names and rows only -> add.
- [x] [low] Related modules Backups and Files -> also Hosting (`:170`) -> remove it.

### Cloudflare
- [x] [high] Missing-token notice opens the token field in Ajustes → Credenciales (V`/pages_panel_cloudflare_index.tsx:194-207`, commit 2c59dbd5) -> only "No hay zonas disponibles" (M`/NativeCloudflareScreen.tsx:108`) -> add the notice and disable the zone select.
- [x] [high] Config tab: token state, Test, link to Credentials (`:483-512`) -> edits the token there (`:102-105`) -> remove the editor.
- [x] [high] DNS table adds "Apunta a este servidor", plus Name and Type filters -> missing (`:133-135`) -> add.
- [x] [medium] DNS drawer: Type | TTL selects, "Use server IP", Priority for MX, Cancel/Save (`:522-655`) -> segmented type, free TTL (`:138-148`) -> match.
- [x] [medium] Access: Acción, IP, Notas; "Añadir regla" drawer (`:453-480,666-728`) -> IP first, inline form (`:123-129`) -> match.
- [x] [medium] "Añadir registro" only on DNS (`:297`) -> on every tab (`:98`) -> make it per tab.
- [x] [medium] Cache: purge all, purge URLs, development mode (`:330-368`) -> URLs first, development mode under Security (`:116-130`) -> reorder.
- [x] [medium] Security: SSL select, Level select, HTTPS toggle (`:392-441`) -> SSL, HTTPS, Level, segmented (`:110-118`) -> reorder and use selects.
- [x] [medium] Zone status and plan chips (`:223-242`) -> plan missing -> add.
- [x] [low] Settings links to credentials, firewall and webhooks -> missing -> add.

### Monitor
- [x] [high] Four sections: Overview, History, Processes, Services (V`/pages_panel_monitor_index.tsx:51`) -> one long scroll without tabs (M`/monitor/MonitorScreen.tsx:340-600`) -> add four tabs; put the watchdog in Services.
- [x] [high] Overview: CPU, RAM, Disk (top folders), Network with live charts, Activity (uptime, load 1/5/15), Top processes, and "Optimize" AI buttons on CPU/RAM/Disk (`:596-642`) -> four small stat cards -> rebuild the six cards.
- [x] [high] History: Compare and metric selector on the page, coverage, gaps, peak info (`:679-899`) -> range only; metric and compare are in settings -> move them onto the page.
- [x] [high] Processes: CPU/RAM sort, refresh, Live or historical interval, "Explain" per row (`:900-944`; C`/processes-table-config.ts`) -> plain table with Kill -> add. The app shows User and RAM as non-sortable; make them sortable.
- [x] [medium] Alerts: form plus rule list -> generic operation card and table (M`/monitor/MonitorAlertsSettings.tsx`) -> native form with translated metric names.
- [x] [medium] Restart settings also hold the assistant memory limit (`:482-500`) -> absent -> add GET/PUT `/api/monitor/assistant-admission`.
- [x] [medium] Watchdog: last trigger, enable confirmation, admin-only note (S`/monitor/watchdog.ts`) -> absent (`MonitorScreen.tsx`, `saveWatchdog`) -> add, since it reboots the server.

### Already aligned
- Nginx site bulk enable/disable/delete.
- Cloudflare tab order and DNS/Access bulk delete.
- Databases tabs, record edit/delete and settings sections.
- Backups tab order and settings order (Local, Nube, Tablas).
- Cron settings sections; Firewall tab order.
- Terminal gear and floating History/Snippets/Consoles buttons, font size and theme.
- Monitor settings sections, history ranges and kill dialog; watchdog base fields.
- Mail settings section list.

**Intentional native differences:** share sheet for downloads, three-dot table menu with copy/CSV, floating section button. The app also has "Change owner" and "View archive contents" in Files, which the web context menu lacks; decide whether to keep them.

### Could not verify
- Real rendering, spacing and drawer animation on either side.
- Terminal: the extra-keys bar inside `NativeTerminalSession`, and Claude/Codex history grouping.
- Order of the Mail settings sections, and field-by-field parity of the Mail filter, contact, calendar and signature dialogs.
- Endpoints behind Monitor top folders and historical processes.
- Whether hosting-tenant limits (no SQL console, database prefix) reach the app.

## Ajustes y otros módulos

Read-only audit from code only; I ran nothing and changed nothing. Settings, Hosting, Module Dev/LOG, Expo and Webhooks are the furthest from the web. "~" marks an approximate line.

**Path prefixes**
- `W/` = `web/frontend/src/components/workspace/views/`
- `T/` = `web/frontend/src/config/tables/`
- `X/` = `web/frontend/src/scripts/extracted/pages/panel/`
- `C/` = `web/frontend/src/components/`
- `M/` = `mobile/src/screens/server/`
- `S/` = `mobile/src/screens/`

"Extras" are the generic operation groups from `M/native-extras/*.ts`, shown at the bottom of a module.

### Cross-module
- [x] [high] Web tables have no hidden columns by default (`C/ui/DataTable.tsx:134`) -> app hides columns or defines fewer (details per module) -> show the web columns in web order, with horizontal scroll.
- [x] [medium] Web has no generic operation buttons at the bottom -> app adds extras by default (`mobile/src/components/server/ServerModuleScreen.tsx:145`) -> move each operation to its web location, then pass `showExtras={false}`.

### Settings
- [x] [high] Tabs General, Layout, Security, Credentials, Servers, Modules, System, with icons; non-admins see only Security, Credentials, Servers (`W/pages_panel_settings_index.tsx:129-187`) -> no Servers, no icons, no counts, no admin gating (`M/settings/SettingsViewScreen.tsx:325-332`) -> same tabs, order, icons, Security/Credentials counts and gating.
- [x] [high] General is a labelled autosave form: name, timezone, language, session TTL, max attempts, require 2FA, hCaptcha, audit log + view log, open switch in new tab (`W/components_settings_SettingsGeneralPanel.tsx:22-170`) -> raw key/value rows with a Save each (`M/settings/SettingsViewScreen.tsx:368-385`) -> build the form in that order with autosave.
- [x] [high] Layout has collapsible cards: Branding, Login background, Panel background, Shape, Palettes (`W/components_settings_SettingsLayoutPanel.tsx:28-764+`) -> raw `layout_*` editor plus image library (`M/settings/SettingsViewScreen.tsx:386-439`) -> build the five cards; reuse the library as image picker.
- [x] [high] Security has login-method cards Passkey, Password, Recovery and QR, a minimum-one-method rule, then 2FA setup/disable/delete (`W/components_settings_SettingsSecurityPanel.tsx:37-196`) -> 2FA card plus two read-only rows (`M/settings/SettingsViewScreen.tsx:440-455`) -> add switches for `login_allow_passkey`, `login_allow_password`, `login_allow_recovery`, `login_allow_qr` (`X/settings/fields.ts:70-73`), Manage buttons and the full 2FA states; QR does not count as the only method.
- [x] [high] Credentials cards: Cloudflare, Expo, Git/GitHub (with SSH), ElevenLabs, Tolqia, R2, S3, AI agents, hCaptcha; each has status, Config/Help tabs, inline fields, Save, Test, Clear (`W/pages_panel_settings_index.tsx:~250-400`, `W/components_settings_SettingsCredentialsPanel.tsx`) -> five flat cards edited in a separate drawer (`M/settings/SettingsViewScreen.tsx:456-508`) -> use the web list, order and card; add the missing cards (ElevenLabs, Tolqia and Git/SSH are only extras).
- [x] [low] S3 fields are Access key, Secret, Endpoint, Region -> app starts with Endpoint, Region (`M/settings/settings-connectors.tsx`) -> reorder.
- [x] [high] Servers tab: table Name, Host, User, Auth, Status; row Test, Pair, Edit, Delete; bulk Test, Delete; Add in table menu (`W/components_settings_SettingsServersPanel.tsx:73`, `T/servers-table-config.ts`) -> settings has only extras typed by ID; a real table and form exist in the server switcher, without Pair (`S/main/WorkspaceServers.tsx:372-457`) -> reuse that table in a Servers tab and add Pair (`POST /api/ai/servers/:id/pair`, already used by `X/settings/servers-script1.ts:278`).
- [x] [high] System has the release card (installed, latest, select + install), warning, backup restore, then Factory reset and Restore side by side (`W/components_settings_SettingsSystemPanel.tsx:24-94`) -> server info, tools and factory reset only (`M/settings/SettingsViewScreen.tsx:512-553`) -> add releases (`C/panel-releases/ReleaseSettings.tsx`), restore list and the shared last row.
- [x] [low] The word "Módulos" in the Modules intro is a link (`W/components_settings_SettingsModulesPanel.tsx`) -> plain text (`M/settings/CacheModulesTab.tsx:~92`) -> make it open Modules.

### Users
- [x] [medium] All columns visible -> all but username default to hidden, plus role modules/description (`M/users/UsersScreen.tsx:342-359,410-411`) -> remove `defaultHidden`.
- [x] [medium] Bulk actions Delete, Lock key, Enable key (`T/users-table-config.ts:84`) -> Activate, Deactivate, Delete (`M/users/UsersScreen.tsx:394`) -> same actions and order.
- [x] [medium] User dialog footer has AI help before Cancel/Save (`W/pages_panel_users_index.tsx:639-643`) -> absent (`M/users/UserDialog.tsx`) -> add it on the left.
- [x] [medium] Change password shows a 2FA-required block with a Security link and hides the fields when the admin has no 2FA (`W/pages_panel_users_index.tsx:~795-815`) -> fields always shown, hint at the bottom (`M/users/UserActionDialogs.tsx`) -> copy that state.
- [x] [low] Generated key opens in a drawer with Copy on the label row -> centred modal, Copy below (`M/users/UserActionDialogs.tsx`) -> use a drawer and move Copy.

### Hosting
- [x] [high] Columns User, Plan, Status, Modules, Group, Home, Created, Updated, with badges (`T/hosting-table-config.ts:33-40`) -> User, Email, Plan, Status, Disk, Domains, plain text (`M/NativeHostingScreen.tsx:93-99`) -> use the web columns and badges.
- [x] [high] Search, Status and Plan filters (`T/hosting-table-config.ts:47-60`) -> text box + Search button, limit 100 (`M/NativeHostingScreen.tsx:54,88`) -> table filters and server pagination.
- [x] [high] Row menu Edit, Usage, Audit, Password, Suspend, Reactivate, Enable jail, Disable jail, Delete (`T/hosting-table-config.ts:~77-85`) -> one "Gestionar" (`M/NativeHostingScreen.tsx:100`) -> separate actions, each with its own drawer; jail actions exist today only in extras.
- [x] [high] Create/edit is one form with tabs Account, Resources, Modules and security (`W/pages_panel_hosting_index.tsx`) -> create has username, password, email, plan; edit is generic cards (`M/NativeHostingScreen.tsx:101-119`) -> build the three-tab form for both.
- [x] [high] Plans drawer: list + New, one form with collapsible Permissions, Limits, Paths, Commands, Security; Delete left, Save right (`W/components_hosting_HostingPlans.tsx`) -> nested generic cards and raw JSON (`M/NativeHostingTools.tsx`) -> rebuild as list + form.
- [x] [medium] Four stat cards Total, Active, Suspended, Terminated (`W/pages_panel_hosting_index.tsx:341-360`) -> none -> add, two per row.
- [x] [medium] Table menu has API guide, Plans, New account (`W/pages_panel_hosting_index.tsx:~310-328`) -> Create account, Plans (`M/NativeHostingScreen.tsx:86`) -> add API guide and match order.
- [x] [medium] Provider form has a Frontend server select (`W/components_hosting_ProviderGroupSettings.tsx:92-94`) -> missing (`M/NativeHostingProviders.tsx`) -> add it.

### Hosting API docs
- [x] [medium] Page with back link, anchors, Preparation (3 steps), Authentication, Operations table (9 endpoints), Example, Panel access, Limits (`W/pages_panel_docs_hosting_api.tsx:94-259`) -> no screen (no case in `S/main/native-module-view.tsx`) -> add a static native page opened from Hosting; no endpoint needed.

### Modules
- [x] [high] All/Visible tabs with counts (`W/pages_panel_modules_index.tsx`) -> none (`M/modules/ModulesViewScreen.tsx`) -> add.
- [x] [high] Card: icon, name, licence and visibility badges, category, description, two-column features, metadata, "show in side menu" checkbox in the footer (`X/modules/index-script1.ts:290-333`) -> compact row with generic icon and switch (`M/modules/ModulesViewScreen.tsx:153`) -> rebuild the card.
- [x] [medium] Fixed translated categories with counts; search also matches description -> raw category IDs; search matches name/ID -> align both.
- [x] [low] Empty state with icon/title/hint and a load-error state -> generic text -> add both.

### Module Dev
- [x] [high] Columns Module, Code, Status, Version, Updated; search + status filter (`T/module-dev-table-config.ts:36-57`) -> Module, Version, raw Status; no filters (`M/NativeModuleDevScreen.tsx:98`) -> align.
- [x] [high] Row menu Details, Open in assistant, Resubmit, Validate, Tests, Install preview, Reactivate, Unpublish (`T/module-dev-table-config.ts:72-79`) -> one "Gestionar" -> separate actions, gated as in `X/module-dev/table-bridge.ts`.
- [x] [medium] Actions Refresh, Create (opens assistant) (`W/pages_panel_module_dev_index.tsx:167-174`) -> "Enviar módulo" with a manual form (`M/NativeModuleDevScreen.tsx:92,110`) -> add Create; keep Submit on each linked project, as web does.
- [x] [medium] Table, then Links (release steps + row buttons), then Previews; results in a drawer (`W/pages_panel_module_dev_index.tsx:207-250,369`, `X/module-dev/render.ts`) -> generic cards and inline results (`M/NativeModuleDevTools.tsx`) -> same three blocks and result drawer.

### Module Dev LOG
- [x] [high] Counters, Sources toggle and Refresh on top; filters search, severity, state, source, module, from, to; pagination (`C/module-dev/LogsPanel.tsx:65-84`) -> no filters or pagination, Refresh at the bottom (`M/NativeModuleDevLogScreen.tsx:~38-60`) -> build that header and pass the filters to the endpoint already in use.
- [x] [high] Tapping an incident opens a detail with Report, Fix, repairs, approval and records (`C/module-dev/LogsPanel.tsx:87-108`) -> three buttons per card, JSON detail, global repairs list -> dedicated detail view.
- [x] [medium] One settings form with real pickers and checkboxes, auto-repair first, one Save (`C/module-dev/LogsSettings.tsx`) -> free text, "one per line", two saves (`M/NativeModuleDevLogScreen.tsx:35-38`) -> use pickers and one Save.

### Repository store
- [x] [high] Stack select with dependent category select (`W/pages_panel_repository_store_index.tsx:45-132`, `X/repository-store/index-script1.ts:201-222`) -> none (`M/NativeRepositoryStoreScreen.tsx:84`) -> add both and reuse the web query rules.
- [x] [high] Repo name opens a detail page: Back, Save, Clone, stats, metadata, server copies, rendered README (`W/pages_panel_repository_store__owner___repo_.tsx`) -> only README/details extras (`M/native-extras/services.ts:42-43`) -> add the screen using those endpoints.
- [x] [medium] Rate-limit card, stats, Refresh; cloned cards show state, last check, Check, Update, Unlink (`X/repository-store/index-script1.ts:~224-236`) -> no such summary; saved cards show only the name (`M/NativeRepositoryStoreScreen.tsx:97-105`) -> add the summary and compare card buttons while doing it.
- [x] [medium] Clone starts from a repository -> app also has a free owner/repo clone (`M/NativeRepositoryStoreScreen.tsx:87`) -> remove it or move it to settings.
- [x] [low] First tab is "Catálogo", tabs have counts -> "Todos", no counts (`M/NativeRepositoryStoreScreen.tsx:82`) -> rename and add counts.

### Expo
- [x] [high] Project row buttons: Select, Install, Dev build, Production build, live session, Submit Play, Submit Apple, OTA (`X/expo/projects.ts:98-113`) -> table with App, Path, Project ID, Status, Live; menu Use, QR, Submit, OTA (`M/expo/ExpoScreen.tsx:326-366`) -> use project cards with those actions; add dev/production build and install.
- [x] [high] Build row menu Logs, QR, Open link, Cancel (`T/expo-table-config.ts:57-60`) -> Cancel only (`M/expo/ExpoScreen.tsx:370`) -> add the other three; the logs drawer needs search, errors only, copy, AI analysis, open in Expo (`W/pages_panel_expo_index.tsx:716-782`). `/api/expo/build-logs` already exists.
- [x] [medium] Build filters Status, Platform, Profile, Date range, Clear (`W/pages_panel_expo_index.tsx:363-400`) -> none -> add.
- [x] [medium] Environment filters text, scope, visibility, environment (`W/pages_panel_expo_index.tsx:545-568`) -> none -> add.
- [x] [medium] Builds first column is App -> short build ID (`M/expo/ExpoScreen.tsx:350`) -> show App.
- [x] [medium] Account page: Account (Set token, Test, Credentials link), Quota (plan, remaining, concurrency, used), Create app (`W/pages_panel_expo_index.tsx:204-292`) -> no Create app, quota is a generic card (`M/expo/ExpoScreen.tsx:475-476`) -> add Create app (name + GitHub backup) and a proper quota card.
- [x] [medium] Store page: table Platform, Source, Detail, Updated, then inline Google and Apple forms (`W/pages_panel_expo_index.tsx:425-525`) -> four buttons first, then a table (`M/expo/ExpoScreen.tsx:549-567`) -> same columns, table first. Webhook and Device registration are app-only.
- [x] [low] Order is Account, Projects, Builds, Store, Environment -> Environment before Credentials (`M/expo/ExpoScreen.tsx:435-441`) -> swap.
- [x] [low] Build dialog asks only platform (`W/pages_panel_expo_index.tsx:600-613`) -> also profile (`M/expo/expo-dialogs.tsx:77`) -> take the profile from the chosen button.

### Obsidian
- [x] [high] Collapsible folder tree with row Rename/Delete, New note and New folder in its header, clearable search results (`W/pages_panel_obsidian_index.tsx:330-386`) -> flat indented path list, no New folder or Rename (`M/obsidian/ObsidianScreen.tsx:402`) -> build the tree with those actions.
- [x] [medium] Toolbar: vault select, status, New note, Today, Quick entry (`W/pages_panel_obsidian_index.tsx:234-268`) -> no Today -> add.
- [x] [medium] Editor shows path, unsaved mark, read-only badge, Links, AI analysis, Save and mode tabs (`W/pages_panel_obsidian_index.tsx:398-469`) -> mode only in settings; no such marks or AI button (`M/obsidian/ObsidianScreen.tsx:~405`) -> add them.
- [x] [low] No-vaults screen with button (`W/pages_panel_obsidian_index.tsx:279-292`) -> empty select -> add.

### Webhooks
- [x] [high] Receive columns Name, Auth, Received, Last, Status; row Copy URL, View payloads, Edit, Delete (`T/webhooks-table-config.ts:~47-88`) -> Name, URL, Status, Created; row Details, Change state, Delete (`M/NativeWebhookTables.tsx:20,40-45`) -> align; no Edit today.
- [x] [high] Receiver dialog: name, API keys, IP restrictions, optional data structure, advanced switches, active (`W/pages_panel_webhooks_index.tsx`, `dialog-gateway`) -> generic card (`M/native-extras/services.ts:53`) -> real form for create and edit, plus the URL box with Copy after creating.
- [x] [medium] Receive page also has a "detected receivers" table with Rescan (`gw-detected-table`) -> missing -> add it below.
- [x] [high] Detected: Source, Name, Target, Location, Status; search + source filter; Details, Delete (`T/webhooks-table-config.ts`, `buildDiscovered*`) -> same generic columns, one "Gestionar" with typed ID (`M/NativeWebhookTables.tsx:22`) -> align, with a detail drawer.
- [x] [medium] API keys: Name, Prefix, Created, Expires; dialog has name and expiry date -> no Expires, wrong Status column, raw scopes and ISO date (`M/NativeWebhookTables.tsx:40-45`, `services.ts:57`) -> align and show the new key once with Copy.
- [x] [medium] Webhooks: URL, Events, Status (Active, Paused, Failing); row Edit, Test, History, Rotate secret, Delete -> extra Name column, no Failing, extra toggle, different order (`M/NativeWebhooksScreen.tsx:~101-106`) -> align; put "active" in the dialog.
- [x] [medium] Search and status filters on tables; settings have four sections -> no filters passed -> add.
- [x] [low] New buttons live in the table menu -> buttons above the table -> use the module `action`.

### Server alerts
- [x] [medium] First tab "Resumen": My alerts, Devices, Last alert, Settings button (`W/pages_panel_server_alerts_index.tsx:389-437`) -> shows the preferences form (`M/alerts/ServerAlertsScreen.tsx:~193`) -> summary cards; keep the form in settings.
- [x] [medium] Send tab has the form inline: title, message, signals, Send; disabled with a note for non-admins (`:447-513`) -> a button that opens a drawer without signals -> inline form; send `signals`.
- [x] [medium] Scheduled columns include Recurring and Last fired; rules include Cooldown and Last fired (`T/server-alerts-table-config.ts`) -> missing (`M/alerts/ServerAlertsScreen.tsx`, `schedColumns`/`ruleColumns`) -> add.
- [x] [medium] Row actions Edit, Activate/pause, Delete -> Edit, Delete, wrongly labelled "Save" and "Confirm" (`rowActions`) -> add toggle and fix labels.
- [x] [medium] One-time date uses a date picker and shows the time zone (`:697,723`) -> free ISO text -> native picker + time zone.
- [x] [low] History is cards with Refresh and Load more (`:586-616`) -> table with the first page only -> add paging (`/api/server-alerts/history?page=N`).
- [x] [low] Tabs Summary, Send, Scheduled, Rules, History, with counts -> History third, no counts -> reorder.
- [x] [low] New rule cooldown default 15 (`:885`) -> 30 -> use 15.

### Codebase graph
- [x] [high] "Visual graph" draws the graph with project, index, symbol search, refresh and tools (`C/workspace/CodebaseGraphView.tsx:308-373`) -> same query form with "trace" preselected (`M/NativeCodebaseGraphScreen.tsx:44`) -> native or embedded graph. Web reads `/cgraph/api/layout`; the app needs an authenticated route to it (I did not check for one).
- [x] [medium] Tools panel: Projects, Folders/Index, Schema, ADR, Processes, Logs (`C/workspace/GraphOperations.tsx:348-545`) -> missing -> add with the same access.
- [x] [low] Symbols: Project and Query selects, term, Run, result (`W/pages_panel_codebase_graph_index.tsx:199-264`) -> segmented control, extra direction option (`M/NativeCodebaseGraphScreen.tsx:65-72`) -> use a select.
- [x] [low] Remote viewer settings are admin only (`:113`) -> always listed (`M/NativeCodebaseGraphScreen.tsx:61`) -> gate it.

### Project map
- [x] [medium] Five shortcuts: Backend modules, Frontend screens, Data services, API routes, Scripts (`W/pages_panel_project_map_index.tsx:51-84`) -> none (`M/NativeProjectExplorerScreen.tsx:32`) -> add above the tree.
- [x] [medium] Tree, clickable breadcrumb and folder contents (`:122-166`) -> one-level list with "Carpeta superior" and plain path -> add breadcrumb and expandable tree.
- [x] [low] Search status hint and read-only note; no Search button -> button, no note -> align.

### Preferences
- [x] [high] Profile holds only avatar, name, phone, username, role, Save (`W/pages_panel_preferences_index.tsx:46-120`) -> adds the password notice, theme, language and chat preferences under a "Password" heading, repeated in Security (`M/NativePreferencesScreen.tsx:83-116`) -> move those to their own place; add avatar and role.
- [x] [medium] Security order Password notice, Passkeys, Recovery codes, 2FA, as cards with icon, subtitle and header button (`:130-328`) -> 2FA first, loose text and buttons (`M/NativePreferencesScreen.tsx:116-196`) -> reorder and use cards.
- [x] [medium] 2FA setup shows a QR, secret with Copy, code, Cancel/Confirm (`:422-495`) -> secret text and code only (`M/NativePreferencesScreen.tsx:204-229`) -> add QR, Copy, Cancel.
- [x] [medium] Confirm dialogs have Cancel and a specific button -> single button labelled "Save" (`M/NativePreferencesScreen.tsx:250`) -> fix labels, add Cancel.
- [x] [low] Activity uses translated labels and an empty state (`X/preferences/index-script1.ts:238-256`) -> raw event type, no empty state (`M/NativePreferencesScreen.tsx:197`) -> translate and add it.

### Intentional or reasonable native differences
- Module reordering with up/down and "Save order" instead of dragging.
- Passkey enrolment through the browser.
- "Open on this phone" in the Expo QR drawer.
- No Print button for recovery codes; no browser-notification buttons in Alerts.

### Already aligned
- Settings: Modules (cache) groups and collections.
- Users: tabs, column order, filters, row actions, settings sections, main dialog fields.
- Hosting: settings sections and the rest of the provider form.
- Modules: floating-console switch removed on both sides.
- Obsidian: settings sections, Tree/Editor switch, links panel.
- Repository store: four tabs, settings sections, clone fields.
- Expo: project test cards, live QR drawer, environment columns.
- Alerts: main fields of the scheduled and rule dialogs.
- Tables: Copy and CSV bulk actions exist on both.

### Could not verify
- Real rendering: no device or browser was used, so spacing and exact positions come from code.
- The save endpoint for the hCaptcha credential, and which release and restore endpoints a phone session may call.
- Whether `/cgraph/*` is reachable with the app's session.
- Role dialog details beyond the main fields (web has a plan hint).
- `M/NativeProjectMapScreen.tsx`: my search found no other file using it; it looks unused.
