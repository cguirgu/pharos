import SwiftUI
import WidgetKit

// Shared look for every Pharos widget: the dark codex palette (colour assets
// generated from expo-target.config.js), serif type, square corners.

enum Codex {
    static let bg = Color("bg")
    static let gold = Color("gold")
    static let goldHi = Color("goldHi")
    static let rubric = Color("rubric")
    static let rubricHi = Color("rubricHi")
    static let feast = Color("feast")
    static let parch = Color("parch")
    static let ink2 = Color("ink2")
    static let ink3 = Color("ink3")
    static let rule = Color("rule")

    static func display(_ size: CGFloat, _ weight: Font.Weight = .semibold) -> Font {
        .system(size: size, weight: weight, design: .serif)
    }

    static func body(_ size: CGFloat) -> Font {
        .system(size: size, weight: .regular, design: .serif)
    }

    static let weekdayShort = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    static let weekdayLong = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
}

/// Small spaced capitals, like the app's `Caps` / `Rubric` labels.
struct Caps: View {
    let text: String
    var size: CGFloat = 10
    var color: Color = Codex.ink3

    init(_ text: String, size: CGFloat = 10, color: Color = Codex.ink3) {
        self.text = text
        self.size = size
        self.color = color
    }

    var body: some View {
        Text(text.uppercased())
            .font(.system(size: size, weight: .semibold, design: .serif))
            .tracking(size * 0.14)
            .foregroundColor(color)
            .lineLimit(1)
    }
}

extension WidgetDay {
    /// Vermilion on a fast day, green on a feast, gold otherwise.
    var accent: Color {
        if isFast { return Codex.rubricHi }
        return feastName != nil ? Codex.feast : Codex.gold
    }

    /// The big line: the fast's name, or the feast on a fast-free feast day.
    var headline: String {
        if !isFast, let feast = feastName { return feast }
        return fastName
    }

    /// The small line under the headline.
    var subtitle: String {
        if !isFast { return feastName != nil ? "No fast · a day of gladness" : "A day without fasting" }
        return fastShort
    }

    var kicker: String {
        switch fastLevel {
        case .none: return "No fast today"
        case .strict: return "Strict fast"
        default: return "Today's fast"
        }
    }
}

extension StreakState {
    /// The number to show, if any.
    var number: Int? {
        switch self {
        case let .live(streak, _, _, _, _): return streak
        case let .pending(streak): return streak
        case let .stale(last): return last
        case .signedOut, .empty: return nil
        }
    }

    var isStale: Bool {
        if case .stale = self { return true }
        return false
    }

    var isSignedOut: Bool {
        if case .signedOut = self { return true }
        return false
    }

    /// One short line about today.
    var todayLine: String {
        switch self {
        case let .live(_, complete, kept, due, rest):
            if rest { return "Rest day" }
            if due == 0 { return "Nothing due today" }
            return complete ? "Today kept" : "\(kept) of \(due) kept today"
        case .pending: return "Not yet kept today"
        case .stale: return "Open to update"
        case .signedOut: return "Sign in to keep a rule"
        case .empty: return "Open Coptic Daily"
        }
    }

    /// Fraction of today's rule kept, when known.
    var progress: Double? {
        switch self {
        case let .live(_, complete, kept, due, rest):
            if rest || due == 0 { return complete ? 1 : 0 }
            return Double(kept) / Double(max(due, 1))
        case .pending: return 0
        default: return nil
        }
    }
}

/// The recent-week dots (oldest on the left, today on the right).
struct WeekDots: View {
    let cells: [WeekCell]
    var size: CGFloat = 8

    var body: some View {
        HStack(spacing: size * 0.6) {
            ForEach(Array(cells.enumerated()), id: \.offset) { _, cell in
                dot(cell).frame(width: size, height: size)
            }
        }
    }

    @ViewBuilder
    private func dot(_ cell: WeekCell) -> some View {
        switch cell {
        case .kept: Circle().fill(Codex.gold)
        case .rest: Circle().stroke(Codex.gold, lineWidth: 1.2)
        case .missed: Circle().fill(Codex.ink3.opacity(0.45))
        case .pending: Circle().stroke(Codex.goldHi, style: StrokeStyle(lineWidth: 1.2, dash: [2, 1.5]))
        case .free: Circle().fill(Codex.ink3.opacity(0.2))
        }
    }
}

/// Thin gold rule, the codex hairline.
struct Hairline: View {
    var body: some View {
        Rectangle().fill(Codex.rule).frame(height: 1)
    }
}

/// Shown when there is no data for this day yet.
struct OpenAppNotice: View {
    let message: String

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Caps("Coptic Daily", color: Codex.gold)
            Spacer(minLength: 0)
            Text(message)
                .font(Codex.body(13))
                .foregroundColor(Codex.ink2)
                .lineLimit(4)
                .minimumScaleFactor(0.8)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }
}

extension View {
    /// The ink background for home-screen widgets, on iOS 16 and 17+.
    @ViewBuilder
    func codexBackground() -> some View {
        if #available(iOS 17.0, *) {
            self.containerBackground(for: .widget) { Codex.bg }
        } else {
            self.padding(16)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(Codex.bg)
        }
    }

    /// Lock-screen widgets keep the system's own background.
    @ViewBuilder
    func accessoryBackground() -> some View {
        if #available(iOS 17.0, *) {
            self.containerBackground(for: .widget) { Color.clear }
        } else {
            self
        }
    }
}
