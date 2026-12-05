import { useEffect, useState } from "react";
import { formatShanghai } from "../lib/time.js";

const PAGE_SIZE = 20;
const DEMO_CHAT_SESSION = "dream-journal-web-demo";

function formatDate(value) {
  if (!value || Number.isNaN(new Date(value).getTime())) return "";
  return formatShanghai(value, "en-US", { month: "short", day: "numeric", year: "numeric" });
}

function formatTime(value) {
  if (!value || Number.isNaN(new Date(value).getTime())) return "";
  return formatShanghai(value, "zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false });
}

function preview(value, max = 52) {
  const clean = String(value || "").replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}

function titleFor(entry) {
  const firstLine = String(entry.content || "").split(/\n/).map((line) => line.trim()).find(Boolean);
  return entry.title || preview(firstLine, 24) || "Untitled";
}

function BookmarkIcon({ filled }) {
  return (
    <svg width="16" height="18" viewBox="0 0 16 18" aria-hidden="true">
      <path d="M3 2.25h10v13.5L8 12.7l-5 3.05V2.25Z" fill={filled ? "currentColor" : "none"}
        stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" />
    </svg>
  );
}

export default function DreamJournal() {
  const [entries, setEntries] = useState([]);
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [openId, setOpenId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [status, setStatus] = useState("loading");
  const [loadingMore, setLoadingMore] = useState(false);
  const [bookmarking, setBookmarking] = useState(new Set());
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    setEntries([]);
    setPage(1);
    setOpenId(null);
    const bookmarkedOnly = filter === "bookmarked" ? "&bookmarkedOnly=true" : "";
    fetch(`/api/dream?page=1&limit=${PAGE_SIZE}${bookmarkedOnly}`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then((data) => {
        setEntries(data.entries || []);
        setTotal(Number(data.total) || 0);
        setStatus("ready");
      })
      .catch((error) => {
        if (error.name !== "AbortError") setStatus("error");
      });
    return () => controller.abort();
  }, [filter]);

  async function loadMore() {
    if (loadingMore || entries.length >= total) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const bookmarkedOnly = filter === "bookmarked" ? "&bookmarkedOnly=true" : "";
      const response = await fetch(`/api/dream?page=${nextPage}&limit=${PAGE_SIZE}${bookmarkedOnly}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      setEntries((current) => {
        const known = new Set(current.map((entry) => String(entry.id)));
        return [...current, ...(data.entries || []).filter((entry) => !known.has(String(entry.id)))];
      });
      setPage(nextPage);
      setTotal(Number(data.total) || total);
    } finally {
      setLoadingMore(false);
    }
  }

  async function saveTitle(entry) {
    const title = draftTitle.trim();
    setEditingId(null);
    setDraftTitle("");
    if (!title) return;
    const response = await fetch(`/api/dream/${encodeURIComponent(entry.id)}/title`, {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title }),
    });
    if (!response.ok) return;
    const updated = await response.json();
    setEntries((current) => current.map((item) => item.id === entry.id ? { ...item, title: updated.title } : item));
  }

  async function toggleBookmark(entry) {
    if (bookmarking.has(entry.id)) return;
    setBookmarking((current) => new Set(current).add(entry.id));
    setNotice("");
    try {
      const response = await fetch(`/api/dream/${encodeURIComponent(entry.id)}/bookmark`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookmarked: !entry.bookmarked }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const updated = await response.json();
      setEntries((current) => filter === "bookmarked" && !updated.bookmarked
        ? current.filter((item) => item.id !== entry.id)
        : current.map((item) => item.id === entry.id ? { ...item, bookmarked: updated.bookmarked } : item));
      if (filter === "bookmarked" && !updated.bookmarked) setTotal((current) => Math.max(0, current - 1));
    } catch {
      setNotice("The bookmark could not be updated.");
    } finally {
      setBookmarking((current) => {
        const next = new Set(current); next.delete(entry.id); return next;
      });
    }
  }

  async function takeToChat(entry) {
    setNotice("");
    const response = await fetch(`/api/dream/${encodeURIComponent(entry.id)}/take-to-chat`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: DEMO_CHAT_SESSION }),
    });
    setNotice(response.ok
      ? `“${titleFor(entry)}” is available to the demo chat adapter for three turns.`
      : "The page could not be added to chat.");
  }

  if (status === "error") return <section className="journal-state error">The journal could not be opened.</section>;

  return (
    <section className="journal" aria-label="Dream journal entries">
      <div className="journal-toolbar" aria-label="Journal filter">
        <button className={filter === "all" ? "filter active" : "filter"} onClick={() => setFilter("all")}>All</button>
        <button className={filter === "bookmarked" ? "filter active" : "filter"} onClick={() => setFilter("bookmarked")}>Bookmarked</button>
      </div>
      <p className="notice" aria-live="polite">{notice}</p>
      {status === "loading" && <div className="journal-state">opening the journal…</div>}
      {status === "ready" && !entries.length && (
        <div className="journal-state">{filter === "bookmarked" ? "No bookmarked pages yet." : "No pages yet."}</div>
      )}

      {entries.map((entry) => {
        const open = openId === entry.id;
        const hidden = entry.visibility === "hidden";
        const editing = editingId === entry.id;
        const time = formatTime(entry.created_at);
        const busy = bookmarking.has(entry.id);
        return (
          <article className={open ? "entry open" : "entry"} key={entry.id}>
            <button className="envelope" onClick={() => setOpenId(open ? null : entry.id)} aria-expanded={open}>
              <span className="seal" aria-hidden="true" />
              <span className="envelope-copy">
                <span className="meta">{formatDate(entry.created_at)}{time ? ` · ${time}` : ""}</span>
                <span className="entry-title">{titleFor(entry)}</span>
                {!open && <span className="entry-preview">{hidden ? "sealed page" : preview(entry.content)}</span>}
              </span>
            </button>
            <button className={entry.bookmarked ? "bookmark active" : "bookmark"}
              onClick={() => toggleBookmark(entry)} disabled={busy}
              aria-label={entry.bookmarked ? "Remove bookmark" : "Bookmark this page"}
              aria-pressed={entry.bookmarked}>
              <BookmarkIcon filled={entry.bookmarked} />
            </button>

            <div className={open ? "letter open" : "letter"}>
              <div className="letter-clip">
                {open && (
                  <div className="letter-paper">
                    <div className="writer">Journal page</div>
                    {hidden ? <p className="locked">This page is still sealed.</p> : <p className="body-copy">{entry.content}</p>}
                    <div className="entry-actions">
                      {editing ? (
                        <input className="title-input" value={draftTitle}
                          onChange={(event) => setDraftTitle(event.target.value)} onBlur={() => saveTitle(entry)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") saveTitle(entry);
                            if (event.key === "Escape") setEditingId(null);
                          }} aria-label="New journal title" autoFocus />
                      ) : (
                        <button className="text-action" onClick={() => {
                          setEditingId(entry.id); setDraftTitle(entry.title || "");
                        }}>Rename</button>
                      )}
                      <button className="text-action primary" onClick={() => takeToChat(entry)}>Use in chat</button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </article>
        );
      })}

      {entries.length < total && (
        <div className="more-row">
          <button className="more" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? "opening earlier pages…" : "earlier dreams"}
          </button>
        </div>
      )}
    </section>
  );
}
