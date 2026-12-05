import Foundation

enum DreamAPIError: LocalizedError {
    case invalidURL
    case invalidResponse
    case server(Int)

    var errorDescription: String? {
        switch self {
        case .invalidURL: "The API URL is invalid."
        case .invalidResponse: "The API returned an unreadable response."
        case .server(let status): "The API request failed (\(status))."
        }
    }
}

struct DreamAPI: Sendable {
    let baseURL: URL
    let session: URLSession

    static let localTutorial = DreamAPI(
        baseURL: URL(string: "http://127.0.0.1:4310")!,
        session: .shared
    )

    private static let decoder: JSONDecoder = {
        let decoder = JSONDecoder()
        decoder.keyDecodingStrategy = .convertFromSnakeCase
        return decoder
    }()

    func page(_ page: Int, limit: Int = 20, bookmarkedOnly: Bool = false) async throws -> DreamPage {
        var components = URLComponents(url: baseURL.appending(path: "/api/dream"), resolvingAgainstBaseURL: false)
        components?.queryItems = [
            URLQueryItem(name: "page", value: String(page)),
            URLQueryItem(name: "limit", value: String(limit)),
            URLQueryItem(name: "bookmarkedOnly", value: bookmarkedOnly ? "true" : nil),
        ].compactMap { $0.value == nil ? nil : $0 }
        guard let url = components?.url else { throw DreamAPIError.invalidURL }
        return try await request(URLRequest(url: url), as: DreamPage.self)
    }

    func setBookmarked(id: String, bookmarked: Bool) async throws -> DreamEntry {
        var request = try makeRequest(path: "/api/dream/\(id.pathComponent)/bookmark", method: "POST")
        request.httpBody = try JSONEncoder().encode(["bookmarked": bookmarked])
        return try await self.request(request, as: DreamEntry.self)
    }

    func takeToChat(id: String, sessionID: String) async throws -> QueuedDreamContext {
        var request = try makeRequest(path: "/api/dream/\(id.pathComponent)/take-to-chat", method: "POST")
        request.httpBody = try JSONSerialization.data(withJSONObject: ["session_id": sessionID])
        return try await self.request(request, as: QueuedDreamContext.self)
    }

    private func makeRequest(path: String, method: String) throws -> URLRequest {
        guard let url = URL(string: path, relativeTo: baseURL)?.absoluteURL else { throw DreamAPIError.invalidURL }
        var request = URLRequest(url: url)
        request.httpMethod = method
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        return request
    }

    private func request<T: Decodable>(_ request: URLRequest, as type: T.Type) async throws -> T {
        let (data, response) = try await session.data(for: request)
        guard let response = response as? HTTPURLResponse else { throw DreamAPIError.invalidResponse }
        guard (200..<300).contains(response.statusCode) else { throw DreamAPIError.server(response.statusCode) }
        do { return try Self.decoder.decode(T.self, from: data) }
        catch { throw DreamAPIError.invalidResponse }
    }
}

private extension String {
    var pathComponent: String {
        addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? self
    }
}

