import fs from "fs";
import os from "os";
import path from "path";

// Zustand für die Erinnerungen der Curbside.app. Sie liest ihn außerhalb des
// Projektordners (siehe scripts/mac-apps/curbside-notify.swift).
const stateDir = () => path.join(os.homedir(), "Library", "Application Support", "Curbside");

/** Schalter ablegen: Datei vorhanden = Erinnerung ausgeschaltet. */
export function syncReminderSwitch(offFile: "reminder-off" | "pick-reminder-off", on: boolean) {
    if (process.platform !== "darwin") return;
    try {
        const file = path.join(stateDir(), offFile);
        if (on) fs.rmSync(file, { force: true });
        else {
            fs.mkdirSync(stateDir(), { recursive: true });
            fs.writeFileSync(file, "");
        }
    } catch (e) {
        console.error("Failed to sync reminder switch", offFile, e);
    }
}

/** Merken, dass gerade ein Pick of the Week gespeichert wurde → heute keine Erinnerung mehr. */
export function markPickSaved() {
    if (process.platform !== "darwin") return;
    try {
        fs.mkdirSync(stateDir(), { recursive: true });
        fs.writeFileSync(path.join(stateDir(), "last-pick"), `${Math.floor(Date.now() / 1000)}\n`);
    } catch (e) {
        console.error("Failed to store last pick", e);
    }
}
