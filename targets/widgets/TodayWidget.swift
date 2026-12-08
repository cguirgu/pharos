import SwiftUI
import WidgetKit

/// "Today": the liturgical day, the fast, the streak, and today's rule.
struct TodayWidget: Widget {
    let kind = "PharosToday"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: Provider()) { entry in
            TodayWidgetView(entry: entry)
                .widgetURL(URL(string: "pharos://today"))
        }
        .configurationDisplayName("Today")
        .description("Today's feast or fast, your streak, and your rule for the day.")
        .supportedFamilies([.systemMedium, .systemLarge])
    }
}

struct TodayWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: PharosEntry

    var body: some View {
        content.codexBackground()
    }

    @ViewBuilder
    private var content: some View {
        if let day = entry.day {
            VStack(alignment: .leading, spacing: 8) {
                header(day)
                Hairline()
                HStack(alignment: .top, spacing: 12) {
                    VStack(alignment: .leading, spacing: 3) {
                        Caps(day.kicker, color: day.accent)
                        Text(day.headline)
                            .font(Codex.display(19))
                            .foregroundColor(Codex.parch)
                            .lineLimit(2)
                            .minimumScaleFactor(0.75)
                        Text(day.subtitle)
                            .font(Codex.body(12))
                            .foregroundColor(Codex.ink2)
                            .lineLimit(1)
                    }
                    Spacer(minLength: 0)
                    streakBlock
                }
                Spacer(minLength: 0)
                ruleProgress
                if family == .systemLarge {
                    Hairline().padding(.vertical, 4)
                    UpcomingDays(days: Array(entry.upcoming.dropFirst().prefix(6)))
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        } else {
            OpenAppNotice(message: "Open Coptic Daily to see today's feast, fast and rule.")
        }
    }

    private func header(_ day: WidgetDay) -> some View {
        HStack(spacing: 8) {
            Caps(Codex.weekdayLong[safe: day.weekday] ?? "", color: Codex.ink2)
            Spacer(minLength: 4)
            Caps(day.label, color: Codex.gold)
        }
    }

    @ViewBuilder
    private var streakBlock: some View {
        if let n = entry.streak.number {
            VStack(alignment: .trailing, spacing: 0) {
                HStack(alignment: .firstTextBaseline, spacing: 3) {
                    Image(systemName: "flame.fill")
                        .font(.system(size: 13))
                        .foregroundColor(Codex.goldHi)
                    Text("\(n)")
                        .font(Codex.display(32))
                        .foregroundColor(Codex.goldHi)
                        .lineLimit(1)
                }
                Caps("Streak")
            }
            .opacity(entry.streak.isStale ? 0.45 : 1)
        }
    }

    private var ruleProgress: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack {
                Text(entry.streak.todayLine)
                    .font(Codex.body(12))
                    .foregroundColor(Codex.ink2)
                Spacer()
                if let week = entry.week {
                    WeekDots(cells: week, size: 7)
                }
            }
            if let p = entry.streak.progress {
                ProgressView(value: min(max(p, 0), 1))
                    .progressViewStyle(.linear)
                    .tint(Codex.gold)
            }
        }
    }
}
