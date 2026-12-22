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
import AppKit
import UserNotifications

let queueDir = FileManager.default.homeDirectoryForCurrentUser
    .appendingPathComponent("Library/Caches/curbside-notify")
let logURL = queueDir.deletingLastPathComponent().appendingPathComponent("curbside-notify.log")

let stateDir = FileManager.default.homeDirectoryForCurrentUser
    .appendingPathComponent("Library/Application Support/Curbside")
let reminderID = "autoscan-reminder"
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
        if let reason = reasonToStayQuiet(now: now) { log("check: keine Erinnerung (\(reason))"); return }
        let content = UNMutableNotificationContent()
        content.title = "Curbside"
        content.subtitle = "Heute noch kein Autoscan"
        content.body = "Klicken zum Starten"
        content.sound = .default
        center.add(UNNotificationRequest(identifier: reminderID, content: content, trigger: nil)) { err in
            log("check: Erinnerung gesendet error=\(String(describing: err))")
            guard err == nil else { return }
            try? FileManager.default.createDirectory(at: stateDir, withIntermediateDirectories: true)
            try? "\(Int(now.timeIntervalSince1970))\n".write(to: stateDir.appendingPathComponent("last-reminder"), atomically: true, encoding: .utf8)
        }
    }

    // Klick auf die Erinnerung → Autoscan unsichtbar starten
    func userNotificationCenter(_ c: UNUserNotificationCenter, didReceive r: UNNotificationResponse,
                                withCompletionHandler done: @escaping () -> Void) {
        guard r.notification.request.identifier == reminderID,
              r.actionIdentifier == UNNotificationDefaultActionIdentifier else { done(); return }
        if scanRunning() { log("Klick: Autoscan läuft schon"); done(); return }
        let scanApp = FileManager.default.homeDirectoryForCurrentUser
            .appendingPathComponent("Applications/Curbside Autoscan.app")
        let config = NSWorkspace.OpenConfiguration()
        config.activates = false
        NSWorkspace.shared.openApplication(at: scanApp, configuration: config) { _, error in
            log("Klick: Autoscan gestartet error=\(String(describing: error))")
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
