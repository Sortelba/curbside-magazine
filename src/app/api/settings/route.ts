import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { ADMIN_KEY, isAdminKey } from "@/lib/adminAuth";

// Schalter "Erinnerung an Autoscan" für die Curbside.app ablegen. Sie liest ihn
// außerhalb des Projektordners (siehe scripts/mac-apps/curbside-notify.swift).
function syncReminderSwitch(on: boolean) {
    if (process.platform !== 'darwin') return;
    try {
        const dir = path.join(os.homedir(), 'Library', 'Application Support', 'Curbside');
        const offFile = path.join(dir, 'reminder-off');
        if (on) fs.rmSync(offFile, { force: true });
        else {
            fs.mkdirSync(dir, { recursive: true });
            fs.writeFileSync(offFile, '');
        }
    } catch (e) {
        console.error("Failed to sync autoscan reminder switch", e);
    }
}

// Force dynamic rendering so env vars work at runtime
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    if (process.env.GITHUB_ACTIONS === 'true') return NextResponse.json({});
    const { searchParams } = new URL(request.url);
    const key = searchParams.get('key');

    if (!isAdminKey(key)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
        const filePath = path.join(process.cwd(), 'src', 'data', 'settings.json');
        if (!fs.existsSync(filePath)) {
            // Return defaults if file doesn't exist
            return NextResponse.json({
                youtubeChannels: [],
                newsSources: [],
                instagramHashtags: []
            });
        }
        const fileContents = fs.readFileSync(filePath, 'utf8');
        const loadedSettings = JSON.parse(fileContents);
        // Merge with defaults to ensure all keys exist
        const defaultSettings = {
            youtubeChannels: [],
            newsSources: [],
            instagramHashtags: [],
            showLearnCenter: false,
            showCommunity: false
        };
        return NextResponse.json({ ...defaultSettings, ...loadedSettings });
    } catch (error) {
        return NextResponse.json({ error: 'Failed to load settings' }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { settings, key } = body;

        if (!isAdminKey(key)) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const filePath = path.join(process.cwd(), 'src', 'data', 'settings.json');

        // Read existing settings to prevent data loss
        let currentSettings = {};
        if (fs.existsSync(filePath)) {
            try {
                currentSettings = JSON.parse(fs.readFileSync(filePath, 'utf8'));
            } catch (e) {
                console.error("Failed to read existing settings for merge", e);
            }
        }

        // Merge incoming settings with current (incoming wins)
        // Analytics wird im eigenen Bereich gespeichert (/api/analytics) – hier nicht überschreiben
        const { analytics: _ignored, ...incoming } = settings || {};
        const finalSettings: { notifications?: { scanReminder?: boolean } } = { ...currentSettings, ...incoming };

        fs.writeFileSync(filePath, JSON.stringify(finalSettings, null, 2));

        syncReminderSwitch(finalSettings.notifications?.scanReminder !== false);

        // Invalidate homepage cache
        revalidatePath('/');

        return NextResponse.json({ success: true, settings: finalSettings });
    } catch (error) {
        return NextResponse.json({ error: 'Failed to save settings' }, { status: 500 });
    }
}
