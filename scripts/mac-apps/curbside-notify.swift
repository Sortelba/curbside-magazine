// Curbside-Mitteilungen: zeigt Meldungen aus ~/Library/Caches/curbside-notify/
// (pro Datei: Zeile 1 = Titel, Zeile 2 = Text) mit dem Curbside-Logo an.
//
// Autoscan-Erinnerung: mit "--check" gestartet (stündlich per LaunchAgent, siehe
// build.sh) erinnert die App ab 13 Uhr, wenn heute noch kein Autoscan erfolgreich
// war. Ein Klick auf die Erinnerung startet "Curbside Autoscan.app".
// Der Zustand liegt in ~/Library/Application Support/Curbside/ (nicht im
// Projektordner, damit macOS nicht nach Zugriff auf "Dokumente" fragt):
//   last-success   Startzeit des letzten erfolgreichen Autoscans (Unix-Sekunden)
//   last-reminder  Zeit der letzten Erinnerung (Unix-Sekunden)
//   scan.lock/pid  Prozess-ID des laufenden Autoscans
//   reminder-off   vorhanden = Erinnerung im Admin Dashboard ausgeschaltet
//
// Pick-Erinnerung: freitags erinnert dieselbe Prüfung an "Sortys Pick of the Week",
// bis an dem Tag einer gespeichert wurde. Ein Klick öffnet "Curbside Admin.app".
//   last-pick           Zeit, zu der zuletzt ein Pick gespeichert wurde
//   last-pick-reminder  Zeit der letzten Pick-Erinnerung
//   pick-reminder-off   vorhanden = im Admin Dashboard ausgeschaltet
import AppKit
import UserNotifications

let queueDir = FileManager.default.homeDirectoryForCurrentUser
    .appendingPathComponent("Library/Caches/curbside-notify")
let logURL = queueDir.deletingLastPathComponent().appendingPathComponent("curbside-notify.log")

let stateDir = FileManager.default.homeDirectoryForCurrentUser
    .appendingPathComponent("Library/Application Support/Curbside")
let reminderID = "autoscan-reminder"
let pickReminderID = "pick-reminder"
let firstHour = 13, endHour = 22          // Erinnerungen zwischen 13 und 22 Uhr
let repeatAfter: TimeInterval = 3 * 3600 - 600  // alle 3 Stunden (etwas Spielraum)

func readTime(_ name: String) -> Date? {
    guard let s = try? String(contentsOf: stateDir.appendingPathComponent(name), encoding: .utf8),
          let t = TimeInterval(s.trimmingCharacters(in: .whitespacesAndNewlines)) else { return nil }
    return Date(timeIntervalSince1970: t)
}

func scanRunning() -> Bool {
    guard let s = try? String(contentsOf: stateDir.appendingPathComponent("scan.lock/pid"), encoding: .utf8),
          let pid = Int32(s.trimmingCharacters(in: .whitespacesAndNewlines)), pid > 0 else { return false }
    return kill(pid, 0) == 0
}

/// Grund, warum gerade nicht erinnert wird – nil heißt: erinnern.
func reasonToStayQuiet(now: Date) -> String? {
    let cal = Calendar.current, hour = cal.component(.hour, from: now)
    if FileManager.default.fileExists(atPath: stateDir.appendingPathComponent("reminder-off").path) { return "ausgeschaltet" }
    if hour < firstHour || hour >= endHour { return "außerhalb 13-22 Uhr" }
    if let t = readTime("last-success"), cal.isDate(t, inSameDayAs: now) { return "heute schon gescannt" }
    if scanRunning() { return "Autoscan läuft gerade" }
    if let t = readTime("last-reminder"), now.timeIntervalSince(t) >= 0, now.timeIntervalSince(t) < repeatAfter { return "erst kürzlich erinnert" }
    return nil
}

/// Dasselbe für den Pick of the Week (nur freitags).
func reasonToSkipPick(now: Date) -> String? {
    let cal = Calendar(identifier: .gregorian), hour = cal.component(.hour, from: now)
    if FileManager.default.fileExists(atPath: stateDir.appendingPathComponent("pick-reminder-off").path) { return "ausgeschaltet" }
    if cal.component(.weekday, from: now) != 6 { return "kein Freitag" }   // 1 = Sonntag, 6 = Freitag
    if hour < firstHour || hour >= endHour { return "außerhalb 13-22 Uhr" }
    if let t = readTime("last-pick"), cal.isDate(t, inSameDayAs: now) { return "Pick ist schon gespeichert" }
    if let t = readTime("last-pick-reminder"), now.timeIntervalSince(t) >= 0, now.timeIntervalSince(t) < repeatAfter { return "erst kürzlich erinnert" }
    return nil
}

func log(_ s: String) {
    let line = "\(Date()) \(s)\n"
    if let h = try? FileHandle(forWritingTo: logURL) { h.seekToEndOfFile(); h.write(line.data(using: .utf8)!); h.closeFile() }
    else { try? line.write(to: logURL, atomically: true, encoding: .utf8) }
}

final class AppDelegate: NSObject, NSApplicationDelegate, UNUserNotificationCenterDelegate {
    let center = UNUserNotificationCenter.current()

    // Früh setzen, damit auch der Klick ankommt, der die App erst startet
    func applicationWillFinishLaunching(_ n: Notification) { center.delegate = self }

    func applicationDidFinishLaunching(_ n: Notification) {
        center.requestAuthorization(options: [.alert, .sound]) { granted, error in
            log("authorization granted=\(granted) error=\(String(describing: error))")
            DispatchQueue.main.async {
                if CommandLine.arguments.contains("--check") { self.remindIfNeeded() }
                self.drain(rounds: 0)
            }
        }
        // Sicherheitsnetz: nie länger als 60 s laufen
        DispatchQueue.main.asyncAfter(deadline: .now() + 60) { NSApp.terminate(nil) }
    }

    func remindIfNeeded() {
        let now = Date()
        if let reason = reasonToStayQuiet(now: now) { log("check: keine Erinnerung (\(reason))") }
        else { remind(id: reminderID, subtitle: "Heute noch kein Autoscan", body: "Klicken zum Starten", stamp: "last-reminder", now: now) }
        if let reason = reasonToSkipPick(now: now) { log("check: keine Pick-Erinnerung (\(reason))") }
        else { remind(id: pickReminderID, subtitle: "Zeit für den Pick of the Week!", body: "Klicken, um das Admin Dashboard zu öffnen", stamp: "last-pick-reminder", now: now) }
    }

    func remind(id: String, subtitle: String, body: String, stamp: String, now: Date) {
        let content = UNMutableNotificationContent()
        content.title = "Curbside"
        content.subtitle = subtitle
        content.body = body
        content.sound = .default
        center.add(UNNotificationRequest(identifier: id, content: content, trigger: nil)) { err in
            log("check: \(id) gesendet error=\(String(describing: err))")
            guard err == nil else { return }
            try? FileManager.default.createDirectory(at: stateDir, withIntermediateDirectories: true)
            try? "\(Int(now.timeIntervalSince1970))\n".write(to: stateDir.appendingPathComponent(stamp), atomically: true, encoding: .utf8)
        }
    }

    // Klick auf die Erinnerung → Autoscan unsichtbar starten bzw. Admin Dashboard öffnen
    func userNotificationCenter(_ c: UNUserNotificationCenter, didReceive r: UNNotificationResponse,
                                withCompletionHandler done: @escaping () -> Void) {
        let id = r.notification.request.identifier
        guard id == reminderID || id == pickReminderID,
              r.actionIdentifier == UNNotificationDefaultActionIdentifier else { done(); return }
        if id == reminderID, scanRunning() { log("Klick: Autoscan läuft schon"); done(); return }
        let target = FileManager.default.homeDirectoryForCurrentUser
            .appendingPathComponent(id == reminderID ? "Applications/Curbside Autoscan.app" : "Applications/Curbside Admin.app")
        let config = NSWorkspace.OpenConfiguration()
        config.activates = false
        NSWorkspace.shared.openApplication(at: target, configuration: config) { _, error in
            log("Klick: \(target.lastPathComponent) gestartet error=\(String(describing: error))")
            done()
        }
    }

    func drain(rounds: Int) {
        let files = ((try? FileManager.default.contentsOfDirectory(at: queueDir, includingPropertiesForKeys: nil)) ?? [])
            .filter { $0.pathExtension == "txt" }
            .sorted { $0.lastPathComponent < $1.lastPathComponent }
        if files.isEmpty {
            // kurz warten, falls direkt noch eine Meldung kommt, dann beenden
            if rounds < 3 { DispatchQueue.main.asyncAfter(deadline: .now() + 1) { self.drain(rounds: rounds + 1) } }
            else { NSApp.terminate(nil) }
            return
        }
        for f in files {
            let text = (try? String(contentsOf: f, encoding: .utf8)) ?? ""
            try? FileManager.default.removeItem(at: f)
            let lines = text.components(separatedBy: "\n")
            let content = UNMutableNotificationContent()
            content.title = "Curbside"
            content.subtitle = lines.first ?? ""
            content.body = lines.count > 1 ? lines[1] : ""
            content.sound = .default
            center.add(UNNotificationRequest(identifier: f.lastPathComponent, content: content, trigger: nil)) { err in
                log("sent \(f.lastPathComponent) error=\(String(describing: err))")
            }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) { self.drain(rounds: 0) }
    }

    // Auch anzeigen, während die App "läuft"
    func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification,
                                withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) {
        done([.banner, .list, .sound])
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.accessory)
app.run()
