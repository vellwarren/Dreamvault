# SwiftUI sample

`DreamJournalSample.xcodeproj` is a standalone iOS 17 sample client for the local tutorial API.
It uses only SwiftUI and Foundation: no private fonts, artwork, app infrastructure, or third-party packages.

1. Start the repository API with `npm run dev`.
2. Open `DreamJournalSample.xcodeproj` in Xcode.
3. Run the `DreamJournalSample` scheme in an iPhone simulator.

The default API URL is `http://127.0.0.1:4310`, which works from the simulator. The tutorial server deliberately binds to loopback. Do not make it internet-facing merely to run on a physical phone; add real authentication and per-user authorization first.

The sample demonstrates:

- newest-first loading and pagination;
- public and sealed pages;
- tap-the-card expansion;
- private bookmarks and an All / Bookmarked filter;
- an explicit “Use in Chat” action that queues temporary server-side context.

