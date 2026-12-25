// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { ViewTransition, useViewDirection } from "@/components/ui/ViewTransition";
import { cn } from "@/lib/utils";
import { useMemo, useRef, useState, type DragEvent } from "react";
import { MediaCarousel, type MediaItem } from "@/components/ui/MediaCarousel";
import { ModalShell } from "@/components/ui/ModalShell";
import type { TurnAttachment } from "./chat-engine";
import { formatAssistantMessage, mergeNamespaces, useAssistantI18n } from "./i18n";

type ConversationMediaMessages = {
  download: string;
  close: string;
  previous: string;
  next: string;
  all: string;
  images: string;
  documents: string;
  attachmentsTitle: string;
  mediaTitle: string;
  emptyConversation: string;
  imagesSection: string;
  documentsSection: string;
  clickToExpand: string;
  emptyImages: string;
  emptyDocuments: string;
  uploadToChat: string;
  uploadHint: string;
  attachToChat: string;
  attachFailed: string;
};

// Type-only fallback string shape; actual strings live in the i18n locale files
// (assistant.conversationMedia.*) and are deep-merged at runtime via mergeNamespaces.
const conversationMediaFallback: ConversationMediaMessages = {
  download: "",
  close: "",
  previous: "",
  next: "",
  all: "",
  images: "",
  documents: "",
  attachmentsTitle: "",
  mediaTitle: "",
  emptyConversation: "",
  imagesSection: "",
  documentsSection: "",
  clickToExpand: "",
  emptyImages: "",
  emptyDocuments: "",
  uploadToChat: "",
  uploadHint: "",
  attachToChat: "",
  attachFailed: "",
};

/** True para adjuntos que se pueden renderizar como imagen. */
export function isImageAttachment(a: TurnAttachment): boolean {
  return a.mimeType.startsWith("image/");
}

/** Ícono tabler según el tipo MIME del documento (no-imagen). */
function fileIcon(mimeType: string): string {
  if (mimeType === "application/pdf") return "ti-file-type-pdf";
  if (mimeType.startsWith("text/")) return "ti-file-text";
  if (mimeType.includes("zip") || mimeType.includes("compressed") || mimeType.includes("tar")) return "ti-file-zip";
  if (mimeType.includes("word") || mimeType.includes("document")) return "ti-file-type-doc";
  if (mimeType.includes("sheet") || mimeType.includes("excel") || mimeType.includes("csv")) return "ti-file-type-xls";
  if (mimeType.startsWith("audio/")) return "ti-file-music";
  if (mimeType.startsWith("video/")) return "ti-file-x"; // genérico de video
  return "ti-file";
}

// ── Carrusel / lightbox de imágenes ─────────────────────────────────────────

/**
 * Visor a pantalla completa de TODAS las imágenes de la conversación. Ahora es
 * un WRAPPER sobre `ui/MediaCarousel` (mismo markup/animación, sin cambio
 * visual): traduce `TurnAttachment[]` al contrato `MediaItem[]` y le pasa las
 * etiquetas del namespace del asistente.
 */
export function ImageCarousel({
  images,
  index,
  onNavigate,
  onClose,
}: {
  images: TurnAttachment[];
  index: number;
  onNavigate: (next: number) => void;
  onClose: () => void;
}) {
  const i18n = useAssistantI18n() as ReturnType<typeof useAssistantI18n> & {
    conversationMedia?: Partial<ConversationMediaMessages>;
  };
  const t = mergeNamespaces(conversationMediaFallback, i18n.conversationMedia);

  const items: MediaItem[] = useMemo(
    () =>
      images.map((a, i) => ({
        id: `${a.url}-${i}`,
        name: a.name,
        mimeType: a.mimeType,
        url: a.url,
        kind: a.mimeType === "application/pdf" ? "pdf" : "image",
      })),
    [images],
  );

  if (!items.length) return null;

  return (
    <MediaCarousel
      items={items}
      index={index}
      onNavigate={onNavigate}
      onClose={onClose}
      variant="fullscreen"
      labels={{ download: t.download, close: t.close, previous: t.previous, next: t.next }}
    />
  );
}

// ── Navegador de adjuntos (imágenes + documentos) con pestañas ───────────────

type MediaTab = "all" | "images" | "docs";
const MEDIA_TAB_ORDER: readonly MediaTab[] = ["all", "images", "docs"];

/**
 * Modal que lista TODOS los adjuntos de la conversación con pestañas para
 * filtrar por tipo. Las imágenes se muestran como cuadrícula de miniaturas
 * (al hacer clic se abre el carrusel); los documentos como filas con descarga.
 */
export function AttachmentsBrowser({
  attachments,
  imageUrls,
  onOpenImage,
  accept,
  formats,
  onAddFiles,
  onPickServer,
  onAttachExisting,
  onClose,
}: {
  attachments: TurnAttachment[];
  imageUrls?: ReadonlyMap<string, string>;
  /** Recibe el índice DENTRO de la lista de imágenes (no de todos los adjuntos). */
  onOpenImage: (imageIndex: number) => void;
  /** `accept` del selector del equipo y su descripción legible. */
  accept?: string;
  formats?: string;
  /** Adjunta al mensaje los archivos elegidos o soltados; false si el modelo no admite ninguno. */
  onAddFiles?: (files: File[]) => Promise<boolean>;
  /** Abre el explorador de archivos del servidor. */
  onPickServer?: () => void;
  onAttachExisting?: (attachment: TurnAttachment) => Promise<void>;
  onClose: () => void;
}) {
  const i18n = useAssistantI18n() as ReturnType<typeof useAssistantI18n> & {
    conversationMedia?: Partial<ConversationMediaMessages>;
  };
  const t = mergeNamespaces(conversationMediaFallback, i18n.conversationMedia);
  const [tab, setTab] = useState<MediaTab>("all");
  const [attaching, setAttaching] = useState<string | null>(null);
  const [attachError, setAttachError] = useState<string | null>(null);

  const attachExisting = async (attachment: TurnAttachment) => {
    if (!onAttachExisting || attaching) return;
    setAttachError(null);
    setAttaching(attachment.url);
    try {
      await onAttachExisting(attachment);
      onClose();
    } catch {
      setAttachError(t.attachFailed || "No se pudo adjuntar el archivo al chat.");
    } finally {
      setAttaching(null);
    }
  };

  const [dragging, setDragging] = useState(false);
  const hasFiles = (event: DragEvent) => !!onAddFiles && Array.from(event.dataTransfer?.types ?? []).includes("Files");
  const onDragOver = (event: DragEvent) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    setDragging(true);
  };
  const onDragLeave = (event: DragEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
  };
  const addFiles = async (files: File[]) => {
    if (!onAddFiles || !files.length || attaching) return;
    setAttachError(null);
    setAttaching("files");
    try {
      if (!await onAddFiles(files)) throw new Error("unsupported");
      onClose();
    } catch {
      setAttachError(t.attachFailed || "No se pudo adjuntar el archivo al chat.");
    } finally {
      setAttaching(null);
    }
  };
  const onDrop = (event: DragEvent) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    setDragging(false);
    void addFiles(Array.from(event.dataTransfer.files));
  };
  const fileInput = useRef<HTMLInputElement | null>(null);
  const pickLocal = () => fileInput.current?.click();

  const images = useMemo(() => attachments.filter(isImageAttachment), [attachments]);
  const docs = useMemo(() => attachments.filter((a) => !isImageAttachment(a)), [attachments]);

  const tabs: Array<{ id: MediaTab; label: string; icon: string; count: number }> = [
    { id: "all", label: t.all, icon: "ti-paperclip", count: attachments.length },
    { id: "images", label: t.images, icon: "ti-photo", count: images.length },
    { id: "docs", label: t.documents, icon: "ti-file", count: docs.length },
  ];

  const tabDirection = useViewDirection(tab, MEDIA_TAB_ORDER);
  const showImages = tab === "all" || tab === "images";
  const showDocs = tab === "all" || tab === "docs";
  const emptyText = tab === "images" ? t.emptyImages : tab === "docs" ? t.emptyDocuments : t.emptyConversation;
  const isEmpty = tabs.find((entry) => entry.id === tab)!.count === 0;
  const source = (i18n.chatTab as Record<string, any>).attachmentModal as Record<string, string>;

  return (
    <ModalShell
      onClose={onClose}
      icon="ti-photo"
      title={t.mediaTitle || "Multimedia"}
      closeLabel={t.close}
      bodyClassName="flex flex-col !overflow-hidden !p-0"
    >
      <div className="relative flex min-h-0 flex-1 flex-col" onDragEnter={onDragOver} onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop}>
      {onAddFiles && (
        <input
          ref={fileInput}
          type="file"
          multiple
          accept={accept}
          className="hidden"
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = ""; // the same file can be picked again
            void addFiles(files);
          }}
        />
      )}
      {/* Pestañas de filtro (fijas) */}
      <div className="flex shrink-0 gap-1 border-b border-border px-2 py-1.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-200 ease-out ${
              tab === t.id ? "bg-card text-foreground shadow-sm ring-1 ring-border" : "text-muted-foreground hover:bg-accent"
            }`}
          >
            <i className={`ti ${t.icon} text-sm`} aria-hidden></i>
            {t.label}
            <span className="rounded-full bg-muted px-1.5 text-[10px] text-muted-foreground">{t.count}</span>
          </button>
        ))}
      </div>

      {attachError && <p role="alert" className="px-4 pt-2 text-xs text-red-500">{attachError}</p>}

      {/* Contenido (scroll) */}
      <div className={cn("min-h-0 flex-1 overflow-y-auto p-4", isEmpty && "flex flex-col", !isEmpty && onAddFiles && "pb-36")}>
        {isEmpty ? (
          onAddFiles ? (
            <div
              data-upload-zone
              onClick={pickLocal}
              className={cn(
                "group flex min-h-72 w-full flex-1 cursor-pointer flex-col items-center justify-center gap-5 !rounded-2xl border-2 border-dotted px-6 py-10 text-center transition-colors duration-200 ease-out",
                dragging ? "border-primary bg-primary/10" : "border-muted-foreground/40 bg-muted/20 hover:border-primary/70 hover:bg-primary/5",
              )}
            >
              <span className="grid size-16 place-items-center rounded-full bg-primary/10 text-primary ring-8 ring-primary/5 transition-transform duration-200 ease-out group-hover:-translate-y-0.5 motion-reduce:transform-none">
                <i className="ti ti-cloud-upload text-3xl" aria-hidden />
              </span>
              <div className="flex max-w-sm flex-col gap-1.5">
                <p className="text-base font-semibold text-foreground">{t.uploadToChat || "Subir archivos al chat"}</p>
                <p className="text-sm text-muted-foreground">{t.uploadHint}</p>
              </div>
              <div className="flex w-full max-w-72 flex-col gap-2" onClick={(event) => event.stopPropagation()}>
                <button type="button" data-upload-local onClick={pickLocal} disabled={attaching !== null} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50">
                  <i className="ti ti-upload text-base" aria-hidden />{source.fromComputerTitle}
                </button>
                {onPickServer && (
                  <button type="button" data-upload-server onClick={onPickServer} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-accent">
                    <i className="ti ti-server text-base" aria-hidden />{source.fromServerTitle}
                  </button>
                )}
              </div>
              <div className="flex max-w-sm flex-col gap-1 text-xs text-muted-foreground">
                {formats && <p>{formatAssistantMessage(source.allowedFormats, { formats })}</p>}
                <p>{emptyText}</p>
              </div>
            </div>
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">{emptyText}</p>
          )
        ) : (
          /* Cambio de pestaña con la transición de vista (motion.css). */
          <ViewTransition viewKey={tab} direction={tabDirection} className="space-y-4">
            {showImages && images.length > 0 && (
              <div>
                {tab === "all" && (
                  <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{t.imagesSection}</p>
                )}
                <div className="grid grid-cols-3 gap-2 @xl:grid-cols-4">
                  {images.map((a, i) => (
                    <div key={`${a.url}-${i}`} className="min-w-0">
                      <button
                        type="button"
                        disabled={a.url.startsWith("/api/") && !imageUrls?.has(a.url)}
                        onClick={() => onOpenImage(i)}
                        title={`${a.name} · ${t.clickToExpand}`}
                        className="group relative aspect-square overflow-hidden rounded-lg border border-border/40 disabled:cursor-wait"
                      >
                        {a.url.startsWith("/api/") && !imageUrls?.has(a.url) ? (
                          <span className="flex h-full w-full items-center justify-center text-muted-foreground"><i className="ti ti-photo text-2xl" aria-hidden="true" /></span>
                        ) : (
                          <img src={imageUrls?.get(a.url) ?? a.url} alt={a.name} className="h-full w-full object-cover transition group-hover:opacity-80" loading="lazy" />
                        )}
                        <span className="absolute bottom-1 right-1 rounded bg-black/60 p-0.5 text-white opacity-0 transition group-hover:opacity-100">
                          <i className="ti ti-arrows-maximize text-[10px]" aria-hidden></i>
                        </span>
                      </button>
                      {onAttachExisting && (
                        <button type="button" onClick={() => void attachExisting(a)} disabled={attaching !== null} className="mt-1 inline-flex w-full items-center justify-center gap-1 rounded-md px-1 py-1 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-50">
                          <i className="ti ti-paperclip" aria-hidden />{t.attachToChat || "Adjuntar al chat"}
                        </button>
                      )}
                    </div>
                    ))}
                  </div>
                </div>
              )}

              {showDocs && docs.length > 0 && (
                <div>
                  {tab === "all" && (
                    <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{t.documentsSection}</p>
                  )}
                  <div className="space-y-1.5">
                    {docs.map((a, i) => (
                      <div key={`${a.url}-${i}`} className="flex min-w-0 items-center gap-1">
                      <a
                        href={a.url}
                        target="_blank"
                        rel="noreferrer"
                        download={a.name}
                        title={a.name}
                        className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg border border-border/40 bg-background/40 px-3 py-2 text-sm no-underline transition-colors hover:bg-accent"
                      >
                        <i className={`ti ${fileIcon(a.mimeType)} shrink-0 text-lg text-muted-foreground`} aria-hidden></i>
                        <span className="min-w-0 flex-1 truncate text-foreground">{a.name}</span>
                        <i className="ti ti-download shrink-0 text-sm text-muted-foreground" aria-hidden></i>
                      </a>
                      {onAttachExisting && (
                        <button type="button" onClick={() => void attachExisting(a)} disabled={attaching !== null} title={t.attachToChat || "Adjuntar al chat"} aria-label={`${t.attachToChat || "Adjuntar al chat"}: ${a.name}`} className="shrink-0 rounded-md border border-border p-2 text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-50">
                          <i className="ti ti-paperclip text-sm" aria-hidden />
                        </button>
                      )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

          </ViewTransition>
          )}
      </div>
      {!isEmpty && dragging && <div className="pointer-events-none absolute inset-2 z-10 rounded-2xl border-2 border-dotted border-primary bg-primary/10" aria-hidden />}
      {!isEmpty && onAddFiles && (
        <div className="lxp-drawer-fabs">
          <button type="button" data-upload-local onClick={pickLocal} disabled={attaching !== null} aria-label={source.fromComputerTitle} title={source.fromComputerTitle} className="lxp-drawer-fab">
            <i className="ti ti-upload" aria-hidden />
          </button>
          {onPickServer && (
            <button type="button" data-upload-server onClick={onPickServer} aria-label={source.fromServerTitle} title={source.fromServerTitle} className="lxp-drawer-fab lxp-drawer-fab--secondary">
              <i className="ti ti-server" aria-hidden />
            </button>
          )}
        </div>
      )}
      </div>
    </ModalShell>
  );
}
