// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { createAudioPlayer } from "expo-audio";
import { Image } from "expo-image";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { serverMediaSource } from "../../../lib/server-media-source";
import { IconAction } from "../module-kit";
import { downloadPath, icon, Note, saveToPhone, useFiles, type DrawerProps } from "./files-ui";
import { mediaKind, query, type Entry } from "./files-types";

export const rawPath = (path: string) => `/api/files/raw?${query({ path })}`;

/** Pictures of the open folder in the order they are listed; sound plays here and video opens in the phone. */
export function MediaViewer({ panelId, token, entries, start, canDownload, onClose }: DrawerProps & { entries: Entry[]; start: Entry; canDownload: boolean }) {
  const { t, tokens, language, attempt, busy, node } = useFiles(panelId, token);
  const kind = mediaKind(start.name), images = kind === "image" ? entries.filter(entry => !entry.isDir && mediaKind(entry.name) === "image") : [start];
  const [at, setAt] = useState(() => Math.max(0, images.findIndex(entry => entry.path === start.path))), [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const current = images[at] ?? start, source = serverMediaSource(panelId, rawPath(current.path));
  const move = (by: number) => { setState("loading"); setAt((at + by + images.length) % images.length); };
  return <><FormDrawer visible onClose={onClose} title={current.name} language={language} scrollable={false}
    footer={<View style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
      {images.length > 1 ? <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}><IconAction icon="chevron-left" label={t("Imagen anterior")} onPress={() => move(-1)} /><Note>{t("{n} de {total}", { n: at + 1, total: images.length })}</Note><IconAction icon="chevron-right" label={t("Imagen siguiente")} onPress={() => move(1)} /></View> : <View />}
      {canDownload && kind !== "video" ? <Button size="sm" variant="secondary" icon={icon("download")} label={t("Descargar")} loading={busy} onPress={() => void attempt(() => saveToPhone(panelId, token, downloadPath(current), current.name))} /> : null}
    </View>}>
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 12, gap: 14 }}>
      {kind === "image" && source ? <>
        <Image key={current.path} source={source} contentFit="contain" accessibilityLabel={current.name} onLoad={() => setState("ready")} onError={() => setState("failed")} style={{ width: "100%", flex: 1 }} />
        {state === "loading" ? <ActivityIndicator color={tokens.brand} style={{ position: "absolute" }} /> : state === "failed" ? <Note danger>{t("Error de red al cargar el archivo.")}</Note> : null}
      </> : kind === "audio" && source ? <AudioPlayer source={source} />
        : kind === "video" && canDownload ? <><Note>{t("El vídeo se abre con una aplicación del teléfono.")}</Note><Button icon={icon("player-play")} label={t("Abrir vídeo")} loading={busy} onPress={() => void attempt(() => saveToPhone(panelId, token, rawPath(current.path), current.name))} /></>
        : <Note danger>{t("No se puede mostrar este archivo.")}</Note>}
    </View>
  </FormDrawer>{node}</>;
}

function AudioPlayer({ source }: { source: { uri: string; headers: Record<string, string> } }) {
  const { t, tokens } = useFiles("", "");
  const player = useRef<ReturnType<typeof createAudioPlayer> | null>(null);
  const [playing, setPlaying] = useState(false), [seconds, setSeconds] = useState({ now: 0, total: 0 });
  useEffect(() => {
    const created = createAudioPlayer({ uri: source.uri, headers: source.headers });
    player.current = created;
    const listener = created.addListener("playbackStatusUpdate", status => {
      setPlaying(status.playing); setSeconds({ now: status.currentTime ?? 0, total: status.duration ?? 0 });
      if (status.didJustFinish) void created.seekTo(0).then(() => created.pause(), () => {});
    });
    return () => { listener.remove(); created.pause(); created.remove(); player.current = null; };
  }, [source.uri]);
  const clock = (value: number) => `${Math.floor((value || 0) / 60)}:${String(Math.floor((value || 0) % 60)).padStart(2, "0")}`;
  return <View style={{ alignItems: "center", gap: 14, alignSelf: "stretch" }}>
    <View style={{ alignSelf: "stretch", height: 4, borderRadius: 2, backgroundColor: tokens.border }}><View style={{ height: 4, borderRadius: 2, backgroundColor: tokens.brand, width: `${seconds.total ? Math.min(100, seconds.now / seconds.total * 100) : 0}%` }} /></View>
    <Note>{clock(seconds.now)} / {clock(seconds.total)}</Note>
    <Button icon={icon(playing ? "player-pause" : "player-play")} label={playing ? t("Pausar") : t("Reproducir")} onPress={() => playing ? player.current?.pause() : player.current?.play()} />
  </View>;
}
