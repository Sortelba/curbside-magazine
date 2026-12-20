// Mac-Benachrichtigungen für den Autoscan.
// Ein-/Ausschalten im Admin Dashboard unter Einstellungen → Benachrichtigungen
// (gespeichert in src/data/settings.json unter "notifications").
//
// Aufruf aus Shell-Skripten:
//   node scripts/notify.mjs <art> "<Titel>" "<Text>"
// <art>: scanStart | scanSuccess | instagramReady | error (Fehler kommen immer)

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const NOTIFICATION_DEFAULTS = {
    scanStart: true,
    scanSuccess: true,
    instagramReady: true,
};

export function notificationEnabled(kind) {
    if (kind === 'error') return true;
    try {
        const settings = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'settings.json'), 'utf8'));
        const value = settings?.notifications?.[kind];
        return typeof value === 'boolean' ? value : (NOTIFICATION_DEFAULTS[kind] ?? true);
    } catch {
        return NOTIFICATION_DEFAULTS[kind] ?? true;
    }
}

// Kleine Mitteilungs-App mit Curbside-Logo (liegt in ~/Programme). Fehlt sie,
// kommt die Meldung ohne Logo direkt über osascript ("Skripteditor").
const NOTIFIER_APP = path.join(os.homedir(), 'Applications', 'Curbside.app');
const QUEUE_DIR = path.join(os.homedir(), 'Library', 'Caches', 'curbside-notify');

export function notify(kind, title, message) {
    if (process.platform !== 'darwin' || !notificationEnabled(kind)) return;
    const oneLine = (v) => String(v).replace(/\s*\n\s*/g, ' ').trim();

    if (fs.existsSync(NOTIFIER_APP)) {
        try {
            fs.mkdirSync(QUEUE_DIR, { recursive: true });
            const file = path.join(QUEUE_DIR, `${Date.now()}-${process.pid}.txt`);
            fs.writeFileSync(file, `${oneLine(title)}\n${oneLine(message)}\n`);
            spawnSync('open', ['-g', '-a', NOTIFIER_APP], { stdio: 'ignore', timeout: 10_000 });
            return;
        } catch {
            // weiter mit osascript
        }
    }
    // Text als Argumente übergeben, damit Anführungszeichen im Titel nichts kaputt machen
    spawnSync('osascript', [
        '-e', 'on run argv',
        '-e', 'display notification (item 2 of argv) with title "Curbside" subtitle (item 1 of argv)',
        '-e', 'end run',
        oneLine(title), oneLine(message),
    ], { stdio: 'ignore', timeout: 10_000 });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const [kind, title = '', message = ''] = process.argv.slice(2);
    notify(kind, title, message);
}
