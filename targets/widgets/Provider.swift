import WidgetKit
import Foundation

/// What the widget knows about the streak on a given entry date.
enum StreakState {
    /// The snapshot is from today: exact numbers.
    case live(streak: Int, complete: Bool, kept: Int, due: Int, rest: Bool)
    /// The snapshot is from yesterday and yesterday was complete, so the
    /// streak still stands and today is not logged yet.
    case pending(streak: Int)
    /// Too old to know. Show the last value dimmed and ask to open the app.
    case stale(lastStreak: Int)
    /// No account on this device.
    case signedOut
    /// The app has never written a snapshot.
    case empty
}

struct PharosEntry: TimelineEntry {
    let date: Date
    let snapshot: WidgetSnapshot?
    /// The day record for `date`, if the snapshot covers it.
    let day: WidgetDay?
    /// Days from `date` onward that the snapshot covers.
    let upcoming: [WidgetDay]
    let streak: StreakState
    /// The week dots, only when they are current.
    let week: [WeekCell]?

    static func make(for date: Date, snapshot: WidgetSnapshot?) -> PharosEntry {
        guard let s = snapshot else {
            return PharosEntry(date: date, snapshot: nil, day: nil, upcoming: [], streak: .empty, week: nil)
        }
        let key = DayKey.key(for: date)
        let index = s.days.firstIndex { $0.date == key }
        let upcoming = index.map { Array(s.days[$0...]) } ?? []

        let streak: StreakState
        var week: [WeekCell]? = nil
        if !s.signedIn {
            streak = .signedOut
        } else {
            switch DayKey.days(from: s.day, to: key) {
            case 0?:
                streak = .live(streak: s.streak, complete: s.todayComplete, kept: s.todayKept, due: s.todayDue, rest: s.todayRest)
                week = s.week
            case 1? where s.todayComplete:
                streak = .pending(streak: s.streak)
                // Slide the row one day: drop the oldest, today is pending.
                week = Array(s.week.dropFirst()) + [.pending]
            default:
                streak = .stale(lastStreak: s.streak)
            }
        }
        return PharosEntry(date: date, snapshot: s, day: upcoming.first, upcoming: upcoming, streak: streak, week: week)
    }

    static var placeholder: PharosEntry { make(for: Date(), snapshot: .sample) }
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> PharosEntry { .placeholder }

    func getSnapshot(in context: Context, completion: @escaping (PharosEntry) -> Void) {
        let stored = WidgetSnapshot.load()
        // The gallery shows the sample until the app has written real data.
        completion(PharosEntry.make(for: Date(), snapshot: stored ?? (context.isPreview ? .sample : nil)))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<PharosEntry>) -> Void) {
        let calendar = Calendar.current
        let now = Date()
        let snapshot = WidgetSnapshot.load()

        // One entry now, then one at each local midnight the snapshot covers,
        // so the fast rolls over without the app running.
        var entries = [PharosEntry.make(for: now, snapshot: snapshot)]
        let todayStart = calendar.startOfDay(for: now)
        for day in snapshot?.days ?? [] {
            guard let midnight = DayKey.date(for: day.date, calendar: calendar), midnight > todayStart else { continue }
            entries.append(PharosEntry.make(for: midnight, snapshot: snapshot))
        }

        // Ask again the midnight after the last entry (the app also reloads us
        // whenever it writes a new snapshot).
        let last = entries.last?.date ?? now
        let next = calendar.date(byAdding: .day, value: 1, to: calendar.startOfDay(for: last))
            ?? now.addingTimeInterval(6 * 60 * 60)
        completion(Timeline(entries: entries, policy: .after(next)))
    }
}
