import Foundation

struct DreamPage: Decodable, Sendable {
    let entries: [DreamEntry]
    let total: Int
    let page: Int
    let limit: Int
}

struct DreamEntry: Decodable, Identifiable, Hashable, Sendable {
    let id: String
    var title: String?
    let content: String?
    let visibility: String
    let hidden: Bool
    var bookmarked: Bool
    let createdAt: String

    var displayTitle: String {
        let clean = title?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        return clean.isEmpty ? "Untitled" : clean
    }

    var isSealed: Bool { visibility == "hidden" || hidden }
}

struct QueuedDreamContext: Decodable, Sendable {
    let queued: Bool
    let queueId: String
}

