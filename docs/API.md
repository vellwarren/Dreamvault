# API contract

## `GET /api/dream?page=1&limit=20&bookmarkedOnly=false`

Returns newest-first journal entries:

```json
{
  "entries": [
    {
      "id": "dream_003",
      "title": "The light left on",
      "content": "...",
      "visibility": "public",
      "hidden": false,
      "bookmarked": true,
      "created_at": "2026-09-26T16:42:00.000Z"
    }
  ],
  "total": 3,
  "page": 1,
  "limit": 20
}
```

For a hidden entry, `content` is always `null`. Private reasons and internal context are never returned by this endpoint.

Set `bookmarkedOnly=true` to filter before pagination. Bookmark state is user-private application data; the tutorial is single-user and local, while a multi-user adaptation must scope it by owner.

## `PUT /api/dream/:id/title`

```json
{ "title": "A different title" }
```

The included server binds to `127.0.0.1` and is intended for local learning. Add real user authentication and authorization before exposing an adapted service to the internet.

## `POST /api/dream/:id/bookmark`

```json
{ "bookmarked": true }
```

Returns the updated public entry. This action does not change whether a page is public or sealed.

## `POST /api/dream/:id/take-to-chat`

```json
{ "session_id": "local-demo-session" }
```

Queues the selected page as temporary, server-side context for three chat turns or 45 minutes, whichever comes first:

```json
{
  "queued": true,
  "queue_id": "dream:dream_003",
  "dream": {
    "id": "dream_003",
    "title": "The light left on",
    "bookmarked": true
  }
}
```

For a sealed page, this trusted read still does not reveal the body through the public API. A chat adapter can call `TemporaryDreamContextStore.consume(sessionId)` when assembling the next prompt.

## `GET /api/dream/context?session_id=local-demo-session`

Returns safe queue metadata for the local demo UI. It intentionally never returns page content:

```json
{
  "context": {
    "id": "dream_003",
    "title": "The light left on",
    "bookmarked": true,
    "remaining_turns": 3,
    "expires_at": "2026-09-26T17:27:00.000Z"
  }
}
```

