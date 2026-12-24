import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  messagingApi,
  userRequest,
  type CallView,
  type Conversation,
  type Directory,
  type Message,
} from "../api/serverUserApi";
import {
  publishChatPreferences,
  subscribeChatPreferences,
  trackChatActivity,
} from "./chat-activity";
import { CHAT_DEFAULTS, type ChatPreferences } from "./use-server-preferences";
import { subscribeServerChat } from "./server-chat-stream";
/** Page size of `messagingApi().messages`. */
const MESSAGES_PAGE = 100;
export function useServerMessaging(serverId: string, visible: boolean) {
  const api = useMemo(() => messagingApi(serverId), [serverId]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [directory, setDirectory] = useState<Directory>({
    users: [],
    groups: [],
  });
  const [active, setActive] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [preferences, setPreferences] =
    useState<ChatPreferences>(CHAT_DEFAULTS);
  useEffect(() => {
    if (!visible) return;
    let alive = true;
    const stop = subscribeChatPreferences(serverId, setPreferences);
    void userRequest<ChatPreferences>(serverId, "GET", "/api/preferences/chat")
      .then((value) => {
        if (alive) publishChatPreferences(serverId, value);
      })
      .catch(() => {});
    return () => {
      alive = false;
      stop();
    };
  }, [visible, serverId]);
  const [me, setMe] = useState("");
  useEffect(() => {
    let alive = true;
    void userRequest<{ username: string }>(serverId, "GET", "/api/preferences")
      .then((profile) => {
        if (alive) setMe(profile.username);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [serverId]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [listLoaded, setListLoaded] = useState(false),
    [hasOlder, setHasOlder] = useState(false);
  const current = useRef({ active, visible });
  current.current = { active, visible };
  const generation = useRef(0);
  useEffect(
    () => trackChatActivity(serverId, { convId: active, visible }),
    [serverId, active, visible],
  );
  // Live calls by conversation: the row and the thread header read the same source.
  const [calls, setCalls] = useState<Record<string, CallView>>({});
  const liveCalls = useMemo(() => new Set(Object.keys(calls)), [calls]);
  const showCall = useCallback((convId: string, call: CallView | null) =>
    setCalls((previous) => {
      const next = { ...previous };
      delete next[convId];
      if (call && call.state !== "ended") next[convId] = call;
      return next;
    }), []);
  useEffect(() => setCalls({}), [serverId]);
  // A call already running when the chat opens sent its event before we listened.
  useEffect(() => {
    if (!visible || !active) return;
    let alive = true;
    void api.activeCall(active).then((call) => {
      if (alive) showCall(active, call);
    }).catch(() => {});
    return () => {
      alive = false;
    };
  }, [api, visible, active, showCall]);
  const refresh = useCallback(async () => {
    try {
      const [rows, people] = await Promise.all([
        api.conversations(),
        api.directory(),
      ]);
      setConversations(rows);
      setDirectory(people);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setListLoaded(true);
    }
  }, [api]);
  useEffect(() => {
    if (!visible) return;
    void refresh();
    const timer = setInterval(() => void refresh(), 30000);
    return () => clearInterval(timer);
  }, [visible, refresh]);
  const select = useCallback(
    async (id: string) => {
      const version = ++generation.current;
      if (current.current.active !== id) setMessages([]);
      setActive(id);
      setLoading(true);
      setError("");
      try {
        const rows = await api.messages(id);
        if (version !== generation.current) return;
        setMessages(rows);
        setHasOlder(rows.length >= MESSAGES_PAGE);
        if (current.current.visible) {
          await api.read(id);
          setConversations((previous) =>
            previous.map((row) =>
              row.id === id ? { ...row, unread: false } : row,
            ),
          );
        }
      } catch (e) {
        if (version === generation.current)
          setError(e instanceof Error ? e.message : "Error");
      } finally {
        if (version === generation.current) setLoading(false);
      }
    },
    [api],
  );
  useEffect(
    () =>
      subscribeServerChat(serverId, (event) => {
        if (event.type.startsWith("chat:call:")) {
          const { call } = event.data as { call?: CallView };
          if (call) showCall(call.convId, event.type === "chat:call:end" ? null : call);
        }
        if (event.type === "chat:message") {
          const payload = event.data as { message?: Message };
          const message = payload.message ?? (event.data as Message);
          if (message.convId === current.current.active) {
            setMessages((previous) => {
              const found = previous.some((row) => row.id === message.id);
              return found
                ? previous.map((row) => (row.id === message.id ? message : row))
                : [...previous, message];
            });
            if (current.current.visible) void api.read(message.convId);
          }
          void api
            .conversations()
            .then(setConversations)
            .catch(() => {});
        }
        if (event.type === "chat:read")
          void api
            .conversations()
            .then(setConversations)
            .catch(() => {});
      }),
    [serverId, api, showCall],
  );
  useEffect(() => {
    if (visible && active) void api.read(active).catch(() => {});
  }, [visible, active, api]);
  useEffect(
    () => () => {
      generation.current++;
    },
    [serverId],
  );
  const create = async (payload: unknown) => {
    setBusy(true);
    try {
      const conversation = await api.create(payload);
      await refresh();
      await select(conversation.id);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
      return false;
    } finally {
      setBusy(false);
    }
  };
  const older = async () => {
    const id = active,
      first = messages[0];
    if (!id || !first || busy) return;
    setBusy(true);
    const version = generation.current;
    try {
      const rows = await api.messages(id, first.createdAt);
      if (version !== generation.current) return;
      setHasOlder(rows.length >= MESSAGES_PAGE);
      setMessages((previous) => [
        ...rows.filter((row) => !previous.some((item) => item.id === row.id)),
        ...previous,
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setBusy(false);
    }
  };
  const send = async (
    attachments: Array<{
      name: string;
      mimeType: string;
      dataBase64: string;
    }> = [],
  ) => {
    const id = active;
    if (!id || busy) return false;
    const draft = drafts[id] ?? "";
    if (!draft.trim() && !attachments.length) return false;
    setBusy(true);
    try {
      const message = await api.send(id, draft, attachments);
      if (current.current.active === id)
        setMessages((previous) =>
          previous.some((row) => row.id === message.id)
            ? previous
            : [...previous, message],
        );
      setDrafts((previous) =>
        previous[id] === draft ? { ...previous, [id]: "" } : previous,
      );
      setError("");
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
      return false;
    } finally {
      setBusy(false);
    }
  };
  return {
    api,
    calls,
    liveCalls,
    me,
    preferences,
    listLoaded,
    hasOlder,
    older,
    clearSelection: () => {
      generation.current++;
      setActive(null);
    },
    conversations,
    directory,
    active,
    messages,
    draft: active ? (drafts[active] ?? "") : "",
    setDraft: (value: string) => {
      if (active) setDrafts((previous) => ({ ...previous, [active]: value }));
    },
    select,
    create,
    send,
    refresh,
    error,
    setError,
    busy,
    loading,
    setMessages,
  };
}
