import SwiftUI
import WidgetKit

/// Every Pharos widget. Data comes from the snapshot the app writes to the
/// shared App Group (see Snapshot.swift and docs/WIDGETS.md).
@main
struct PharosWidgets: WidgetBundle {
    var body: some Widget {
        FastWidget()
        StreakWidget()
        TodayWidget()
    }
}
