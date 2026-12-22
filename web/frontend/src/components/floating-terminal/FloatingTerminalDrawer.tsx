// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { lazy, Suspense, useCallback, useEffect, useState } from "react";

import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { pathIsTerminalView } from "@/lib/panel-routes";
const TerminalPanel = lazy(() => import("./TerminalPanel"));
import { useTerminalMessages } from "./terminal-panel/use-terminal-messages";

declare global {
  interface Window {
    __lxpFloatingTerminalAPI?: {
      requestOpen(): void;
      requestClose(): void;
    };
    // Inyectado por el WebView de la app móvil (React Native).
    ReactNativeWebView?: { postMessage(message: string): void };
  }
}

/**
 * Drawer global del Terminal, sin botón flotante propio: la consola se abre desde
 * el chat o el menú de módulos. El contenido lo aporta `TerminalPanel`; aquí vive
 * el estado `open`, la window API (`__lxpFloatingTerminalAPI`) y el candado
 * anti-cierre-por-gesto. En `/panel/terminal` se cierra para mantener una sola
 * instancia y un único `#terminal-container`.
 */
export default function FloatingTerminalDrawer({ locale, isAdmin }: { locale: string; isAdmin: boolean }) {
  const [open, setOpen] = useState(false);
  // Slice i18n perezoso — hook compartido (F-13).
  const messages = useTerminalMessages(locale);
  const [terminalDrawerLocked, setTerminalDrawerLocked] = useState(false);
  // The dedicated view mounts its own panel.
  useEffect(() => {
    const sync = () => { if (pathIsTerminalView(window.location.pathname)) setOpen(false); };
    sync();
    document.addEventListener("astro:page-load", sync);
    return () => document.removeEventListener("astro:page-load", sync);
  }, []);

  // Window API: requestOpen lo usa ProvidersTab del asistente para revelar la
  // consola; también lo invoca el botón "Instalar" del propio panel.
  useEffect(() => {
    const apiObj = {
      requestOpen: () => { if (!isAdmin) return; if(window.__lxpInternalModules?.open("/panel/terminal"))return;setOpen(true); },
      requestClose: () => setOpen(false),
    };
    window.__lxpFloatingTerminalAPI = apiObj;
    return () => {
      if (window.__lxpFloatingTerminalAPI === apiObj) {
        delete window.__lxpFloatingTerminalAPI;
      }
    };
  }, [isAdmin]);

  const onLockedChange = useCallback((locked: boolean) => {
    setTerminalDrawerLocked(locked);
  }, []);

  return (
    <>
      {isAdmin && <Drawer
        open={open}
        onOpenChange={(next) => {
          // Si el drawer está bloqueado (candado), ignoramos cierres por gesto/
          // overlay. Sólo dejamos pasar el abrir o el cierre explícito por botón.
          if (terminalDrawerLocked && !next) return;
          setOpen(next);
        }}
        dismissible={!terminalDrawerLocked}
        // modal={false}: el drawer ocupa toda la pantalla. Sin la trampa de foco
        // de Radix, el <dialog> nativo de snippets (showModal → top layer) y su
        // editor Monaco conservan el foco.
        modal={false}
      >
        <DrawerContent
          className="!h-[100dvh] !max-h-[100dvh] !mt-0 !rounded-none !border-t-0 flex flex-col bg-card"
          // See FloatingAssistantDrawer: full-screen panel with an sr-only
          // title and no useful description — explicit Radix opt-out.
          aria-describedby={undefined}
        >
          <DrawerTitle className="sr-only">{messages.drawerTitle}</DrawerTitle>
          <Suspense fallback={null}><TerminalPanel
            variant="drawer"
            locale={locale}
            onClose={() => setOpen(false)}
            onRequestVisible={() => setOpen(true)}
            onLockedChange={onLockedChange}
          /></Suspense>
        </DrawerContent>
      </Drawer>}
    </>
  );
}
