import assert from "node:assert/strict";
import test from "node:test";
import { cleanTitle, pageOf, publicDream } from "../server/lib/dreams.js";
import { TemporaryDreamContextStore } from "../server/lib/context.js";

test("hidden entries never expose their body", () => {
  const result = publicDream({
    id: "private-1",
    title: "Folded",
    content: "do not leak this",
    hidden_reason: "also private",
    visibility: "hidden",
    created_at: "2026-09-27T00:00:00.000Z",
  });
  assert.equal(result.content, null);
  assert.equal(result.hidden, true);
  assert.equal(result.bookmarked, false);
  assert.equal("hidden_reason" in result, false);
  assert.doesNotMatch(JSON.stringify(result), /do not leak|also private/);
});

test("bookmarked pagination filters before counting and still hides sealed bodies", () => {
  const result = pageOf([
    { id: "public", content: "visible", visibility: "public", bookmarked: false, created_at: "2026-09-27T00:00:00.000Z" },
    { id: "sealed", content: "private", visibility: "hidden", bookmarked: true, created_at: "2026-09-26T00:00:00.000Z" },
  ], 1, 20, { bookmarkedOnly: true });
  assert.equal(result.total, 1);
  assert.equal(result.entries[0].id, "sealed");
  assert.equal(result.entries[0].content, null);
  assert.equal(result.entries[0].bookmarked, true);
});

test("temporary context includes bookmark state, expires, and never changes visibility", () => {
  const contexts = new TemporaryDreamContextStore({ ttlMs: 100 });
  const entry = { id: "sealed", title: "Folded", content: "private body", visibility: "hidden", bookmarked: true };
  assert.equal(contexts.remember("chat-1", entry, { now: 1 }), true);
  assert.deepEqual(contexts.metadata("chat-1", { now: 1 }), {
    id: "sealed",
    title: "Folded",
    bookmarked: true,
    remaining_turns: 3,
    expires_at: new Date(101).toISOString(),
  });
  const context = contexts.consume("chat-1", { now: 2 });
  assert.match(context, /visibility: hidden/);
  assert.match(context, /bookmark_status: bookmarked/);
  assert.match(context, /private body/);
  assert.equal(entry.visibility, "hidden");
  assert.equal(contexts.consume("chat-1", { now: 102 }), "");
});

test("pagination is newest-first and bounded", () => {
  const entries = [
    { id: "old", visibility: "public", created_at: "2026-09-25T00:00:00.000Z" },
    { id: "new", visibility: "public", created_at: "2026-09-27T00:00:00.000Z" },
  ];
  const result = pageOf(entries, 1, 1);
  assert.equal(result.total, 2);
  assert.equal(result.entries[0].id, "new");
  assert.equal(result.limit, 1);
});

test("titles are normalized and length-limited", () => {
  assert.equal(cleanTitle("  “A small page。”  "), "A small page");
  assert.equal(Array.from(cleanTitle("x".repeat(120))).length, 80);
});

