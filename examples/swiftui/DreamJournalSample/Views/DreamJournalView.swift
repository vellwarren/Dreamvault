import SwiftUI

@MainActor
final class DreamJournalModel: ObservableObject {
    enum Filter: String, CaseIterable, Identifiable {
        case all = "All"
        case bookmarked = "Bookmarked"
        var id: Self { self }
    }

    @Published private(set) var entries: [DreamEntry] = []
    @Published private(set) var total = 0
    @Published private(set) var loading = false
    @Published private(set) var bookmarking: Set<String> = []
    @Published var filter: Filter = .all
    @Published var message: String?

    private let api: DreamAPI
    private var page = 1

    init(api: DreamAPI) { self.api = api }

    func reload() async {
        guard !loading else { return }
        loading = true
        defer { loading = false }
        do {
            let result = try await api.page(1, bookmarkedOnly: filter == .bookmarked)
            entries = result.entries
            total = result.total
            page = 1
        } catch {
            message = error.localizedDescription
        }
    }

    func loadMore() async {
        guard !loading, entries.count < total else { return }
        loading = true
        defer { loading = false }
        do {
            let next = page + 1
            let result = try await api.page(next, bookmarkedOnly: filter == .bookmarked)
            let known = Set(entries.map(\.id))
            entries.append(contentsOf: result.entries.filter { !known.contains($0.id) })
            total = result.total
            page = next
        } catch {
            message = error.localizedDescription
        }
    }

    func toggleBookmark(_ entry: DreamEntry) async {
        guard !bookmarking.contains(entry.id) else { return }
        bookmarking.insert(entry.id)
        defer { bookmarking.remove(entry.id) }
        do {
            let saved = try await api.setBookmarked(id: entry.id, bookmarked: !entry.bookmarked)
            if filter == .bookmarked, !saved.bookmarked {
                entries.removeAll { $0.id == saved.id }
                total = max(0, total - 1)
            } else if let index = entries.firstIndex(where: { $0.id == saved.id }) {
                entries[index].bookmarked = saved.bookmarked
            }
        } catch {
            message = error.localizedDescription
        }
    }

    func takeToChat(_ entry: DreamEntry) async {
        do {
            _ = try await api.takeToChat(id: entry.id, sessionID: "dream-journal-swiftui-demo")
            message = "This page is available to the demo chat adapter for three turns."
        } catch {
            message = error.localizedDescription
        }
    }
}

struct DreamJournalView: View {
    @StateObject private var model: DreamJournalModel

    init(model: DreamJournalModel) {
        _model = StateObject(wrappedValue: model)
    }

    var body: some View {
        NavigationStack {
            ZStack {
                Color(red: 0.97, green: 0.94, blue: 0.95).ignoresSafeArea()
                ScrollView {
                    LazyVStack(spacing: 12) {
                        Picker("Filter", selection: $model.filter) {
                            ForEach(DreamJournalModel.Filter.allCases) { filter in
                                Text(filter.rawValue).tag(filter)
                            }
                        }
                        .pickerStyle(.segmented)
                        .padding(.bottom, 6)

                        if model.loading, model.entries.isEmpty {
                            ProgressView("Opening the journal…")
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 70)
                        } else if model.entries.isEmpty {
                            ContentUnavailableView(
                                model.filter == .bookmarked ? "No Bookmarks" : "No Pages",
                                systemImage: "book.closed",
                                description: Text(model.filter == .bookmarked ? "Bookmark a page to keep it close." : "New pages will appear here.")
                            )
                            .padding(.vertical, 40)
                        }

                        ForEach(model.entries) { entry in
                            DreamCard(
                                entry: entry,
                                bookmarkBusy: model.bookmarking.contains(entry.id),
                                onToggleBookmark: { Task { await model.toggleBookmark(entry) } },
                                onTakeToChat: { Task { await model.takeToChat(entry) } }
                            )
                        }

                        if model.entries.count < model.total {
                            Button("Earlier pages") { Task { await model.loadMore() } }
                                .buttonStyle(.bordered)
                                .disabled(model.loading)
                                .padding(.top, 8)
                        }
                    }
                    .padding(16)
                }
            }
            .navigationTitle("Dream Journal")
            .task { await model.reload() }
            .onChange(of: model.filter) { _, _ in Task { await model.reload() } }
            .alert("Dream Journal", isPresented: Binding(
                get: { model.message != nil },
                set: { if !$0 { model.message = nil } }
            )) {
                Button("OK", role: .cancel) { model.message = nil }
            } message: {
                Text(model.message ?? "")
            }
        }
    }
}

private struct DreamCard: View {
    let entry: DreamEntry
    let bookmarkBusy: Bool
    let onToggleBookmark: () -> Void
    let onTakeToChat: () -> Void
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var expanded = false

    var body: some View {
        ZStack(alignment: .topTrailing) {
            Button {
                withAnimation(reduceMotion ? nil : .easeInOut(duration: 0.22)) { expanded.toggle() }
            } label: {
                VStack(alignment: .leading, spacing: 8) {
                    Text(entry.displayTitle)
                        .font(.system(size: 19, weight: .medium, design: .serif))
                        .italic()
                        .foregroundStyle(.primary)
                        .padding(.trailing, 38)

                    Text(Self.dateText(entry.createdAt).uppercased())
                        .font(.caption2)
                        .tracking(1.4)
                        .foregroundStyle(.secondary)

                    if expanded {
                        Divider().padding(.top, 4)
                        if entry.isSealed {
                            Label("This page is still sealed.", systemImage: "seal")
                                .font(.system(.subheadline, design: .serif).italic())
                                .foregroundStyle(.secondary)
                        } else {
                            Text(entry.content ?? "")
                                .font(.system(.body, design: .serif))
                                .lineSpacing(6)
                                .foregroundStyle(.primary)
                        }

                        Label("Long-press for chat actions", systemImage: "text.bubble")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                            .padding(.top, 4)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(16)
                .background(.white.opacity(0.74), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                .overlay {
                    RoundedRectangle(cornerRadius: 16, style: .continuous)
                        .stroke(.primary.opacity(0.08), lineWidth: 1)
                }
            }
            .buttonStyle(CardPressStyle())
            .contextMenu {
                Button("Use in Chat", systemImage: "text.bubble", action: onTakeToChat)
            }

            Button(action: onToggleBookmark) {
                Image(systemName: entry.bookmarked ? "bookmark.fill" : "bookmark")
                    .foregroundStyle(entry.bookmarked ? Color.accentColor : .secondary)
                    .frame(width: 38, height: 38)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .disabled(bookmarkBusy)
            .opacity(bookmarkBusy ? 0.45 : 1)
            .padding(.top, 6)
            .padding(.trailing, 7)
            .accessibilityLabel(entry.bookmarked ? "Remove bookmark" : "Bookmark this page")
        }
    }

    private static func dateText(_ raw: String) -> String {
        let input = ISO8601DateFormatter()
        input.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        let date = input.date(from: raw) ?? ISO8601DateFormatter().date(from: raw)
        return date?.formatted(date: .abbreviated, time: .shortened) ?? raw
    }
}

private struct CardPressStyle: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.992 : 1)
            .animation(reduceMotion ? nil : .easeOut(duration: 0.12), value: configuration.isPressed)
    }
}

