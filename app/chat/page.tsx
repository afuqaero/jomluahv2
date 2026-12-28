"use client";

import {
  Plus,
  ArrowUp,
  Stop,
  X,
  ArrowBendUpLeft,
  Trash,
  PencilSimple,
  PushPin,
  Check,
  XCircle,
  Copy,
  BookBookmark,
  ArrowRight,
  GearSix,
  ThumbsUp,
  ThumbsDown,
  BookOpen,
  MagnifyingGlass,
  SidebarSimple,
  CaretRight,
  Star,
  SignOut,
} from "@phosphor-icons/react";
import Image from "next/image";
import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useAppTheme } from "../components/useAppTheme";
import ProximaOrb from "../components/ProximaOrb";
import { neon as neon } from "../lib/neonClient";
import {
  decryptChatPayload,
  decryptSessionText,
  encryptChatPayload,
  encryptSessionText,
  clearChatEncryptionKeys,
  ensureDeviceChatEncryptionKey,
} from "../lib/chatEncryption";
import { replyProblemText, unansweredMessage, type ReplyProblem } from "../lib/chatFallback";
import { offlineSafetyReply } from "../lib/chatSafety";
import { buildRecentChatDigests, type RecentChatSource } from "../lib/recentChatContext";
import { getCheckinSlot, readMoodCheckin, syncMoodOnlyCheckin, undoMoodCheckin } from "../lib/syncMoodOnlyCheckin";
import ScrollButtons from "../components/ScrollButtons";
import { collectJournalIds, type JournalReference } from "../lib/attachedJournals";
import { plainJournalCitations, readJournalCitations } from "../lib/journalCitations";
import { ownWords, storyToOffer } from "../lib/chatJournalDraft";
import { shouldStartNewChat } from "../lib/chatLanding";
import AppSidebar, { MobileBottomNav } from "../components/AppSidebar";
import { SidebarTabs, sideRow, useCollapsed, useSidebarCollapsed } from "../components/AppSidebar";
import ChatJournalCard, { type ChatJournalEntry, type ChatJournalOffer } from "../components/ChatJournalCard";
import JournalSources from "../components/JournalSources";
import JournalPicker, { JournalButton, JournalCard } from "../components/JournalPicker";
import { onFillExample, signalChat, startGuide } from "../lib/guideTour";
import { CounsellorLine } from "../components/YourCounsellor";
import SettingsModal from "../components/SettingsModal";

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
  journal?: JournalReference;
  createdAt?: number;
};

// Sent when a journal entry is shared without any words of its own.
const JOURNAL_OPENER = "I want to talk about this journal entry.";

// A mood picked on the new chat screen. It is saved when the message is sent,
// and can then be kept in the journal once Proxima has replied.
type MoodLog = {
  /** A diary entry was saved from this chat, so the mood is no longer on its own. */
  inDiary?: boolean;
  messageId: string;
  mood: string;
  text: string;
  timestamp: number;
  previousMood: string | null;
  checkin: "saving" | "saved" | "failed" | "undoing" | "undone";
};

type RecentChatSession = {
  id: string;
  title: string;
  created_at: string;
  chat_messages: Array<{ text: string; sender: string; created_at: string }> | null;
};

type RecentChat = { id: string; title: string; date: string; preview: string; searchText: string; lastActivity: string };

type ContextProfile = "quick" | "balanced" | "deep";

// Recent messages are sent verbatim; older messages are compacted into the
// session summary. The server applies the actual token budget to every request.
const CONTEXT_PROFILES: Record<ContextProfile, { recentMessages: number; compactAt: number }> = {
  quick: { recentMessages: 8, compactAt: 12 },
  balanced: { recentMessages: 24, compactAt: 36 },
  deep: { recentMessages: 48, compactAt: 64 },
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

const MOOD_STARTERS = [
  { name: "Happy", image: "/assets/moods/mood-happy.svg", text: "I’m feeling happy today because " },
  { name: "Good", image: "/assets/moods/mood-good.svg", text: "I’m feeling good today because " },
  { name: "Okay", image: "/assets/moods/mood-neutral.svg", text: "I’m feeling okay today, but " },
  { name: "Sad", image: "/assets/moods/mood-sad.svg", text: "I’m feeling sad today because " },
];

// Chats that have already had their journal card, remembered on this device.
const OFFERED_KEY = "jomluah:journal-offered";
const offeredChats = (): string[] => { try { return JSON.parse(window.localStorage.getItem(OFFERED_KEY) ?? "[]") as string[]; } catch { return []; } };
const wasOffered = (sessionId: string) => offeredChats().includes(sessionId);
const stopOffering = (sessionId: string) => {
  try { window.localStorage.setItem(OFFERED_KEY, JSON.stringify([...offeredChats().filter((id) => id !== sessionId), sessionId].slice(-200))); } catch { /* A full or blocked store only means the card may be offered again. */ }
};

const moodImage = (name: string) => MOOD_STARTERS.find((mood) => mood.name === name)?.image ?? MOOD_STARTERS[2].image;

function getGreeting() {
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Kuala_Lumpur", hour: "numeric", hourCycle: "h23" }).format(new Date()));
  if (hour >= 4 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 18) return "Good afternoon";
  if (hour >= 18 && hour < 22) return "Good evening";
  return "Hello";
}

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
  const [replyProblem, setReplyProblem] = useState<ReplyProblem>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);
  // Messages shown but not yet in the database, with the mood picked for each.
  const unsavedMessagesRef = useRef(new Map<string, string | null>());
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isHistoryClosing, setIsHistoryClosing] = useState(false);
  const [isConversationSidebarCollapsed, toggleConversationSidebar] = useSidebarCollapsed();
  const [isPinnedCollapsed, togglePinned] = useCollapsed("jomluah:pinned-chats-collapsed");
  const [isRecentCollapsed, toggleRecent] = useCollapsed("jomluah:recent-chats-collapsed");
  const [isPersonalizationOpen, setIsPersonalizationOpen] = useState(false);
  const [conversationSearch, setConversationSearch] = useState("");
  const [mobileChatMenu, setMobileChatMenu] = useState<RecentChat | null>(null);
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const messagesScrollRef = useRef<HTMLDivElement>(null);
  const scrolledSessionRef = useRef<string | null>(null);
  // True while the student has scrolled up, so a reply being written does not pull them back down.
  const readingUpRef = useRef(false);
  const lastScrollTopRef = useRef(0);
  const jumpedUpAtRef = useRef(0);
  const shownMessageCountRef = useRef(0);
  const messageRefs = useRef<Record<string, HTMLDivElement | null>>({});
  // Decrypted recent chats, kept in memory only, for cross-chat context.
  const recentChatSourcesRef = useRef<RecentChatSource[]>([]);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const activeRequestRef = useRef<AbortController | null>(null);
  const stopRequestedRef = useRef(false);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);

  const [recentChats, setRecentChats] = useState<RecentChat[]>([]);
  const [pinnedChatIds, setPinnedChatIds] = useState<string[]>([]);
  const [, setPinningChatId] = useState<string | null>(null);
  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [editingChatTitle, setEditingChatTitle] = useState("");
  const manuallyRenamedChatIds = useRef(new Set<string>());
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [contextSummary, setContextSummary] = useState("");
  const [summaryMessageCount, setSummaryMessageCount] = useState(0);
  const [contextProfile, setContextProfile] = useState<ContextProfile>(DEFAULT_CONTEXT_PROFILE);
  const [firstName, setFirstName] = useState("");
  const [selectedMood, setSelectedMood] = useState<string | null>(null);
  const [moodLog, setMoodLog] = useState<MoodLog | null>(null);
  const [attachedJournal, setAttachedJournal] = useState<JournalReference | null>(null);
  const [isJournalPickerOpen, setIsJournalPickerOpen] = useState(false);
  const [journalOffer, setJournalOffer] = useState<ChatJournalOffer | null>(null);
  // The latest message already covered by a saved entry in this visit.
  const [journalSavedAfter, setJournalSavedAfter] = useState<string | null>(null);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [chatUserId, setChatUserId] = useState<string | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [chatHistoryError, setChatHistoryError] = useState("");
  const [activeTopicId, setActiveTopicId] = useState<string | null>(null);
  const [hoveredTopic, setHoveredTopic] = useState<{ id: string; label: string; top: number; right: number } | null>(null);

  // Grow the composer with the message, and keep the cursor in it when the
  // composer moves from the new chat screen to the bottom of the conversation.
  const hasMessages = messages.length > 0;
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = "auto";
    input.style.height = `${input.scrollHeight}px`;
  }, [inputValue, hasMessages, isAuthReady]);
  useEffect(() => {
    if (isAuthReady && window.matchMedia("(min-width: 1024px)").matches) inputRef.current?.focus();
  }, [hasMessages, isAuthReady]);

  const fillComposer = (text: string) => {
    setInputValue(text);
    window.requestAnimationFrame(() => {
      const input = inputRef.current;
      input?.focus();
      input?.setSelectionRange(input.value.length, input.value.length);
    });
  };

  // The star guide can write an example, but never over the student's own words.
  useEffect(() => onFillExample((text) => {
    // They asked for the example, so it goes in. Words already there stay.
    const typed = inputRef.current?.value.trim() ?? "";
    fillComposer(!typed || typed.includes(text) ? typed || text : `${typed}\n${text}`);
  }), []);

  // Tapping a mood starts the sentence but never replaces the student's own words.
  const pickMood = (mood: string) => {
    const starter = (name: string | null) => MOOD_STARTERS.find((item) => item.name === name)?.text ?? "";
    const untouched = !inputValue.trim() || inputValue === starter(selectedMood);
    const next = selectedMood === mood ? null : mood;
    setSelectedMood(next);
    fillComposer(untouched ? starter(next) : inputValue);
  };

  const updateMoodLog = (messageId: string, changes: Partial<MoodLog>) => {
    setMoodLog((current) => current?.messageId === messageId ? { ...current, ...changes } : current);
  };

  const saveMoodFromChat = async (messageId: string, mood: string, text: string, timestamp: number) => {
    setMoodLog({ messageId, mood, text, timestamp, previousMood: null, checkin: "saving" });
    try {
      // Read the mood this one replaces first, so Undo can put it back.
      const previousMood = await readMoodCheckin(getCheckinSlot(timestamp));
      const saved = await syncMoodOnlyCheckin(mood, timestamp);
      updateMoodLog(messageId, { previousMood, checkin: saved ? "saved" : "failed" });
    } catch (error) {
      console.error("Could not save the mood from chat:", error);
      updateMoodLog(messageId, { checkin: "failed" });
    }
  };

  const undoMoodFromChat = async (log: MoodLog) => {
    updateMoodLog(log.messageId, { checkin: "undoing" });
    const undone = await undoMoodCheckin(log.timestamp, log.previousMood);
    updateMoodLog(log.messageId, undone ? { checkin: "undone" } : { checkin: "saved" });
    if (undone) setJournalOffer((current) => current?.key === log.messageId && current.status === "ready" && !current.edited ? null : current);
  };

  // A mood on its own is not a diary entry. This opens the card to make it one.
  const addMoodToJournal = (log: MoodLog) => {
    if (currentSessionId) stopOffering(currentSessionId);
    readingUpRef.current = false;
    setJournalOffer({ key: crypto.randomUUID(), status: "ready", mood: log.mood, title: `Feeling ${log.mood}`, diary: null, exact: log.text, draftFailed: false, timestamp: log.timestamp, lastMessageId: log.messageId, edited: false });
  };

  // Drafts a diary entry from the whole chat, in the student's own voice. It
  // works at any time, also after "Not now" or when an old chat is reopened.
  const draftJournalFromChat = async (chat: Message[] = messages, story: Message[] = chat) => {
    // Once the student has seen the card, Proxima does not bring it up again in this chat.
    if (currentSessionId) stopOffering(currentSessionId);
    const own = story.filter((message) => message.sender === "user");
    const last = chat.filter((message) => message.sender === "user").at(-1);
    if (!last) return;
    const key = crypto.randomUUID();
    const mood = moodLog && moodLog.checkin !== "undone" && chat.some((message) => message.id === moodLog.messageId) ? moodLog.mood : null;
    const offer: ChatJournalOffer = {
      key, mood, title: "", diary: null, exact: ownWords(story), draftFailed: false,
      timestamp: last.createdAt ?? new Date().getTime(), lastMessageId: last.id, edited: false,
      // One message is already the student's own words, so there is nothing to rewrite.
      status: own.length > 1 ? "drafting" : "ready",
    };
    setJournalOffer(offer);
    if (own.length === 1) return;
    let draft: { title: string; text: string } | null = null;
    try {
      const response = await fetch("/api/chat/journal-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: story.map(({ sender, text }) => ({ sender, text })) }),
      });
      if (response.ok) draft = await response.json();
    } catch (error) {
      console.warn("Could not draft a journal entry:", error);
    }
    setJournalOffer((current) => current?.key === key
      ? { ...current, status: "ready", title: draft?.title ?? "", diary: draft?.text ?? null, draftFailed: !draft }
      : current);
  };

  const saveChatToJournal = async (entry: ChatJournalEntry) => {
    if (!chatUserId) return false;
    const { error } = await neon.from("journal_entries").insert({
      user_id: chatUserId,
      timestamp: new Date(entry.timestamp).toISOString(),
      title: entry.title,
      mood: entry.mood,
      excerpt: entry.text,
      tags: [],
      images: [],
      favorite: false,
    });
    if (error) {
      console.error("Could not save the journal entry from chat:", error);
      return false;
    }
    // The journal page saves a mood check-in with every entry, so do the same here.
    const slot = getCheckinSlot(entry.timestamp);
    const logSlot = moodLog?.checkin === "saved" ? getCheckinSlot(moodLog.timestamp) : null;
    const sameSlot = logSlot?.checkinDate === slot.checkinDate && logSlot.period === slot.period;
    if (!sameSlot || moodLog?.mood !== entry.mood) {
      const synced = await syncMoodOnlyCheckin(entry.mood, entry.timestamp);
      // Keep the label under the message true when the mood was changed here.
      if (synced && sameSlot && moodLog) updateMoodLog(moodLog.messageId, { mood: entry.mood });
    }
    setJournalOffer((current) => current && { ...current, status: "saved" });
    if (moodLog) updateMoodLog(moodLog.messageId, { inDiary: true });
    setJournalSavedAfter(journalOffer?.lastMessageId ?? null);
    return true;
  };

  // Called when a reply finishes. The card waits until there is a story worth keeping.
  const offerChatInJournalRef = useRef<(chat: Message[], sessionId: string) => void>(() => {});
  useEffect(() => {
    offerChatInJournalRef.current = (chat, sessionId) => {
      const story = storyToOffer(chat);
      // A card the student is already editing stays as it is.
      if (!story || journalOffer || wasOffered(sessionId)) return;
      stopOffering(sessionId);
      void draftJournalFromChat(chat, story);
    };
  });

  const copyMessage = async (message: Message) => {
    try {
      await navigator.clipboard.writeText(plainJournalCitations(message.text));
      setCopiedMessageId(message.id);
      window.setTimeout(() => setCopiedMessageId((current) => current === message.id ? null : current), 1600);
    } catch (error) {
      console.warn("Could not copy the message:", error);
    }
  };

  const conversationTopics = messages
    .filter((message) => message.sender === "user" && message.text.trim())
    .map((message, index) => ({ id: message.id, label: getTopicLabel(message.text), number: index + 1 }));

  const scrollToTopic = (messageId: string) => {
    const messagePane = messagesScrollRef.current;
    const message = messageRefs.current[messageId];
    if (messagePane && message) {
      const paneRect = messagePane.getBoundingClientRect();
      const messageRect = message.getBoundingClientRect();
      const targetTop = messagePane.scrollTop + (messageRect.top - paneRect.top) - (messagePane.clientHeight - messageRect.height) / 2;
      messagePane.scrollTo({ top: Math.max(0, targetTop), behavior: "smooth" });
    }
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
            sender,
            created_at
          )
        `)
        .eq("user_id", uid)
        .order("created_at", { ascending: false });

      if (error) throw error;

      if (sessions && sessions.length > 0) {
        const recentChatSources: RecentChatSource[] = [];
        const formatted = await Promise.all((sessions as RecentChatSession[]).map(async (s) => {
          const msgs = s.chat_messages || [];
          const sortedMsgs = [...msgs].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
          const lastMsg = sortedMsgs[0];

          const dateObj = new Date(s.created_at);
        const dateStr = dateObj.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "Asia/Kuala_Lumpur" });

          const decryptedMessages = (await Promise.all(msgs.map(async (message) => {
            try {
              const payload = await decryptChatPayload<{ text: string }>(uid, message.text);
              return { createdAt: message.created_at, sender: message.sender, text: payload.text };
            } catch (error) {
              console.warn("Could not decrypt one chat message; keeping the conversation visible:", error);
              return null;
            }
          }))).filter((message): message is { createdAt: string; sender: string; text: string } => Boolean(message));
          let title = "Locked conversation";
          try {
            title = await decryptSessionText(uid, s.title);
          } catch (error) {
            console.warn("Could not decrypt one conversation title:", error);
          }
          const readableLastMessage = [...decryptedMessages].sort((a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          )[0];

          recentChatSources.push({ id: s.id, title, lastActivity: lastMsg?.created_at || s.created_at, messages: decryptedMessages });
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
        recentChatSourcesRef.current = recentChatSources;
        return formatted;
      } else {
        setRecentChats([]);
        recentChatSourcesRef.current = [];
        return [];
      }
    } catch (err) {
      console.error("Failed to load recent chats:", err);
      setChatHistoryError("Your private chat history could not be unlocked on this device. Sign out and sign in again with your email and password to restore it.");
      return [];
    }
  };

  const loadMostRecentChat = async (uid: string): Promise<{ id: string; lastMessageAt: string | null } | null> => {
    try {
      const { data: latestMessage, error } = await neon
        .from("chat_messages")
        .select("session_id, created_at, chat_sessions!inner(user_id)")
        .eq("chat_sessions.user_id", uid)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!error && latestMessage?.session_id) return { id: latestMessage.session_id, lastMessageAt: latestMessage.created_at };

      const { data: latestSession, error: sessionError } = await neon
        .from("chat_sessions")
        .select("id")
        .eq("user_id", uid)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (sessionError) throw sessionError;
      return latestSession?.id ? { id: latestSession.id, lastMessageAt: null } : null;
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
        document.querySelectorAll<HTMLElement>("[data-chat-list]").forEach((element) => {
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

  const refreshConversationTitle = async (sessionId: string, conversation: Message[], userId: string) => {
    if (conversation.length < 2 || manuallyRenamedChatIds.current.has(sessionId)) return;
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
        .update({ title: await encryptSessionText(userId, title) })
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
    setAttachedJournal(null);
    setStoppedNotice("");
    setReplyProblem(null);
    setJournalOffer(null);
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
              journal?: JournalReference;
            }>(userId!, m.text);
            formatted.push({
              id: m.id,
              sender: m.sender as "bot" | "user",
              text: payload.text,
              timestamp: timeStr,
              createdAt: dateObj.getTime(),
              options: payload.options,
              replyToText: payload.replyToText,
              replyToSender: payload.replyToSender,
              journal: payload.journal,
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
    // Opening a conversation jumps to its latest message; new messages glide in.
    const justOpened = scrolledSessionRef.current !== currentSessionId;
    if (messagePane) scrolledSessionRef.current = currentSessionId;
    if (justOpened || messages.at(-1)?.sender === "user") readingUpRef.current = false;
    const hasNewMessage = shownMessageCountRef.current !== messages.length;
    shownMessageCountRef.current = messages.length;
    if (readingUpRef.current) return;
    // Show the journal card from its first line, so the date and mood are not cut off.
    const card = journalOffer?.status === "ready" ? messagePane?.querySelector("[data-journal-card]") : null;
    if (messagePane && card) {
      const top = messagePane.scrollTop + card.getBoundingClientRect().top - messagePane.getBoundingClientRect().top - 12;
      messagePane.scrollTo({ top, behavior: "smooth" });
      return;
    }
    messagePane?.scrollTo({
      top: messagePane.scrollHeight,
      // Text arriving in a reply is followed directly: a glide per word would fight the student's own scrolling.
      behavior: justOpened || !hasNewMessage ? "auto" : "smooth",
    });
  }, [messages, isTyping, isAuthReady, currentSessionId, journalOffer?.status, sendingId]);

  const trackReadingPosition = (pane: HTMLDivElement) => {
    const distance = pane.scrollHeight - pane.clientHeight - pane.scrollTop;
    // Moving up counts from the first pixel. At the very bottom it was only the content shrinking.
    if (pane.scrollTop < lastScrollTopRef.current && distance > 1) readingUpRef.current = true;
    else if (pane.scrollTop > lastScrollTopRef.current && distance < 40 && performance.now() - jumpedUpAtRef.current > 600) readingUpRef.current = false;
    lastScrollTopRef.current = pane.scrollTop;
  };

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
  // userId is passed in because the first call can run before chatUserId state
  // is set (opening a chat straight from a journal entry).
  const simulateBotResponse = async (userText: string, currentMessages: Message[], sessionId: string, userId: string) => {
    setIsTyping(true);
    signalChat("sent");
    const requestController = new AbortController();
    activeRequestRef.current = requestController;
    if (stopRequestedRef.current) {
      requestController.abort();
      stopRequestedRef.current = false;
    }
    let botMsgId: string | null = null;
    let tooManyMessages = false;
    let hasReply = false;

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
          journalIds: collectJournalIds(currentMessages),
          journalJustAttached: Boolean(currentMessages.at(-1)?.journal),
          recentChats: buildRecentChatDigests(recentChatSourcesRef.current, sessionId),
        }),
        signal: requestController.signal,
      });

      if (!res.ok) {
        tooManyMessages = res.status === 429;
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
      let safetyLevel = "none";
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
        if (event.type === "meta" && typeof event.safetyLevel === "string") safetyLevel = event.safetyLevel;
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

      hasReply = true;
      setIsTyping(false);

      if (summaryUpdate) {
        const nextSummary = summaryUpdate as { contextSummary: string; summaryMessageCount: number };
        setContextSummary(nextSummary.contextSummary);
        setSummaryMessageCount(nextSummary.summaryMessageCount);
        const { error: summaryDbError } = await neon
          .from("chat_sessions")
          .update({
            context_summary: await encryptSessionText(userId, nextSummary.contextSummary),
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
          text: await encryptChatPayload(userId, { text: replyText }),
        })
        .select("id")
        .single();
      if (botDbErr) console.error("Error saving bot message:", botDbErr);
      if (savedBotMessage?.id) {
        setMessages((prev) => prev.map((message) =>
          message.id === botMsgId ? { ...message, id: savedBotMessage.id } : message
        ));
      }

      signalChat(safetyLevel === "none" ? "answered" : "sensitive");
      // Never put a journal prompt under a reply about the student's safety, then or later in that chat.
      if (safetyLevel === "none") offerChatInJournalRef.current([...currentMessages, { id: botMsgId, sender: "bot", text: replyText, timestamp: getFormattedTime() }], sessionId);
      else stopOffering(sessionId);

      void refreshConversationTitle(sessionId, [...currentMessages, { id: botMsgId, sender: "bot", text: replyText, timestamp: getFormattedTime() }], userId);

      // Reload sidebar list to show updated preview
      const { data: { session } } = await neon.auth.getSession();
      if (session) {
        loadRecentChats(session.user.id);
      }
    } catch (err) {
      if (requestController.signal.aborted) {
        if (botMsgId) setMessages((prev) => prev.filter((message) => message.id !== botMsgId));
        setIsTyping(false);
        setInputValue(userText);
        setStoppedNotice("Message stopped. You can edit it and send again.");
        signalChat("stopped");
        return;
      }
      console.error(err);
      // The student has the whole reply. Only saving it or refreshing the list went wrong.
      if (hasReply) return;
      signalChat("failed");
      setIsTyping(false);
      // Nothing is added to the chat. The unanswered message shows what happened, with Try again.
      if (botMsgId) setMessages((prev) => prev.filter((message) => message.id !== botMsgId));
      setReplyProblem(tooManyMessages ? "busy" : "connection");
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
      const description = descParam || "";
      let journal: JournalReference | undefined;

      if (entryId) {
        const { data: entry, error: entryErr } = await neon
          .from("journal_entries")
          .select("id, title, mood, timestamp")
          .eq("id", entryId)
          .single();

        if (entryErr || !entry) {
          console.error("Error fetching initial journal entry:", entryErr);
          return;
        }
        mood = entry.mood;
        journal = { id: entry.id, title: entry.title, mood: entry.mood, timestamp: entry.timestamp };
      }

      // Create a new chat session
      const title = journal ? `Journal: ${journal.title}` : `Reflection: Feeling ${mood}`;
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
      const userText = journal ? JOURNAL_OPENER : description && description !== "No additional notes for this entry."
        ? `I logged my mood as "${mood}". Here is what's on my mind:\n\n${description}`
        : `I logged my mood as "${mood}" today.`;

      const userMsg: Message = {
        id: crypto.randomUUID(),
        sender: "user",
        text: userText,
        timestamp: getFormattedTime(),
        createdAt: new Date().getTime(),
        journal,
      };

      setMessages([userMsg]);

      // Save user message to database
      const { error: msgErr } = await neon
        .from("chat_messages")
        .insert({
          session_id: sessionId,
          sender: "user",
          text: await encryptChatPayload(uid, { text: userText, journal }),
        });

      if (msgErr) console.error("Error saving user message:", msgErr);

      // Reload recent chats list to show the new session
      loadRecentChats(uid);

      // Query companion response
      simulateBotResponse(userText, [userMsg], sessionId, uid);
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
      const accountName = session.user.name?.trim() || "";
      if (accountName && !accountName.includes("@")) setFirstName(accountName.split(/\s+/)[0]);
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
        const mostRecentChat = await loadMostRecentChat(session.user.id);
        const startNew = shouldStartNewChat({
          signedInAt: session.createdAt,
          lastMessageAt: mostRecentChat?.lastMessageAt,
          now: Date.now(),
        });
        if (mostRecentChat && !startNew) await handleLoadChat(mostRecentChat.id, session.user.id);
      }
      setIsAuthReady(true);
      void recentChatsPromise;
    };
    checkAuth();
    // Auth bootstrap intentionally follows router lifecycle only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  const handleSendMessage = async (textToSend?: string) => {
    const journal = textToSend ? null : attachedJournal;
    const text = (textToSend ?? inputValue).trim() || (journal ? JOURNAL_OPENER : "");
    if (!text || isTyping) return;
    setStoppedNotice("");
    const userMsg: Message = {
      id: crypto.randomUUID(),
      sender: "user",
      text,
      timestamp: getFormattedTime(),
      createdAt: new Date().getTime(),
      replyToText: replyingTo ? plainJournalCitations(replyingTo.text) : undefined,
      replyToSender: replyingTo ? replyingTo.sender : undefined,
      journal: journal ?? undefined,
    };
    const updatedMessages = [...messages, userMsg];
    unsavedMessagesRef.current.set(userMsg.id, textToSend ? null : selectedMood);

    // Optimistic UI: show the sent bubble and clear the composer before any
    // authentication, session creation, or database round trips begin.
    setMessages(updatedMessages);
    if (!textToSend) {
      setInputValue("");
      setAttachedJournal(null);
    }
    setSelectedMood(null);
    setReplyingTo(null);
    // The chat has moved on, so close an untouched offer. The header button stays.
    setJournalOffer((current) => current?.edited && current.status === "ready" ? current : null);

    setThinkingPhraseIndex((current) => {
      let next = Math.floor(Math.random() * THINKING_PHRASES.length);
      if (next === current) next = (next + 1) % THINKING_PHRASES.length;
      return next;
    });
    setIsTyping(false);
    await deliver(updatedMessages);
  };

  /** Saves whatever is not saved yet, then asks for the reply. Also used by Try again. */
  const deliver = async (chat: Message[]) => {
    const latest = chat.at(-1);
    if (latest?.sender !== "user") return;
    const text = latest.text;
    setSendingId(latest.id);
    setReplyProblem(null);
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
        const title = latest.journal ? `Journal: ${latest.journal.title}` : words.slice(0, 4).join(" ") + (words.length > 4 ? "..." : "");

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

      // 2. Save the already-rendered messages, with any that failed to save before.
      for (const message of chat) {
        if (!unsavedMessagesRef.current.has(message.id)) continue;
        const { error: msgErr } = await neon
          .from("chat_messages")
          .insert({
            session_id: sessionId,
            sender: "user",
            text: await encryptChatPayload(uid, {
              text: message.text,
              replyToText: message.replyToText,
              replyToSender: message.replyToSender,
              journal: message.journal,
            }),
          });
        if (msgErr) {
          console.error("Error saving user message:", msgErr);
          break;
        }
        const mood = unsavedMessagesRef.current.get(message.id);
        unsavedMessagesRef.current.delete(message.id);
        if (mood) void saveMoodFromChat(message.id, mood, message.text, message.createdAt ?? new Date().getTime());
      }

      // Reload sidebar list
      loadRecentChats(uid);

      // 3. Query companion response
      if (sessionId) await simulateBotResponse(text, chat, sessionId, uid);
    } catch (err) {
      console.error("Error sending message:", err);
      signalChat("failed");
      setReplyProblem("connection");
      setIsTyping(false);
    } finally {
      setSendingId((current) => current === latest.id ? null : current);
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
    setReplyingTo(null);
    setSelectedMood(null);
    setAttachedJournal(null);
    setJournalOffer(null);
    setStoppedNotice("");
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

  const renderChatRow = (chat: RecentChat) => {
    const isPinned = pinnedChatIds.includes(chat.id);
    const isCurrent = currentSessionId === chat.id;
    return (
      <div key={chat.id} className={`group flex w-full items-center rounded-[10px] ${isCurrent ? "bg-[#e8e6fd]" : "hover:bg-[#ecebf5]"}`}>
        {editingChatId === chat.id ? (
          <>
            <input autoFocus value={editingChatTitle} onChange={(event) => setEditingChatTitle(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void saveRenameChat(chat.id); if (event.key === "Escape") cancelRenameChat(); }} className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-[15px] text-[#1d2030] outline-none" aria-label="Conversation title" />
            <button type="button" onClick={() => void saveRenameChat(chat.id)} aria-label="Save name" className="grid h-9 w-8 place-items-center text-[#635bdf]"><Check size={16} weight="bold" /></button>
            <button type="button" onClick={cancelRenameChat} aria-label="Cancel rename" className="mr-1 grid h-9 w-8 place-items-center text-[#5d5f72]"><XCircle size={17} /></button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => handleChatRowClick(chat)} onPointerDown={() => startChatLongPress(chat)} onPointerUp={clearChatLongPress} onPointerCancel={clearChatLongPress} onContextMenu={(event) => event.preventDefault()} aria-current={isCurrent ? "true" : undefined} className={`min-w-0 flex-1 touch-pan-y select-none truncate px-3 py-2.5 text-left text-[15px] lg:py-[7px] ${isCurrent ? "font-semibold text-[#5148cf]" : "text-[#1d2030]"}`}>{chat.title}</button>
            <div className="hidden shrink-0 items-center pr-1 lg:group-focus-within:flex lg:group-hover:flex">
              <button type="button" onClick={() => togglePinChat(chat.id)} aria-label={`${isPinned ? "Unpin" : "Pin"} ${chat.title}`} title={isPinned ? "Unpin conversation" : "Pin conversation"} className="grid h-8 w-7 place-items-center text-[#5d5f72] hover:text-[#635bdf]"><PushPin size={16} weight={isPinned ? "fill" : "regular"} /></button>
              <button type="button" onClick={() => startRenameChat(chat)} aria-label={`Rename ${chat.title}`} title="Rename conversation" className="grid h-8 w-7 place-items-center text-[#5d5f72] hover:text-[#635bdf]"><PencilSimple size={16} /></button>
              <button type="button" onClick={async () => { if (window.confirm(`Delete chat "${chat.title}"?`)) await handleDeleteChat(chat.id); }} aria-label={`Delete ${chat.title}`} title="Delete conversation" className="grid h-8 w-7 place-items-center text-[#5d5f72] hover:text-rose-600"><Trash size={16} /></button>
            </div>
          </>
        )}
      </div>
    );
  };

  const searchTerm = conversationSearch.trim().toLowerCase();
  const visibleChats = searchTerm
    ? recentChats.filter((chat) => `${chat.title} ${chat.preview} ${chat.searchText}`.toLowerCase().includes(searchTerm))
    : recentChats;
  const pinnedChats = visibleChats.filter((chat) => pinnedChatIds.includes(chat.id));
  const otherChats = visibleChats.filter((chat) => !pinnedChatIds.includes(chat.id));

  const chatSidebar = (
    <div className="flex h-full min-h-0 flex-col px-2 pb-2 pt-2">
      <div className="flex items-center justify-between pb-1.5 pl-3">
        <p className="text-lg font-bold tracking-tight text-[#5148cf]">JomLuah</p>
        <button type="button" onClick={toggleConversationSidebar} aria-label="Collapse conversation sidebar" title="Collapse conversation sidebar" className="hidden h-10 w-10 place-items-center rounded-xl text-[#5d5f72] transition-colors hover:bg-[#ecebf5] hover:text-[#635bdf] lg:grid"><SidebarSimple size={21} /></button>
        <button type="button" onClick={closeHistory} aria-label="Close conversation history" className="grid h-10 w-10 place-items-center rounded-xl text-[#5d5f72] hover:bg-[#ecebf5] lg:hidden"><X size={19} weight="bold" /></button>
      </div>
      <SidebarTabs />
      <button type="button" data-guide="new-chat" onClick={startNewChat} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#635bdf] py-3 text-[15px] font-semibold text-white transition-colors hover:bg-[#524ac9] lg:mt-2 lg:py-2">
        <Plus size={18} weight="bold" /> New chat
      </button>
      <label className="mt-1 flex items-center gap-3 rounded-xl px-3 text-[#5d5f72] focus-within:ring-2 focus-within:ring-[#635bdf]">
        <MagnifyingGlass size={20} aria-hidden="true" />
        <input value={conversationSearch} onChange={(event) => setConversationSearch(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape") setConversationSearch(""); }} placeholder="Search conversations" aria-label="Search conversations" className="min-w-0 flex-1 bg-transparent py-2.5 text-base text-[#1d2030] outline-none placeholder:text-[#5d5f72] lg:py-[7px] lg:text-[15px]" />
      </label>
      <div data-chat-list className="scrollbar-thin -mx-2 mt-1 min-h-0 flex-1 overflow-y-auto px-2">
        {[
          { label: "Pinned", chats: pinnedChats, isCollapsed: isPinnedCollapsed, toggle: togglePinned },
          { label: "Recent", chats: otherChats, isCollapsed: isRecentCollapsed, toggle: toggleRecent },
        ].map(({ label, chats, isCollapsed, toggle }) => {
          if (chats.length === 0) return null;
          // A search always shows its matches, even in a closed group.
          const isOpen = !isCollapsed || Boolean(searchTerm);
          return (
            <section key={label} className="pt-1.5">
              <h2>
                <button type="button" onClick={toggle} disabled={Boolean(searchTerm)} aria-expanded={isOpen} className="flex w-full items-center gap-1.5 rounded-[10px] px-3 py-2.5 text-left text-[13px] font-semibold text-[#5d5f72] transition-colors enabled:hover:bg-[#ecebf5] enabled:hover:text-[#5148cf] lg:py-1.5">
                  {label}
                  <CaretRight size={12} weight="bold" aria-hidden="true" className={`transition-transform motion-reduce:transition-none ${isOpen ? "rotate-90" : ""}`} />
                </button>
              </h2>
              {isOpen && <div className="space-y-px">{chats.map(renderChatRow)}</div>}
            </section>
          );
        })}
        {chatHistoryError ? (
          <p role="alert" className="px-3 py-4 text-sm leading-relaxed text-rose-600">{chatHistoryError}</p>
        ) : visibleChats.length === 0 && (
          <p className="px-3 py-4 text-sm leading-relaxed text-[#5d5f72]">{searchTerm ? "No matching conversations" : "Your conversations will appear here."}</p>
        )}
      </div>
      <div className="mt-1 border-t border-[#e4e2ee] pt-1.5">
        <button type="button" onClick={() => { if (isHistoryOpen) closeHistory(); startGuide(); }} className={sideRow}><Star size={21} className="text-[#5d5f72]" /> Take the tour</button>
        <CounsellorLine onOpen={() => setIsPersonalizationOpen(true)} />
        <button type="button" data-guide="settings" onClick={() => setIsPersonalizationOpen(true)} className={sideRow}><GearSix size={21} className="text-[#5d5f72]" /> Settings</button>
        <button type="button" data-guide="logout" onClick={handleChatLogout} className={`${sideRow} !text-rose-600 hover:!bg-rose-50`}><SignOut size={21} weight="duotone" /> Logout</button>
      </div>
    </div>
  );

  const composer = (
    <div className="w-full">
      {replyingTo && (
        <div className="mb-2 flex items-center justify-between gap-3 rounded-2xl bg-[#f3f2fe] py-2 pl-4 pr-2 text-left text-sm text-[#1d2030]">
          <span className="min-w-0 truncate"><span className="font-semibold text-[#5148cf]">Replying to Proxima: </span>{plainJournalCitations(replyingTo.text)}</span>
          <button type="button" onClick={() => setReplyingTo(null)} aria-label="Cancel reply" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[#5d5f72] hover:bg-white"><X size={16} weight="bold" /></button>
        </div>
      )}
      <div data-guide="composer" className="rounded-[28px] border border-[#dcd9ee] bg-white p-2 shadow-[0_10px_32px_rgba(78,71,199,0.10)] transition-colors focus-within:border-[#635bdf]">
        {attachedJournal && <div data-guide="attached" className="mb-1.5"><JournalCard journal={attachedJournal} userId={chatUserId ?? undefined} onRemove={() => setAttachedJournal(null)} /></div>}
        <div className="flex items-end gap-1 sm:gap-2">
          <textarea
            ref={inputRef}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                handleSendMessage();
              }
            }}
            rows={1}
            aria-label="Message Proxima"
            placeholder={attachedJournal ? "Add something, or just send it…" : hasMessages ? "Reply to Proxima…" : "Share what’s on your mind…"}
            className={`scrollbar-thin max-h-48 min-w-0 flex-1 resize-none bg-transparent px-3 py-2.5 text-left text-[16px] leading-6 text-[#1d2030] outline-none placeholder:text-[#6f7183] ${hasMessages ? "min-h-11" : "min-h-[72px]"}`}
          />
          <JournalButton onClick={() => setIsJournalPickerOpen(true)} disabled={!chatUserId} />
          <button type="button" onClick={() => isTyping ? handleStopMessage() : handleSendMessage()} disabled={!isTyping && !inputValue.trim() && !attachedJournal} title={isTyping ? "Stop" : "Send"} aria-label={isTyping ? "Stop message" : "Send message"} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#635bdf] text-white transition-colors hover:bg-[#524ac9] disabled:bg-[#ebe9f8] disabled:text-[#8c88b8]">
            {isTyping ? <Stop size={17} weight="fill" /> : <ArrowUp size={20} weight="bold" />}
          </button>
        </div>
        {!hasMessages && (
          <div data-guide="moods" className="mt-3 grid grid-cols-4 gap-1.5 px-1 pb-1.5 sm:flex sm:items-center sm:gap-2.5 sm:px-2" role="group" aria-label="Start with how you feel">
            <span className="mr-1 hidden pl-2 text-sm text-[#5d5f72] sm:inline">I’m feeling</span>
            {MOOD_STARTERS.map((mood) => (
              <button key={mood.name} type="button" onClick={() => pickMood(mood.name)} aria-pressed={selectedMood === mood.name} className={`flex h-10 items-center justify-center gap-1 rounded-full text-[13px] font-medium transition-colors sm:gap-1.5 sm:pl-1.5 sm:pr-3 sm:text-sm ${selectedMood === mood.name ? "bg-[#635bdf] text-white" : "bg-[#f3f2fe] text-[#1d2030] hover:bg-[#e3e0fd]"}`}>
                <Image src={mood.image} alt="" width={28} height={26} className="h-[22px] w-6 object-contain sm:h-[26px] sm:w-7" />
                {mood.name}
              </button>
            ))}
          </div>
        )}
      </div>
      {stoppedNotice && (
        <div role="status" className="mt-2 flex items-center justify-between gap-3 rounded-2xl bg-[#f3f2fe] px-4 py-2.5 text-left text-sm text-[#1d2030]">
          <span>{stoppedNotice}</span>
          <button type="button" onClick={() => { setStoppedNotice(""); inputRef.current?.focus(); }} className="font-semibold text-[#5148cf] hover:underline">Try again</button>
        </div>
      )}
    </div>
  );

  const safetyNotice = (
    <p data-guide="safety" className="mx-auto max-w-[680px] pt-1.5 text-center text-xs leading-[1.4] text-[#5d5f72]">AI reviews possible signs of suicide risk in your chat. If it identifies current risk to you, your assigned counsellor may receive an alert without your message or diary. Alerts can be missed or delayed.</p>
  );

  if (!isAuthReady) {
    return (
      <main data-session-check className="min-h-screen flex items-center justify-center bg-white px-5 py-10 text-[#5d5f72]">
        <section role="status" aria-live="polite" className="flex flex-col items-center gap-4 text-[15px]">
          <ProximaOrb size={72} state="composing" />
          <span>Checking your secure session…</span>
        </section>
      </main>
    );
  }

  const shownMessages = messages.filter((msg) => !(isTyping && msg.sender === "bot" && !msg.text.trim()));
  const lastBotMessageId = [...shownMessages].reverse().find((msg) => msg.sender === "bot")?.id;
  const lastUserMessageId = [...messages].reverse().find((msg) => msg.sender === "user")?.id;
  const unanswered = sendingId || isTyping || stoppedNotice ? null : unansweredMessage(messages);
  const said = messages.filter((msg) => msg.sender === "user").map((msg) => [msg.journal?.title, msg.text].filter(Boolean).join("\n"));
  // A message about being at risk always gets the helplines, even with no connection.
  const unansweredText = unanswered ? offlineSafetyReply(said.at(-1) ?? "", said.slice(-3, -1)) ?? replyProblemText(replyProblem) : "";
  const savedToJournal = Boolean(lastUserMessageId) && lastUserMessageId === journalSavedAfter;
  const currentTitle = recentChats.find((chat) => chat.id === currentSessionId)?.title;
  const latestChat = [...recentChats].sort((a, b) => new Date(b.lastActivity).getTime() - new Date(a.lastActivity).getTime())[0];
  const actionButton = "grid h-9 w-8 place-items-center rounded-lg transition-colors hover:bg-[#f3f2fe] hover:text-[#635bdf]";

  return (
    <div className="h-dvh overflow-clip bg-white font-sans antialiased">
      <div className={`chat-shell-grid grid h-full min-h-0 overflow-hidden ${isConversationSidebarCollapsed ? "is-collapsed" : ""}`}>
      {/* The icon rail shows only when collapsed. It stays mounted because it also runs the idle sign-out. */}
      <div className="hidden min-h-0 overflow-hidden border-r border-[#ebe9f3] bg-[#f7f7fb] lg:block">
        <div className={isConversationSidebarCollapsed ? "h-full" : "hidden"}>
          <AppSidebar isDarkMode={isDarkMode} isSidebarOpen={false} onCloseSidebar={() => {}} theme={theme} hideHomeLogo />
        </div>
        {!isConversationSidebarCollapsed && <aside className="h-full w-[280px]" aria-label="Conversation history">{chatSidebar}</aside>}
      </div>

      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden bg-white">
        <div className="relative z-10 flex-1 h-full min-h-0 overflow-clip flex">
        <section className="flex min-h-0 min-w-0 flex-1 flex-col">
        <main className="relative z-10 mx-auto flex min-h-0 w-full flex-1 flex-col overflow-hidden pb-[84px] lg:pb-0">
          {!hasMessages && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[62%] bg-[radial-gradient(ellipse_at_50%_18%,#e9e6ff_0%,#f6f5ff_42%,transparent_72%)]" />}
          <header className={`relative z-20 flex h-12 shrink-0 items-center gap-2 px-3 ${hasMessages ? "border-b border-[#eeecf7]" : ""}`}>
            <button type="button" onClick={openHistory} aria-label="Open conversation history" title="Open conversation history" className="grid h-11 w-11 place-items-center rounded-xl text-[#5d5f72] hover:bg-[#f3f2fe] hover:text-[#635bdf] lg:hidden">
              <SidebarSimple size={22} />
            </button>
            {isConversationSidebarCollapsed && <button type="button" onClick={toggleConversationSidebar} aria-label="Expand conversation sidebar" title="Expand conversation sidebar" className="hidden h-11 w-11 place-items-center rounded-xl text-[#5d5f72] hover:bg-[#f3f2fe] hover:text-[#635bdf] lg:grid"><SidebarSimple size={22} /></button>}
            <p className="min-w-0 flex-1 truncate px-2 text-[15px] font-semibold text-[#5148cf]">{hasMessages ? currentTitle : ""}</p>
            {lastUserMessageId && (
              <button type="button" data-guide="save-chat" onClick={() => void draftJournalFromChat()} disabled={isTyping || savedToJournal || journalOffer?.status === "drafting" || journalOffer?.status === "ready"} aria-label={savedToJournal ? "Saved to journal" : "Save to journal"} title={savedToJournal ? "Saved to journal" : "Save this chat to your journal"} className="flex h-11 shrink-0 items-center gap-2 rounded-xl px-3 text-[15px] font-semibold text-[#5148cf] transition-colors hover:bg-[#f3f2fe] disabled:text-[#74768a] disabled:hover:bg-transparent">
                {savedToJournal ? <Check size={20} weight="bold" /> : <BookBookmark size={21} weight="duotone" />}
                <span className="hidden sm:inline">{savedToJournal ? "Saved to journal" : "Save to journal"}</span>
              </button>
            )}
            {hasMessages && <button type="button" data-guide="new-chat" onClick={startNewChat} aria-label="Start a new chat" title="New chat" className={`h-11 w-11 place-items-center rounded-xl text-[#5d5f72] hover:bg-[#f3f2fe] hover:text-[#635bdf] ${isConversationSidebarCollapsed ? "grid" : "grid lg:hidden"}`}><Plus size={22} /></button>}
          </header>
          {hasMessages && conversationTopics.length > 1 && (
            <aside data-guide="topic-map" className="pointer-events-auto absolute right-2 top-1/2 z-50 hidden -translate-y-1/2 flex-col items-end opacity-60 transition-opacity duration-200 hover:opacity-100 xl:flex" aria-label="Conversation topics">
              <div className="flex max-h-[44vh] flex-col items-end gap-2 overflow-y-auto px-1 py-2 scrollbar-none">
                {conversationTopics.map((topic) => {
                  const showLabel = (element: HTMLElement) => {
                    const rect = element.getBoundingClientRect();
                    setHoveredTopic({ id: topic.id, label: topic.label, top: rect.top + rect.height / 2, right: window.innerWidth - rect.left + 8 });
                  };
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => scrollToTopic(topic.id)}
                      onPointerEnter={(event) => showLabel(event.currentTarget)}
                      onPointerLeave={() => setHoveredTopic(null)}
                      onFocus={(event) => showLabel(event.currentTarget)}
                      onBlur={() => setHoveredTopic(null)}
                      aria-label={`Go to topic ${topic.number}: ${topic.label}`}
                      className="group relative flex items-center rounded-full px-1.5 py-1"
                    >
                      <span className={`block h-1 rounded-full transition-all duration-200 ${activeTopicId === topic.id ? "w-6 bg-[#635bdf]" : "w-3 bg-[#b8b7c2] group-hover:w-5 group-hover:bg-[#817be0]"}`} />
                    </button>
                  );
                })}
              </div>
            </aside>
          )}
          {hoveredTopic && typeof document !== "undefined" && createPortal(
            <span role="tooltip" className="pointer-events-none fixed z-[100] -translate-y-1/2 whitespace-nowrap rounded-lg bg-white px-3 py-2 text-[13px] text-[#1d2030] shadow-[0_8px_24px_rgba(39,41,54,0.14)] ring-1 ring-[#e5e4eb]" style={{ top: hoveredTopic.top, right: hoveredTopic.right }}>
              {hoveredTopic.label}
            </span>,
            document.body,
          )}

          {!hasMessages ? (
            /* --- NEW CHAT --- */
            <div className="scrollbar-thin relative z-10 min-h-0 flex-1 overflow-y-auto">
              <div className="mx-auto flex min-h-full w-full max-w-[776px] flex-col items-center justify-center px-4 pb-6 text-center sm:px-6 lg:pb-10">
                <ProximaOrb size={124} state={inputValue.trim() ? "listening" : "composing"} />
                <h1 className="mb-8 mt-6 text-balance text-[30px] font-semibold leading-[1.15] tracking-[-0.035em] text-[#3c3489] sm:text-[42px]">
                  {getGreeting()}{firstName ? `, ${firstName}` : ""}
                  <span className="block text-[#635bdf]">What’s on your mind?</span>
                </h1>
                {composer}
                <div className="mt-3">{safetyNotice}</div>
                {latestChat && (
                  <button type="button" onClick={() => handleLoadChat(latestChat.id)} className="mt-7 flex max-w-full items-center gap-2 rounded-full px-4 py-2.5 text-[15px] text-[#5d5f72] transition-colors hover:bg-[#f3f2fe] hover:text-[#5148cf]">
                    <span className="shrink-0">Continue last chat:</span>
                    <span className="truncate font-semibold text-[#5148cf]">{latestChat.title}</span>
                    <ArrowRight size={16} weight="bold" className="shrink-0 text-[#5148cf]" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
            {/* --- CONVERSATION --- */}
            <div ref={messagesScrollRef} onScroll={(event) => trackReadingPosition(event.currentTarget)} className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
              <div className="mx-auto w-full max-w-[800px] px-4 pb-6 pt-2 sm:px-6">
              {shownMessages.map((msg) => (
                <div key={msg.id} ref={(node) => { messageRefs.current[msg.id] = node; }} className={`flex w-full flex-col py-2 text-left animate-fade-slide-up ${msg.sender === "user" ? "items-end" : "items-start"}`}>
                  {msg.sender === "user" ? (
                    <>
                      {msg.journal && <div className="mb-1.5 w-[340px] max-w-[88%]"><JournalCard journal={msg.journal} userId={chatUserId ?? undefined} /></div>}
                      <div className="max-w-[88%] break-words rounded-[20px] rounded-br-md bg-[#635bdf] px-4 py-2 text-[16px] leading-[1.5] text-white sm:max-w-[80%]">
                        {msg.replyToText && (
                          <div className="mb-2 border-l-2 border-white/60 pl-3 text-sm text-white/90">
                            <span className="block font-semibold">Replying to {msg.replyToSender === "bot" ? "Proxima" : "You"}</span>
                            <span className="line-clamp-1">{msg.replyToText}</span>
                          </div>
                        )}
                        {renderFormattedText(msg.text)}
                      </div>
                      <span className="mt-1 px-1 text-[13px] text-[#5d5f72]">{msg.timestamp}</span>
                      {moodLog?.messageId === msg.id && (
                        <div role="status" data-guide={moodLog.checkin === "saved" ? "mood-saved" : undefined} className="mt-1.5 flex max-w-full flex-wrap items-center justify-end gap-x-2.5 gap-y-1 px-1 text-sm text-[#5d5f72]">
                          {moodLog.checkin === "saving" && <span>Saving your mood…</span>}
                          {moodLog.checkin === "failed" && <><span>Your mood could not be saved.</span><button type="button" onClick={() => void saveMoodFromChat(moodLog.messageId, moodLog.mood, moodLog.text, moodLog.timestamp)} className="py-1 font-semibold text-[#5148cf] hover:underline">Try again</button></>}
                          {moodLog.checkin === "undone" && <span>Mood removed</span>}
                          {(moodLog.checkin === "saved" || moodLog.checkin === "undoing") && (
                            <>
                              <span className="flex items-center gap-1.5 font-semibold text-[#1d2030]"><Image src={moodImage(moodLog.mood)} alt="" width={24} height={22} className="h-[22px] w-6 object-contain" />{moodLog.inDiary ? `Saved to journal: ${moodLog.mood}` : `Mood saved: ${moodLog.mood}. No diary entry yet.`}</span>
                              {!moodLog.inDiary && journalOffer?.status !== "ready" && journalOffer?.status !== "drafting" && <button type="button" data-guide="mood-diary" disabled={isTyping} onClick={() => addMoodToJournal(moodLog)} className="py-1 font-semibold text-[#5148cf] hover:underline disabled:opacity-60">Add to journal</button>}
                              <button type="button" disabled={moodLog.checkin === "undoing"} onClick={() => void undoMoodFromChat(moodLog)} className="py-1 font-semibold text-[#5148cf] hover:underline disabled:opacity-60">Undo</button>
                              <span className="w-full text-right text-[13px]">An assigned counsellor can see this mood, not your message.</span>
                            </>
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="mb-1 flex items-center gap-2 text-[15px] font-semibold text-[#5148cf]">
                        <ProximaOrb size={28} state="composing" paused={msg.id !== lastBotMessageId || isTyping} />
                        Proxima
                      </div>
                      {msg.memorySaved && (
                        <div role="status" className="mb-2 flex items-center gap-2 text-sm text-[#5d5f72]">
                          <BookOpen size={18} />
                          <span>Memory updated</span>
                        </div>
                      )}
                      <div className="w-full break-words text-[16px] leading-[1.55] text-[#1d2030] [&_strong]:text-[#5148cf]">{renderFormattedText(readJournalCitations(msg.text, msg.id === lastBotMessageId).text)}</div>
                      {chatUserId && msg.text.includes("[Journal:") && readJournalCitations(msg.text).sources.length > 0 && (
                        <JournalSources
                          latest={msg.id === lastBotMessageId}
                          userId={chatUserId}
                          sources={readJournalCitations(msg.text).sources}
                          onTalk={(journal) => { setAttachedJournal(journal); inputRef.current?.focus(); }}
                        />
                      )}
                      {msg.options && (
                        <div className="mt-4 flex flex-wrap gap-2">
                          {msg.options.map((option) => (
                            <button key={option} type="button" onClick={() => handleOptionClick(option)} className="rounded-full border border-[#dcd9ee] px-4 py-2 text-[15px] font-medium text-[#1d2030] transition-colors hover:border-[#a9a3f0] hover:bg-[#f3f2fe]">{option}</button>
                          ))}
                        </div>
                      )}
                      {msg.text && (
                        <div data-guide={msg.id === lastBotMessageId ? "reply-tools" : undefined} className="-ml-2 mt-1 flex items-center text-[#5d5f72]">
                          <button type="button" onClick={() => void copyMessage(msg)} className={actionButton} title="Copy" aria-label={copiedMessageId === msg.id ? "Copied" : "Copy message"}>{copiedMessageId === msg.id ? <Check size={18} weight="bold" className="text-[#635bdf]" /> : <Copy size={18} />}</button>
                          <button type="button" onClick={() => submitFeedback(msg.id, 1)} className={`${actionButton} ${msg.feedback === 1 ? "text-[#635bdf]" : ""}`} title="Helpful response" aria-label="Helpful response" aria-pressed={msg.feedback === 1}><ThumbsUp size={18} weight={msg.feedback === 1 ? "fill" : "regular"} /></button>
                          <button type="button" onClick={() => submitFeedback(msg.id, -1)} className={`${actionButton} ${msg.feedback === -1 ? "text-[#635bdf]" : ""}`} title="Unhelpful response" aria-label="Unhelpful response" aria-pressed={msg.feedback === -1}><ThumbsDown size={18} weight={msg.feedback === -1 ? "fill" : "regular"} /></button>
                          <button type="button" onClick={() => { setReplyingTo(msg); inputRef.current?.focus(); }} className={actionButton} title="Reply to this message" aria-label="Reply to this message"><ArrowBendUpLeft size={18} /></button>
                          <span className="pl-1.5 text-[13px]">{msg.timestamp}</span>
                        </div>
                      )}
                    </>
                  )}
                </div>
              ))}

              {unanswered && (
                <div role="status" className="flex w-full flex-col items-start py-2 text-left animate-fade-slide-up">
                  <div className="mb-1 flex items-center gap-2 text-[15px] font-semibold text-[#5148cf]"><ProximaOrb size={28} state="composing" paused />Proxima</div>
                  <div className="w-full break-words text-[16px] leading-[1.55] text-[#1d2030] [&_strong]:text-[#5148cf]">{renderFormattedText(unansweredText)}</div>
                  <button type="button" onClick={() => void deliver(messages)} className="mt-3 h-11 rounded-xl bg-[#635bdf] px-5 text-[15px] font-semibold text-white transition-colors hover:bg-[#524ac9]">Try again</button>
                </div>
              )}

              {journalOffer && !isTyping && (
                <ChatJournalCard
                  offer={journalOffer}
                  onEdit={() => setJournalOffer((current) => current && { ...current, edited: true })}
                  onSave={saveChatToJournal}
                  onDecline={() => setJournalOffer((current) => current && { ...current, status: "declined" })}
                />
              )}

              {isTyping && (
                <div className="flex items-center gap-3 py-2 animate-fade-slide-up">
                  <ProximaOrb size={40} state="solving" />
                  <span key={THINKING_PHRASES[thinkingPhraseIndex]} role="status" className="text-base text-[#5d5f72] animate-fade-in-up">
                    {THINKING_PHRASES[thinkingPhraseIndex]}
                  </span>
                </div>
              )}
              </div>
            </div>
            <ScrollButtons key={currentSessionId} paneRef={messagesScrollRef} topLabel="Go to first message" bottomLabel="Go to latest message" onJump={(toTop) => { readingUpRef.current = toTop; jumpedUpAtRef.current = toTop ? performance.now() : 0; }} className="right-1.5 xl:right-12" />
            <div className="mx-auto w-full max-w-[848px] shrink-0 px-3 pb-2 pt-1 sm:px-4">
              {composer}
              {safetyNotice}
            </div>
            </>
          )}
        </main>

        </section>

        {/* Mobile: the same history becomes an accessible slide-over. */}
        {(isHistoryOpen || isHistoryClosing) && (
          <div className={`lg:hidden fixed inset-0 z-50 transition-opacity duration-280 ${isHistoryClosing ? "pointer-events-none opacity-0" : "animate-backdrop-fade opacity-100"}`}>
            <button onClick={closeHistory} className="absolute inset-0 h-full w-full bg-black/30 backdrop-blur-xs" aria-label="Close conversation history" />
            <aside id="conversation-history-mobile" className={`absolute bottom-0 left-0 top-0 flex w-80 max-w-[88vw] flex-col overflow-hidden rounded-r-[24px] bg-[#f7f7fb] shadow-[18px_0_40px_rgba(39,41,54,0.18)] transition-[transform,opacity] duration-280 ease-out ${isHistoryClosing ? "-translate-x-full opacity-0" : "animate-chat-history-in translate-x-0 opacity-100"}`} aria-label="Conversation history">
              {chatSidebar}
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
      {isJournalPickerOpen && chatUserId && (
        <JournalPicker
          userId={chatUserId}
          onClose={() => setIsJournalPickerOpen(false)}
          onPick={(journal) => {
            setAttachedJournal(journal);
            setIsJournalPickerOpen(false);
            window.requestAnimationFrame(() => inputRef.current?.focus());
          }}
        />
      )}
      {isPersonalizationOpen && <SettingsModal onClose={() => setIsPersonalizationOpen(false)} />}
    </div>
  );
}

function parseInlineMarkdown(text: string) {
  // Regex to split by bold markers (**) and italic markers (*)
  const parts = text.split(/(\*\*.*?\*\*|\*.*?\*|⟦\d+⟧)/g);
  return parts.map((part, idx) => {
    if (/^⟦\d+⟧$/.test(part)) {
      return <sup key={idx} className="mx-0.5 inline-grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#e4e1fd] px-1 align-[3px] text-[12px] font-semibold leading-none text-[#5148cf]"><span className="sr-only">Journal source </span>{part.slice(1, -1)}</sup>;
    }
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={idx} className="font-bold">{part.slice(2, -2)}</strong>;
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
        return <hr key={blockIdx} className="my-4 border-t border-[#e7e5ef]" />;

      case "heading": {
        const level = block.level || 3;
        const headingMatch = block.lines[0].match(/^(#{1,6})\s+(.*)$/);
        const content = headingMatch ? headingMatch[2] : block.lines[0];
        const headingClass = level === 1 ? "mt-4 mb-1.5 block text-[20px] font-semibold leading-snug text-[#5148cf] first:mt-0" 
                             : level === 2 ? "mt-4 mb-1.5 block text-[18px] font-semibold leading-snug text-[#5148cf] first:mt-0"
                             : "mt-3.5 mb-1 block text-[16px] font-semibold leading-snug text-[#5148cf] first:mt-0";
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
          <ul key={blockIdx} className="my-1 list-disc pl-6 marker:text-[#777887]">
            <li>{parseInlineMarkdown(content)}</li>
          </ul>
        );
      }

      case "number": {
        const numberMatch = block.lines[0].match(/^\d+\.\s+(.*)$/);
        const content = numberMatch ? numberMatch[1] : block.lines[0];
        return (
          <ol key={blockIdx} start={Number.parseInt(block.lines[0], 10) || 1} className="my-1 list-decimal pl-6 marker:text-[#777887]">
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
          <div key={blockIdx} className="overflow-x-auto my-3 rounded-xl border border-[#e7e5ef]">
            <table className="min-w-full divide-y divide-neutral-200/20 dark:divide-white/5 text-left text-[15px]">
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
        if (!block.lines[0].trim()) return null;
        return (
          <p key={blockIdx} className="my-2.5 first:mt-0 last:mb-0">
            {parseInlineMarkdown(block.lines[0])}
          </p>
        );
    }
  });
}
