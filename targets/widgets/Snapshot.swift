import Foundation

// Mirror of `WidgetSnapshot` in src/domain/widgets.ts. Keep the two in step;
// bump the storage key on a breaking change (docs/WIDGETS.md).

enum FastLevel: String, Codable {
    case none
    case fast
    case fastFish = "fast-fish"
    case strict
}

enum WeekCell: String, Codable {
    case kept, rest, missed, pending, free
}

struct WidgetDay: Codable, Hashable {
    let date: String
    let weekday: Int
    let fastLevel: FastLevel
    let fastName: String
    let fastShort: String
    let ruling: String
    let fishAllowed: Bool
    let feastName: String?
    let label: String

    var isFast: Bool { fastLevel != .none }
}

struct WidgetSnapshot: Codable {
    let v: Int
    let day: String
    let signedIn: Bool
    let streak: Int
    let todayComplete: Bool
    let todayKept: Int
    let todayDue: Int
    let todayRest: Bool
    let week: [WeekCell]
    let days: [WidgetDay]

    static let appGroup = "group.com.pharosapp.app"
    static let storageKey = "widgetSnapshot.v1"

    /// The snapshot the app last wrote, or nil if there is none (app never
    /// opened, or an unreadable/older format).
    static func load() -> WidgetSnapshot? {
        guard
            let json = UserDefaults(suiteName: appGroup)?.string(forKey: storageKey),
            let data = json.data(using: .utf8)
        else { return nil }
        return try? JSONDecoder().decode(WidgetSnapshot.self, from: data)
    }
}

/// "YYYY-MM-DD" civil-date keys, matching `dateKey` in JS. Always Gregorian in
/// the device's time zone, whatever calendar the user prefers (Buddhist,
/// Islamic, Japanese…), so keys match what the app writes.
enum DayKey {
    /// Computed each time so a time-zone change is picked up.
    static var calendar: Calendar {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = .current
        return c
    }

    static func key(for date: Date, calendar: Calendar = DayKey.calendar) -> String {
        let c = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
    }

    /// Local midnight of the day a key names.
    static func date(for key: String, calendar: Calendar = DayKey.calendar) -> Date? {
        let parts = key.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3 else { return nil }
        return calendar.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2]))
    }

    /// Whole days from `a` to `b` (positive when `b` is later).
    static func days(from a: String, to b: String, calendar: Calendar = DayKey.calendar) -> Int? {
        guard let da = date(for: a, calendar: calendar), let db = date(for: b, calendar: calendar) else { return nil }
        return calendar.dateComponents([.day], from: da, to: db).day
    }
}

extension WidgetSnapshot {
    /// A believable sample for the widget gallery and Xcode previews.
    static let sample = WidgetSnapshot(
        v: 1,
        day: DayKey.key(for: Date()),
        signedIn: true,
        streak: 12,
        todayComplete: false,
        todayKept: 3,
        todayDue: 5,
        todayRest: false,
        week: [.kept, .kept, .rest, .kept, .kept, .kept, .pending],
        days: (0..<14).map { i in
            let date = DayKey.calendar.date(byAdding: .day, value: i, to: Date()) ?? Date()
            let wd = DayKey.calendar.component(.weekday, from: date) - 1
            let wedFri = wd == 3 || wd == 5
            return WidgetDay(
                date: DayKey.key(for: date),
                weekday: wd,
                fastLevel: wedFri ? .fast : .fastFish,
                fastName: "Nativity Fast",
                fastShort: wedFri ? "Vegan" : "Vegan · fish permitted",
                ruling: wedFri
                    ? "Abstain from animal things · vegan fare"
                    : "Abstain from animal things · fish permitted",
                fishAllowed: !wedFri,
                feastName: nil,
                label: "Day \(18 + i) · The Nativity Fast"
            )
        }
    )
}
