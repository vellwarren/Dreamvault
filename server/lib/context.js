const DEFAULT_TTL_MS = 45 * 60 * 1000;
const DEFAULT_TURNS = 3;
const MAX_SESSIONS = 100;

function clean(value, max) {
  return Array.from(String(value || "").trim()).slice(0, max).join("").trim();
}

export class TemporaryDreamContextStore {
  constructor({ ttlMs = DEFAULT_TTL_MS, maxSessions = MAX_SESSIONS } = {}) {
    this.ttlMs = ttlMs;
    this.maxSessions = maxSessions;
    this.sessions = new Map();
  }

  prune(now = Date.now()) {
    for (const [sessionId, state] of this.sessions) {
      if (state.expiresAt <= now || state.remainingTurns <= 0) this.sessions.delete(sessionId);
    }
    while (this.sessions.size > this.maxSessions) {
      this.sessions.delete(this.sessions.keys().next().value);
    }
  }

  remember(sessionId, entry, { now = Date.now(), remainingTurns = DEFAULT_TURNS } = {}) {
    const key = clean(sessionId, 120);
    const id = clean(entry?.id, 120);
    const content = clean(entry?.content, 2_200);
    if (!key || !id || !content) return false;

    this.prune(now);
    this.sessions.set(key, {
      id,
      title: clean(entry.title, 80) || "Untitled",
      content,
      visibility: entry.visibility === "hidden" ? "hidden" : "public",
      bookmarked: entry.bookmarked === true,
      remainingTurns: Math.max(1, Math.min(DEFAULT_TURNS, Number(remainingTurns) || DEFAULT_TURNS)),
      expiresAt: now + this.ttlMs,
    });
    this.prune(now);
    return true;
  }

  metadata(sessionId, { now = Date.now() } = {}) {
    this.prune(now);
    const state = this.sessions.get(clean(sessionId, 120));
    if (!state) return null;
    return {
      id: state.id,
      title: state.title,
      bookmarked: state.bookmarked,
      remaining_turns: state.remainingTurns,
      expires_at: new Date(state.expiresAt).toISOString(),
    };
  }

  consume(sessionId, { now = Date.now() } = {}) {
    this.prune(now);
    const key = clean(sessionId, 120);
    const state = this.sessions.get(key);
    if (!state) return "";

    state.remainingTurns -= 1;
    const context = [
      "[Temporary journal context]",
      "The user deliberately selected this page for the current conversation.",
      "Reading a sealed page does not make it public. Do not quote private content unless the user asks.",
      `id: ${state.id}`,
      `title: ${state.title}`,
      `visibility: ${state.visibility}`,
      `bookmark_status: ${state.bookmarked ? "bookmarked" : "not bookmarked"}`,
      `content:\n${state.content}`,
    ].join("\n");

    if (state.remainingTurns <= 0) this.sessions.delete(key);
    return context;
  }

  clear(sessionId, dreamId = null) {
    const key = clean(sessionId, 120);
    const state = this.sessions.get(key);
    if (!state || (dreamId && state.id !== String(dreamId))) return false;
    this.sessions.delete(key);
    return true;
  }
}
