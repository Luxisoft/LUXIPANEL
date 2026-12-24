// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** Draws the body of a message: native texts and images, never a web view. */
import React, { useEffect, useMemo, useState } from "react";
import { Image, Linking, Pressable, View } from "react-native";
import { BlockView } from "../../../components/MarkdownView";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { parseBlogHtml } from "../../../lib/html-lite";
import type { MdBlock } from "../../../lib/markdown-lite";
import { mailBlocks, type MailBlock } from "./mail-html";
import { tx, useTokens } from "./mail-parts";

const openLink = (href: string) => { void Linking.openURL(href).catch(() => undefined); };

function MailImage({ block, room }: { block: Extract<MailBlock, { t: "image" }>; room: number }) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  useEffect(() => {
    let alive = true;
    Image.getSize(block.src, (width, height) => { if (alive) setSize({ width, height }); }, () => undefined);
    return () => { alive = false; };
  }, [block.src]);
  if (!size || size.width <= 2 || size.height <= 2 || !room) return null;
  const width = Math.min(block.width ?? size.width, room);
  const image = <Image accessibilityLabel={block.alt} source={{ uri: block.src }} resizeMode="contain" style={{ width, height: width * size.height / size.width }} />;
  return block.href ? <Pressable accessibilityRole="link" accessibilityLabel={block.alt || block.href} onPress={() => openLink(block.href!)}>{image}</Pressable> : image;
}

function Blocks({ blocks, room }: { blocks: MailBlock[]; room: number }) {
  const tokens = useTokens();
  const base = useMemo(() => ({ color: tokens.textPrimary, fontSize: 14, lineHeight: 21 }), [tokens.textPrimary]);
  const parsed = useMemo(() => blocks.map(block => block.t === "html" ? parseBlogHtml(block.html) as MdBlock[] : []), [blocks]);
  return <>{blocks.map((block, index) => block.t === "image" ? <MailImage key={index} block={block} room={room} />
    : block.t === "quote" ? <View key={index} style={{ borderLeftWidth: 3, borderLeftColor: tokens.border, paddingLeft: 12, gap: 8 }}><Blocks blocks={block.blocks} room={Math.max(0, room - 15)} /></View>
      : <React.Fragment key={index}>{parsed[index].map((part, at) => <BlockView key={at} block={part} tokens={tokens} base={base} copyLabel={tx("Copiar")} copiedLabel={tx("Copiado")} />)}</React.Fragment>)}</>;
}

export function MailHtml({ html, text }: { html?: string | null; text?: string | null }) {
  const tokens = useTokens();
  const [room, setRoom] = useState(0);
  const blocks = useMemo(() => mailBlocks(html ?? ""), [html]);
  if (!blocks.length) return <Text selectable style={{ color: tokens.textPrimary, fontSize: 14, lineHeight: 21 }}>{text?.trim() ? text : tx("Sin contenido")}</Text>;
  return <View testID="mail-html" onLayout={event => setRoom(event.nativeEvent.layout.width)} style={{ gap: 8 }}><Blocks blocks={blocks} room={room} /></View>;
}
