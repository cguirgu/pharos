import SwiftUI
import WidgetKit

/// "Streak": the flame count and the last seven days.
struct StreakWidget: Widget {
    let kind = "PharosStreak"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: Provider()) { entry in
            StreakWidgetView(entry: entry)
                .widgetURL(URL(string: "pharos://you/streak"))
        }
        .configurationDisplayName("Streak")
        .description("Your streak of kept days and the past week.")
        .supportedFamilies([.systemSmall, .accessoryCircular, .accessoryInline])
    }
}

struct StreakWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: PharosEntry

    var body: some View {
        switch family {
        case .accessoryCircular:
            circular.accessoryBackground()
        case .accessoryInline:
            inline.accessoryBackground()
        default:
            small.codexBackground()
        }
    }

    @ViewBuilder
    private var small: some View {
        if let n = entry.streak.number {
            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    Image(systemName: "flame.fill")
                        .font(.system(size: 14))
                        .foregroundColor(Codex.goldHi)
                    Spacer()
                    Caps("Streak")
                }
                Spacer(minLength: 0)
                HStack(alignment: .firstTextBaseline, spacing: 4) {
                    Text("\(n)")
                        .font(Codex.display(46))
                        .foregroundColor(Codex.goldHi)
                        .minimumScaleFactor(0.5)
                        .lineLimit(1)
                    Text(n == 1 ? "day" : "days")
                        .font(Codex.body(13))
                        .foregroundColor(Codex.ink2)
                }
                .opacity(entry.streak.isStale ? 0.45 : 1)
                Text(entry.streak.todayLine)
                    .font(Codex.body(11))
                    .foregroundColor(Codex.ink2)
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
                if let week = entry.week {
                    WeekDots(cells: week).padding(.top, 2)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        } else {
            OpenAppNotice(message: entry.streak.isSignedOut
                ? "Sign in to Coptic Daily to keep your streak."
                : "Open Coptic Daily to start your streak.")
        }
    }

    private var circular: some View {
        ZStack {
            AccessoryWidgetBackground()
            VStack(spacing: 0) {
                Image(systemName: "flame.fill")
                    .font(.system(size: 12))
                    .widgetAccentable()
                Text(entry.streak.number.map { "\($0)" } ?? "–")
                    .font(.system(size: 20, weight: .semibold, design: .serif))
                    .minimumScaleFactor(0.6)
                    .lineLimit(1)
                    .opacity(entry.streak.isStale ? 0.5 : 1)
                if entry.streak.isStale {
                    // Stale: the count may be out of date; tap to refresh.
                    Image(systemName: "arrow.clockwise")
                        .font(.system(size: 9, weight: .semibold))
                }
            }
        }
    }

    @ViewBuilder
    private var inline: some View {
        if entry.streak.isStale {
            Label("Streak · open to update", systemImage: "flame")
        } else if let n = entry.streak.number {
            Label("\(n)-day streak", systemImage: "flame.fill")
        } else {
            Text("Coptic Daily")
        }
    }
}
