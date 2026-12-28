"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { neon as neon } from "../lib/neonClient";
import { useInactivityLogout } from "../lib/useInactivityLogout";
import { clearChatEncryptionKeys } from "../lib/chatEncryption";
import {
  ChatCircleDots,
  Notebook,
  ClockCounterClockwise,
  SignOut,
  X,
  Lightbulb,
  CaretLeft,
  Sparkle,
  SidebarSimple,
  GearSix,
  Star,
  ChartLineUp,
} from "@phosphor-icons/react";
import type { ThemeTokens } from "./useAppTheme";
import { CounsellorLine } from "./YourCounsellor";
import SettingsModal from "./SettingsModal";
import { startGuide } from "../lib/guideTour";
import { HappyEmoji, GoodEmoji, OkayEmoji, SadEmoji } from "../dashboard/ResponsiveAssets";

export const navItems = [
  { href: "/chat", label: "Companion AI", icon: ChatCircleDots },
  { href: "/journal", label: "Journal", icon: Notebook },
  { href: "/memories", label: "Memories", icon: ClockCounterClockwise },
  { href: "/moodanalysis", label: "Mood analysis", icon: ChartLineUp },
  { href: "/ideaboard", label: "Idea Board", icon: Lightbulb },
];

const SIDEBAR_KEY = "jomluah:conversation-sidebar-collapsed";
const sidebarListeners = new Set<() => void>();
const watchSidebar = (listener: () => void) => {
  sidebarListeners.add(listener);
  return () => { sidebarListeners.delete(listener); };
};

/** An open or closed choice that this browser remembers. */
export function useCollapsed(key: string) {
  const collapsed = useSyncExternalStore(watchSidebar, () => window.localStorage.getItem(key) === "true", () => false);
  const toggle = () => {
    window.localStorage.setItem(key, String(!collapsed));
    sidebarListeners.forEach((listener) => listener());
  };
  return [collapsed, toggle] as const;
}

/** One open or closed sidebar choice, shared by Companion AI and every other page. */
export const useSidebarCollapsed = () => useCollapsed(SIDEBAR_KEY);

export const sideRow = "flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 lg:py-[7px] text-left text-[15px] font-medium text-[#1d2030] transition-colors hover:bg-[#ecebf5]";

/** The labelled tabs at the top of the sidebar, the same on every page. */
export function SidebarTabs() {
  const pathname = usePathname();
  return (
    <nav className="hidden space-y-px lg:block" aria-label="Main navigation">
      {navItems.map(({ href, label, icon: Icon }) => {
        const active = pathname === href;
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`${sideRow} ${active ? "bg-[#e8e6fd] font-semibold !text-[#5148cf] hover:bg-[#e8e6fd]" : ""}`}>
            <Icon size={21} weight="duotone" className={active ? "text-[#635bdf]" : "text-[#5d5f72]"} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

interface AppSidebarProps {
  isDarkMode: boolean;
  onToggleDarkMode?: () => void;
  isSidebarCollapsed?: boolean;
  onToggleSidebarCollapsed?: () => void;
  isSidebarOpen: boolean;
  onCloseSidebar: () => void;
  theme: ThemeTokens;
  hideHomeLogo?: boolean;
}

export default function AppSidebar({
  isDarkMode,
  isSidebarOpen,
  onCloseSidebar,
  theme,
  hideHomeLogo = false,
}: AppSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, toggleCollapsed] = useSidebarCollapsed();
  const [personalising, setPersonalising] = useState(false);

  const logout = async () => {
    document.cookie = "jl_ob=; path=/; max-age=0; SameSite=Lax";
    clearChatEncryptionKeys();
    try {
      await neon.auth.signOut();
    } finally {
      router.replace("/login");
    }
  };

  // Auto sign-out after a period of inactivity to protect private data on unattended devices.
  useInactivityLogout();

  // Allow closing the mobile drawer with Escape
  useEffect(() => {
    if (!isSidebarOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseSidebar();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSidebarOpen, onCloseSidebar]);

  const navLinkClass = (isActive: boolean, collapsed: boolean) => `group flex items-center gap-3 rounded-xl text-sm transition ${
    collapsed ? "grid h-11 w-11 place-items-center rounded-xl px-0 py-0" : "px-3 py-2.5"
  } ${
    isActive
      ? "bg-[#6366F1]/10 text-[#6366F1] font-bold"
      : `font-medium ${isDarkMode ? "text-neutral-400 hover:bg-white/5 hover:text-white" : "text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900"}`
  }`;

  const renderNavLinks = (collapsed: boolean) => navItems.map(({ href, label, icon: Icon }) => (
    <Link
      key={href}
      href={href}
      onClick={onCloseSidebar}
      title={collapsed ? label : undefined}
      aria-label={collapsed ? label : undefined}
      className={navLinkClass(pathname === href, collapsed)}
    >
      <Icon weight="duotone" className={`${collapsed ? "w-[27px] h-[27px]" : "w-4 h-4"} shrink-0 transition-transform duration-200 group-hover:scale-110`} /> {!collapsed && label}
    </Link>
  ));

  const renderFooterLinks = (collapsed: boolean) => (
    <div className="space-y-2 pt-6 border-t border-neutral-200/20">
      <button
        type="button"
        onClick={logout}
        title={collapsed ? "Logout" : undefined}
        aria-label={collapsed ? "Logout" : undefined}
        className={`group flex items-center gap-3 rounded-xl text-rose-500 hover:text-rose-700 text-sm font-bold transition ${collapsed ? "grid h-11 w-11 place-items-center px-0 py-0" : "px-3 py-2"}`}
      >
        <SignOut weight="duotone" className={`${collapsed ? "w-[27px] h-[27px]" : "w-4 h-4"} shrink-0 transition-transform duration-200 group-hover:translate-x-0.5`} /> {!collapsed && "Logout"}
      </button>
    </div>
  );

  return (
    <>
      {/* Wide screens: the same labelled tabs as Companion AI. */}
      {!hideHomeLogo && !collapsed && (
        <aside className="sticky top-0 hidden h-screen w-[280px] shrink-0 flex-col self-start overflow-y-auto bg-[#f7f7fb] px-2 pb-2 pt-2 xl:flex">
          <div className="flex items-center justify-between pb-1.5 pl-3">
            <p className="text-lg font-bold tracking-tight text-[#5148cf]">JomLuah</p>
            <button type="button" onClick={toggleCollapsed} aria-label="Collapse sidebar" title="Collapse sidebar" className="grid h-10 w-10 place-items-center rounded-xl text-[#5d5f72] transition-colors hover:bg-[#ecebf5] hover:text-[#635bdf]"><SidebarSimple size={21} /></button>
          </div>
          <SidebarTabs />
          <div className="mt-auto border-t border-[#e4e2ee] pt-1.5">
            <button type="button" onClick={startGuide} className={sideRow}><Star size={21} className="text-[#5d5f72]" /> Take the tour</button>
            <CounsellorLine onOpen={() => setPersonalising(true)} />
            <button type="button" data-guide="settings" onClick={() => setPersonalising(true)} className={sideRow}><GearSix size={21} className="text-[#5d5f72]" /> Settings</button>
            <button type="button" onClick={logout} className={`${sideRow} !text-rose-600 hover:!bg-rose-50`}><SignOut size={21} weight="duotone" /> Logout</button>
          </div>
        </aside>
      )}
      {personalising && <SettingsModal onClose={() => setPersonalising(false)} />}

      {/* Smaller laptops, or when collapsed: the icon rail. */}
      <aside className={`hidden ${hideHomeLogo || collapsed ? "lg:flex" : "lg:flex xl:hidden"} lg:w-[84px] lg:flex-col lg:shrink-0 lg:sticky lg:top-0 lg:h-screen lg:self-start lg:border-r ${theme.sidebar}`}>
        <div className="flex h-full flex-col items-center justify-between overflow-y-auto px-3 py-7 scrollbar-none">
          <div className="flex w-full flex-col items-center gap-12">
            {!hideHomeLogo && <Link href="/moodanalysis" aria-label="JomLuah home" title="JomLuah" className={`grid h-11 w-11 place-items-center rounded-full bg-[#efeeff] text-[#5b54d4] transition-transform hover:scale-105 ${collapsed ? "xl:hidden" : ""}`}>
              <Sparkle size={23} weight="fill" />
            </Link>}
            {!hideHomeLogo && collapsed && <button type="button" onClick={toggleCollapsed} aria-label="Expand sidebar" title="Expand sidebar" className="hidden h-11 w-11 place-items-center rounded-xl text-[#5d5f72] transition-colors hover:bg-[#ecebf5] hover:text-[#635bdf] xl:grid"><SidebarSimple size={22} /></button>}
            <nav className="flex w-full flex-col items-center gap-7" aria-label="Main navigation">
              {renderNavLinks(true)}
            </nav>
          </div>
          <div className="w-full space-y-4">
            {renderFooterLinks(true)}
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer — desktop only accessible via drawer on lg:hidden pages */}
      <div className={`lg:hidden fixed inset-0 z-50 transition-opacity duration-300 ${isSidebarOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"}`}>
        {/* Backdrop overlay */}
        <div
          onClick={onCloseSidebar}
          className="absolute inset-0 bg-black/40 backdrop-blur-xs"
          aria-hidden="true"
        />

        {/* Drawer content */}
        <aside className={`absolute left-0 top-0 bottom-0 w-72 ${theme.sidebar} p-6 flex flex-col justify-between transition-transform duration-300 transform shadow-2xl ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}>
          <div className="space-y-8">
            {/* Drawer Header with Close Button */}
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-3">
                <span className={`text-xl font-bold tracking-tight ${theme.textHeading}`}>JomLuah</span>
              </div>
              <button
                onClick={onCloseSidebar}
                aria-label="Close menu"
                className={`p-2 rounded-lg border transition ${
                  isDarkMode ? "border-white/10 hover:bg-white/5 text-neutral-400" : "border-neutral-200 hover:bg-neutral-50 text-neutral-600"
                }`}
              >
                <X weight="bold" className="w-4.5 h-4.5" />
              </button>
            </div>

            {/* Menu Links */}
            <nav className="space-y-1 text-left" aria-label="Main navigation">
              <span className="text-[10px] font-bold text-neutral-400 tracking-wider uppercase block px-3 mb-2">Overview</span>
              {renderNavLinks(false)}
            </nav>

            {/* Quote of the Day Card */}
            <div className="mt-4 px-3 animate-fade-in-up">
              <div className="relative overflow-hidden rounded-2xl p-5 text-white bg-gradient-to-br from-[#6366F1] to-[#4F46E5] shadow-lg shadow-[#6366F1]/20 border-none text-center flex flex-col items-center justify-center">
                <span className="text-[8px] font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-white/20 border border-white/25 text-white mb-3 select-none">
                  Quote of the Day
                </span>
                <p className="text-xs font-bold leading-relaxed italic">
                  &ldquo;Every entry brings you closer to understanding yourself.&rdquo;
                </p>
                <span className="text-[9px] font-bold uppercase tracking-wider text-indigo-150 mt-1.5">
                  — UNKNOWN —
                </span>
                <p className="text-[9px] text-indigo-200/90 font-light mt-2 leading-relaxed max-w-[180px] mx-auto">
                  Take a deep breath and let this message guide your thoughts as you journal today.
                </p>
              </div>
            </div>
          </div>

          {renderFooterLinks(false)}
        </aside>
      </div>
    </>
  );
}

export function MobileLogoutButton({ tone = "light" }: { tone?: "light" | "dark" }) {
  const router = useRouter();

  const handleLogout = async () => {
    document.cookie = "jl_ob=; path=/; max-age=0; SameSite=Lax";
    clearChatEncryptionKeys();
    try {
      await neon.auth.signOut();
    } finally {
      router.replace("/login");
    }
  };

  return (
    <button
      type="button"
      onClick={handleLogout}
      aria-label="Logout"
      title="Logout"
      className={`grid h-10 w-10 place-items-center rounded-2xl border shadow-sm transition-all hover:-translate-y-0.5 ${tone === "dark"
        ? "border-white/10 bg-white/10 text-white hover:border-rose-300/40 hover:bg-rose-500/25 hover:text-rose-100"
        : "border-neutral-200 bg-white text-rose-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
      }`}
    >
      <SignOut weight="duotone" className="h-5 w-5" />
    </button>
  );
}

/** Floating bottom navigation bar for mobile — replaces the hamburger menu. */
export function MobileBottomNav({ onNewEntry, hidden = false }: { onNewEntry?: (moodName?: string) => void; hidden?: boolean }) {
  const pathname = usePathname();
  const [showPopup, setShowPopup] = useState(false);
  const [menuStep, setMenuStep] = useState<"main" | "mood" | "notebook">("main");
  const [folders, setFolders] = useState<Array<{ id: string | number; name: string; type: string }>>([]);

  useEffect(() => {
    const loadFolders = async () => {
      if (!showPopup) return;
      setMenuStep("main");
      const { data: { session } } = await neon.auth.getSession();
      if (session?.user) {
        const { data, error } = await neon
          .from("folders")
          .select("id, name, type")
          .order("created_at", { ascending: true });
        if (!error && data) {
          setFolders(data);
          return;
        }
      }

      const stored = localStorage.getItem("jomluah-folders");
      if (stored) {
        try {
          setFolders(JSON.parse(stored));
        } catch (e) {
          console.error(e);
        }
      } else {
        setFolders([
          { id: 1, name: "Gratitude Jar", type: "journal" },
          { id: 2, name: "Dream Log", type: "journal" },
          { id: 3, name: "Work Tasks", type: "todo" },
          { id: 4, name: "Goals & Vision", type: "todo" }
        ]);
      }
    };
    loadFolders();
  }, [showPopup]);

  // Handle ESC key to close the popup
  useEffect(() => {
    if (!showPopup) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowPopup(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showPopup]);

  if (hidden) return null;

  const handleAction = (url: string, isJournalAction = false, moodParam?: string) => {
    setShowPopup(false);
    if (isJournalAction && onNewEntry && pathname === "/moodanalysis") {
      onNewEntry(moodParam);
    } else {
      window.location.href = url;
    }
  };

  const moodsList = [
    { name: "Happy", icon: <HappyEmoji className="w-7 h-7" />, color: "from-amber-300 to-orange-400" },
    { name: "Good", icon: <GoodEmoji className="w-7 h-7" />, color: "from-emerald-300 to-teal-400" },
    { name: "Okay", icon: <OkayEmoji className="w-7 h-7" />, color: "from-sky-300 to-cyan-400" },
    { name: "Sad", icon: <SadEmoji className="w-7 h-7" />, color: "from-blue-300 to-indigo-400" },
  ];

  return (
    <>
      {/* Backdrop */}
      {showPopup && (
        <div
          onClick={() => setShowPopup(false)}
          className="fixed inset-0 bg-black/60 backdrop-blur-md z-45 animate-backdrop-fade"
        />
      )}

      {/* Pop-up options */}
      {showPopup && (
        <div className="fixed bottom-24 left-0 right-0 px-6 z-50 animate-modal-pop">
          <div className="bg-white/90 dark:bg-stone-900/90 backdrop-blur-xl border border-neutral-200/50 dark:border-white/10 rounded-3xl p-5 shadow-2xl max-w-xs mx-auto space-y-3 text-left">
            
            {menuStep === "main" && (
              <>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-neutral-400 dark:text-stone-500 mb-2 px-1">
                  What would you like to do?
                </h4>
                
                {/* Create Journal */}
                <button
                  onClick={() => setMenuStep("mood")}
                  className="w-full flex items-center gap-3 p-3 rounded-2xl transition hover:bg-neutral-100 dark:hover:bg-white/5 text-neutral-800 dark:text-stone-100"
                >
                  <div className="w-9 h-9 rounded-xl bg-indigo-500/10 dark:bg-indigo-500/20 flex items-center justify-center shrink-0">
                    <svg className="w-5.5 h-5.5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <defs>
                        <linearGradient id="journalGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#818CF8" />
                          <stop offset="100%" stopColor="#4F46E5" />
                        </linearGradient>
                      </defs>
                      <path d="M4 3h12a3 3 0 013 3v12a3 3 0 01-3 3H4V3z" fill="url(#journalGrad)" />
                      <rect x="2" y="5" width="2" height="1.5" rx="0.5" fill="#C7D2FE" />
                      <rect x="2" y="9" width="2" height="1.5" rx="0.5" fill="#C7D2FE" />
                      <rect x="2" y="13" width="2" height="1.5" rx="0.5" fill="#C7D2FE" />
                      <rect x="2" y="17" width="2" height="1.5" rx="0.5" fill="#C7D2FE" />
                      <path d="M12 8.5c-.8-1-2.2-1.3-3-.3a2.2 2.2 0 000 3.2l3 3.1 3-3.1a2.2 2.2 0 000-3.2c-.8-1-2.2-.7-3 .3z" fill="#FFF" opacity="0.9" />
                      <path d="M17 5.5l.5.8.8.5-.8.5-.5.8-.5-.8-.8-.5.8-.5.5-.8z" fill="#FBBF24" />
                    </svg>
                  </div>
                  <div className="text-left">
                    <span className="text-sm font-bold block">Log Mood & Journal</span>
                    <span className="text-[10px] text-neutral-500 dark:text-stone-400 block -mt-0.5">Write down your feelings</span>
                  </div>
                </button>
 
                {/* Create Note */}
                <button
                  onClick={() => setMenuStep("notebook")}
                  className="w-full flex items-center gap-3 p-3 rounded-2xl transition hover:bg-neutral-100 dark:hover:bg-white/5 text-neutral-800 dark:text-stone-100"
                >
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/20 flex items-center justify-center shrink-0">
                    <svg className="w-5.5 h-5.5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <defs>
                        <linearGradient id="noteGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#34D399" />
                          <stop offset="100%" stopColor="#059669" />
                        </linearGradient>
                      </defs>
                      <path d="M6 3h8l5 5v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5a2 2 0 012-2z" fill="url(#noteGrad)" />
                      <path d="M14 3v5h5L14 3z" fill="#A7F3D0" opacity="0.9" />
                      <line x1="7" y1="11" x2="13" y2="11" stroke="#FFF" strokeWidth="1.5" strokeLinecap="round" opacity="0.8" />
                      <line x1="7" y1="14" x2="15" y2="14" stroke="#FFF" strokeWidth="1.5" strokeLinecap="round" opacity="0.8" />
                      <line x1="7" y1="17" x2="11" y2="17" stroke="#FFF" strokeWidth="1.5" strokeLinecap="round" opacity="0.8" />
                      <circle cx="15" cy="17" r="1.5" fill="#FFF" opacity="0.9" />
                    </svg>
                  </div>
                  <div className="text-left">
                    <span className="text-sm font-bold block">Add Notebook Note</span>
                    <span className="text-[10px] text-neutral-500 dark:text-stone-400 block -mt-0.5">Capture a thought or task</span>
                  </div>
                </button>
 
                {/* Chat with Companion AI */}
                <button
                  onClick={() => handleAction("/chat")}
                  className="w-full flex items-center gap-3 p-3 rounded-2xl transition hover:bg-neutral-100 dark:hover:bg-white/5 text-neutral-800 dark:text-stone-100"
                >
                  <div className="w-9 h-9 rounded-xl bg-amber-500/10 dark:bg-amber-500/20 flex items-center justify-center shrink-0">
                    <svg className="w-5.5 h-5.5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <defs>
                        <linearGradient id="aiGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#FBBF24" />
                          <stop offset="100%" stopColor="#D97706" />
                        </linearGradient>
                        <linearGradient id="aiCore" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#FFF" />
                          <stop offset="100%" stopColor="#FFE082" />
                        </linearGradient>
                      </defs>
                      <circle cx="12" cy="12" r="9" fill="url(#aiGrad)" />
                      <circle cx="12" cy="12" r="5" fill="url(#aiCore)" />
                      <path d="M12 4a8 8 0 018 8" stroke="#FFF" strokeWidth="1.2" strokeLinecap="round" strokeDasharray="2 2" />
                      <path d="M12 20a8 8 0 01-8-8" stroke="#FFF" strokeWidth="1.2" strokeLinecap="round" strokeDasharray="2 2" />
                      <path d="M18 6.5l.5.5.5-.5-.5-.5-.5.5z" fill="#FFF" />
                      <path d="M6 17.5l.5.5.5-.5-.5-.5-.5.5z" fill="#FFF" />
                    </svg>
                  </div>
                  <div className="text-left">
                    <span className="text-sm font-bold block">Chat with AI</span>
                    <span className="text-[10px] text-neutral-500 dark:text-stone-400 block -mt-0.5">Talk to your companion</span>
                  </div>
                </button>
              </>
            )}

            {menuStep === "mood" && (
              <>
                <div className="flex items-center gap-2 mb-2">
                  <button
                    onClick={() => setMenuStep("main")}
                    className="p-1 rounded-full hover:bg-neutral-100 dark:hover:bg-white/5 text-neutral-500 dark:text-stone-400"
                  >
                    <CaretLeft weight="bold" className="w-4 h-4" />
                  </button>
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-neutral-400 dark:text-stone-500">
                    How are you feeling?
                  </h4>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  {moodsList.map((mood) => (
                    <button
                      key={mood.name}
                      onClick={() => handleAction(`/moodanalysis?newJournal=true&mood=${mood.name}`, true, mood.name)}
                      className="flex flex-col items-center justify-center p-3 rounded-2xl border border-neutral-200/50 dark:border-white/5 bg-neutral-50 dark:bg-white/2 hover:scale-105 transition-all duration-200"
                    >
                      <div className="w-10 h-10 flex items-center justify-center mb-1 transition-transform duration-200 hover:scale-110">
                        {mood.icon}
                      </div>
                      <span className="text-xs font-bold text-neutral-800 dark:text-stone-200">{mood.name}</span>
                    </button>
                  ))}
                </div>
              </>
            )}

            {menuStep === "notebook" && (
              <>
                <div className="flex items-center gap-2 mb-2">
                  <button
                    onClick={() => setMenuStep("main")}
                    className="p-1 rounded-full hover:bg-neutral-100 dark:hover:bg-white/5 text-neutral-500 dark:text-stone-400"
                  >
                    <CaretLeft weight="bold" className="w-4 h-4" />
                  </button>
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-neutral-400 dark:text-stone-500">
                    Choose a Notebook folder
                  </h4>
                </div>

                <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1 scrollbar-thin">
                  {folders.map((folder) => (
                    <button
                      key={folder.id}
                      onClick={() => handleAction(`/journal?newNote=true&folderId=${folder.id}`)}
                      className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-neutral-100 dark:hover:bg-white/5 text-left border border-transparent hover:border-neutral-200/50 dark:hover:border-white/5 transition"
                    >
                      <span className="text-xs font-bold text-neutral-800 dark:text-stone-200 line-clamp-1">{folder.name}</span>
                      <span className="text-[10px] text-neutral-400 dark:text-stone-500 px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-white/5 font-semibold shrink-0 uppercase tracking-wider">
                        {folder.type || "notebook"}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}

          </div>
        </div>
      )}

      <div className="lg:hidden fixed bottom-3 left-0 right-0 z-40 px-4">
        <nav className="mx-auto flex max-w-md items-center justify-between gap-1 rounded-[24px] border border-[#e4e2e9] bg-white/95 px-2 py-2 shadow-[0_10px_28px_rgba(39,41,54,0.12)] backdrop-blur-xl" aria-label="Mobile navigation">

          {/* Companion AI */}
          <Link
            href="/chat"
            aria-label="Companion AI"
            className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-2xl px-1 py-1.5 text-[10px] font-medium transition-colors ${
              pathname === "/chat" ? "bg-[#6366F1]/10 text-[#5146dc] font-bold shadow-sm" : "text-neutral-500 dark:text-stone-400 hover:text-[#6366F1]"
            }`}
            aria-current={pathname === "/chat" ? "page" : undefined}
          >
            <ChatCircleDots weight="duotone" className="w-6 h-6" />
            <span>Chat</span>
          </Link>

          {/* Journal */}
          <Link
            href="/journal"
            aria-label="Journal"
            className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-2xl px-1 py-1.5 text-[10px] font-medium transition-colors ${
              pathname === "/journal" ? "bg-[#6366F1]/10 text-[#5146dc] font-bold shadow-sm" : "text-neutral-500 dark:text-stone-400 hover:text-[#6366F1]"
            }`}
            aria-current={pathname === "/journal" ? "page" : undefined}
          >
            <Notebook weight="duotone" className="w-6 h-6" />
            <span>Journal</span>
          </Link>

          {/* Memories */}
          <Link
            href="/memories"
            aria-label="Memories"
            className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-2xl px-1 py-1.5 text-[10px] font-medium transition-colors ${
              pathname === "/memories" ? "bg-[#6366F1]/10 text-[#5146dc] font-bold shadow-sm" : "text-neutral-500 dark:text-stone-400 hover:text-[#6366F1]"
            }`}
            aria-current={pathname === "/memories" ? "page" : undefined}
          >
            <ClockCounterClockwise weight="duotone" className="w-6 h-6" />
            <span>Memory</span>
          </Link>

          {/* Mood analysis */}
          <Link
            href="/moodanalysis"
            aria-label="Mood analysis"
            className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-2xl px-1 py-1.5 text-[10px] font-medium transition-colors ${
              pathname === "/moodanalysis" ? "bg-[#6366F1]/10 text-[#5146dc] font-bold shadow-sm" : "text-neutral-500 dark:text-stone-400 hover:text-[#6366F1]"
            }`}
            aria-current={pathname === "/moodanalysis" ? "page" : undefined}
          >
            <ChartLineUp weight="duotone" className="w-6 h-6" />
            <span>Mood</span>
          </Link>

          {/* Idea Board */}
          <Link
            href="/ideaboard"
            aria-label="Idea Board"
            className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-2xl px-1 py-1.5 text-[10px] font-medium transition-colors ${
              pathname === "/ideaboard" ? "bg-[#6366F1]/10 text-[#5146dc] font-bold shadow-sm" : "text-neutral-500 dark:text-stone-400 hover:text-[#6366F1]"
            }`}
            aria-current={pathname === "/ideaboard" ? "page" : undefined}
          >
            <Lightbulb weight="duotone" className="w-6 h-6" />
            <span>Ideas</span>
          </Link>

        </nav>
      </div>
    </>
  );
}

export function BackgroundDecor({ isDarkMode }: { isDarkMode: boolean }) {
  return (
    <>
      {/* Background radial highlights — warm amber/rose "lamplight" glow for a cozy journal-at-night feel */}
      {isDarkMode && (
        <>
          <div aria-hidden="true" className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.10)_0%,transparent_70%)] pointer-events-none blur-3xl animate-float-slow" />
          <div aria-hidden="true" className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-[radial-gradient(circle_at_center,rgba(244,114,182,0.07)_0%,transparent_70%)] pointer-events-none blur-3xl animate-float-delayed" />
        </>
      )}

      {/* Subtle grid background overlay */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-[0.015] pointer-events-none bg-repeat"
        style={{
          backgroundImage: `radial-gradient(circle, #ffffff 1px, transparent 1px)`,
          backgroundSize: '24px 24px'
        }}
      />
    </>
  );
}
