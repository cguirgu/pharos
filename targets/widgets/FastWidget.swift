import SwiftUI
import WidgetKit

/// "Today's Fast": whether today is a fast, which one, and what's allowed.
struct FastWidget: Widget {
    let kind = "PharosFast"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: Provider()) { entry in
            FastWidgetView(entry: entry)
                .widgetURL(URL(string: "pharos://ordo"))
        }
        .configurationDisplayName("Today's Fast")
        .description("Today's fast or feast and what's allowed, updated at midnight.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryInline])
    }
}

struct FastWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: PharosEntry

    var body: some View {
        switch family {
        case .accessoryRectangular:
            rectangular.accessoryBackground()
        case .accessoryInline:
            inline.accessoryBackground()
        case .systemMedium:
            medium.codexBackground()
        default:
            small.codexBackground()
        }
    }

    // MARK: Home screen

    @ViewBuilder
    private var small: some View {
        if let day = entry.day {
            FastSummary(day: day)
        } else {
            OpenAppNotice(message: "Open Coptic Daily to see today's fast.")
        }
    }

    @ViewBuilder
    private var medium: some View {
        if let day = entry.day {
            HStack(alignment: .top, spacing: 14) {
                FastSummary(day: day)
                Rectangle().fill(Codex.rule).frame(width: 1)
                UpcomingDays(days: Array(entry.upcoming.dropFirst().prefix(5)))
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
        } else {
            OpenAppNotice(message: "Open Coptic Daily to see today's fast and the days ahead.")
        }
    }

    // MARK: Lock screen

    @ViewBuilder
    private var rectangular: some View {
        if let day = entry.day {
            VStack(alignment: .leading, spacing: 1) {
                Text(day.kicker.uppercased())
                    .font(.system(size: 11, weight: .semibold))
                    .widgetAccentable()
                Text(day.headline)
                    .font(.system(size: 15, weight: .semibold, design: .serif))
                    .lineLimit(1)
                Text(day.subtitle)
                    .font(.system(size: 12))
                    .lineLimit(1)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        } else {
            Text("Open Coptic Daily")
                .font(.system(size: 13))
        }
    }

    @ViewBuilder
    private var inline: some View {
        if let day = entry.day {
            if day.isFast {
                Label("\(day.fastName) · \(day.fastShort)", systemImage: "leaf.fill")
            } else {
                Label(day.feastName ?? "No fast today", systemImage: "sun.max.fill")
            }
        } else {
            Text("Coptic Daily")
        }
    }
}

/// Kicker, accent bar, headline and the allowed-foods line.
struct FastSummary: View {
    let day: WidgetDay

    var body: some View {
        VStack(alignment: .leading, spacing: 5) {
            Caps(day.kicker, color: day.accent)
            Spacer(minLength: 0)
            Rectangle().fill(day.accent).frame(width: 22, height: 2)
            Text(day.headline)
                .font(Codex.display(20))
                .foregroundColor(Codex.parch)
                .lineLimit(3)
                .minimumScaleFactor(0.7)
            Text(day.subtitle)
                .font(Codex.body(12))
                .foregroundColor(Codex.ink2)
                .lineLimit(2)
                .minimumScaleFactor(0.85)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }
}

/// A short list of the coming days and their fasts.
struct UpcomingDays: View {
    let days: [WidgetDay]

    var body: some View {
        VStack(alignment: .leading, spacing: 5) {
            Caps("The days ahead")
            ForEach(days, id: \.date) { day in
                HStack(spacing: 7) {
                    Text(Codex.weekdayShort[safe: day.weekday] ?? "")
                        .font(Codex.body(11))
                        .foregroundColor(Codex.ink3)
                        .frame(width: 26, alignment: .leading)
                    Circle().fill(day.isFast ? Codex.rubricHi : Codex.ink3.opacity(0.35))
                        .frame(width: 6, height: 6)
                    Text(day.isFast ? day.fastShort : (day.feastName ?? "No fast"))
                        .font(Codex.body(11))
                        .foregroundColor(day.isFast ? Codex.parch : Codex.ink2)
                        .lineLimit(1)
                }
            }
            Spacer(minLength: 0)
        }
    }
}

extension Array {
    subscript(safe index: Int) -> Element? {
        indices.contains(index) ? self[index] : nil
    }
}
