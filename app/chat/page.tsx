"use client";

import {
  Plus,
  PaperPlaneRight,
  Stop,
  X,
  ArrowBendUpLeft,
  Trash,
  PencilSimple,
  PushPin,
  Check,
  XCircle,
  ThumbsUp,
  ThumbsDown,
  BookOpen,
  MagnifyingGlass,
  Sparkle,
  SidebarSimple,
  CaretLeft,
  CaretRight,
  SignOut,
} from "@phosphor-icons/react";
import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useAppTheme } from "../components/useAppTheme";
import InteractiveLiquidOrb from "../components/InteractiveLiquidOrb";
import { neon as neon } from "../lib/neonClient";
import {
  decryptChatPayload,
  decryptSessionText,
  encryptChatPayload,
  encryptSessionText,
  clearChatEncryptionKeys,
  ensureDeviceChatEncryptionKey,
} from "../lib/chatEncryption";
import { upsertBotFallback } from "../lib/chatFallback";
import AppSidebar, { MobileBottomNav } from "../components/AppSidebar";
import PersonalizationModal from "../components/PersonalizationModal";
import SafetyAlertSharing from "../components/SafetyAlertSharing";

type Message = {
  id: string;
  sender: "bot" | "user";
  text: string;
  timestamp: string;
  options?: string[];
  replyToText?: string;
  replyToSender?: "bot" | "user";
  feedback?: 1 | -1;
  memorySaved?: boolean;
};

type RecentChatSession = {
  id: string;
  title: string;
  created_at: string;
  chat_messages: Array<{ text: string; created_at: string }> | null;
};

type RecentChat = { id: string; title: string; date: string; preview: string; searchText: string; lastActivity: string };

type ContextProfile = "quick" | "balanced" | "deep";

// Recent messages are sent verbatim; older messages are compacted into the
// session summary. The server applies the actual token budget to every request.
const CONTEXT_PROFILES: Record<ContextProfile, { recentMessages: number; compactAt: number; label: string }> = {
  quick: { recentMessages: 8, compactAt: 12, label: "Quick · 8K budget" },
  balanced: { recentMessages: 24, compactAt: 36, label: "Balanced · 16K budget" },
  deep: { recentMessages: 48, compactAt: 64, label: "Deep · 32K budget" },
};
const DEFAULT_CONTEXT_PROFILE: ContextProfile = "balanced";
const MAX_MESSAGES_PER_SUMMARY = 50;

function getTopicLabel(text: string) {
  const cleanText = text.replace(/\s+/g, " ").trim();
  return cleanText.length > 34 ? `${cleanText.slice(0, 34).trimEnd()}…` : cleanText;
}

const THINKING_PHRASES = [
  "Sedang berfikir…",
  "Hmmm, nak jawab apa eh…",
  "Sekejap, tengah susun ayat…",
  "Idea tengah loading, jangan risau…",
  "Nak bagi jawapan yang ngam…",
  "Bukan ghosting, tengah menaip…",
  "Otak Proxima tengah warm up…",
  "Tengah cari ayat yang tak awkward…",
  "Sekejap, nak bagi jawapan cun…",
  "Tengah timbang kata-kata…",
  "Jawapan sedang dimasak…",
  "Tengah bancuh idea dulu…",
  "Sabar ya, neuron tengah meeting…",
  "Tengah cari jalan cerita…",
  "Proxima tengah buat kerja rumah…",
  "Nak jawab elok-elok, kejap…",
  "Tengah polish jawapan…",
  "Idea masuk, idea keluar…",
  "Tengah cari point yang penting…",
  "Sekejap, otak tengah buffering…",
  "Tengah susun puzzle jawapan…",
  "Tak nak jawab cincai…",
  "Tengah cari vibe yang sesuai…",
  "Jawapan on the way, bukan highway…",
  "Tengah fikir sampai jadi…",
  "Proxima tengah consult diri sendiri…",
  "Tengah cari perkataan yang ngam-ngam…",
  "Sekejap, tengah connect the dots…",
  "Tengah buat sedikit magic…",
  "Otak tengah buka banyak tab…",
  "Tengah cari jawapan yang tak kaku…",
  "Nak bagi point yang boleh pakai…",
  "Tengah tune jawapan ikut mood…",
  "Sekejap, idea tengah beratur…",
  "Proxima tengah mengarang dengan tenang…",
  "Tengah cari jawapan, bukan alasan…",
  "Tengah fikir luar kotak sikit…",
  "Jawapan sedang naik lif…",
  "Tengah susun kata supaya tak serabut…",
  "Proxima tengah buat second opinion…",
  "Tengah cari cara paling senang nak cerita…",
  "Sekejap, nak bagi jawapan berisi…",
  "Tengah asingkan fakta dengan overthinking…",
  "Otak tengah jalan, jangan potong queue…",
  "Tengah cari punchline yang sesuai…",
  "Nak jawab dengan hati dan logik…",
  "Proxima tengah kemas meja idea…",
  "Tengah fikir, bukan menghilang…",
  "Jawapan sedang landing…",
  "Sekejap, tengah pilih ayat terbaik…",
  "Tengah cari satu jawapan yang solid…",
];

function isContextProfile(value: unknown): value is ContextProfile {
  return value === "quick" || value === "balanced" || value === "deep";
}

export default function ChatPage() {
  const router = useRouter();
  const { isDarkMode, theme } = useAppTheme();
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [thinkingPhraseIndex, setThinkingPhraseIndex] = useState(0);
  const [stoppedNotice, setStoppedNotice] = useState("");
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isHistoryClosing, setIsHistoryClosing] = useState(false);
  const [isConversationSidebarCollapsed, setIsConversationSidebarCollapsed] = useState(false);
  const [isConversationSearchOpen, setIsConversationSearchOpen] = useState(false);
  const [isPersonalizationOpen, setIsPersonalizationOpen] = useState(false);
  const [conversationSearch, setConversationSearch] = useState("");
  const [mobileChatMenu, setMobileChatMenu] = useState<RecentChat | null>(null);
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const messagesScrollRef = useRef<HTMLDivElement>(null);
  const messageRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const activeRequestRef = useRef<AbortController | null>(null);
  const stopRequestedRef = useRef(false);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);

  const [recentChats, setRecentChats] = useState<RecentChat[]>([]);
  const [pinnedChatIds, setPinnedChatIds] = useState<string[]>([]);
  const [pinningChatId, setPinningChatId] = useState<string | null>(null);
  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [editingChatTitle, setEditingChatTitle] = useState("");
  const manuallyRenamedChatIds = useRef(new Set<string>());
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [contextSummary, setContextSummary] = useState("");
  const [summaryMessageCount, setSummaryMessageCount] = useState(0);
  const [contextProfile, setContextProfile] = useState<ContextProfile>(DEFAULT_CONTEXT_PROFILE);
  const [isContextProfileSaving, setIsContextProfileSaving] = useState(false);
  const [chatUserId, setChatUserId] = useState<string | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [chatHistoryError, setChatHistoryError] = useState("");
  const [activeTopicId, setActiveTopicId] = useState<string | null>(null);
  const [hoveredTopic, setHoveredTopic] = useState<{ id: string; label: string; top: number; right: number } | null>(null);

  useEffect(() => {
    const restorePreference = window.setTimeout(() => {
      const saved = window.localStorage.getItem("jomluah:conversation-sidebar-collapsed");
      if (saved === "true") setIsConversationSidebarCollapsed(true);
    }, 0);
    return () => window.clearTimeout(restorePreference);
  }, []);

  const toggleConversationSidebar = () => {
    setIsConversationSidebarCollapsed((current) => {
      const next = !current;
      window.localStorage.setItem("jomluah:conversation-sidebar-collapsed", String(next));
      return next;
    });
  };

  const conversationTopics = messages
    .filter((message) => message.sender === "user" && message.text.trim())
    .map((message, index) => ({ id: message.id, label: getTopicLabel(message.text), number: index + 1 }));

  const scrollToTopic = (messageId: string) => {
    messageRefs.current[messageId]?.scrollIntoView({ behavior: "smooth", block: "center" });
    setActiveTopicId(messageId);
  };

  const openHistory = () => {
    setIsHistoryClosing(false);
    setIsHistoryOpen(true);
  };

  const closeHistory = () => {
    if (!isHistoryOpen || isHistoryClosing) return;
    setIsHistoryClosing(true);
    window.setTimeout(() => {
      setIsHistoryOpen(false);
      setIsHistoryClosing(false);
    }, 220);
  };

  useEffect(() => {
    if (!isTyping) return;

    const interval = window.setInterval(() => {
      setThinkingPhraseIndex((current) => (current + 1) % THINKING_PHRASES.length);
    }, 1800);

    return () => window.clearInterval(interval);
  }, [isTyping]);

  const loadContextProfile = async () => {
    try {
      const response = await fetch("/api/ai/preferences", { cache: "no-store" });
      if (!response.ok) return;
      const body = await response.json();
      if (isContextProfile(body?.preferences?.context_profile)) {
        setContextProfile(body.preferences.context_profile);
      }
    } catch (error) {
      console.warn("Could not load conversation context preference:", error);
    }
  };

  const saveContextProfile = async (profile: ContextProfile) => {
    const previousProfile = contextProfile;
    setContextProfile(profile);
    setIsContextProfileSaving(true);
    try {
      const response = await fetch("/api/ai/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ context_profile: profile }),
      });
      if (!response.ok) throw new Error("Could not save conversation context preference");
    } catch (error) {
      console.error("Could not save conversation context preference:", error);
      setContextProfile(previousProfile);
    } finally {
      setIsContextProfileSaving(false);
    }
  };

  const loadRecentChats = async (uid: string): Promise<RecentChat[]> => {
    setChatHistoryError("");
    try {
      const { data: sessions, error } = await neon
        .from("chat_sessions")
        .select(`
          id,
          title,
          created_at,
          chat_messages (
            text,
            created_at
          )
        `)
        .eq("user_id", uid)
        .order("created_at", { ascending: false });

      if (error) throw error;

      if (sessions && sessions.length > 0) {
        const formatted = await Promise.all((sessions as RecentChatSession[]).map(async (s) => {
          const msgs = s.chat_messages || [];
          const sortedMsgs = [...msgs].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
          const lastMsg = sortedMsgs[0];

          const dateObj = new Date(s.created_at);
        const dateStr = dateObj.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "Asia/Kuala_Lumpur" });

          const decryptedMessages = (await Promise.all(msgs.map(async (message) => {
            try {
              const payload = await decryptChatPayload<{ text: string }>(uid, message.text);
              return { createdAt: message.created_at, text: payload.text };
            } catch (error) {
              console.warn("Could not decrypt one chat message; keeping the conversation visible:", error);
              return null;
            }
          }))).filter((message): message is { createdAt: string; text: string } => Boolean(message));
          let title = "Locked conversation";
          try {
            title = await decryptSessionText(uid, s.title);
          } catch (error) {
            console.warn("Could not decrypt one conversation title:", error);
          }
          const readableLastMessage = [...decryptedMessages].sort((a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          )[0];

          return {
            id: s.id,
            title,
            date: dateStr,
            preview: readableLastMessage?.text || (lastMsg ? "Some messages are still locked on this device." : "No messages yet..."),
            searchText: decryptedMessages.map((message) => message.text).join(" "),
            lastActivity: lastMsg?.created_at || s.created_at,
          };
        }));
        formatted.sort((a, b) => {
          const pinDiff = Number(pinnedChatIds.includes(b.id)) - Number(pinnedChatIds.includes(a.id));
          return pinDiff || new Date(b.lastActivity).getTime() - new Date(a.lastActivity).getTime();
        });
        setRecentChats(formatted);
        return formatted;
      } else {
        setRecentChats([]);
        return [];
      }
    } catch (err) {
      console.error("Failed to load recent chats:", err);
      setChatHistoryError("Your private chat history could not be unlocked on this device. Sign out and sign in again with your email and password to restore it.");
      return [];
    }
  };

  const loadMostRecentChatId = async (uid: string): Promise<string | null> => {
    try {
      const { data: latestMessage, error } = await neon
        .from("chat_messages")
        .select("session_id, created_at, chat_sessions!inner(user_id)")
        .eq("chat_sessions.user_id", uid)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!error && latestMessage?.session_id) return latestMessage.session_id;

      const { data: latestSession, error: sessionError } = await neon
        .from("chat_sessions")
        .select("id")
        .eq("user_id", uid)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (sessionError) throw sessionError;
      return latestSession?.id || null;
    } catch (error) {
      console.warn("Could not identify the latest conversation quickly:", error);
      return null;
    }
  };

  const handleDeleteChat = async (chatId: string) => {
    try {
      const { error } = await neon
        .from("chat_sessions")
        .delete()
        .eq("id", chatId);

      if (error) throw error;

      setRecentChats((prev) => prev.filter((c) => c.id !== chatId));
      
      if (currentSessionId === chatId) {
        setMessages([]);
        setCurrentSessionId(null);
        setContextSummary("");
        setSummaryMessageCount(0);
      }
    } catch (err) {
      console.error("Failed to delete chat session:", err);
    }
  };

  const startRenameChat = (chat: { id: string; title: string }) => {
    setEditingChatId(chat.id);
    setEditingChatTitle(chat.title);
  };

  const clearChatLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const startChatLongPress = (chat: RecentChat) => {
    clearChatLongPress();
    longPressTriggeredRef.current = false;
    if (typeof window === "undefined" || !window.matchMedia("(min-width: 1024px)").matches) {
      longPressTimerRef.current = window.setTimeout(() => {
        longPressTriggeredRef.current = true;
        setMobileChatMenu(chat);
      }, 500);
    }
  };

  const handleChatRowClick = (chat: RecentChat) => {
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      return;
    }
    handleLoadChat(chat.id);
  };

  const cancelRenameChat = () => {
    setEditingChatId(null);
    setEditingChatTitle("");
  };

  const saveRenameChat = async (chatId: string) => {
    const title = editingChatTitle.trim().slice(0, 80);
    if (!title || !chatUserId) return;

    try {
      const { error } = await neon
        .from("chat_sessions")
        .update({ title: await encryptSessionText(chatUserId, title) })
        .eq("id", chatId);
      if (error) throw error;
      setRecentChats((previous) => previous.map((chat) => (
        chat.id === chatId ? { ...chat, title } : chat
      )));
      manuallyRenamedChatIds.current.add(chatId);
      cancelRenameChat();
    } catch (error) {
      console.error("Failed to rename chat:", error);
    }
  };

  const togglePinChat = (chatId: string) => {
    if (!chatUserId) return;
    const isPinned = pinnedChatIds.includes(chatId);
    const next = isPinned ? pinnedChatIds.filter((id) => id !== chatId) : [...pinnedChatIds, chatId];
    if (!isPinned) {
      setPinningChatId(chatId);
      window.setTimeout(() => {
        setPinningChatId((current) => current === chatId ? null : current);
      }, 700);
      window.requestAnimationFrame(() => {
        document.querySelectorAll<HTMLElement>('[aria-label="Conversation history"]').forEach((element) => {
          element.scrollTo({ top: 0, behavior: "smooth" });
        });
      });
    }
    window.localStorage.setItem(`jomluah:pinned-chats:${chatUserId}`, JSON.stringify(next));
    setRecentChats((chats) => [...chats].sort((a, b) => {
      const pinDiff = Number(next.includes(b.id)) - Number(next.includes(a.id));
      return pinDiff || new Date(b.lastActivity).getTime() - new Date(a.lastActivity).getTime();
    }));
    setPinnedChatIds(next);
  };

  const refreshConversationTitle = async (sessionId: string, conversation: Message[]) => {
    if (conversation.length < 2 || !chatUserId || manuallyRenamedChatIds.current.has(sessionId)) return;
    try {
      const response = await fetch("/api/chat/title", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: conversation }),
      });
      if (!response.ok) return;
      const { title } = await response.json() as { title?: string };
      if (!title) return;
      const { error } = await neon
        .from("chat_sessions")
        .update({ title: await encryptSessionText(chatUserId, title) })
        .eq("id", sessionId);
      if (error) return;
      setRecentChats((previous) => previous.map((chat) => chat.id === sessionId ? { ...chat, title } : chat));
    } catch (error) {
      console.warn("Could not refresh conversation title:", error);
    }
  };

  const handleLoadChat = async (chatId: string, userId = chatUserId) => {
    // Keep the desktop history sidebar open while switching conversations;
    // close only the mobile slide-over so the selected chat is immediately visible.
    if (typeof window !== "undefined" && window.matchMedia("(max-width: 1023px)").matches) {
      closeHistory();
    }
    setCurrentSessionId(chatId);
    setContextSummary("");
    setSummaryMessageCount(0);
    
    try {
      const { data: sessionContext, error: sessionContextError } = await neon
        .from("chat_sessions")
        .select("context_summary, summary_message_count")
        .eq("id", chatId)
        .single();

      // The app can still display older chats if the migration has not been
      // run yet; summary persistence will become available after migration.
      if (sessionContextError) {
        console.warn("Chat context summary is unavailable:", sessionContextError.message);
      } else {
        if (sessionContext?.context_summary) {
          try {
            setContextSummary(await decryptSessionText(userId!, sessionContext.context_summary));
          } catch (error) {
            console.warn("Could not decrypt chat context summary:", error);
            setContextSummary("");
          }
        } else {
          setContextSummary("");
        }
        setSummaryMessageCount(Number(sessionContext?.summary_message_count || 0));
      }

      const { data: dbMsgs, error } = await neon
        .from("chat_messages")
        .select("*")
        .eq("session_id", chatId)
        .order("created_at", { ascending: true });

      if (error) throw error;

      if (dbMsgs) {
        const formatted: Message[] = [];
        for (const m of dbMsgs) {
          try {
            const dateObj = new Date(m.created_at);
            const timeStr = dateObj.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kuala_Lumpur" });
            const payload = await decryptChatPayload<{
              text: string;
              options?: string[];
              replyToText?: string;
              replyToSender?: "bot" | "user";
            }>(userId!, m.text);
            formatted.push({
              id: m.id,
              sender: m.sender as "bot" | "user",
              text: payload.text,
              timestamp: timeStr,
              options: payload.options,
              replyToText: payload.replyToText,
              replyToSender: payload.replyToSender
            });
          } catch (error) {
            console.warn("Could not decrypt one chat message; skipping that message only:", error);
          }
        }
        setMessages(formatted);
      }
    } catch (err) {
      console.error("Failed to load chat messages:", err);
    }
  };

  // Auto-scroll to bottom of messages
  useEffect(() => {
    const messagePane = messagesScrollRef.current;
    messagePane?.scrollTo({ top: messagePane.scrollHeight, behavior: "smooth" });
  }, [messages, isTyping]);

  const getFormattedTime = () => {
    return new Date().toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Kuala_Lumpur"
    });
  };

  // Simulates AI responses based on message flow with a realistic typewriter effect
  // Fetches AI response from local API endpoint with a realistic typewriter effect
  const simulateBotResponse = async (userText: string, currentMessages: Message[], sessionId: string) => {
    setIsTyping(true);
    const requestController = new AbortController();
    activeRequestRef.current = requestController;
    if (stopRequestedRef.current) {
      requestController.abort();
      stopRequestedRef.current = false;
    }
    let botMsgId: string | null = null;

    try {
      const contextLimits = CONTEXT_PROFILES[contextProfile];
      const compactBoundary = Math.max(0, currentMessages.length - contextLimits.recentMessages);
      const unsummarisedStart = Math.min(summaryMessageCount, currentMessages.length);
      const canCompact =
        currentMessages.length - summaryMessageCount > contextLimits.compactAt &&
        compactBoundary > unsummarisedStart;
      // The API validates a maximum 50-message summary batch. When a user
      // switches from Deep to Quick in an old chat, process it in batches so
      // no messages disappear from context between requests.
      const messagesToSummarize = canCompact
        ? currentMessages.slice(unsummarisedStart, compactBoundary).slice(0, MAX_MESSAGES_PER_SUMMARY)
        : [];
      const contextStart = messagesToSummarize.length > 0
        ? unsummarisedStart + messagesToSummarize.length
        : Math.max(0, Math.min(summaryMessageCount, currentMessages.length - contextLimits.recentMessages));
      const contextMessages = currentMessages.slice(contextStart);

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: contextMessages,
          contextSummary,
          summaryMessageCount,
          messagesToSummarize,
          contextProfile,
          sessionId,
        }),
        signal: requestController.signal,
      });

      if (!res.ok) {
        const errorBody = await res.text();
        throw new Error(errorBody || "Failed to fetch AI response");
      }

      if (!res.body) {
        throw new Error("AI response stream unavailable");
      }

      const newBotMsgId = crypto.randomUUID();
      botMsgId = newBotMsgId;
      setMessages((prev) => [
        ...prev,
        {
          id: newBotMsgId,
          sender: "bot",
          text: "",
          timestamp: getFormattedTime()
        }
      ]);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let replyText = "";
      let summaryUpdate: { contextSummary: string; summaryMessageCount: number } | null = null;

      const processLine = (line: string) => {
        if (!line.trim()) return;
        const event = JSON.parse(line);
        if (event.type === "meta" && event.didSummarize && typeof event.contextSummary === "string") {
          summaryUpdate = {
            contextSummary: event.contextSummary,
            summaryMessageCount: Number(event.summaryMessageCount),
          };
        }
        if (event.type === "meta" && event.memorySaved === true) {
          setMessages((prev) => prev.map((message) =>
          message.id === botMsgId ? { ...message, memorySaved: true } : message
          ));
        }
        if (event.type === "delta" && typeof event.text === "string") {
          replyText += event.text;
          setIsTyping(false);
          setMessages((prev) => prev.map((message) =>
            message.id === botMsgId ? { ...message, text: replyText } : message
          ));
        }
        if (event.type === "error") throw new Error(event.error || "AI stream failed");
      };

      while (true) {
        const { done, value } = await reader.read();
        buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        lines.forEach(processLine);
        if (done) break;
      }
      if (buffer.trim()) processLine(buffer);

      if (!replyText) {
        replyText = "I am here with you. Could you tell me a little more?";
        setMessages((prev) => prev.map((message) =>
          message.id === botMsgId ? { ...message, text: replyText } : message
        ));
      }

      if (summaryUpdate) {
        const nextSummary = summaryUpdate as { contextSummary: string; summaryMessageCount: number };
        setContextSummary(nextSummary.contextSummary);
        setSummaryMessageCount(nextSummary.summaryMessageCount);
        const { error: summaryDbError } = await neon
          .from("chat_sessions")
          .update({
            context_summary: await encryptSessionText(chatUserId!, nextSummary.contextSummary),
            summary_message_count: nextSummary.summaryMessageCount,
          })
          .eq("id", sessionId);
        if (summaryDbError) console.warn("Could not persist chat context summary:", summaryDbError.message);
      }

      const { data: savedBotMessage, error: botDbErr } = await neon
        .from("chat_messages")
        .insert({
          session_id: sessionId,
          sender: "bot",
          text: await encryptChatPayload(chatUserId!, { text: replyText }),
        })
        .select("id")
        .single();
      if (botDbErr) console.error("Error saving bot message:", botDbErr);
      if (savedBotMessage?.id) {
        setMessages((prev) => prev.map((message) =>
          message.id === botMsgId ? { ...message, id: savedBotMessage.id } : message
        ));
      }

      void refreshConversationTitle(sessionId, [...currentMessages, { id: botMsgId, sender: "bot", text: replyText, timestamp: getFormattedTime() }]);

      // Reload sidebar list to show updated preview
      const { data: { session } } = await neon.auth.getSession();
      if (session) {
        loadRecentChats(session.user.id);
      }

      setIsTyping(false);
    } catch (err) {
      if (requestController.signal.aborted) {
        if (botMsgId) setMessages((prev) => prev.filter((message) => message.id !== botMsgId));
        setIsTyping(false);
        setInputValue(userText);
        setStoppedNotice("Message stopped. You can edit it and send again.");
        return;
      }
      console.error(err);
      setIsTyping(false);
      
      const replyText = "I'm having a bit of trouble connecting right now, but I am still here. Take a gentle breath.";
      const fallbackMessage = {
        id: botMsgId ?? crypto.randomUUID(),
        sender: "bot" as const,
        text: replyText,
        timestamp: getFormattedTime(),
      };

      setMessages((prev) => upsertBotFallback(prev, botMsgId, fallbackMessage));

      // Save fallback to DB
      await neon
        .from("chat_messages")
        .insert({
          session_id: sessionId,
          sender: "bot",
          text: await encryptChatPayload(chatUserId!, { text: replyText })
        });
    } finally {
      if (activeRequestRef.current === requestController) activeRequestRef.current = null;
    }
  };

  const submitFeedback = async (messageId: string, rating: 1 | -1) => {
    const { data: { session } } = await neon.auth.getSession();
    if (!session) return;
    const { error } = await neon.from("chat_feedback").upsert(
      { user_id: session.user.id, message_id: messageId, rating, updated_at: new Date().toISOString() },
      { onConflict: "user_id,message_id" }
    );
    if (error) {
      console.error("Could not save chat feedback:", error);
      return;
    }
    setMessages((prev) => prev.map((message) =>
      message.id === messageId ? { ...message, feedback: rating } : message
    ));
  };

  async function handleInitialEntry(uid: string) {
    const params = new URLSearchParams(window.location.search);
    const entryId = params.get("entryId");
    const moodParam = params.get("mood");
    const descParam = params.get("desc");

    if (!entryId && !moodParam) return;

    // Clear parameters from the URL immediately so it doesn't run again on refresh
    window.history.replaceState({}, document.title, window.location.pathname);

    try {
      let mood = moodParam || "";
      let description = descParam || "";

      if (entryId) {
        const { data: entry, error: entryErr } = await neon
          .from("journal_entries")
          .select("*")
          .eq("id", entryId)
          .single();

        if (entryErr || !entry) {
          console.error("Error fetching initial journal entry:", entryErr);
          return;
        }
        mood = entry.mood;
        description = entry.excerpt;
      }

      // Create a new chat session
      const title = `Reflection: Feeling ${mood}`;
      const { data: newSession, error: sErr } = await neon
        .from("chat_sessions")
        .insert({
          user_id: uid,
          title: await encryptSessionText(uid, title),
        })
        .select()
        .single();

      if (sErr || !newSession) {
        console.error("Failed to create chat session:", sErr);
        return;
      }

      const sessionId = newSession.id;
      setCurrentSessionId(sessionId);
      setContextSummary("");
      setSummaryMessageCount(0);

      // Format user message based on the mood/description
      const userText = description && description !== "No additional notes for this entry."
        ? `I logged my mood as "${mood}". Here is what's on my mind:\n\n${description}`
        : `I logged my mood as "${mood}" today.`;

      const userMsg: Message = {
        id: crypto.randomUUID(),
        sender: "user",
        text: userText,
        timestamp: getFormattedTime()
      };

      setMessages([userMsg]);

      // Save user message to database
      const { error: msgErr } = await neon
        .from("chat_messages")
        .insert({
          session_id: sessionId,
          sender: "user",
          text: await encryptChatPayload(uid, { text: userText }),
        });

      if (msgErr) console.error("Error saving user message:", msgErr);

      // Reload recent chats list to show the new session
      loadRecentChats(uid);

      // Query companion response
      simulateBotResponse(userText, [userMsg], sessionId);
    } catch (err) {
      console.error("Error handling initial entry:", err);
    }
  }

  // Auth guard — redirect to login if no session.
  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await neon.auth.getSession();
      if (!session) {
        const returnPath = `${window.location.pathname}${window.location.search}`;
        router.replace(`/login?redirectTo=${encodeURIComponent(returnPath)}`);
        return;
      }
      setChatUserId(session.user.id);
      try {
        const savedPins = JSON.parse(window.localStorage.getItem(`jomluah:pinned-chats:${session.user.id}`) || "[]");
        if (Array.isArray(savedPins)) setPinnedChatIds(savedPins.filter((id): id is string => typeof id === "string"));
      } catch {
        // Ignore malformed local pin state and start with the server's recent chats.
      }
      try {
        await ensureDeviceChatEncryptionKey(session.user.id);
      } catch (error) {
        console.error("Could not prepare the private chat key:", error);
        const returnPath = `${window.location.pathname}${window.location.search}`;
        router.replace(`/login?reason=private-history&redirectTo=${encodeURIComponent(returnPath)}`);
        return;
      }
      const initialEntryParams = new URLSearchParams(window.location.search);
      const hasInitialEntry = Boolean(initialEntryParams.get("entryId") || initialEntryParams.get("mood"));
      const recentChatsPromise = loadRecentChats(session.user.id);
      void loadContextProfile();
      if (hasInitialEntry) {
        await handleInitialEntry(session.user.id);
      } else {
        const mostRecentChatId = await loadMostRecentChatId(session.user.id);
        if (mostRecentChatId) await handleLoadChat(mostRecentChatId, session.user.id);
      }
      setIsAuthReady(true);
      void recentChatsPromise;
    };
    checkAuth();
    // Auth bootstrap intentionally follows router lifecycle only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend ?? inputValue).trim();
    if (!text || isTyping) return;
    setStoppedNotice("");
    const userMsg: Message = {
      id: crypto.randomUUID(),
      sender: "user",
      text,
      timestamp: getFormattedTime(),
      replyToText: replyingTo ? replyingTo.text : undefined,
      replyToSender: replyingTo ? replyingTo.sender : undefined,
    };
    const updatedMessages = [...messages, userMsg];

    // Optimistic UI: show the sent bubble and clear the composer before any
    // authentication, session creation, or database round trips begin.
    setMessages(updatedMessages);
    if (!textToSend) setInputValue("");
    setReplyingTo(null);

    setThinkingPhraseIndex((current) => {
      let next = Math.floor(Math.random() * THINKING_PHRASES.length);
      if (next === current) next = (next + 1) % THINKING_PHRASES.length;
      return next;
    });
    setIsTyping(false);

    try {
      await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
      setIsTyping(true);

      const { data: { session } } = await neon.auth.getSession();
      if (!session) throw new Error("No active session");
      const uid = session.user.id;

      let sessionId = currentSessionId;

      // 1. Create session if it doesn't exist
      if (!sessionId) {
        const words = text.split(" ");
        const title = words.slice(0, 4).join(" ") + (words.length > 4 ? "..." : "");

        const { data: newSession, error: sErr } = await neon
          .from("chat_sessions")
          .insert({
            user_id: uid,
            title: await encryptSessionText(uid, title),
          })
          .select()
          .single();

        if (sErr || !newSession) {
          throw sErr || new Error("Failed to create chat session");
        }

        sessionId = newSession.id;
        setCurrentSessionId(sessionId);
        setContextSummary("");
        setSummaryMessageCount(0);
      }

      // Save the already-rendered user message to the database.
      const { error: msgErr } = await neon
        .from("chat_messages")
        .insert({
          session_id: sessionId,
          sender: "user",
          text: await encryptChatPayload(uid, {
            text,
            replyToText: userMsg.replyToText,
            replyToSender: userMsg.replyToSender,
          }),
        });

      if (msgErr) console.error("Error saving user message:", msgErr);

      // Reload sidebar list
      loadRecentChats(uid);
      
      // 3. Query companion response
      if (sessionId) {
        simulateBotResponse(text, updatedMessages, sessionId);
      }
    } catch (err) {
      console.error("Error sending message:", err);
      setMessages((previous) => previous.filter((message) => message.id !== userMsg.id));
      setInputValue(text);
      setIsTyping(false);
    }
  };

  const handleStopMessage = () => {
    if (activeRequestRef.current) {
      activeRequestRef.current.abort();
    } else {
      stopRequestedRef.current = true;
      setIsTyping(false);
      setStoppedNotice("Message stopped. You can edit it and send again.");
    }
  };

  const handleOptionClick = (option: string) => {
    handleSendMessage(option);
  };

  const startNewChat = () => {
    setMessages([]);
    setCurrentSessionId(null);
    setContextSummary("");
    setSummaryMessageCount(0);
    if (typeof window !== "undefined" && window.matchMedia("(max-width: 1023px)").matches) {
      closeHistory();
    }
  };

  const handleChatLogout = async () => {
    document.cookie = "jl_ob=; path=/; max-age=0; SameSite=Lax";
    clearChatEncryptionKeys();
    try {
      await neon.auth.signOut();
    } finally {
      router.replace("/login");
    }
  };

  const conversationHistoryContent = (
    <>
      <button
        onClick={startNewChat}
        className="w-full flex items-center justify-center gap-2 py-3 px-4 mb-4 rounded-2xl bg-[#6366F1]/90 hover:bg-[#4F46E5] text-white font-bold text-sm shadow-lg shadow-[#6366F1]/20 transition-all duration-300 hover:scale-[1.02] active:scale-[0.98]"
      >
        <Plus size={16} weight="bold" />
        New check-in
      </button>

      <details className={`mb-4 rounded-2xl border p-3 ${isDarkMode ? "border-white/10 bg-white/5" : "border-indigo-100 bg-indigo-50/60"}`}>
        <summary className={`cursor-pointer list-none text-xs font-extrabold ${theme.textHeading}`}>
          <span className="flex items-center justify-between gap-3">
            Conversation memory
            <span className={`text-[10px] font-semibold ${isDarkMode ? "text-stone-400" : "text-neutral-500"}`}>Settings</span>
          </span>
        </summary>
        <div className="pt-3">
          <select
            aria-label="Conversation memory setting"
            value={contextProfile}
            onChange={(event) => {
              if (isContextProfile(event.target.value)) saveContextProfile(event.target.value);
            }}
            disabled={isContextProfileSaving}
            className={`w-full rounded-xl border px-3 py-2 text-xs font-bold outline-none transition focus:ring-2 focus:ring-indigo-400 disabled:opacity-60 ${isDarkMode ? "border-white/10 bg-stone-900 text-stone-100" : "border-indigo-100 bg-white text-neutral-700"}`}
          >
            {(Object.keys(CONTEXT_PROFILES) as ContextProfile[]).map((profile) => (
              <option key={profile} value={profile}>{CONTEXT_PROFILES[profile].label}</option>
            ))}
          </select>
          <p className={`mt-2 text-[10px] leading-relaxed ${isDarkMode ? "text-stone-400" : "text-neutral-500"}`}>
            {isContextProfileSaving ? "Saving your choice…" : "Older turns stay in a compact private summary."}
          </p>
        </div>
      </details>

      <div className="flex items-baseline justify-between gap-3 mb-3 px-1">
        <div>
          <h2 className={`text-sm font-extrabold ${theme.textHeading}`}>Recent conversations</h2>
          <p className={`mt-0.5 text-[10px] ${isDarkMode ? "text-stone-400" : "text-neutral-500"}`}>
            {recentChats.length > 10 ? "Showing 10 at a time · scroll for older chats" : `${recentChats.length} ${recentChats.length === 1 ? "conversation" : "conversations"}`}
          </p>
        </div>
        <span className={`inline-flex min-w-7 h-7 items-center justify-center rounded-full text-xs font-extrabold ${isDarkMode ? "bg-indigo-400/15 text-indigo-200" : "bg-indigo-100 text-indigo-600"}`} aria-label={`${recentChats.length} conversations`}>
          {recentChats.length}
        </span>
      </div>

      {pinnedChatIds.length > 0 && <p className={`mb-2 px-1 text-[10px] font-bold uppercase tracking-[0.14em] ${isDarkMode ? "text-indigo-200" : "text-indigo-500"}`}>Pinned chats</p>}
      <div className="max-h-[min(640px,calc(100dvh-290px))] overflow-y-auto space-y-2 pr-1 overscroll-contain scrollbar-thin" aria-label="Conversation history">
        {chatHistoryError ? (
          <p role="alert" className={`rounded-2xl border p-4 text-center text-xs leading-relaxed ${isDarkMode ? "border-rose-400/30 bg-rose-400/10 text-rose-200" : "border-rose-200 bg-rose-50 text-rose-700"}`}>
            {chatHistoryError}
          </p>
        ) : recentChats.length === 0 ? (
          <p className={`rounded-2xl border border-dashed p-4 text-center text-xs leading-relaxed ${isDarkMode ? "border-white/10 text-stone-400" : "border-indigo-100 text-neutral-500"}`}>
            Your check-ins will appear here.
          </p>
        ) : recentChats.map((chat, index) => (
          <div key={chat.id} className={`w-full relative group ${pinningChatId === chat.id ? "animate-pin-conversation" : "animate-slide-in-item"}`} style={{ animationDelay: `${Math.min(index, 9) * 45}ms` }}>
            {editingChatId === chat.id ? (
              <div className={`min-h-15 p-3 rounded-2xl border flex items-center gap-2 ${isDarkMode ? "border-indigo-400/50 bg-indigo-500/10" : "border-indigo-300 bg-indigo-50"}`}>
                <input
                  autoFocus
                  value={editingChatTitle}
                  onChange={(event) => setEditingChatTitle(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") void saveRenameChat(chat.id);
                    if (event.key === "Escape") cancelRenameChat();
                  }}
                  maxLength={80}
                  aria-label="Conversation title"
                  className={`min-w-0 flex-1 rounded-lg border px-2 py-1 text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-400 ${isDarkMode ? "border-white/10 bg-stone-900 text-white" : "border-indigo-100 bg-white text-neutral-800"}`}
                />
                <button onClick={() => void saveRenameChat(chat.id)} aria-label="Save conversation title" className="rounded-full p-1.5 text-emerald-600 hover:bg-emerald-500/10"><Check size={16} weight="bold" /></button>
                <button onClick={cancelRenameChat} aria-label="Cancel renaming conversation" className="rounded-full p-1.5 text-neutral-500 hover:bg-black/5"><XCircle size={16} weight="bold" /></button>
              </div>
            ) : <button
              onClick={() => handleChatRowClick(chat)}
              onPointerDown={() => startChatLongPress(chat)}
              onPointerUp={clearChatLongPress}
              onPointerCancel={clearChatLongPress}
              onContextMenu={(event) => event.preventDefault()}
              aria-current={currentSessionId === chat.id ? "page" : undefined}
              className={`w-full min-h-15 text-left p-3 pr-10 rounded-2xl border transition duration-300 flex flex-col gap-1 shadow-sm ${
                currentSessionId === chat.id
                  ? "border-indigo-400/50 bg-indigo-500/10"
                  : "border-white/10 dark:border-white/5 bg-white/20 dark:bg-white/5 hover:bg-white/40 dark:hover:bg-white/10 hover:translate-x-0.5"
              }`}
            >
              <div className="flex items-center justify-between w-full gap-2">
                <span className={`min-w-0 flex-1 line-clamp-2 text-sm font-extrabold leading-5 ${theme.textHeading}`}>{chat.title}</span>
                <button type="button" onClick={(event) => { event.stopPropagation(); togglePinChat(chat.id); }} aria-label={`${pinnedChatIds.includes(chat.id) ? "Unpin" : "Pin"} ${chat.title}`} className={`shrink-0 rounded-full p-1 transition-colors ${pinnedChatIds.includes(chat.id) ? "text-indigo-500 bg-indigo-500/10" : "text-neutral-300 hover:text-indigo-500 hover:bg-indigo-500/10"}`} title={pinnedChatIds.includes(chat.id) ? "Unpin chat" : "Pin chat"}>
                  <PushPin size={13} weight={pinnedChatIds.includes(chat.id) ? "fill" : "regular"} />
                </button>
                <span className="text-[10px] uppercase font-bold text-neutral-400 dark:text-neutral-500 shrink-0">{chat.date}</span>
              </div>
              <span className="text-xs text-neutral-500 dark:text-stone-400 line-clamp-1 truncate block max-w-full">{chat.preview}</span>
            </button>}
            {editingChatId !== chat.id && <button
              onClick={(event) => {
                event.stopPropagation();
                startRenameChat(chat);
              }}
              className="absolute right-10 top-1/2 -translate-y-1/2 p-2 rounded-full bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-500 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity duration-200"
              title="Rename conversation"
              aria-label={`Rename ${chat.title}`}
            >
              <PencilSimple size={14} weight="bold" />
            </button>}
            <button
              onClick={async (event) => {
                event.stopPropagation();
                if (window.confirm(`Delete chat "${chat.title}"?`)) await handleDeleteChat(chat.id);
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity duration-200"
              title="Delete chat session"
              aria-label={`Delete ${chat.title}`}
            >
              <Trash size={14} weight="bold" />
            </button>
          </div>
        ))}
      </div>
    </>
  );

  const promptDockHistory = (
    <>
      <div className="relative flex items-center justify-between">
        {isConversationSearchOpen ? (
          <div className="flex w-full items-center gap-2 rounded-xl border border-[#e7e5ef] bg-[#fbfbfd] px-3 py-2">
            <MagnifyingGlass size={18} weight="bold" className="text-[#635bdf]" aria-hidden="true" />
            <input
              autoFocus
              value={conversationSearch}
              onChange={(event) => setConversationSearch(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Escape") { setConversationSearch(""); setIsConversationSearchOpen(false); } }}
              placeholder="Search conversations"
              aria-label="Search conversations"
              className="min-w-0 flex-1 bg-transparent text-xs text-[#1d2030] outline-none placeholder:text-[#aaa8b3]"
            />
            <button type="button" onClick={() => { setConversationSearch(""); setIsConversationSearchOpen(false); }} aria-label="Close conversation search" className="text-[#9998a5] hover:text-[#635bdf]"><X size={15} weight="bold" /></button>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-[#efeeff] text-[#5b54d4]" aria-hidden="true">
                <Sparkle size={18} weight="fill" />
              </span>
              <p className="text-lg font-semibold tracking-tight" style={{ color: "#1d2030" }}>JomLuah</p>
            </div>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => setIsConversationSearchOpen(true)} aria-label="Search conversations" title="Search conversations" className="rounded-lg p-1.5 text-[#777887] transition hover:bg-[#f7f6ff] hover:text-[#635bdf]"><MagnifyingGlass size={27} weight="bold" /></button>
              <button type="button" onClick={toggleConversationSidebar} aria-label="Collapse conversation sidebar" title="Collapse conversation sidebar" className="hidden rounded-lg p-1.5 text-[#777887] transition hover:bg-[#f7f6ff] hover:text-[#635bdf] lg:inline-flex"><CaretLeft size={22} weight="bold" /></button>
            </div>
          </>
        )}
        {isConversationSearchOpen && conversationSearch.trim() && (
          <div className="absolute left-0 right-0 top-full z-30 mt-2 max-h-72 overflow-y-auto rounded-2xl border border-[#e7e5ef] bg-white p-2 shadow-[0_16px_36px_rgba(39,41,54,0.14)]">
            {recentChats.filter((chat) => `${chat.title} ${chat.preview} ${chat.searchText}`.toLowerCase().includes(conversationSearch.trim().toLowerCase())).length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-[#9998a5]">No matching conversations</p>
            ) : recentChats.filter((chat) => `${chat.title} ${chat.preview} ${chat.searchText}`.toLowerCase().includes(conversationSearch.trim().toLowerCase())).map((chat) => (
              <button key={chat.id} type="button" onClick={() => { handleLoadChat(chat.id); setConversationSearch(""); setIsConversationSearchOpen(false); }} className="w-full rounded-xl px-3 py-2.5 text-left transition hover:bg-[#f7f6ff]">
                <span className="block truncate text-xs font-semibold text-[#1d2030]">{chat.title}</span>
                <span className="mt-1 block truncate text-[11px] text-[#9998a5]">{chat.preview}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={startNewChat}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-sm font-medium text-white transition-colors hover:bg-[#25283b]"
        style={{ background: "#111322" }}
      >
        <Plus size={18} /> New chat
      </button>
      <button type="button" onClick={() => setIsPersonalizationOpen(true)} className="mt-3 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium text-[#777887] transition-colors hover:bg-[#f7f6ff] hover:text-[#635bdf]">
        <BookOpen size={21} weight="duotone" />
        User personalisation
      </button>
      <p className="mt-9 text-sm font-bold tracking-tight text-[#635bdf]">Pinned</p>
      <div className="mt-3 space-y-1.5">
        {recentChats.filter((chat) => pinnedChatIds.includes(chat.id)).map((chat) => (
          <div key={chat.id} className={`group flex w-full items-center justify-between rounded-md px-2 py-2.5 text-left ${currentSessionId === chat.id ? "bg-[#efeeff]" : "hover:bg-[#f7f6ff]"}`}>
            {editingChatId === chat.id ? (
              <input autoFocus value={editingChatTitle} onChange={(event) => setEditingChatTitle(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void saveRenameChat(chat.id); if (event.key === "Escape") cancelRenameChat(); }} className="min-w-0 flex-1 bg-transparent text-xs outline-none" aria-label="Conversation title" />
            ) : (
              <button type="button" onClick={() => handleChatRowClick(chat)} onPointerDown={() => startChatLongPress(chat)} onPointerUp={clearChatLongPress} onPointerCancel={clearChatLongPress} onContextMenu={(event) => event.preventDefault()} className={`min-w-0 flex-1 touch-pan-y select-none line-clamp-2 text-left text-sm leading-5 ${currentSessionId === chat.id ? "text-[#635bdf]" : "text-[#777887]"}`}>{chat.title}</button>
            )}
            <div className="ml-2 flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
              {editingChatId === chat.id ? (
                <>
                  <button type="button" onClick={() => void saveRenameChat(chat.id)} aria-label="Save name" className="rounded p-1 text-[#635bdf] hover:bg-[#efeeff]"><Check size={13} weight="bold" /></button>
                  <button type="button" onClick={cancelRenameChat} aria-label="Cancel rename" className="rounded p-1 text-[#9998a5] hover:bg-[#f0eff4]"><XCircle size={13} /></button>
                </>
              ) : (
                <>
                  <button type="button" onClick={() => togglePinChat(chat.id)} aria-label={`Unpin ${chat.title}`} title="Unpin conversation" className="rounded p-1 text-[#635bdf] hover:bg-[#efeeff]"><PushPin size={13} weight="fill" /></button>
                  <button type="button" onClick={() => startRenameChat(chat)} aria-label={`Rename ${chat.title}`} title="Rename conversation" className="rounded p-1 text-[#9998a5] hover:bg-[#efeeff] hover:text-[#635bdf]"><PencilSimple size={13} /></button>
                  <button type="button" onClick={async () => { if (window.confirm(`Delete chat \"${chat.title}\"?`)) await handleDeleteChat(chat.id); }} aria-label={`Delete ${chat.title}`} title="Delete conversation" className="rounded p-1 text-[#9998a5] hover:bg-[#fff0f0] hover:text-rose-500"><Trash size={13} /></button>
                </>
              )}
            </div>
          </div>
        ))}
        {recentChats.filter((chat) => pinnedChatIds.includes(chat.id)).length === 0 && <p className="px-2 py-2 text-[10px] text-[#aaa8b3]">Pinned conversations appear here</p>}
      </div>
      <p className="mt-9 text-sm font-bold tracking-tight text-[#4f5060]">Recents</p>
      <div className="mt-3 space-y-1.5">
        {recentChats.filter((chat) => !pinnedChatIds.includes(chat.id)).slice(0, 6).map((chat) => (
          <div key={chat.id} className={`group flex w-full items-center justify-between rounded-md px-2 py-2 text-left ${currentSessionId === chat.id ? "bg-[#efeeff]" : "hover:bg-[#f7f6ff]"}`}>
            {editingChatId === chat.id ? (
              <input autoFocus value={editingChatTitle} onChange={(event) => setEditingChatTitle(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void saveRenameChat(chat.id); if (event.key === "Escape") cancelRenameChat(); }} className="min-w-0 flex-1 bg-transparent text-xs outline-none" aria-label="Conversation title" />
            ) : (
              <button type="button" onClick={() => handleChatRowClick(chat)} onPointerDown={() => startChatLongPress(chat)} onPointerUp={clearChatLongPress} onPointerCancel={clearChatLongPress} onContextMenu={(event) => event.preventDefault()} className={`min-w-0 flex-1 touch-pan-y select-none line-clamp-2 text-left text-sm leading-5 ${currentSessionId === chat.id ? "text-[#635bdf]" : "text-[#777887]"}`}>{chat.title}</button>
            )}
            <div className="ml-2 flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
              {editingChatId === chat.id ? (
                <>
                  <button type="button" onClick={() => void saveRenameChat(chat.id)} aria-label="Save name" className="rounded p-1 text-[#635bdf] hover:bg-[#efeeff]"><Check size={13} weight="bold" /></button>
                  <button type="button" onClick={cancelRenameChat} aria-label="Cancel rename" className="rounded p-1 text-[#9998a5] hover:bg-[#f0eff4]"><XCircle size={13} /></button>
                </>
              ) : (
                <>
                  <button type="button" onClick={() => togglePinChat(chat.id)} aria-label={`Pin ${chat.title}`} title="Pin conversation" className="rounded p-1 text-[#9998a5] hover:bg-[#efeeff] hover:text-[#635bdf]"><PushPin size={13} weight="regular" /></button>
                  <button type="button" onClick={() => startRenameChat(chat)} aria-label={`Rename ${chat.title}`} title="Rename conversation" className="rounded p-1 text-[#9998a5] hover:bg-[#efeeff] hover:text-[#635bdf]"><PencilSimple size={13} /></button>
                  <button type="button" onClick={async () => { if (window.confirm(`Delete chat \"${chat.title}\"?`)) await handleDeleteChat(chat.id); }} aria-label={`Delete ${chat.title}`} title="Delete conversation" className="rounded p-1 text-[#9998a5] hover:bg-[#fff0f0] hover:text-rose-500"><Trash size={13} /></button>
                </>
              )}
            </div>
          </div>
        ))}
        {chatHistoryError ? (
          <p role="alert" className="px-2 py-2 text-[10px] leading-relaxed text-rose-500">{chatHistoryError}</p>
        ) : recentChats.length === 0 && <p className="px-2 py-2 text-[10px] text-[#aaa8b3]">Your recent check-ins will appear here</p>}
      </div>
    </>
  );
  void conversationHistoryContent;

  if (!isAuthReady) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#f5f6ff] px-5 py-10 text-slate-600">
        <section role="status" aria-live="polite" className="flex flex-col items-center gap-5 text-sm">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-[#635bdf] [animation-delay:-0.24s]" />
            <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-[#8178e8] [animation-delay:-0.12s]" />
            <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-[#aaa4f3]" />
          </div>
          <span>Checking your secure session…</span>
        </section>
      </main>
    );
  }

  return (
    <div className="h-dvh overflow-clip bg-[#fbfbfd] font-sans antialiased">
      <div className={`chat-shell-grid grid h-full min-h-0 overflow-hidden bg-[#f6f7fb] ${isConversationSidebarCollapsed ? "is-collapsed" : ""}`}>
      <AppSidebar isDarkMode={isDarkMode} isSidebarOpen={false} onCloseSidebar={() => {}} theme={theme} hideHomeLogo />

      <aside className={`hidden min-h-0 border-r bg-white transition-[opacity,padding] duration-200 ease-out lg:block ${isConversationSidebarCollapsed ? "pointer-events-none overflow-hidden p-0 opacity-0" : "overflow-y-auto p-6 opacity-100"}`} style={{ borderColor: "#e8e7ee" }} aria-label="Conversation history">
        {promptDockHistory}
      </aside>

      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden bg-[#fbfbfd] transition-colors duration-500">
        <div className="relative z-10 flex-1 h-full min-h-0 overflow-clip flex">
        <section className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Chat Area Viewport */}
        <main className="relative z-10 mx-auto flex min-h-0 w-full flex-1 flex-col overflow-hidden">
          <header className="pointer-events-auto absolute inset-x-0 top-0 z-30 flex items-center justify-between px-5 pt-4 lg:hidden">
            <button
              type="button"
              onClick={openHistory}
              aria-label="Open conversation history"
              title="Open conversation history"
              className="grid h-10 w-10 place-items-center rounded-full border border-[#e4e2e9] bg-white/90 text-[#777887] shadow-sm backdrop-blur transition-colors hover:bg-white hover:text-[#635bdf]"
            >
              <SidebarSimple size={19} weight="duotone" />
            </button>
          </header>
          {isConversationSidebarCollapsed && <button type="button" onClick={toggleConversationSidebar} aria-label="Expand conversation sidebar" title="Expand conversation sidebar" className="absolute left-4 top-4 z-30 hidden animate-fade-in-up rounded-full border border-[#e7e5ef] bg-white p-2 text-[#777887] shadow-sm transition hover:bg-[#f7f6ff] hover:text-[#635bdf] lg:inline-flex"><CaretRight size={18} weight="bold" /></button>}
          {messages.length > 0 && conversationTopics.length > 1 && (
            <aside className="pointer-events-auto absolute right-2 top-1/2 z-50 hidden -translate-y-1/2 flex-col items-end opacity-50 transition-opacity duration-200 hover:opacity-100 xl:flex" aria-label="Conversation topics">
              <div className="flex max-h-[44vh] flex-col items-end gap-2 overflow-y-auto px-1 py-2 scrollbar-none">
                {conversationTopics.map((topic) => (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => scrollToTopic(topic.id)}
                    onPointerEnter={(event) => {
                      const rect = event.currentTarget.getBoundingClientRect();
                      setHoveredTopic({
                        id: topic.id,
                        label: topic.label,
                        top: rect.top + rect.height / 2,
                        right: window.innerWidth - rect.left + 8,
                      });
                    }}
                    onPointerLeave={() => setHoveredTopic(null)}
                    onFocus={(event) => {
                      const rect = event.currentTarget.getBoundingClientRect();
                      setHoveredTopic({
                        id: topic.id,
                        label: topic.label,
                        top: rect.top + rect.height / 2,
                        right: window.innerWidth - rect.left + 8,
                      });
                    }}
                    onBlur={() => setHoveredTopic(null)}
                    aria-label={`Go to topic ${topic.number}: ${topic.label}`}
                    className="group relative flex items-center rounded-full px-1.5 py-1 transition"
                  >
                    <span className={`block h-1 rounded-full transition-all duration-200 ${activeTopicId === topic.id ? "w-6 bg-[#635bdf]" : "w-3 bg-[#b8b7c2] group-hover:w-5 group-hover:bg-[#817be0]"}`} />
                  </button>
                ))}
              </div>
            </aside>
          )}
          {hoveredTopic && typeof document !== "undefined" && createPortal(
            <span role="tooltip" className="pointer-events-none fixed z-[100] -translate-y-1/2 whitespace-nowrap rounded-lg bg-white/95 px-3 py-2 text-xs leading-5 text-[#555664] shadow-[0_8px_24px_rgba(39,41,54,0.14)] ring-1 ring-[#e5e4eb]/80 backdrop-blur-sm" style={{ top: hoveredTopic.top, right: hoveredTopic.right }}>
              {hoveredTopic.label}
            </span>,
            document.body,
          )}
          
          {messages.length === 0 ? (
            /* --- LANDING PROMPT VIEW --- */
            <div className="flex min-h-0 flex-1 flex-col items-center justify-start px-5 pt-24 text-center sm:px-6 sm:pt-28">
              <InteractiveLiquidOrb size={84} />
              <p className="mt-6 text-sm text-[#777581]">Hi, there</p>
              <h1 className="mt-3 max-w-[330px] text-[30px] font-semibold leading-[1.12] tracking-[-0.04em] sm:max-w-none sm:text-[46px] sm:tracking-[-0.06em]" style={{ color: "#1d2030" }}>
                Tell Proxima what you need,<br /><span style={{ color: "#635bdf" }}>and we’ll handle the rest.</span>
              </h1>
              <div className="mt-10 grid w-full max-w-[760px] gap-4 md:grid-cols-3">
                <button type="button" onClick={() => setInputValue("I need a safe place to say what I have been holding in")} className="group min-h-[142px] rounded-[24px] border bg-[#272936] p-5 text-left text-white shadow-sm transition-[background-color,border-color] duration-200 ease-out hover:bg-[#303142]" style={{ borderColor: "#272936" }}>
                  <p className="text-base font-medium">I need a safe place to say this</p>
                  <p className="mt-5 max-w-[240px] text-xs leading-5 text-[#d5d5df]">Start with the part you have not been able to say out loud.</p>
                </button>
                {[
                  ["Help me understand what I’m feeling", "Sort through the feeling without needing the perfect words."],
                  ["Help me choose a gentle next step", "Turn what is on your mind into one manageable next move."],
                ].map(([title, description]) => (
                  <button type="button" key={title} onClick={() => setInputValue(title)} className="group min-h-[142px] rounded-[24px] border bg-white p-5 text-left shadow-sm transition-[background-color,border-color] duration-200 ease-out hover:border-[#c7c1ff] hover:bg-[#fdfdff]" style={{ borderColor: "#e8e7ee" }}>
                    <p className="text-base font-medium leading-6" style={{ color: "#1d2030" }}>{title}</p>
                    <p className="mt-5 text-xs leading-5 text-[#9998a5]">{description}</p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            /* --- ACTIVE CHAT MESSAGE HISTORY --- */
            <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden px-4 sm:px-8">
              <div ref={messagesScrollRef} className={`flex-1 overflow-y-auto px-1 pb-8 scrollbar-none ${isConversationSidebarCollapsed ? "space-y-10 pt-20 sm:pt-16" : "space-y-8 pt-20 sm:pt-10"}`}>
              {messages.filter((msg) => !(isTyping && msg.sender === "bot" && !msg.text.trim())).map((msg) => (
                <div
                  key={msg.id}
                  ref={(node) => { messageRefs.current[msg.id] = node; }}
                  className={`mx-auto flex w-full items-start gap-4 px-2 animate-fade-slide-up group ${isConversationSidebarCollapsed ? "max-w-[1120px]" : "max-w-[1440px]"} ${
                    msg.sender === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  {/* Bot Avatar */}
                  {msg.sender === "bot" && (
                    <div className="w-9 h-9 shrink-0 flex items-center justify-center">
                      <InteractiveLiquidOrb size={36} />
                    </div>
                  )}
 
                  {/* Message Bubble Container */}
                  <div className={`flex flex-col gap-1.5 text-left ${msg.sender === "user" ? (isConversationSidebarCollapsed ? "max-w-[92%] items-end sm:max-w-[760px]" : "max-w-[92%] items-end sm:max-w-[78%] lg:max-w-[68%]") : (isConversationSidebarCollapsed ? "max-w-[92%] items-start sm:max-w-[860px]" : "max-w-[92%] items-start sm:max-w-[82%] lg:max-w-[72%]")}`}>
                    <div
                      className={`break-words rounded-3xl px-4 py-3 sm:px-5 sm:py-3.5 ${isConversationSidebarCollapsed ? "text-[15px] leading-[1.7] sm:text-[17px]" : "text-[15px] leading-[1.65] sm:text-base"} ${
                        msg.sender === "user"
                          ? "bg-[#6366F1] text-white rounded-tr-none shadow-lg shadow-indigo-500/10 border border-indigo-400/20 dark:border-indigo-800/35"
                          : isDarkMode
                            ? "bg-stone-900/50 text-stone-200 border border-white/10 shadow-lg shadow-black/10 rounded-tl-none"
                            : "bg-white/85 text-[#20202a] border border-[#ecebfa] shadow-[0_10px_30px_rgba(99,91,223,0.08)] rounded-tl-none"
                      }`}
                    >
                      {msg.sender === "bot" && msg.memorySaved && (
                        <div role="status" className="mb-4 flex items-center gap-2 text-base text-[#8f8f96]">
                          <BookOpen size={21} weight="regular" />
                          <span>Memory updated</span>
                        </div>
                      )}
                      {/* Replying to preview quote inside user bubble */}
                      {msg.replyToText && (
                        <div className="mb-2 p-2 rounded-lg bg-black/10 dark:bg-black/20 border-l-2 border-white/40 text-xs text-indigo-100 dark:text-indigo-200 max-w-full text-left">
                          <span className="font-bold block opacity-75 mb-0.5">
                            Replying to {msg.replyToSender === "bot" ? "Companion AI" : "You"}
                          </span>
                          <span className="opacity-90 line-clamp-1 truncate block max-w-full">{msg.replyToText}</span>
                        </div>
                      )}

                      <div className="space-y-1">
                        {renderFormattedText(msg.text)}
                      </div>
                      
                      {/* Optional Interactive Action Pills (Quick Replies) */}
                      {msg.sender === "bot" && msg.options && (
                        <div className="flex flex-wrap gap-2 mt-4 pt-1">
                          {msg.options.map((option) => (
                            <button
                              key={option}
                              onClick={() => handleOptionClick(option)}
                              className={`text-xs font-semibold px-4 py-2 rounded-full border transition-all duration-300 hover:scale-[1.03] active:scale-[0.98] ${
                                isDarkMode
                                  ? "bg-white/5 border-white/10 hover:bg-white/10 text-neutral-300 hover:text-white"
                                  : "bg-neutral-50 border-neutral-200 hover:bg-neutral-100 text-neutral-600 hover:text-neutral-900"
                              }`}
                            >
                              {option}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    {/* Timestamp */}
                    <span className={`text-[9px] font-bold uppercase tracking-wider block px-2 ${theme.textMuted} ${msg.sender === "user" ? "text-right" : "text-left"}`}>
                      {msg.timestamp}
                    </span>
                    {msg.sender === "bot" && msg.text && (
                      <div className="flex items-center gap-1 px-1" aria-label="Rate this response">
                        <button
                          type="button"
                          onClick={() => submitFeedback(msg.id, 1)}
                          className={`p-1.5 rounded-full transition ${msg.feedback === 1 ? "text-emerald-500 bg-emerald-500/10" : "text-neutral-400 hover:text-emerald-500 hover:bg-emerald-500/10"}`}
                          title="Helpful response"
                          aria-label="Helpful response"
                        >
                          <ThumbsUp size={14} weight={msg.feedback === 1 ? "fill" : "regular"} />
                        </button>
                        <button
                          type="button"
                          onClick={() => submitFeedback(msg.id, -1)}
                          className={`p-1.5 rounded-full transition ${msg.feedback === -1 ? "text-rose-500 bg-rose-500/10" : "text-neutral-400 hover:text-rose-500 hover:bg-rose-500/10"}`}
                          title="Unhelpful response"
                          aria-label="Unhelpful response"
                        >
                          <ThumbsDown size={14} weight={msg.feedback === -1 ? "fill" : "regular"} />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Hover Reply Button (Bot messages only) */}
                  {msg.sender === "bot" && (
                    <button
                      onClick={() => {
                        setReplyingTo(msg);
                        inputRef.current?.focus();
                      }}
                      className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 p-2 rounded-full hover:bg-neutral-200/50 dark:hover:bg-white/5 text-neutral-400 hover:text-neutral-700 dark:hover:text-stone-300 self-center"
                      title="Reply to this message"
                    >
                      <ArrowBendUpLeft size={16} weight="bold" />
                    </button>
                  )}
                </div>
              ))}

              {/* Bot typing simulation */}
              {isTyping && (
                <div className={`mx-auto flex w-full items-start gap-4 px-2 animate-fade-slide-up ${isConversationSidebarCollapsed ? "max-w-[1120px]" : "max-w-[1440px]"}`}>
                  <div className="w-9 h-9 shrink-0 flex items-center justify-center">
                    <InteractiveLiquidOrb size={36} />
                  </div>
                  <div className={`flex items-center gap-3 px-5 py-3.5 rounded-3xl backdrop-blur-md ${isDarkMode ? "bg-stone-900/50 border border-white/10" : "bg-white/85 border border-[#ecebfa] shadow-[0_10px_30px_rgba(99,91,223,0.08)]"} rounded-tl-none`}>
                    <div className="flex gap-1 items-center justify-center" aria-hidden="true">
                      <span className="w-1.5 h-1.5 bg-[#6366F1] rounded-full animate-bounce" />
                      <span className="w-1.5 h-1.5 bg-[#6366F1] rounded-full animate-bounce [animation-delay:0.2s]" />
                      <span className="w-1.5 h-1.5 bg-[#6366F1] rounded-full animate-bounce [animation-delay:0.4s]" />
                    </div>
                    <span key={THINKING_PHRASES[thinkingPhraseIndex]} role="status" className={`text-sm ${isDarkMode ? "text-stone-300" : "text-[#777581]"} animate-fade-in-up`}>
                      {THINKING_PHRASES[thinkingPhraseIndex]}
                    </span>
                  </div>
                </div>
              )}

            </div>
            </div>
          )}

          {/* Floating Pill Input Bar */}
          <div className={`w-full shrink-0 px-4 pb-24 pt-4 sm:px-5 sm:pt-5 lg:px-0 lg:pb-8 mx-auto flex flex-col gap-2 ${isConversationSidebarCollapsed ? "max-w-[980px]" : "max-w-[900px]"}`}>
            {/* Replying to Context Bar Preview */}
            {replyingTo && (
              <div className="w-full px-4 py-2.5 bg-white/60 dark:bg-stone-900/60 backdrop-blur-md rounded-2xl border border-neutral-200/30 dark:border-white/5 flex items-center justify-between text-xs animate-fade-in-up">
                <div className="flex flex-col border-l-2 border-[#6366F1] pl-2 text-left truncate">
                  <span className="font-bold text-[#6366F1]">Replying to Companion AI</span>
                  <span className="text-neutral-500 dark:text-stone-400 truncate line-clamp-1 block max-w-lg">{replyingTo.text}</span>
                </div>
                <button 
                  onClick={() => setReplyingTo(null)}
                  className="p-1 rounded-full hover:bg-neutral-100 dark:hover:bg-white/5 text-neutral-400 hover:text-neutral-700 dark:hover:text-stone-300 transition shrink-0 ml-4"
                >
                  <X size={14} weight="bold" />
                </button>
              </div>
            )}

            <div className="flex w-full items-end gap-3 rounded-[34px] border bg-white px-4 py-3 shadow-[0_12px_32px_rgba(78,71,199,0.10)]" style={{ borderColor: "#e7e5ef" }}>
              <textarea
                ref={inputRef}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                rows={1}
                placeholder={messages.length === 0 ? "Share what’s on your mind…" : "Reply to Proxima…"}
                className="min-h-9 max-h-32 flex-1 resize-none bg-transparent px-1 py-2 text-base leading-6 outline-none placeholder:text-[#aaa8b6]"
              />
              <button type="button" onClick={() => isTyping ? handleStopMessage() : handleSendMessage()} disabled={!isTyping && !inputValue.trim()} aria-label={isTyping ? "Stop message" : "Send message"} className={`mb-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-full text-white transition-all duration-200 hover:scale-105 disabled:opacity-40 ${isTyping ? "bg-[#3d3f50]" : "bg-[#635bdf]"}`}>
                {isTyping ? <Stop size={16} weight="fill" className="animate-pulse" /> : <PaperPlaneRight size={17} weight="fill" className="transition-transform duration-200" />}
              </button>
            </div>
            {stoppedNotice && (
              <div role="status" className="flex items-center justify-between gap-3 rounded-2xl border border-[#e7e5ef] bg-white/80 px-4 py-2.5 text-xs text-[#777887] shadow-sm animate-fade-in-up">
                <span>{stoppedNotice}</span>
                <button type="button" onClick={() => { setStoppedNotice(""); inputRef.current?.focus(); }} className="font-semibold text-[#635bdf] hover:underline">Try again</button>
              </div>
            )}
            <SafetyAlertSharing />
          </div>

        </main>

        </section>

        {/* Mobile: the same history becomes an accessible slide-over. */}
        {(isHistoryOpen || isHistoryClosing) && (
          <div className={`lg:hidden fixed inset-0 z-50 transition-opacity duration-280 ${isHistoryClosing ? "pointer-events-none opacity-0" : "animate-backdrop-fade opacity-100"}`}>
            <button onClick={closeHistory} className="absolute inset-0 h-full w-full bg-black/30 backdrop-blur-xs" aria-label="Close conversation history" />
            <aside id="conversation-history-mobile" className={`absolute bottom-0 left-0 top-0 flex w-84 max-w-[88vw] flex-col overflow-hidden rounded-r-[28px] bg-white shadow-[18px_0_40px_rgba(39,41,54,0.18)] transition-[transform,opacity] duration-280 ease-out ${isHistoryClosing ? "-translate-x-full opacity-0" : "animate-chat-history-in translate-x-0 opacity-100"}`} aria-label="Conversation history">
              <div className="min-h-0 flex-1 overflow-y-auto p-4">
                <div className="mb-2 flex justify-end">
                  <button onClick={closeHistory} className={`rounded-md p-2 text-[#777887] transition-transform duration-200 hover:rotate-90 hover:bg-[#f7f6ff] ${isHistoryClosing ? "rotate-90" : ""}`} aria-label="Close conversation history">
                    <X size={17} weight="bold" />
                  </button>
                </div>
                {promptDockHistory}
              </div>
              <div className="shrink-0 border-t border-[#eeeef4] bg-white px-4 py-3">
                <button type="button" onClick={handleChatLogout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-rose-500 transition-colors hover:bg-rose-50 hover:text-rose-600">
                  <SignOut size={19} weight="duotone" />
                  Logout
                </button>
              </div>
            </aside>
          </div>
        )}

        {mobileChatMenu && (
          <div className="lg:hidden fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label={`Actions for ${mobileChatMenu.title}`}>
            <button type="button" onClick={() => setMobileChatMenu(null)} className="absolute inset-0 h-full w-full bg-black/35 backdrop-blur-xs" aria-label="Close conversation actions" />
            <div className="absolute bottom-0 left-0 right-0 rounded-t-[28px] bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-[0_-16px_40px_rgba(39,41,54,0.2)] animate-slide-in-up">
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#d9d8e2]" aria-hidden="true" />
              <p className="truncate px-2 pb-2 text-sm font-semibold text-[#252635]">{mobileChatMenu.title}</p>
              <button type="button" onClick={() => { togglePinChat(mobileChatMenu.id); setMobileChatMenu(null); }} className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left text-sm font-medium text-[#4f5060] transition-colors hover:bg-[#f7f6ff]">
                <PushPin size={19} weight={pinnedChatIds.includes(mobileChatMenu.id) ? "fill" : "regular"} className="text-[#635bdf]" />
                {pinnedChatIds.includes(mobileChatMenu.id) ? "Unpin conversation" : "Pin conversation"}
              </button>
              <button type="button" onClick={() => { startRenameChat(mobileChatMenu); setMobileChatMenu(null); }} className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left text-sm font-medium text-[#4f5060] transition-colors hover:bg-[#f7f6ff]">
                <PencilSimple size={19} className="text-[#635bdf]" />
                Rename conversation
              </button>
              <button type="button" onClick={() => { const chat = mobileChatMenu; setMobileChatMenu(null); if (window.confirm(`Delete chat \"${chat.title}\"?`)) void handleDeleteChat(chat.id); }} className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left text-sm font-medium text-rose-500 transition-colors hover:bg-rose-50">
                <Trash size={19} className="text-rose-500" />
                Delete conversation
              </button>
            </div>
          </div>
        )}

        </div>
      </div>
      </div>
      <MobileBottomNav hidden={isHistoryOpen || isHistoryClosing} />
      {isPersonalizationOpen && <PersonalizationModal onClose={() => setIsPersonalizationOpen(false)} />}
    </div>
  );
}

function parseInlineMarkdown(text: string) {
  // Regex to split by bold markers (**) and italic markers (*)
  const parts = text.split(/(\*\*.*?\*\*|\*.*?\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={idx} className="font-extrabold text-[#6366F1] dark:text-indigo-300">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return <em key={idx} className="italic">{part.slice(1, -1)}</em>;
    }
    return part;
  });
}

function renderFormattedText(text: string) {
  if (!text) return null;

  const lines = text.split("\n");
  const blocks: Array<{
    type: "heading" | "bullet" | "number" | "rule" | "table" | "paragraph";
    lines: string[];
    level?: number;
  }> = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed === "---") {
      blocks.push({ type: "rule", lines: [line] });
      i++;
      continue;
    }

    // Headings
    const headingMatch = line.match(/^(#{1,6})\s+(.*)$/);
    if (headingMatch) {
      blocks.push({ type: "heading", lines: [line], level: headingMatch[1].length });
      i++;
      continue;
    }

    // Bullet points
    const bulletMatch = line.match(/^[\*\-\+]\s+(.*)$/);
    if (bulletMatch) {
      blocks.push({ type: "bullet", lines: [line] });
      i++;
      continue;
    }

    // Numbered lists
    const numberMatch = line.match(/^\d+\.\s+(.*)$/);
    if (numberMatch) {
      blocks.push({ type: "number", lines: [line] });
      i++;
      continue;
    }

    // Table detection: starts with '|' and ends with '|'
    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      const tableLines = [line];
      i++;
      // Gather consecutive lines that start with '|' and end with '|'
      while (i < lines.length && lines[i].trim().startsWith("|") && lines[i].trim().endsWith("|")) {
        tableLines.push(lines[i]);
        i++;
      }
      // Verify if there is a separator row (e.g., |---| or | :--- |)
      const hasSeparator = tableLines.some(l => l.includes("---"));
      if (hasSeparator) {
        blocks.push({ type: "table", lines: tableLines });
        continue;
      } else {
        // If not a real table, backtrack to handle them as paragraphs
        i -= (tableLines.length - 1);
      }
    }

    // Default: Paragraph
    blocks.push({ type: "paragraph", lines: [line] });
    i++;
  }

  // Render the blocks
  return blocks.map((block, blockIdx) => {
    switch (block.type) {
      case "rule":
        return <hr key={blockIdx} className="my-3 border-t border-neutral-200/20" />;

      case "heading": {
        const level = block.level || 3;
        const headingMatch = block.lines[0].match(/^(#{1,6})\s+(.*)$/);
        const content = headingMatch ? headingMatch[2] : block.lines[0];
        const headingClass = level === 1 ? "text-xl font-black my-2 block" 
                             : level === 2 ? "text-lg font-extrabold my-2 block"
                             : "text-sm font-bold my-1.5 uppercase tracking-wide block";
        return (
          <span key={blockIdx} className={headingClass}>
            {parseInlineMarkdown(content)}
          </span>
        );
      }

      case "bullet": {
        const bulletMatch = block.lines[0].match(/^[\*\-\+]\s+(.*)$/);
        const content = bulletMatch ? bulletMatch[1] : block.lines[0];
        return (
          <ul key={blockIdx} className="list-disc pl-5 my-1 text-sm sm:text-base leading-relaxed">
            <li>{parseInlineMarkdown(content)}</li>
          </ul>
        );
      }

      case "number": {
        const numberMatch = block.lines[0].match(/^\d+\.\s+(.*)$/);
        const content = numberMatch ? numberMatch[1] : block.lines[0];
        return (
          <ol key={blockIdx} className="list-decimal pl-5 my-1 text-sm sm:text-base leading-relaxed">
            <li>{parseInlineMarkdown((numberMatch && numberMatch[1]) || content)}</li>
          </ol>
        );
      }

      case "table": {
        // Parse rows
        const parsedRows = block.lines
          .map(l => {
            const parts = l.split("|").map(p => p.trim());
            if (parts[0] === "") parts.shift();
            if (parts[parts.length - 1] === "") parts.pop();
            return parts;
          })
          .filter(row => !row.every(cell => /^:?-+:?$/.test(cell)));

        if (parsedRows.length === 0) return null;

        const headers = parsedRows[0];
        const bodyRows = parsedRows.slice(1);

        return (
          <div key={blockIdx} className="overflow-x-auto my-3 rounded-xl border border-neutral-200/20 dark:border-white/5 shadow-sm">
            <table className="min-w-full divide-y divide-neutral-200/20 dark:divide-white/5 text-xs sm:text-sm text-left">
              <thead className="bg-neutral-100/50 dark:bg-white/5 font-extrabold text-neutral-800 dark:text-neutral-200">
                <tr>
                  {headers.map((h, hIdx) => (
                    <th key={hIdx} className="px-4 py-2 border-r last:border-r-0 border-neutral-200/20 dark:border-white/5">
                      {parseInlineMarkdown(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200/10 dark:divide-white/5">
                {bodyRows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-neutral-100/30 dark:hover:bg-white/[0.02] transition">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="px-4 py-2 border-r last:border-r-0 border-neutral-200/10 dark:border-white/5">
                        {parseInlineMarkdown(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }

      case "paragraph":
      default:
        return (
          <p key={blockIdx} className="mb-2 leading-relaxed text-sm sm:text-base">
            {parseInlineMarkdown(block.lines[0])}
          </p>
        );
    }
  });
}
