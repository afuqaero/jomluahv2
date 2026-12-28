"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CaretLeft, CaretRight, Check, CheckSquare, Lightbulb, MagnifyingGlass, NotePencil, Plus, TrashSimple } from "@phosphor-icons/react";
import { useAppTheme } from "../components/useAppTheme";
import LoadFailed from "../components/LoadFailed";
import AppSidebar, { MobileBottomNav, MobileLogoutButton } from "../components/AppSidebar";
import NoteEditorModal, { type NotePayload } from "../journal/NoteEditorModal";
import NewFolderModal, { coverOptions, iconOptions, type NewFolderPayload } from "../journal/NewFolderModal";
import { neon } from "../lib/neonClient";
import EditableTitle from "./EditableTitle";
import { folderCharacter, folderFill } from "./folderArt";

type Id = number | string;
type IdeaNote = { id: Id; title: string; body: string; timestamp: number; completed: boolean };
type IdeaFolder = { id: Id; name: string; description: string; coverId: string; iconId: string; type: "journal" | "todo"; notes: IdeaNote[] };
type DbNote = { id: Id; title: string | null; body: string | null; timestamp: string; completed: boolean | null };
type DbFolder = { id: Id; name: string; description: string | null; cover_id: string; icon_id: string; type: IdeaFolder["type"]; notes?: DbNote[] | null };

const toNote = (note: DbNote): IdeaNote => ({
  id: note.id,
  title: note.title ?? "",
  body: note.body ?? "",
  timestamp: new Date(note.timestamp).getTime(),
  completed: Boolean(note.completed),
});

const toFolder = (folder: DbFolder): IdeaFolder => ({
  id: folder.id,
  name: folder.name,
  description: folder.description ?? "",
  coverId: folder.cover_id,
  iconId: folder.icon_id,
  type: folder.type,
  notes: (folder.notes ?? []).map(toNote).sort((a, b) => b.timestamp - a.timestamp),
});

const newTask = (title: string): NotePayload => ({ title, body: "", timestamp: Date.now() });

const noteDate = (timestamp: number) =>
  new Intl.DateTimeFormat("en-MY", { timeZone: "Asia/Kuala_Lumpur", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", hour12: true }).format(timestamp);

const sizeOf = (folder: IdeaFolder) =>
  folder.type === "todo"
    ? `${folder.notes.filter((note) => note.completed).length} of ${folder.notes.length} done`
    : `${folder.notes.length} ${folder.notes.length === 1 ? "idea" : "ideas"}`;

const filters = [
  { id: "all", label: "All" },
  { id: "journal", label: "Ideas" },
  { id: "todo", label: "To-dos" },
] as const;

export default function IdeaBoardPage() {
  const router = useRouter();
  const { isDarkMode, setIsDarkMode, isSidebarCollapsed, setIsSidebarCollapsed, theme } = useAppTheme();
  const [folders, setFolders] = useState<IdeaFolder[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [activeFolderId, setActiveFolderId] = useState<Id | null>(null);
  const [cardAt, setCardAt] = useState(0);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<Id | null>(null);
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [folderType, setFolderType] = useState<IdeaFolder["type"]>("journal");
  const [adding, setAdding] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<(typeof filters)[number]["id"]>("all");
  const [taskText, setTaskText] = useState("");
  const [taskProblem, setTaskProblem] = useState("");
  const [hideCompleted, setHideCompleted] = useState(false);
  const [notice, setNotice] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);

  const activeFolder = folders.find((folder) => folder.id === activeFolderId) ?? null;
  const editingNote = activeFolder?.notes.find((note) => note.id === editingNoteId) ?? null;

  useEffect(() => {
    const load = async () => {
      const { data: { session } } = await neon.auth.getSession();
      if (!session) {
        router.replace("/login");
        return;
      }
      setUserId(session.user.id);
      const { data, error } = await neon.from("folders").select("*, notes(*)").order("created_at", { ascending: true });
      if (error) setLoadFailed(true);
      else setFolders(((data ?? []) as DbFolder[]).map(toFolder));
      setLoading(false);
    };
    load();
  }, [router]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  const changeNotes = (folderId: Id, change: (notes: IdeaNote[]) => IdeaNote[]) =>
    setFolders((all) => all.map((folder) => (folder.id === folderId ? { ...folder, notes: change(folder.notes) } : folder)));

  const openFolder = (id: Id | null, at = 0) => {
    setActiveFolderId(id);
    setCardAt(at);
    setTaskText("");
    setTaskProblem("");
    window.scrollTo(0, 0);
  };

  const openNote = (id: Id | null) => {
    setEditingNoteId(id);
    setNoteModalOpen(true);
  };

  const closeNote = () => {
    setNoteModalOpen(false);
    setEditingNoteId(null);
  };

  const renameFolder = async (id: Id, name: string) => {
    const { error } = await neon.from("folders").update({ name }).eq("id", id);
    if (error) return false;
    setFolders((all) => all.map((folder) => (folder.id === id ? { ...folder, name } : folder)));
    return true;
  };

  const renameNote = async (folderId: Id, id: Id, title: string) => {
    const { error } = await neon.from("notes").update({ title }).eq("id", id);
    if (error) return false;
    changeNotes(folderId, (notes) => notes.map((note) => (note.id === id ? { ...note, title } : note)));
    return true;
  };

  const toggleTask = async (folderId: Id, task: IdeaNote) => {
    const completed = !task.completed;
    const { error } = await neon.from("notes").update({ completed }).eq("id", task.id);
    if (error) return setNotice("That task could not be updated. Try again.");
    changeNotes(folderId, (notes) => notes.map((note) => (note.id === task.id ? { ...note, completed } : note)));
  };

  const addNote = async (folderId: Id, note: NotePayload) => {
    const { data, error } = await neon
      .from("notes")
      .insert({ folder_id: folderId, title: note.title, body: note.body, timestamp: new Date(note.timestamp).toISOString(), completed: false })
      .select()
      .single();
    if (error || !data) {
      setNotice("That could not be saved. Try again.");
      return false;
    }
    changeNotes(folderId, (notes) => [toNote(data as DbNote), ...notes]);
    setCardAt(0);
    return true;
  };

  const addTask = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!activeFolder) return;
    const title = taskText.trim();
    if (!title) return setTaskProblem("Write the task first.");
    if (await addNote(activeFolder.id, newTask(title))) setTaskText("");
  };

  const saveNote = async (payload: NotePayload) => {
    if (!activeFolder) return;
    const note = { ...payload, title: payload.title.trim() };
    if (editingNoteId === null) {
      if (await addNote(activeFolder.id, note)) closeNote();
      return;
    }
    const { error } = await neon
      .from("notes")
      .update({ title: note.title, body: note.body, timestamp: new Date(note.timestamp).toISOString() })
      .eq("id", editingNoteId);
    if (error) return setNotice("That could not be saved. Try again.");
    changeNotes(activeFolder.id, (notes) => notes.map((item) => (item.id === editingNoteId ? { ...item, ...note } : item)));
    closeNote();
  };

  const deleteNote = async (id: Id) => {
    if (!activeFolder) return;
    const note = activeFolder.notes.find((item) => item.id === id);
    if (!note || !window.confirm(`Delete "${note.title || "Untitled"}"?`)) return;
    const { error } = await neon.from("notes").delete().eq("id", id);
    if (error) return setNotice("That could not be deleted. Try again.");
    changeNotes(activeFolder.id, (notes) => notes.filter((item) => item.id !== id));
    setCardAt((at) => Math.max(0, Math.min(at, activeFolder.notes.length - 2)));
    closeNote();
  };

  const createFolder = async (payload: NewFolderPayload) => {
    if (!userId) return;
    const { data, error } = await neon
      .from("folders")
      .insert({
        user_id: userId,
        name: payload.name,
        description: payload.description || "A fresh space for new thoughts.",
        cover_id: payload.coverId,
        icon_id: payload.iconId,
        type: payload.type,
      })
      .select()
      .single();
    if (error || !data) return setNotice("The notebook could not be created. Try again.");
    const folder = toFolder(data as DbFolder);
    setFolders((all) => [...all, folder]);
    setFolderModalOpen(false);
    openFolder(folder.id);
  };

  const deleteFolder = async (folder: IdeaFolder) => {
    if (!window.confirm(`Delete "${folder.name}" and everything in it?`)) return;
    const { error } = await neon.from("folders").delete().eq("id", folder.id);
    if (error) return setNotice("The notebook could not be deleted. Try again.");
    setFolders((all) => all.filter((item) => item.id !== folder.id));
    openFolder(null);
  };

  const query = searchQuery.trim().toLowerCase();
  const found = useMemo(() => {
    const has = (...texts: string[]) => texts.some((text) => text.toLowerCase().includes(query));
    const shown = folders.filter((folder) => filterType === "all" || folder.type === filterType);
    return {
      folders: shown.filter((folder) => !query || has(folder.name, folder.description)),
      notes: query ? shown.flatMap((folder) => folder.notes.map((note, at) => ({ note, folder, at })).filter(({ note }) => has(note.title, note.body))) : [],
    };
  }, [folders, filterType, query]);

  const renderDeck = (folder: IdeaFolder) => {
    const total = folder.notes.length;
    if (!total) {
      return (
        <div className="ib-deck">
          <article className="ib-card ib-card0">
            <h2>Nothing here yet</h2>
            <p>Start with one thought. It does not have to be finished.</p>
          </article>
        </div>
      );
    }
    const at = Math.min(cardAt, total - 1);
    const note = folder.notes[at];
    return (
      <>
        <div className="ib-deck">
          {total > 2 && <span aria-hidden="true" className="ib-card ib-card2" />}
          {total > 1 && <span aria-hidden="true" className="ib-card ib-card1" />}
          <article key={note.id} data-guide="idea-card" className="ib-card ib-card0">
            <EditableTitle value={note.title} kind="idea" onSave={(title) => renameNote(folder.id, note.id, title)}>
              <button type="button" className="ib-open" onClick={() => openNote(note.id)}>{note.title || "Untitled"}</button>
            </EditableTitle>
            <time dateTime={new Date(note.timestamp).toISOString()}>{noteDate(note.timestamp)}</time>
            <p>{note.body || "Nothing written yet."}</p>
            <div className="ib-card-actions">
              <button type="button" data-guide="idea-edit" className="ib-pill ib-ink" onClick={() => openNote(note.id)}><NotePencil weight="bold" size={18} /> Edit idea</button>
              <button type="button" className="ib-round" onClick={() => deleteNote(note.id)} aria-label={`Delete idea ${note.title || "Untitled"}`} title="Delete idea"><TrashSimple weight="bold" size={18} /></button>
            </div>
          </article>
        </div>
        {total > 1 && (
          <div data-guide="idea-flip" className="ib-flip">
            <button type="button" onClick={() => setCardAt((at - 1 + total) % total)} aria-label="Previous idea" title="Previous idea"><CaretLeft weight="bold" size={20} /></button>
            <span aria-live="polite">{at + 1} of {total}</span>
            <button type="button" onClick={() => setCardAt((at + 1) % total)} aria-label="Next idea" title="Next idea"><CaretRight weight="bold" size={20} /></button>
          </div>
        )}
      </>
    );
  };

  const renderTasks = (folder: IdeaFolder) => {
    const done = folder.notes.filter((note) => note.completed).length;
    return (
      <div data-guide="task-sheet" className="ib-sheet">
        <div className="ib-sheet-head">
          <p>{folder.notes.length ? sizeOf(folder) : "No tasks yet. Add a small one."}</p>
          {done > 0 && <button type="button" onClick={() => setHideCompleted((hidden) => !hidden)}>{hideCompleted ? "Show done" : "Hide done"}</button>}
        </div>
        <ul>
          {folder.notes.filter((note) => !hideCompleted || !note.completed).map((task) => (
            <li key={task.id}>
              <button type="button" className="ib-tick" aria-pressed={task.completed} aria-label={`${task.title}, ${task.completed ? "done" : "not done"}`} onClick={() => toggleTask(folder.id, task)}>
                {task.completed && <Check weight="bold" size={16} />}
              </button>
              <EditableTitle value={task.title} kind="task" onSave={(title) => renameNote(folder.id, task.id, title)}>
                <span className={task.completed ? "line-through opacity-60" : ""}>{task.title}</span>
              </EditableTitle>
              <button type="button" className="ib-round" onClick={() => deleteNote(task.id)} aria-label={`Delete task ${task.title}`} title="Delete task"><TrashSimple weight="bold" size={16} /></button>
            </li>
          ))}
        </ul>
        <form data-guide="task-add" className="ib-add" onSubmit={addTask}>
          <input value={taskText} onChange={(event) => { setTaskText(event.target.value); setTaskProblem(""); }} placeholder="Add a new task..." aria-label="New task" aria-invalid={Boolean(taskProblem)} />
          <button type="submit" aria-label="Add task" title="Add task"><Plus weight="bold" size={20} /></button>
          {taskProblem && <span role="alert" className="ib-problem">{taskProblem}</span>}
        </form>
      </div>
    );
  };

  const renderFolder = (folder: IdeaFolder) => (
    <section className="ib-inside" style={{ "--fill": folderFill(folder.coverId) } as React.CSSProperties}>
      <div className="ib-bar">
        <button type="button" data-guide="all-notebooks" className="ib-pill ib-white" onClick={() => openFolder(null)}><CaretLeft weight="bold" size={16} /> All notebooks</button>
        <div className="ib-bar-end">
          {folder.type === "journal" && <button type="button" data-guide="new-note" className="ib-pill ib-ink" onClick={() => openNote(null)}><Plus weight="bold" size={16} /> New Note</button>}
          <button type="button" className="ib-round" onClick={() => deleteFolder(folder)} aria-label="Delete notebook" title="Delete notebook"><TrashSimple weight="bold" size={18} /></button>
        </div>
      </div>
      <header className="ib-inside-head">
        <EditableTitle key={folder.id} value={folder.name} kind="notebook" onSave={(name) => renameFolder(folder.id, name)}>
          <h1>{folder.name}</h1>
        </EditableTitle>
        {folder.description && <p>{folder.description}</p>}
      </header>
      <div className="ib-stage">
        <Image className="ib-host" src={folderCharacter(folder.iconId)} alt="" width={480} height={480} sizes="240px" />
        {folder.type === "todo" ? renderTasks(folder) : renderDeck(folder)}
      </div>
    </section>
  );

  const renderBoard = () => (
    <section className="ib-board">
      <header className="ib-head">
        <div>
          <h1>Idea Board</h1>
          <p>Your private place for ideas and to-dos. Open a notebook to see what is inside.</p>
        </div>
        <label data-guide="idea-search" className="ib-search">
          <MagnifyingGlass weight="bold" size={18} />
          <input type="search" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search ideas and to-dos" aria-label="Search ideas and to-dos" />
        </label>
      </header>

      <div className="ib-tools">
        <div data-guide="idea-filters" className="ib-filters" role="group" aria-label="Show">
          {filters.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={filterType === id} onClick={() => setFilterType(id)}>{label}</button>
          ))}
        </div>
      </div>

      {query && (
        <div className="ib-found">
          <h2>{found.notes.length} {found.notes.length === 1 ? "match" : "matches"} inside your notebooks</h2>
          {found.notes.map(({ note, folder, at }) => (
            <button key={note.id} type="button" onClick={() => openFolder(folder.id, at)}>
              <i style={{ background: folderFill(folder.coverId) }} />
              <b>{note.title || "Untitled"}</b>
              <small>{folder.name}</small>
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <p role="status" className="ib-empty">Opening your notebooks...</p>
      ) : (
        <div className="ib-folders">
          {found.folders.map((folder) => (
            <article key={folder.id} data-guide={folder.type === "todo" ? "folder-todo" : "folder-journal"} className="ib-folder" style={{ "--fill": folderFill(folder.coverId) } as React.CSSProperties}>
              <span aria-hidden="true" className="ib-back" />
              {folder.notes.slice(0, 3).map((note, i) => (
                <span key={note.id} aria-hidden="true" className={`ib-paper ib-paper${i}`}>{note.title || "Untitled"}</span>
              ))}
              <div className="ib-front">
                <EditableTitle value={folder.name} kind="notebook" onSave={(name) => renameFolder(folder.id, name)}>
                  <button type="button" className="ib-open" onClick={() => openFolder(folder.id)}>{folder.name}</button>
                </EditableTitle>
                <small>{sizeOf(folder)}</small>
                <Image src={folderCharacter(folder.iconId)} alt="" width={480} height={480} sizes="130px" />
              </div>
            </article>
          ))}
        </div>
      )}
      {!loading && !query && !found.folders.length && <p data-guide="board-empty" className="ib-empty">Nothing here yet. Press + to start your first one.</p>}
      {!loading && query && !found.folders.length && !found.notes.length && <p className="ib-empty">Nothing matches &ldquo;{searchQuery.trim()}&rdquo;.</p>}

      <div className="ib-adder" onKeyDown={(event) => { if (event.key === "Escape") setAdding(false); }}>
        {adding && (
          <div className="ib-choices">
            {([["journal", "New idea notebook", Lightbulb], ["todo", "New to-do list", CheckSquare]] as const).map(([type, label, Icon]) => (
              <button key={type} type="button" data-guide={type === "todo" ? "add-todos" : "add-ideas"} onClick={() => { setFolderType(type); setAdding(false); setFolderModalOpen(true); }}>
                <Icon weight="bold" size={18} /> {label}
              </button>
            ))}
          </div>
        )}
        <button type="button" data-guide="new-notebook" className="ib-plus" aria-label="New Notebook" title="New Notebook" aria-expanded={adding} onClick={() => setAdding((open) => !open)}>
          <Plus weight="bold" size={34} />
        </button>
      </div>
    </section>
  );

  return (
    <div className="ib flex min-h-screen font-sans antialiased">
      <AppSidebar
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
        isSidebarCollapsed={isSidebarCollapsed}
        onToggleSidebarCollapsed={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        isSidebarOpen={false}
        onCloseSidebar={() => {}}
        theme={theme}
      />
      <div className="relative flex min-w-0 flex-1 flex-col">
        <div className="flex justify-end px-4 pt-4 lg:hidden"><MobileLogoutButton /></div>
        <MobileBottomNav />
        <main className="flex flex-1 flex-col">{loadFailed ? <LoadFailed what="notebooks" /> : activeFolder ? renderFolder(activeFolder) : renderBoard()}</main>
      </div>

      {activeFolder && (
        <NoteEditorModal
          isOpen={noteModalOpen}
          isDarkMode={isDarkMode}
          folderName={activeFolder.name}
          folderCover={(coverOptions.find((cover) => cover.id === activeFolder.coverId) ?? coverOptions[0]).cover}
          folderIcon={(iconOptions.find((icon) => icon.id === activeFolder.iconId) ?? iconOptions[0]).icon}
          initialEntry={editingNote}
          onClose={closeNote}
          onSubmit={saveNote}
          onDelete={editingNote ? () => deleteNote(editingNote.id) : undefined}
        />
      )}
      <NewFolderModal isOpen={folderModalOpen} isDarkMode={isDarkMode} initialType={folderType} onClose={() => setFolderModalOpen(false)} onSubmit={createFolder} />
      {notice && <div role="status" className="ib-notice">{notice}</div>}
    </div>
  );
}
