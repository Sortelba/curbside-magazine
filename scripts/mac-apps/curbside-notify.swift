// Curbside-Mitteilungen: zeigt Meldungen aus ~/Library/Caches/curbside-notify/
// (pro Datei: Zeile 1 = Titel, Zeile 2 = Text) mit dem Curbside-Logo an.
import AppKit
import UserNotifications

let queueDir = FileManager.default.homeDirectoryForCurrentUser
    .appendingPathComponent("Library/Caches/curbside-notify")
let logURL = queueDir.deletingLastPathComponent().appendingPathComponent("curbside-notify.log")

func log(_ s: String) {
    let line = "\(Date()) \(s)\n"
    if let h = try? FileHandle(forWritingTo: logURL) { h.seekToEndOfFile(); h.write(line.data(using: .utf8)!); h.closeFile() }
    else { try? line.write(to: logURL, atomically: true, encoding: .utf8) }
}

final class AppDelegate: NSObject, NSApplicationDelegate, UNUserNotificationCenterDelegate {
    let center = UNUserNotificationCenter.current()

    func applicationDidFinishLaunching(_ n: Notification) {
        center.delegate = self
        center.requestAuthorization(options: [.alert, .sound]) { granted, error in
            log("authorization granted=\(granted) error=\(String(describing: error))")
            DispatchQueue.main.async { self.drain(rounds: 0) }
        }
        // Sicherheitsnetz: nie länger als 60 s laufen
        DispatchQueue.main.asyncAfter(deadline: .now() + 60) { NSApp.terminate(nil) }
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
