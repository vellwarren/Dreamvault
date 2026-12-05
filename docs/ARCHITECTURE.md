# Architecture

The example deliberately separates six responsibilities:

1. The web view renders pages and knows only the public API contract.
2. The API filters private fields before any response leaves the server.
3. The journal store owns persistence and can be replaced with SQLite, Postgres, or Supabase.
4. Optional generation code depends on adapters instead of importing chat, memory, model, or notification systems directly.
5. Bookmark state is stored independently from public/sealed visibility and is filtered before pagination.
6. A deliberate “Use in Chat” action creates short-lived server-side context; it does not reveal a page.

```text
recent activity ──> generation context ──> decision model
                                              │
                                              ▼
web / SwiftUI <── public API <── journal repository <── write / skip
      │                 │                 │
      │                 └── bookmark state
      └── explicit selection ──> temporary chat context ──> chat adapter
```

The important boundary is the public entry serializer. A hidden page may remain available to trusted server-side features, but the list API must not return its content or internal reason. Reading for chat and revealing to the client are separate operations.

The temporary context store is deliberately in memory. It has a TTL, a turn limit, and a session cap, and may disappear on restart. It is conversation context, not durable memory.

