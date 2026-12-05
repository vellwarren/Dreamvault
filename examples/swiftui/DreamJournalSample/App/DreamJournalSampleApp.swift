import SwiftUI

@main
struct DreamJournalSampleApp: App {
    var body: some Scene {
        WindowGroup {
            DreamJournalView(model: DreamJournalModel(api: DreamAPI.localTutorial))
        }
    }
}

