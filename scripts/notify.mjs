// Mac-Benachrichtigungen für den Autoscan.
// Ein-/Ausschalten im Admin Dashboard unter Einstellungen → Benachrichtigungen
// (gespeichert in src/data/settings.json unter "notifications").
//
// Aufruf aus Shell-Skripten:
//   node scripts/notify.mjs <art> "<Titel>" "<Text>"
// <art>: scanStart | scanSuccess | instagramReady | error (Fehler kommen immer)

import fs from 'node:fs';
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

export function notify(kind, title, message) {
    if (process.platform !== 'darwin' || !notificationEnabled(kind)) return;
    // Text als Argumente übergeben, damit Anführungszeichen im Titel nichts kaputt machen
    spawnSync('osascript', [
        '-e', 'on run argv',
        '-e', 'display notification (item 2 of argv) with title "Curbside" subtitle (item 1 of argv)',
        '-e', 'end run',
        String(title), String(message),
    ], { stdio: 'ignore', timeout: 10_000 });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const [kind, title = '', message = ''] = process.argv.slice(2);
    notify(kind, title, message);
}
