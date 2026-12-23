"use client";

import { useState, useEffect, Suspense } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
    Loader2, Save, RefreshCw, CheckCircle, AlertCircle, Youtube, Plus, X,
    LayoutDashboard, Lightbulb, Globe, FileText, PlusCircle, Newspaper, MapPin, Trash2, Calendar, Instagram, Settings, Search, Edit, ChevronDown, Send, UploadCloud, Eye, EyeOff, BarChart3, Repeat, Users, Sparkles
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/context/LanguageContext";
import ManageSkatemap from "@/components/admin/ManageSkatemap";
import ManageAnalytics from "@/components/admin/ManageAnalytics";
import AnalyticsBadge from "@/components/admin/AnalyticsBadge";
import AutoPostsTab, { AutoPostsHint, useAutoPostCount } from "@/components/admin/AutoPostsPanel";



function CollapsibleSection({
    title,
    icon: Icon,
    children,
    isOpen,
    onToggle,
    badge
}: {
    title: string;
    icon: any;
    children: React.ReactNode;
    isOpen: boolean;
    onToggle: () => void;
    badge?: number;
}) {
    return (
        <div className="bg-card border-2 border-border rounded-3xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
            <div
                className={cn(
                    "p-6 cursor-pointer transition-colors flex items-center justify-between",
                    isOpen ? "bg-primary/5 border-b-2 border-border" : "hover:bg-muted/30"
                )}
                onClick={onToggle}
            >
                <div className="flex items-center gap-4">
                    <div className={cn(
                        "p-2 rounded-xl transition-colors",
                        isOpen ? "bg-primary text-primary-foreground" : "bg-muted"
                    )}>
                        <Icon className="h-5 w-5" />
                    </div>
                    <div>
                        <h3 className="text-xl font-black uppercase italic tracking-tight leading-tight">{title}</h3>
                        {badge !== undefined && badge > 0 && <span className="text-[10px] font-mono text-muted-foreground uppercase">{badge} Items</span>}
                    </div>
                </div>
                <div className={cn("p-2 transition-transform", isOpen && "rotate-180")}>
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                </div>
            </div>
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                    >
                        <div className="p-8 border-t border-border">
                            {children}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

function AdminDashboardContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const key = searchParams.get("key");
    const [loading, setLoading] = useState(false);
    // Passwort in der Adresse falsch/veraltet (z. B. alter Link aus dem Browser-Verlauf)
    const [keyInvalid, setKeyInvalid] = useState(false);
    const [drafts, setDrafts] = useState<any[]>([]);
    const [status, setStatus] = useState<string>("");
    const [activeTab, setActiveTab] = useState<string>("news");
    const [communityOpen, setCommunityOpen] = useState(false);
    const [newPostCategory, setNewPostCategory] = useState<string>("news");
    const [activeDraftIndex, setActiveDraftIndex] = useState<number | null>(null);

    // Collapsible Categories State
    const [expandedSettings, setExpandedSettings] = useState<string[]>(["youtube"]);
    const toggleSetting = (id: string) => {
        setExpandedSettings(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
    };

    const [publishLoading, setPublishLoading] = useState(false);
    // Zahl am Reiter „Auto-Posts“: offene Vorschläge + noch nicht veröffentlichte Auto-Posts
    const autoPostCount = useAutoPostCount(key || '', activeTab);
    const [saveLoading, setSaveLoading] = useState(false);

    const persistDrafts = async (nextDrafts: any[]) => {
        const safeDrafts = Array.isArray(nextDrafts) ? nextDrafts : [];
        setDrafts(safeDrafts);

        try {
            setSaveLoading(true);
            const res = await fetch(`/api/drafts`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ drafts: safeDrafts, key })
            });

            if (!res.ok) {
                throw new Error('Failed to save drafts');
            }

            return true;
        } catch (error) {
            console.error('Failed to persist drafts', error);
            return false;
        } finally {
            setSaveLoading(false);
        }
    };

    const triggerPublish = async (): Promise<boolean> => {
        if (!confirm("Alle Änderungen jetzt veröffentlichen? Dies überträgt die Daten zu GitHub (Commit & Push).")) return false;

        setPublishLoading(true);
        try {
            const res = await fetch(`/api/admin/publish`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ key, drafts })
            });
            const data = await res.json();
            if (res.ok) {
                alert("Veröffentlichung erfolgreich gestartet! In ca. 2 Minuten sind die Änderungen live.");
                return true;
            }
            alert("Fehler bei der Veröffentlichung: " + (data.error || "Unbekannter Fehler"));
            return false;
        } catch (e) {
            console.error("Publish failed", e);
            alert("Fehler bei der Veröffentlichung. Bitte prüfe die Internetverbindung.");
            return false;
        } finally {
            setPublishLoading(false);
        }
    };

    // Settings State
    const [settings, setSettings] = useState<any>({ youtubeChannels: [], newsSources: [], instagramHashtags: [], showLearnCenter: false });
    const [settingsLoading, setSettingsLoading] = useState(false);

    // Skatemap im Menü der Website zeigen (Standard: an)
    const toggleSkatemap = async () => {
        await saveSettings({ ...settings, showSkatemap: !(settings.showSkatemap ?? true) });
    };

    // Mac-Benachrichtigungen: Autoscan und Erinnerungen (liest scripts/notify.mjs, Standard: alle an)
    const notificationOptions = [
        { id: "scanStart", label: "Scan startet", hint: "Wenn der Autoscan im Hintergrund loslegt." },
        { id: "scanSuccess", label: "Scan erfolgreich & hochgeladen", hint: "Wenn die neuen Beiträge zu GitHub gepusht wurden." },
        { id: "instagramReady", label: "Instagram-Beitrag fertig", hint: "Wenn Bilder + Text zum Hochladen bereitliegen." },
        { id: "scanReminder", label: "Erinnerung an Autoscan", hint: "Ab 13 Uhr, wenn heute noch kein Autoscan lief. Anklicken startet ihn." },
        { id: "pickReminder", label: "Erinnerung an Pick of the Week", hint: "Jeden Freitag ab 13 Uhr, bis der Pick gespeichert ist. Anklicken öffnet das Admin Dashboard." },
    ] as const;
    const isNotificationOn = (id: string) => settings.notifications?.[id] ?? true;
    const toggleNotification = async (id: string) => {
        const current = { scanStart: true, scanSuccess: true, instagramReady: true, scanReminder: true, pickReminder: true, ...(settings.notifications || {}) };
        await saveSettings({ ...settings, notifications: { ...current, [id]: !isNotificationOn(id) } });
    };

    const toggleCommunityOnHome = async () => {
        const nextValue = !(settings.showCommunity ?? false);
        const newSettings = { ...settings, showCommunity: nextValue };
        await saveSettings(newSettings);
    };

    // Instagram-Import (Link + kopierter Text → Entwurf)
    const [showInstaImport, setShowInstaImport] = useState(false);
    const [instaUrl, setInstaUrl] = useState("");
    const [instaAccount, setInstaAccount] = useState("");
    const [instaCaption, setInstaCaption] = useState("");
    const [instaError, setInstaError] = useState("");

    const importInstagram = async () => {
        setInstaError("");
        if (!/instagram\.com\/(?:[\w.]+\/)?(p|reel|tv)\//i.test(instaUrl)) { setInstaError("Bitte einen Instagram-Beitragslink einfügen (…/p/… oder …/reel/…)."); return; }
        if (instaCaption.trim().length < 10) { setInstaError("Bitte den Text des Beitrags einfügen."); return; }
        setLoading(true);
        setStatus("Erstelle Entwurf aus Instagram-Beitrag...");
        try {
            const res = await fetch(`/api/instagram/import`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ key, url: instaUrl, caption: instaCaption, account: instaAccount }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || `Fehler ${res.status}`);
            setDrafts(prev => [data.article, ...prev]);
            setStatus(data.rewritten ? "Instagram-Entwurf erstellt (DE/EN)." : "Instagram-Entwurf erstellt (Gemini-Limit erreicht, Originaltext übernommen).");
            setInstaUrl(""); setInstaAccount(""); setInstaCaption(""); setShowInstaImport(false);
        } catch (e: any) {
            setInstaError(e.message || "Fehler beim Import.");
            setStatus("Instagram-Import fehlgeschlagen.");
        } finally {
            setLoading(false);
        }
    };

    // Edit State
    const [editingYoutubeIndex, setEditingYoutubeIndex] = useState<number | null>(null);
    const [ytName, setYtName] = useState("");
    const [ytId, setYtId] = useState("");

    const [editingNewsIndex, setEditingNewsIndex] = useState<number | null>(null);
    const [newsName, setNewsName] = useState("");
    const [newsUrl, setNewsUrl] = useState("");
    const [newsSelector, setNewsSelector] = useState("");
    const [newsType, setNewsType] = useState<"rss" | "html">("rss");

    // Nested Collapsible States for Settings
    const [showExistingYoutube, setShowExistingYoutube] = useState(false);
    const [showExistingNews, setShowExistingNews] = useState(false);


    // Load settings on mount (not only on the settings tab): toggles like
    // "Community on Home" or the Learn-Center switch save {...settings}, and
    // with unloaded (empty) settings they would wipe all sources.
    useEffect(() => {
        if (key) loadSettings();
    }, [activeTab, key]);

    // Restore drafts saved via "Save Drafts"
    useEffect(() => {
        if (!key) return;
        fetch(`/api/drafts?key=${key}`, { cache: 'no-store' })
            .then(res => (res.ok ? res.json() : null))
            .then(data => {
                const saved = Array.isArray(data) ? data : data?.drafts;
                if (Array.isArray(saved) && saved.length > 0) {
                    setDrafts(prev => (prev.length > 0 ? prev : saved));
                }
            })
            .catch(e => console.error("Failed to load drafts", e));
    }, [key]);

    const loadSettings = async () => {
        try {
            setSettingsLoading(true);
            // Add timestamp to prevent caching
            const res = await fetch(`/api/settings?key=${key}&t=${Date.now()}`, {
                cache: 'no-store',
                headers: { 'Pragma': 'no-cache' }
            });
            if (res.status === 401) setKeyInvalid(true);
            if (res.ok) {
                const data = await res.json();
                setSettings(data);
            }
        } catch (e) {
            console.error("Failed to load settings", e);
        } finally {
            setSettingsLoading(false);
        }
    };

    const saveSettings = async (newSettings: any) => {
        try {
            setSettings(newSettings); // Optimistic update
            const res = await fetch(`/api/settings?key=${key}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ settings: newSettings, key })
            });
            if (!res.ok) throw new Error("Failed to save");

            // Kein window.location.reload(): das sprang zurück zum ersten Tab
            // und sah aus, als hätte der Schalter nichts gemacht.
            router.refresh();
            return true;
        } catch (e) {
            alert("Failed to save settings");
            loadSettings(); // Revert
            return false;
        }
    };



    if (!key || keyInvalid) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-background px-4">
                <div className="max-w-lg text-center p-8 border border-destructive rounded-lg bg-destructive/10">
                    <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
                    <h1 className="text-2xl font-bold text-destructive mb-2">
                        {key ? "Altes oder falsches Passwort im Link" : "Kein Passwort im Link"}
                    </h1>
                    <p className="text-muted-foreground">
                        Dieser Tab kann nichts scannen oder speichern. Schließ ihn und öffne das Dashboard
                        per Doppelklick auf <strong>„Start Admin“</strong> im Projektordner – das setzt das richtige Passwort automatisch ein.
                    </p>
                    <p className="text-muted-foreground mt-4 text-sm">
                        Tipp: Schlägt dir der Browser beim Tippen von „localhost“ noch den alten Link vor, markier den
                        Vorschlag und lösch ihn mit <strong>Shift + Entf</strong> (Mac: <strong>Shift + Fn + Backspace</strong>).
                    </p>
                </div>
            </div>
        );
    }

    const scanNews = async () => {
        setLoading(true);
        setStatus("Scanning for news... (this may take 20s)");
        try {
            const res = await fetch(`/api/cron/scrape?mode=draft&key=${key}`);
            if (!res.ok) {
                const hint = res.status === 404
                    ? "API nicht gefunden – Server mit 'Stop Admin' + 'Start Admin' neu starten."
                    : res.status === 401 ? "Falscher Key in der URL." : "Siehe server.log.";
                setStatus(`Scan fehlgeschlagen (HTTP ${res.status}). ${hint}`);
                return;
            }
            const data = await res.json();

            if (data.articles) {
                setDrafts(data.articles);
                setStatus(`Found ${data.articles.length} new articles!`);
            } else {
                setStatus(data.message || "No new articles found.");
            }
        } catch (error) {
            console.error(error);
            setStatus("Error scanning for news.");
        } finally {
            setLoading(false);
        }
    };

    // Speichert einen Post. Bei einem Duplikat (409) wird nachgefragt und
    // nur auf ausdrücklichen Wunsch trotzdem veröffentlicht.
    const createPost = async (post: any): Promise<boolean> => {
        const send = (force: boolean) => fetch(`/api/posts/create`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ post, key, force })
        });

        let res = await send(false);
        if (res.status === 409) {
            const info = await res.json().catch(() => ({}));
            const ok = confirm(
                `Dieser Beitrag ist wahrscheinlich schon online:\n\n"${info.duplicateOf || 'unbekannt'}"\n\nTrotzdem veröffentlichen?`
            );
            if (!ok) return false;
            res = await send(true);
        }
        if (!res.ok) {
            alert("Fehler beim Veröffentlichen.");
            return false;
        }
        return true;
    };

    const savePost = async (post: any, index: number) => {
        try {
            const ok = await createPost({
                ...post,
                status: 'published',
                date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
            });

            if (ok) {
                // Remove from drafts
                const newDrafts = [...drafts];
                newDrafts.splice(index, 1);
                setDrafts(newDrafts);
                setActiveDraftIndex(null);
                alert("Post published successfully!");
            }
        } catch (error) {
            console.error(error);
            alert("Error saving post.");
        }
    };

    const updateDraft = (index: number, field: string, value: string) => {
        const newDrafts = [...drafts];
        newDrafts[index][field] = value;
        setDrafts(newDrafts);
    };



    const tabs = [
        { id: "news", label: "News & Scraper", icon: Newspaper, group: "Inhalte" },
        { id: "custom", label: "Neuer Post", icon: PlusCircle, group: "Inhalte" },
        { id: "posts", label: "Live Posts", icon: FileText, group: "Inhalte" },
        { id: "autoposts", label: "Auto-Posts", icon: Sparkles, group: "Inhalte" },
        { id: "events", label: "Events", icon: Calendar, group: "Bereiche" },
        { id: "skatemap", label: "Skatemap", icon: MapPin, group: "Bereiche" },
        // Community ist ausklappbar: Vereine & Projekte und das Lern-Center (auf der Seite Teil der Community)
        { id: "community", label: "Vereine & Projekte", icon: Users, group: "Bereiche", parent: "Community" },
        { id: "learn", label: "Lern-Center", icon: Lightbulb, group: "Bereiche", parent: "Community" },
        { id: "about", label: "About", icon: FileText, group: "Bereiche" },
        { id: "analytics", label: "Analytics", icon: BarChart3, group: "Überblick" },
        { id: "settings", label: "Einstellungen", icon: Settings, group: "Überblick" },
    ];
    const tabGroups = [...new Set(tabs.map((t) => t.group))];
    const openAutoPosts = () => { setActiveTab("autoposts"); window.scrollTo({ top: 0, behavior: 'smooth' }); };

    return (
        <div className="min-h-screen md:flex">
            {/* Seitenleiste */}
            <aside className="md:w-64 md:shrink-0 md:h-screen md:sticky md:top-0 z-40 bg-card border-b-2 md:border-b-0 md:border-r-2 border-border flex flex-col">
                <div className="flex items-center justify-between md:flex-col md:items-start gap-3 p-4 md:p-5 border-b-2 border-border">
                    <div className="flex items-center gap-3">
                        <div className="bg-primary/10 p-2 rounded-xl">
                            <LayoutDashboard className="h-6 w-6 text-primary" />
                        </div>
                        <div>
                            <h1 className="text-xl font-black uppercase italic tracking-tighter leading-none">Admin</h1>
                            <div className="flex items-center gap-1.5 mt-1">
                                <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                                <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest">{key.substring(0, 4)}**** active</p>
                            </div>
                        </div>
                    </div>
                    <AnalyticsBadge keyStr={key || ''} onOpen={() => { setActiveTab("analytics"); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
                </div>

                <nav className="flex md:flex-col gap-1 md:gap-4 overflow-x-auto md:overflow-x-visible md:overflow-y-auto flex-1 p-2 md:p-3">
                    {tabGroups.map((group) => (
                        <div key={group} className="flex md:flex-col gap-1 shrink-0">
                            <div className="hidden md:block px-3 pb-1 text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground/60">{group}</div>
                            {tabs.filter((t) => t.group === group).map((tab, i, list) => {
                                const Icon = tab.icon;
                                const isActive = activeTab === tab.id;
                                const parent = (tab as any).parent as string | undefined;
                                // Ausklappbarer Oberpunkt (z. B. „Community“) vor seinem ersten Unterpunkt
                                const children = parent ? tabs.filter((t) => (t as any).parent === parent) : [];
                                const isFirstChild = parent && list.findIndex((t) => (t as any).parent === parent) === i;
                                const open = communityOpen || children.some((t) => t.id === activeTab);
                                const header = isFirstChild ? (
                                    <button
                                        key={`parent-${parent}`}
                                        type="button"
                                        onClick={() => setCommunityOpen(!open)}
                                        aria-expanded={open}
                                        className={cn(
                                            "flex items-center gap-3 px-3 py-2.5 rounded-xl font-black uppercase italic text-[11px] transition-all group whitespace-nowrap text-left",
                                            children.some((t) => t.id === activeTab) ? "text-foreground" : "hover:bg-muted text-muted-foreground hover:text-foreground"
                                        )}
                                    >
                                        <Globe className="h-4 w-4 shrink-0" />
                                        <span className="flex-1">{parent}</span>
                                        <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform", open && "rotate-180")} />
                                    </button>
                                ) : null;
                                if (parent && !open) return header;
                                return [header,
                                    <button
                                        key={tab.id}
                                        onClick={() => {
                                            setActiveTab(tab.id);
                                            window.scrollTo({ top: 0, behavior: 'smooth' });
                                        }}
                                        className={cn(
                                            "flex items-center gap-3 px-3 py-2.5 rounded-xl font-black uppercase italic text-[11px] transition-all group whitespace-nowrap text-left",
                                            parent && "md:ml-5 md:py-2 md:text-[10px]",
                                            isActive
                                                ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20"
                                                : "hover:bg-muted text-muted-foreground hover:text-foreground"
                                        )}
                                    >
                                        <Icon className={cn("h-4 w-4 shrink-0", !isActive && "group-hover:scale-110 transition-transform")} />
                                        <span>{tab.label}</span>
                                        {tab.id === "autoposts" && autoPostCount > 0 && (
                                            <span className={cn("ml-auto px-1.5 min-w-[1.25rem] text-center rounded-full text-[10px] not-italic", isActive ? "bg-primary-foreground text-primary" : "bg-primary text-primary-foreground")}>{autoPostCount}</span>
                                        )}
                                    </button>
                                ];
                            })}
                        </div>
                    ))}
                </nav>

                <div className="flex md:flex-col gap-2 p-3 border-t-2 border-border">
                    <button
                        type="button"
                        title="Speichert nur die Entwürfe / News-Posts lokal. Die Homepage-Settings werden hier nicht gespeichert."
                        onClick={async () => {
                            const ok = await persistDrafts(drafts);
                            if (ok) {
                                alert('Entwürfe lokal gespeichert.');
                            } else {
                                alert('Fehler beim Speichern der Entwürfe.');
                            }
                        }}
                        disabled={saveLoading}
                        className={cn(
                            "flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-muted text-foreground font-black uppercase italic text-[11px] tracking-widest transition-all hover:scale-[1.01]",
                            saveLoading && "opacity-50 cursor-not-allowed"
                        )}
                    >
                        {saveLoading ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                        <span>Save Drafts</span>
                    </button>

                    <button
                        type="button"
                        onClick={triggerPublish}
                        disabled={publishLoading}
                        className={cn(
                            "flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-primary text-primary-foreground font-black uppercase italic text-[11px] tracking-widest shadow-lg shadow-primary/20 transition-all hover:scale-[1.01]",
                            publishLoading && "opacity-50 cursor-not-allowed"
                        )}
                    >
                        {publishLoading ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                        <span>Publish to Git</span>
                    </button>
                </div>
            </aside>

            <div className="flex-1 min-w-0 container mx-auto py-8 px-4 md:px-8 max-w-6xl relative">
            <div className="w-full">
                {/* Main Content Area */}
                <div className="w-full min-w-0">

                    <PickReminder
                        refreshKey={activeTab}
                        onCreate={() => { setNewPostCategory('pick'); setActiveTab('custom'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                    />


                    <AnimatePresence mode="wait">
                        <motion.div
                            key={activeTab}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 20 }}
                            transition={{ duration: 0.2 }}
                            className="space-y-8"
                        >
                            {activeTab === "settings" && (
                                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                                    <header className="flex justify-between items-end mb-8">
                                        <div>
                                            <h2 className="text-3xl font-black uppercase italic tracking-tighter">Einstellungen</h2>
                                            <p className="text-muted-foreground">Konfiguration der News-Scraper, YouTube-Kanäle und Homepage-Module.</p>
                                        </div>
                                        <div className="flex items-end gap-2">
                                            <button onClick={loadSettings} className="p-2 bg-muted rounded-xl hover:text-primary transition-colors h-[40px] w-[40px] flex items-center justify-center">
                                                <RefreshCw size={20} className={cn(settingsLoading && "animate-spin")} />
                                            </button>
                                        </div>
                                    </header>


                                    <div className="space-y-6">
                                        <div className="bg-card border-2 border-border rounded-3xl p-6 shadow-sm">
                                            <div className="flex items-center justify-between gap-4 flex-wrap">
                                                <div>
                                                    <p className="text-[10px] font-black uppercase tracking-[0.28em] text-muted-foreground">Homepage</p>
                                                    <h3 className="text-2xl font-black uppercase italic tracking-tighter">Community anzeigen</h3>
                                                </div>
                                                <div className="flex items-center gap-3">
                                                    <button
                                                        type="button"
                                                        aria-label="Community auf der Startseite umschalten"
                                                        onClick={toggleCommunityOnHome}
                                                        className={cn(
                                                            "relative inline-flex h-7 w-14 items-center rounded-full border-2 transition-colors",
                                                            settings.showCommunity ? "bg-primary border-primary" : "bg-muted border-border"
                                                        )}
                                                    >
                                                        <span
                                                            className={cn(
                                                                "inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform",
                                                                settings.showCommunity ? "translate-x-7" : "translate-x-1"
                                                            )}
                                                        />
                                                    </button>
                                                    <span className={cn(
                                                        "text-xs font-black uppercase italic tracking-[0.2em]",
                                                        settings.showCommunity ? "text-primary" : "text-muted-foreground"
                                                    )}>
                                                        {settings.showCommunity ? "AN" : "AUS"}
                                                    </span>
                                                </div>
                                            </div>
                                            <p className="mt-4 text-sm text-muted-foreground">
                                                {settings.showCommunity
                                                    ? "Community ist sichtbar: Link im Menü und Karte auf der Startseite."
                                                    : "Community ist ausgeblendet: kein Link im Menü, keine Karte auf der Startseite."}
                                            </p>
                                            <p className="mt-2 text-[11px] font-mono uppercase tracking-[0.18em] text-muted-foreground/80">
                                                Speichert sofort und gilt lokal direkt. Auf der Live-Seite erst nach „Publish to Git“.
                                            </p>
                                        </div>

                                        {/* Mac-Benachrichtigungen: Autoscan und Erinnerungen */}
                                        <div className="bg-card border-2 border-border rounded-3xl p-6 shadow-sm">
                                            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-muted-foreground">Autoscan & Erinnerungen</p>
                                            <h3 className="text-2xl font-black uppercase italic tracking-tighter">Benachrichtigungen</h3>
                                            <div className="mt-4 divide-y divide-border">
                                                {notificationOptions.map((opt) => {
                                                    const on = isNotificationOn(opt.id);
                                                    return (
                                                        <div key={opt.id} className="flex items-center justify-between gap-4 py-3">
                                                            <div>
                                                                <p className="font-bold">{opt.label}</p>
                                                                <p className="text-sm text-muted-foreground">{opt.hint}</p>
                                                            </div>
                                                            <div className="flex items-center gap-3 shrink-0">
                                                                <button
                                                                    type="button"
                                                                    aria-label={`Benachrichtigung „${opt.label}“ umschalten`}
                                                                    onClick={() => toggleNotification(opt.id)}
                                                                    className={cn(
                                                                        "relative inline-flex h-7 w-14 items-center rounded-full border-2 transition-colors",
                                                                        on ? "bg-primary border-primary" : "bg-muted border-border"
                                                                    )}
                                                                >
                                                                    <span className={cn(
                                                                        "inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform",
                                                                        on ? "translate-x-7" : "translate-x-1"
                                                                    )} />
                                                                </button>
                                                                <span className={cn(
                                                                    "w-8 text-xs font-black uppercase italic tracking-[0.2em]",
                                                                    on ? "text-primary" : "text-muted-foreground"
                                                                )}>
                                                                    {on ? "AN" : "AUS"}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                            <p className="mt-2 text-[11px] font-mono uppercase tracking-[0.18em] text-muted-foreground/80">
                                                Gilt sofort für den nächsten Scan auf diesem Mac. Fehler werden immer gemeldet.
                                            </p>
                                        </div>

                                        {/* YouTube Channels */}
                                        <CollapsibleSection
                                            title="YouTube Kanäle"
                                            icon={Youtube}
                                            isOpen={expandedSettings.includes("youtube")}
                                            onToggle={() => toggleSetting("youtube")}
                                            badge={settings.youtubeChannels?.length}
                                        >
                                            <div className="space-y-6">
                                                {/* Add Form First */}
                                                <div id="yt-form-container" className={cn(
                                                    "flex flex-col md:flex-row gap-4 items-end bg-card p-6 rounded-2xl border-2 transition-all shadow-sm",
                                                    editingYoutubeIndex !== null ? "border-primary ring-4 ring-primary/10" : "border-border bg-muted/5"
                                                )}>
                                                    <div className="flex-1 w-full grid gap-2">
                                                        <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest pl-1">Channel Name</label>
                                                        <input
                                                            value={ytName}
                                                            onChange={(e) => setYtName(e.target.value)}
                                                            placeholder="Name (z.B. Nine Club)"
                                                            className="w-full p-3 bg-muted/30 border border-input rounded-xl text-sm font-bold focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                                        />
                                                    </div>
                                                    <div className="flex-1 w-full grid gap-2">
                                                        <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest pl-1">Channel ID</label>
                                                        <input
                                                            value={ytId}
                                                            onChange={(e) => setYtId(e.target.value)}
                                                            placeholder="YouTube Channel ID"
                                                            className="w-full p-3 bg-muted/30 border border-input rounded-xl font-mono text-sm focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                                        />
                                                    </div>
                                                    <div className="flex gap-2 w-full md:w-auto">
                                                        {editingYoutubeIndex !== null && (
                                                            <button
                                                                onClick={() => {
                                                                    setEditingYoutubeIndex(null);
                                                                    setYtName("");
                                                                    setYtId("");
                                                                }}
                                                                className="flex-1 md:flex-none px-4 py-3 hover:bg-muted text-muted-foreground rounded-xl font-black uppercase italic text-xs tracking-widest"
                                                            >
                                                                Abbrechen
                                                            </button>
                                                        )}
                                                        <button
                                                            onClick={() => {
                                                                if (ytName && ytId) {
                                                                    let newChannels = [...(settings.youtubeChannels || [])];
                                                                    if (editingYoutubeIndex !== null) {
                                                                        newChannels[editingYoutubeIndex] = { name: ytName, id: ytId };
                                                                    } else {
                                                                        newChannels.push({ name: ytName, id: ytId });
                                                                    }
                                                                    saveSettings({ ...settings, youtubeChannels: newChannels });
                                                                    setEditingYoutubeIndex(null);
                                                                    setYtName("");
                                                                    setYtId("");
                                                                }
                                                            }}
                                                            className="flex-1 md:flex-none px-8 py-3 bg-primary text-primary-foreground rounded-xl hover:scale-105 transition-all font-black uppercase italic text-xs tracking-widest shadow-lg shadow-primary/20"
                                                        >
                                                            {editingYoutubeIndex !== null ? "Aktualisieren" : "Hinzufügen"}
                                                        </button>
                                                    </div>
                                                </div>

                                                {/* Collapsible List of Existing Items */}
                                                <div className="border border-border rounded-2xl overflow-hidden">
                                                    <div
                                                        onClick={() => setShowExistingYoutube(!showExistingYoutube)}
                                                        className="p-4 bg-muted/30 cursor-pointer hover:bg-muted/50 transition-colors flex items-center justify-between"
                                                    >
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Hinterlegte Kanäle</span>
                                                            <span className="px-2 py-0.5 bg-primary/10 text-primary text-[10px] font-black rounded-md">{settings.youtubeChannels?.length || 0}</span>
                                                        </div>
                                                        <div className={cn("transition-transform duration-200", showExistingYoutube && "rotate-180")}>
                                                            <ChevronDown size={16} />
                                                        </div>
                                                    </div>
                                                    <AnimatePresence>
                                                        {showExistingYoutube && (
                                                            <motion.div
                                                                initial={{ height: 0, opacity: 0 }}
                                                                animate={{ height: "auto", opacity: 1 }}
                                                                exit={{ height: 0, opacity: 0 }}
                                                                className="overflow-hidden bg-background/50 border-t border-border"
                                                            >
                                                                <div className="p-4 grid gap-3">
                                                                    {settings.youtubeChannels?.map((channel: any, idx: number) => (
                                                                        <div key={idx} className={cn(
                                                                            "flex items-center justify-between bg-muted/20 p-4 rounded-xl border transition-all",
                                                                            editingYoutubeIndex === idx ? "border-primary bg-primary/5" : "border-border hover:border-primary/20"
                                                                        )}>
                                                                            <div className="flex-1">
                                                                                <div className="font-bold text-lg italic uppercase">{channel.name}</div>
                                                                                <div className="text-[10px] text-muted-foreground font-mono truncate max-w-[300px]">{channel.id}</div>
                                                                            </div>
                                                                            <div className="flex gap-2">
                                                                                <button
                                                                                    onClick={() => {
                                                                                        setEditingYoutubeIndex(idx);
                                                                                        setYtName(channel.name);
                                                                                        setYtId(channel.id);
                                                                                        document.getElementById('yt-form-container')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                                                                    }}
                                                                                    className="p-2 hover:bg-primary/10 text-primary rounded-xl transition-colors"
                                                                                >
                                                                                    <Edit className="h-5 w-5" />
                                                                                </button>
                                                                                <button
                                                                                    onClick={() => {
                                                                                        if (confirm("Kanal wirklich löschen?")) {
                                                                                            const newChannels = settings.youtubeChannels.filter((_: any, i: number) => i !== idx);
                                                                                            saveSettings({ ...settings, youtubeChannels: newChannels });
                                                                                            if (editingYoutubeIndex === idx) {
                                                                                                setEditingYoutubeIndex(null);
                                                                                                setYtName("");
                                                                                                setYtId("");
                                                                                            }
                                                                                        }
                                                                                    }}
                                                                                    className="p-2 hover:bg-destructive/10 text-destructive rounded-xl transition-colors"
                                                                                >
                                                                                    <Trash2 className="h-5 w-5" />
                                                                                </button>
                                                                            </div>
                                                                        </div>
                                                                    ))}
                                                                    {(!settings.youtubeChannels || settings.youtubeChannels.length === 0) && (
                                                                        <div className="text-center py-4 text-[10px] font-black uppercase text-muted-foreground italic">Keine Kanäle hinterlegt</div>
                                                                    )}
                                                                </div>
                                                            </motion.div>
                                                        )}
                                                    </AnimatePresence>
                                                </div>
                                            </div>
                                        </CollapsibleSection>

                                        {/* News Sources */}
                                        <CollapsibleSection
                                            title="News Quellen"
                                            icon={Newspaper}
                                            isOpen={expandedSettings.includes("news")}
                                            onToggle={() => toggleSetting("news")}
                                            badge={settings.newsSources?.length}
                                        >
                                            <div className="space-y-6">
                                                {/* Add Form First */}
                                                <div id="news-form-container" className={cn(
                                                    "flex flex-col gap-6 bg-card p-6 rounded-2xl border-2 transition-all shadow-sm",
                                                    editingNewsIndex !== null ? "border-primary ring-4 ring-primary/10" : "border-border bg-muted/5"
                                                )}>
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                        <div className="grid gap-2">
                                                            <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest pl-1">Quellname</label>
                                                            <input
                                                                value={newsName}
                                                                onChange={(e) => setNewsName(e.target.value)}
                                                                placeholder="Z.B. Thrasher News"
                                                                className="w-full p-3 bg-muted/30 border border-input rounded-xl text-sm font-bold focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                                            />
                                                        </div>
                                                        <div className="grid gap-2">
                                                            <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest pl-1">Typ</label>
                                                            <select
                                                                value={newsType}
                                                                onChange={(e) => setNewsType(e.target.value as "rss" | "html")}
                                                                className="w-full p-3 bg-muted/30 border border-input rounded-xl text-sm font-bold focus:ring-2 focus:ring-primary/20 outline-none cursor-pointer"
                                                            >
                                                                <option value="rss">RSS Feed</option>
                                                                <option value="html">HTML Scraper</option>
                                                            </select>
                                                        </div>
                                                    </div>
                                                    <div className="grid gap-2">
                                                        <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest pl-1">URL</label>
                                                        <input
                                                            value={newsUrl}
                                                            onChange={(e) => setNewsUrl(e.target.value)}
                                                            placeholder="Z.B. https://site.com/rss"
                                                            className="w-full p-3 bg-muted/30 border border-input rounded-xl text-sm font-mono focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                                        />
                                                    </div>
                                                    {newsType === 'html' && (
                                                        <div className="grid gap-2">
                                                            <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest pl-1">CSS Selector</label>
                                                            <input
                                                                value={newsSelector}
                                                                onChange={(e) => setNewsSelector(e.target.value)}
                                                                placeholder="Z.B. article"
                                                                className="w-full p-3 bg-muted/30 border border-input rounded-xl font-mono text-sm focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                                            />
                                                        </div>
                                                    )}
                                                    <div className="flex gap-2 justify-end pt-2 border-t border-border/50">
                                                        {editingNewsIndex !== null && (
                                                            <button
                                                                onClick={() => {
                                                                    setEditingNewsIndex(null);
                                                                    setNewsName("");
                                                                    setNewsUrl("");
                                                                    setNewsSelector("");
                                                                    setNewsType("rss");
                                                                }}
                                                                className="px-6 py-3 hover:bg-muted text-muted-foreground rounded-xl font-black uppercase italic text-xs tracking-widest"
                                                            >
                                                                Abbrechen
                                                            </button>
                                                        )}
                                                        <button
                                                            onClick={() => {
                                                                if (newsName && newsUrl) {
                                                                    let newSources = [...(settings.newsSources || [])];
                                                                    const newSource = {
                                                                        name: newsName,
                                                                        url: newsUrl,
                                                                        selector: newsSelector,
                                                                        type: newsType
                                                                    };

                                                                    if (editingNewsIndex !== null) {
                                                                        newSources[editingNewsIndex] = newSource;
                                                                    } else {
                                                                        newSources.push(newSource);
                                                                    }
                                                                    saveSettings({ ...settings, newsSources: newSources });
                                                                    setEditingNewsIndex(null);
                                                                    setNewsName("");
                                                                    setNewsUrl("");
                                                                    setNewsSelector("");
                                                                    setNewsType("rss");
                                                                }
                                                            }}
                                                            className="px-8 py-3 bg-primary text-primary-foreground rounded-xl hover:scale-105 transition-all font-black uppercase italic text-xs tracking-widest shadow-lg shadow-primary/20"
                                                        >
                                                            {editingNewsIndex !== null ? "Aktualisieren" : "Hinzufügen"}
                                                        </button>
                                                    </div>
                                                </div>

                                                {/* Collapsible List of Existing Items */}
                                                <div className="border border-border rounded-2xl overflow-hidden">
                                                    <div
                                                        onClick={() => setShowExistingNews(!showExistingNews)}
                                                        className="p-4 bg-muted/30 cursor-pointer hover:bg-muted/50 transition-colors flex items-center justify-between"
                                                    >
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Hinterlegte Quellen</span>
                                                            <span className="px-2 py-0.5 bg-primary/10 text-primary text-[10px] font-black rounded-md">{settings.newsSources?.length || 0}</span>
                                                        </div>
                                                        <div className={cn("transition-transform duration-200", showExistingNews && "rotate-180")}>
                                                            <ChevronDown size={16} />
                                                        </div>
                                                    </div>
                                                    <AnimatePresence>
                                                        {showExistingNews && (
                                                            <motion.div
                                                                initial={{ height: 0, opacity: 0 }}
                                                                animate={{ height: "auto", opacity: 1 }}
                                                                exit={{ height: 0, opacity: 0 }}
                                                                className="overflow-hidden bg-background/50 border-t border-border"
                                                            >
                                                                <div className="p-4 grid gap-3">
                                                                    {settings.newsSources?.map((source: any, idx: number) => (
                                                                        <div key={idx} className={cn(
                                                                            "flex items-center justify-between bg-muted/20 p-4 rounded-xl border transition-all",
                                                                            editingNewsIndex === idx ? "border-primary bg-primary/5" : "border-border hover:border-primary/20"
                                                                        )}>
                                                                            <div className="flex-1">
                                                                                <div className="flex items-center gap-2 mb-1">
                                                                                    <div className="font-bold text-lg italic uppercase">{source.name}</div>
                                                                                    <span className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 bg-background rounded-md border-2 border-border">{source.type || 'rss'}</span>
                                                                                </div>
                                                                                <div className="text-xs text-muted-foreground truncate max-w-[400px] font-mono">{source.url}</div>
                                                                                {source.selector && <div className="text-[10px] font-mono text-muted-foreground bg-muted/50 px-2 py-1 rounded inline-block mt-2 font-bold">{source.selector}</div>}
                                                                            </div>
                                                                            <div className="flex gap-2">
                                                                                <button
                                                                                    onClick={() => {
                                                                                        setEditingNewsIndex(idx);
                                                                                        setNewsName(source.name);
                                                                                        setNewsUrl(source.url);
                                                                                        setNewsSelector(source.selector || "");
                                                                                        setNewsType(source.type || "rss");
                                                                                        document.getElementById('news-form-container')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                                                                    }}
                                                                                    className="p-2 hover:bg-primary/10 text-primary rounded-xl transition-colors"
                                                                                >
                                                                                    <Edit className="h-5 w-5" />
                                                                                </button>
                                                                                <button
                                                                                    onClick={() => {
                                                                                        if (confirm("Quelle wirklich löschen?")) {
                                                                                            const newSources = settings.newsSources.filter((_: any, i: number) => i !== idx);
                                                                                            saveSettings({ ...settings, newsSources: newSources });
                                                                                            if (editingNewsIndex === idx) {
                                                                                                setEditingNewsIndex(null);
                                                                                                setNewsName("");
                                                                                                setNewsUrl("");
                                                                                                setNewsSelector("");
                                                                                                setNewsType("rss");
                                                                                            }
                                                                                        }
                                                                                    }}
                                                                                    className="p-2 hover:bg-destructive/10 text-destructive rounded-xl transition-colors"
                                                                                >
                                                                                    <Trash2 className="h-5 w-5" />
                                                                                </button>
                                                                            </div>
                                                                        </div>
                                                                    ))}
                                                                    {(!settings.newsSources || settings.newsSources.length === 0) && (
                                                                        <div className="text-center py-4 text-[10px] font-black uppercase text-muted-foreground italic">Keine Quellen hinterlegt</div>
                                                                    )}
                                                                </div>
                                                            </motion.div>
                                                        )}
                                                    </AnimatePresence>
                                                </div>
                                            </div>
                                        </CollapsibleSection>


                                        {/* Scanner Keywords Integration (Hidden/Managed via categories logic if needed) */}
                                    </div>
                                </motion.div>
                            )}

                            {activeTab === "news" && (
                                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
                                    <div className="flex flex-wrap gap-4 p-6 bg-card border-2 border-border rounded-[2rem] shadow-xl items-center justify-between mb-8">
                                        <div className="flex items-center gap-4">
                                            <div className="bg-primary/10 p-3 rounded-2xl">
                                                <Newspaper className="h-6 w-6 text-primary" />
                                            </div>
                                            <div>
                                                <h2 className="text-2xl font-black uppercase italic tracking-tighter">Content Scraper</h2>
                                                <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest">{status || "Bereit für neue Inhalte"}</p>
                                            </div>
                                        </div>
                                        <div className="flex gap-4 flex-wrap">
                                            <button
                                                onClick={scanNews}
                                                disabled={loading}
                                                className="flex items-center gap-2 px-5 py-3 bg-primary text-primary-foreground font-black uppercase italic text-[10px] tracking-widest rounded-xl hover:scale-105 transition-all shadow-lg shadow-primary/20 disabled:opacity-50"
                                            >
                                                {loading && status.includes('news') ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                                                <span>Scan News</span>
                                            </button>
                                            <button
                                                onClick={async () => {
                                                    setLoading(true);
                                                    setStatus("Scanne YouTube Kanäle...");
                                                    try {
                                                        const res = await fetch(`/api/cron/youtube?key=${key}`);
                                                        const data = await res.json();
                                                        if (data.articles) {
                                                            setDrafts(prev => [...data.articles, ...prev]);
                                                            setStatus(`${data.articles.length} Videos gefunden!`);
                                                        } else {
                                                            setStatus("Keine neuen Videos.");
                                                        }
                                                    } catch (e) {
                                                        console.error(e);
                                                        setStatus("Fehler beim YouTube Scan.");
                                                    } finally {
                                                        setLoading(false);
                                                    }
                                                }}
                                                disabled={loading}
                                                className="flex items-center gap-2 px-5 py-3 bg-red-600 text-white font-black uppercase italic text-[10px] tracking-widest rounded-xl hover:scale-105 transition-all shadow-lg shadow-red-600/20 disabled:opacity-50"
                                            >
                                                {loading && status.includes('YouTube') ? <Loader2 className="h-4 w-4 animate-spin" /> : <Youtube className="h-4 w-4" />}
                                                <span>Scan YouTube</span>
                                            </button>
                                            <button
                                                onClick={() => setShowInstaImport(v => !v)}
                                                disabled={loading}
                                                className="flex items-center gap-2 px-5 py-3 bg-pink-600 text-white font-black uppercase italic text-[10px] tracking-widest rounded-xl hover:scale-105 transition-all shadow-lg shadow-pink-600/20 disabled:opacity-50"
                                            >
                                                {loading && status.includes('Instagram') ? <Loader2 className="h-4 w-4 animate-spin" /> : <Instagram className="h-4 w-4" />}
                                                <span>Insta-Post übernehmen</span>
                                            </button>
                                            {drafts.length > 0 && (
                                                <button
                                                    onClick={() => { if (confirm("Alle Entwürfe löschen?")) setDrafts([]); }}
                                                    className="flex items-center gap-2 px-4 py-3 bg-muted text-muted-foreground hover:text-destructive hover:bg-destructive/10 font-black uppercase italic text-[10px] tracking-widest rounded-xl transition-all"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                    <span>Alle löschen</span>
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                    {showInstaImport && (
                                        <div className="p-6 bg-card border-2 border-pink-600/40 rounded-[2rem] shadow-xl space-y-4 -mt-4 mb-8">
                                            <div>
                                                <h3 className="text-lg font-black uppercase italic tracking-tighter">Instagram-Beitrag übernehmen</h3>
                                                <p className="text-xs text-muted-foreground mt-1">Instagram lässt keine automatischen Abrufe zu. Link einfügen, den Text des Beitrags kopieren und hier einfügen – daraus wird ein Entwurf auf Deutsch und Englisch, der Instagram-Post wird eingebettet.</p>
                                            </div>
                                            <input value={instaUrl} onChange={e => { setInstaUrl(e.target.value); setInstaError(""); }} placeholder="https://www.instagram.com/p/…" className="w-full bg-muted/40 border border-border rounded-xl px-4 py-3 text-sm" />
                                            <input value={instaAccount} onChange={e => setInstaAccount(e.target.value)} placeholder="Account (optional), z. B. rollsport.e.v.ebersberg" className="w-full bg-muted/40 border border-border rounded-xl px-4 py-3 text-sm" />
                                            <textarea value={instaCaption} onChange={e => { setInstaCaption(e.target.value); setInstaError(""); }} rows={6} placeholder="Text des Instagram-Beitrags hier einfügen…" className="w-full bg-muted/40 border border-border rounded-xl px-4 py-3 text-sm" />
                                            {instaError && <p className="text-sm text-destructive">{instaError}</p>}
                                            <div className="flex gap-3">
                                                <button onClick={importInstagram} disabled={loading} className="px-5 py-3 bg-pink-600 text-white font-black uppercase italic text-[10px] tracking-widest rounded-xl disabled:opacity-50">
                                                    {loading ? "Erstelle Entwurf…" : "Entwurf erstellen"}
                                                </button>
                                                <button onClick={() => setShowInstaImport(false)} className="px-5 py-3 bg-muted font-black uppercase italic text-[10px] tracking-widest rounded-xl">Abbrechen</button>
                                            </div>
                                        </div>
                                    )}

                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                        <AnimatePresence mode="popLayout">
                                            {drafts.map((draft, index) => {
                                                const isEditing = activeDraftIndex === index;
                                                const Icon = draft.type === 'youtube' ? Youtube : (draft.type === 'instagram-mix' ? Instagram : Newspaper);
                                                const iconColor = draft.type === 'youtube' ? 'text-red-500' : (draft.type === 'instagram-mix' ? 'text-pink-500' : 'text-blue-500');

                                                return (
                                                    <motion.div
                                                        key={`${index}-${draft.title}`}
                                                        layout
                                                        initial={{ opacity: 0, y: 20 }}
                                                        animate={{ opacity: 1, y: 0 }}
                                                        exit={{ opacity: 0, scale: 0.95 }}
                                                        className={cn(
                                                            "group bg-card border-2 transition-all overflow-hidden rounded-[2rem]",
                                                            isEditing ? "col-span-1 md:col-span-2 lg:col-span-3 border-primary ring-8 ring-primary/5 shadow-2xl" : "border-border hover:border-primary shadow-sm hover:shadow-xl"
                                                        )}
                                                    >
                                                        {/* Header / Summary View */}
                                                        <div
                                                            className={cn(
                                                                "p-6 flex items-center justify-between gap-4 cursor-pointer",
                                                                isEditing && "bg-primary/5 border-b-2 border-border"
                                                            )}
                                                            onClick={() => setActiveDraftIndex(isEditing ? null : index)}
                                                        >
                                                            <div className="flex items-center gap-4 flex-1 min-w-0">
                                                                <div className={cn("p-3 rounded-2xl bg-muted group-hover:bg-primary/10 transition-colors shrink-0", isEditing && "bg-primary/20 shadow-inner")}>
                                                                    <Icon className={cn("h-6 w-6", iconColor)} />
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <h3 className="font-black uppercase italic tracking-tighter truncate leading-tight group-hover:text-primary transition-colors text-lg">
                                                                        {draft.title || "Unbenannter Entwurf"}
                                                                    </h3>
                                                                    <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest truncate">
                                                                        {draft.source?.replace('https://', '').replace('www.', '') || draft.type}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                            <div className="flex items-center gap-2 shrink-0">
                                                                {!isEditing && (
                                                                    <button
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            const newDrafts = drafts.filter((_, i) => i !== index);
                                                                            setDrafts(newDrafts);
                                                                        }}
                                                                        className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl transition-all"
                                                                    >
                                                                        <X className="h-5 w-5" />
                                                                    </button>
                                                                )}
                                                                <div className={cn("p-2 transition-transform duration-500 ease-in-out", isEditing && "rotate-180")}>
                                                                    {isEditing ? <X className="h-5 w-5 text-primary" /> : <Edit className="h-4 w-4 text-muted-foreground group-hover:text-primary" />}
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {/* Edit Form */}
                                                        <AnimatePresence>
                                                            {isEditing && (
                                                                <motion.div
                                                                    initial={{ height: 0, opacity: 0 }}
                                                                    animate={{ height: "auto", opacity: 1 }}
                                                                    exit={{ height: 0, opacity: 0 }}
                                                                    className="overflow-hidden"
                                                                >
                                                                    <div className="p-8 space-y-8 bg-background/50 backdrop-blur-sm border-t border-border/50">
                                                                        <div className="grid md:grid-cols-2 gap-8">
                                                                            <div className="space-y-6">
                                                                                <div>
                                                                                    <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest mb-2 block pl-1">Titel</label>
                                                                                    <input
                                                                                        value={draft.title}
                                                                                        onChange={(e) => updateDraft(index, 'title', e.target.value)}
                                                                                        className="w-full p-4 bg-card border-2 border-border rounded-2xl font-black uppercase italic tracking-tighter text-xl focus:border-primary outline-none transition-all shadow-inner"
                                                                                    />
                                                                                </div>
                                                                                <div>
                                                                                    <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest mb-2 block pl-1">Beschreibung</label>
                                                                                    <textarea
                                                                                        value={draft.description}
                                                                                        onChange={(e) => updateDraft(index, 'description', e.target.value)}
                                                                                        className="w-full p-4 bg-card border-2 border-border rounded-2xl h-40 text-sm font-bold focus:border-primary outline-none transition-all resize-none shadow-inner"
                                                                                    />
                                                                                </div>
                                                                            </div>

                                                                            <div className="space-y-6">
                                                                                <div>
                                                                                    <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest mb-2 block pl-1">Media / Content</label>
                                                                                    {draft.type === 'instagram-mix' ? (
                                                                                        <div className="space-y-4">
                                                                                            {(() => {
                                                                                                let items = [];
                                                                                                try { items = JSON.parse(draft.content); } catch (e) { items = [{}, {}, {}]; }
                                                                                                return items.map((item: any, i: number) => (
                                                                                                    <div key={i} className="p-4 bg-card border-2 border-border rounded-2xl space-y-3 shadow-inner">
                                                                                                        <div className="flex items-center gap-2 text-[10px] font-black uppercase italic text-pink-500">
                                                                                                            <Instagram size={12} /> Post {i + 1}
                                                                                                        </div>
                                                                                                        <input
                                                                                                            placeholder="Insta URL"
                                                                                                            value={item.url || ''}
                                                                                                            onChange={(e) => {
                                                                                                                const newItems = [...items];
                                                                                                                newItems[i] = { ...newItems[i], url: e.target.value };
                                                                                                                updateDraft(index, 'content', JSON.stringify(newItems));
                                                                                                            }}
                                                                                                            className="w-full bg-muted/40 p-2 rounded-lg text-xs font-mono"
                                                                                                        />
                                                                                                        <input
                                                                                                            placeholder="@username"
                                                                                                            value={item.author || ''}
                                                                                                            onChange={(e) => {
                                                                                                                const newItems = [...items];
                                                                                                                newItems[i] = { ...newItems[i], author: e.target.value };
                                                                                                                updateDraft(index, 'content', JSON.stringify(newItems));
                                                                                                            }}
                                                                                                            className="w-full bg-muted/40 p-2 rounded-lg text-xs font-bold"
                                                                                                        />
                                                                                                    </div>
                                                                                                ));
                                                                                            })()}
                                                                                        </div>
                                                                                    ) : (
                                                                                        <input
                                                                                            value={draft.content}
                                                                                            onChange={(e) => updateDraft(index, 'content', e.target.value)}
                                                                                            className="w-full p-4 bg-card border-2 border-border rounded-2xl font-mono text-xs focus:border-primary outline-none transition-all shadow-inner"
                                                                                            placeholder="URL oder Content"
                                                                                        />
                                                                                    )}
                                                                                </div>
                                                                            </div>
                                                                        </div>

                                                                        <div className="flex flex-col md:flex-row gap-4 pt-6 border-t-2 border-border">
                                                                            <button
                                                                                onClick={() => savePost(draft, index)}
                                                                                className="flex-1 flex items-center justify-center gap-3 py-5 bg-primary text-primary-foreground rounded-2xl font-black uppercase italic tracking-widest hover:scale-[1.02] active:scale-95 transition-all shadow-xl shadow-primary/30"
                                                                            >
                                                                                <Send size={20} />
                                                                                <span>Post Veröffentlichen</span>
                                                                            </button>
                                                                            <button
                                                                                onClick={() => setActiveDraftIndex(null)}
                                                                                className="px-8 py-5 bg-muted hover:bg-muted/80 rounded-2xl font-black uppercase italic tracking-widest text-xs transition-all"
                                                                            >
                                                                                Schließen
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                </motion.div>
                                                            )}
                                                        </AnimatePresence>
                                                    </motion.div>
                                                );
                                            })}
                                        </AnimatePresence>
                                    </div>

                                    {drafts.length === 0 && !loading && (
                                        <div className="flex flex-col items-center justify-center py-20 bg-muted/20 border-2 border-dashed border-border rounded-[3rem]">
                                            <div className="p-6 bg-muted rounded-full mb-6">
                                                <Search className="h-10 w-10 text-muted-foreground opacity-20" />
                                            </div>
                                            <p className="text-xl font-black uppercase italic tracking-tighter text-muted-foreground opacity-30">Keine Entwürfe gefunden</p>
                                            <p className="text-xs font-mono text-muted-foreground/40 mt-2 uppercase tracking-widest">Starte einen Scan um Inhalte zu laden</p>
                                        </div>
                                    )}
                                </motion.div>
                            )}

                            {activeTab === "custom" && (
                                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                                    <div className="bg-card border-2 border-border rounded-2xl p-8 shadow-sm">
                                        <h2 className="text-2xl font-black uppercase italic tracking-tighter mb-8 flex items-center gap-3">
                                            <PlusCircle className="text-primary" /> Manuellen Post erstellen
                                        </h2>
                                        <div className="grid gap-8">
                                            <div>
                                                <label className="block text-xs font-black uppercase mb-2 text-muted-foreground tracking-widest">Was für ein Post?</label>
                                                <select
                                                    value={newPostCategory}
                                                    onChange={(e) => setNewPostCategory(e.target.value)}
                                                    className="w-full p-4 bg-muted/20 border-2 border-border rounded-xl font-bold outline-none cursor-pointer"
                                                >
                                                    <option value="news">Normaler Post auf der Homepage</option>
                                                    <option value="pick">⭐ Sortys Pick of the Week</option>
                                                </select>
                                                <p className="text-xs text-muted-foreground mt-2">
                                                    {newPostCategory === "pick"
                                                        ? "Erscheint im Kasten „Sortys Pick of the Week“ unter „Anstehende Events“. Der neueste Pick ersetzt den alten."
                                                        : "Erscheint ganz normal im News-Feed auf der Startseite."}
                                                </p>
                                            </div>

                                            <div>
                                                <label className="block text-xs font-black uppercase mb-2 text-muted-foreground tracking-widest">Post Titel</label>
                                                <input
                                                    type="text"
                                                    id="new-post-title"
                                                    placeholder="Was gibt's Neues?"
                                                    className="w-full p-4 bg-muted/20 border-2 border-border rounded-xl font-bold text-xl focus:border-primary/50 outline-none transition-all"
                                                />
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                <div>
                                                    <label className="block text-xs font-black uppercase mb-2 text-muted-foreground tracking-widest">Primärer Typ</label>
                                                    <select id="new-post-type" className="w-full p-4 bg-muted/20 border-2 border-border rounded-xl font-bold outline-none cursor-pointer">
                                                        <option value="image">Bild-Post (oder Multi-Media)</option>
                                                        <option value="video">YouTube Video</option>
                                                        <option value="text">Reiner Text</option>
                                                        <option value="link">Externer Link</option>
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-black uppercase mb-2 text-muted-foreground tracking-widest">Tags (kommagetrennt)</label>
                                                    <input
                                                        type="text"
                                                        id="new-post-tags"
                                                        placeholder="skating, berlin, news"
                                                        className="w-full p-4 bg-muted/20 border-2 border-border rounded-xl font-bold outline-none"
                                                    />
                                                </div>
                                            </div>

                                            {/* Multi-Media Section */}
                                            <div className="p-6 bg-muted/10 border-2 border-dashed border-border rounded-2xl space-y-6">
                                                <h4 className="text-sm font-black uppercase tracking-widest border-b border-border pb-2">Multi-Media Assets</h4>

                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                    <div>
                                                        <label className="block text-xs font-black uppercase mb-2 text-muted-foreground tracking-widest">Bild URLs (kommagetrennt)</label>
                                                        <textarea
                                                            id="new-post-media-images"
                                                            className="w-full p-4 bg-muted/20 border-2 border-border rounded-xl font-mono text-xs outline-none focus:border-primary/50"
                                                            placeholder="https://... , https://..."
                                                            rows={2}
                                                        />
                                                        <label className="mt-2 inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-muted text-xs font-black uppercase cursor-pointer hover:bg-muted/70">
                                                            <UploadCloud className="h-4 w-4" /> Bild hochladen
                                                            <input
                                                                type="file"
                                                                accept="image/*"
                                                                className="hidden"
                                                                onChange={async (e) => {
                                                                    const file = e.target.files?.[0];
                                                                    if (!file) return;
                                                                    const fd = new FormData();
                                                                    fd.append('file', file);
                                                                    const res = await fetch('/api/upload', { method: 'POST', headers: { 'Authorization': `Bearer ${key}` }, body: fd });
                                                                    const json = await res.json().catch(() => ({}));
                                                                    if (!res.ok || !json.url) { alert('Upload fehlgeschlagen.'); return; }
                                                                    const el = document.getElementById('new-post-media-images') as HTMLTextAreaElement;
                                                                    el.value = [el.value.trim(), json.url].filter(Boolean).join(', ');
                                                                    e.target.value = '';
                                                                }}
                                                            />
                                                        </label>
                                                    </div>
                                                    <div className="space-y-4">
                                                        <div>
                                                            <label className="block text-xs font-black uppercase mb-2 text-muted-foreground tracking-widest">Video URL (YouTube)</label>
                                                            <input
                                                                type="text"
                                                                id="new-post-media-video"
                                                                className="w-full p-4 bg-muted/20 border-2 border-border rounded-xl text-xs font-mono outline-none focus:border-primary/50"
                                                                placeholder="https://youtube.com/watch?v=..."
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-xs font-black uppercase mb-2 text-muted-foreground tracking-widest">Dazugehöriger Link</label>
                                                            <input
                                                                type="text"
                                                                id="new-post-media-link"
                                                                className="w-full p-4 bg-muted/20 border-2 border-border rounded-xl text-xs font-mono outline-none focus:border-primary/50"
                                                                placeholder="https://..."
                                                            />
                                                        </div>
                                                    </div>
                                                </div>

                                                <p className="text-[10px] text-muted-foreground italic">
                                                    Hinweis: Wenn du hier Media-Assets angibst, werden diese bevorzugt verwendet.
                                                    Das Feld "Inhalt" unten kann dann für zusätzlichen Text genutzt werden.
                                                </p>
                                            </div>

                                            <div>
                                                <label className="block text-xs font-black uppercase mb-2 text-muted-foreground tracking-widest">Inhalt (Zusatztext)</label>
                                                <textarea
                                                    id="new-post-content"
                                                    className="w-full p-4 bg-muted/20 border-2 border-border rounded-xl h-48 font-mono text-sm outline-none focus:border-primary/50 transition-all"
                                                    placeholder="Dein Text hier..."
                                                />
                                            </div>

                                            <div>
                                                <label className="block text-xs font-black uppercase mb-2 text-muted-foreground tracking-widest">Kurzbeschreibung (Optional)</label>
                                                <input
                                                    type="text"
                                                    id="new-post-description"
                                                    className="w-full p-4 bg-muted/20 border-2 border-border rounded-xl outline-none"
                                                    placeholder="Zusammenfassung..."
                                                />
                                            </div>

                                            <div className="sticky bottom-6 z-50">
                                                <button
                                                    onClick={() => {
                                                        const title = (document.getElementById('new-post-title') as HTMLInputElement).value;
                                                        const type = (document.getElementById('new-post-type') as HTMLSelectElement).value;
                                                        const content = (document.getElementById('new-post-content') as HTMLTextAreaElement).value;
                                                        const description = (document.getElementById('new-post-description') as HTMLInputElement).value;
                                                        const tagsStr = (document.getElementById('new-post-tags') as HTMLInputElement).value;

                                                        // Media items
                                                        const images = (document.getElementById('new-post-media-images') as HTMLTextAreaElement).value.split(',').map(s => s.trim()).filter(s => s);
                                                        const videoUrl = (document.getElementById('new-post-media-video') as HTMLInputElement).value;
                                                        const externalLink = (document.getElementById('new-post-media-link') as HTMLInputElement).value;

                                                        if (!title) {
                                                            alert("Titel ist ein Pflichtfeld!");
                                                            return;
                                                        }

                                                        const newPost = {
                                                            id: `post_${Date.now()}`,
                                                            title,
                                                            type,
                                                            content: content || (images[0] || videoUrl || externalLink || ""),
                                                            description,
                                                            tags: [...(newPostCategory === 'pick' ? ['Pick of the Week'] : []), ...tagsStr.split(',').map(t => t.trim()).filter(t => t)],
                                                            ...(newPostCategory === 'pick' ? { category: 'pick', source: 'CURBSIDE' } : {}),
                                                            // Englisches Format – das kann die Startseite als Datum lesen
                                                            date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
                                                            status: 'published',
                                                            media: {
                                                                images,
                                                                videoUrl,
                                                                externalLink
                                                            },
                                                            translations: {
                                                                de: { title, content: content || description },
                                                                en: { title, content: content || description }
                                                            }
                                                        };

                                                        createPost(newPost).then(ok => {
                                                            if (ok) {
                                                                alert(newPostCategory === 'pick' ? "Pick of the Week ist gespeichert! ⭐ Live geht er mit „Publish to Git“." : "Post wurde veröffentlicht! 🛹");
                                                                setNewPostCategory('news');
                                                                // Clear fields
                                                                ['new-post-title', 'new-post-content', 'new-post-description', 'new-post-tags', 'new-post-media-images', 'new-post-media-video', 'new-post-media-link'].forEach(id => {
                                                                    const el = document.getElementById(id) as HTMLInputElement | HTMLTextAreaElement;
                                                                    if (el) el.value = '';
                                                                });
                                                            }
                                                        });
                                                    }}
                                                    className="w-full py-4 bg-primary text-primary-foreground font-black uppercase italic rounded-2xl flex items-center justify-center gap-2 hover:scale-[1.01] transition-all shadow-2xl shadow-primary/20 border-2 border-primary/20 backdrop-blur-sm"
                                                >
                                                    <PlusCircle className="h-5 w-5" />
                                                    Post jetzt erstellen
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </motion.div>
                            )}

                            {activeTab === "learn" && (
                                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                                    <ManageLearn keyStr={key || ''} settings={settings} onSaveSettings={saveSettings} />
                                </motion.div>
                            )}

                            {activeTab === "skatemap" && (
                                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                                    <AutoPostsHint keyStr={key || ''} kind="map" refreshKey={activeTab} onOpen={openAutoPosts} />
                                    <div className="bg-card border-2 border-border rounded-3xl p-6 shadow-sm">
                                        <div className="flex items-center justify-between gap-4 flex-wrap">
                                            <div>
                                                <p className="text-[10px] font-black uppercase tracking-[0.28em] text-muted-foreground">Menü</p>
                                                <h3 className="text-2xl font-black uppercase italic tracking-tighter">Skatemap anzeigen</h3>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <button
                                                    type="button"
                                                    aria-label="Skatemap im Menü umschalten"
                                                    onClick={toggleSkatemap}
                                                    className={cn(
                                                        "relative inline-flex h-7 w-14 items-center rounded-full border-2 transition-colors",
                                                        (settings.showSkatemap ?? true) ? "bg-primary border-primary" : "bg-muted border-border"
                                                    )}
                                                >
                                                    <span className={cn("inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform", (settings.showSkatemap ?? true) ? "translate-x-7" : "translate-x-1")} />
                                                </button>
                                                <span className={cn("text-xs font-black uppercase italic tracking-[0.2em]", (settings.showSkatemap ?? true) ? "text-primary" : "text-muted-foreground")}>
                                                    {(settings.showSkatemap ?? true) ? "AN" : "AUS"}
                                                </span>
                                            </div>
                                        </div>
                                        <p className="mt-4 text-sm text-muted-foreground">
                                            {(settings.showSkatemap ?? true)
                                                ? "Die Skatemap hat einen eigenen Menüpunkt und ist unter /skatemap/ zu finden."
                                                : "Die Skatemap ist aus dem Menü genommen (die Seite /skatemap/ gibt es aber weiterhin)."}
                                        </p>
                                        <p className="mt-2 text-[11px] font-mono uppercase tracking-[0.18em] text-muted-foreground/80">
                                            Speichert sofort und gilt lokal direkt. Auf der Live-Seite erst nach „Publish to Git“.
                                        </p>
                                    </div>
                                    <ManageSkatemap keyStr={key || ''} />
                                    <div className="pt-4">
                                        <h3 className="text-2xl font-black uppercase italic tracking-tighter">Skateshops auf der Karte</h3>
                                        <p className="text-sm text-muted-foreground mb-4">Shops mit Position (lat/lng) erscheinen als Shop-Punkte in der Skatemap. Ausgeblendete Shops werden nicht angezeigt.</p>
                                        <ManageCommunity keyStr={key || ''} only={["sec_shops"]} />
                                    </div>
                                </motion.div>
                            )}

                            {activeTab === "community" && (
                                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                                    <ManageCommunity keyStr={key || ''} />
                                </motion.div>
                            )}

                            {activeTab === "about" && (
                                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                                    <ManageAbout keyStr={key || ''} />
                                </motion.div>
                            )}

                            {activeTab === "autoposts" && (
                                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                                    <AutoPostsTab keyStr={key || ''} onPublish={triggerPublish} />
                                </motion.div>
                            )}

                            {activeTab === "events" && (
                                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                                    <AutoPostsHint keyStr={key || ''} kind="events" refreshKey={activeTab} onOpen={openAutoPosts} />
                                    <ManageEvents keyStr={key || ''} />
                                </motion.div>
                            )}

                            {activeTab === "analytics" && (
                                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                                    <ManageAnalytics keyStr={key || ''} />
                                </motion.div>
                            )}

                            {activeTab === "posts" && (
                                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                                    <ManagePosts keyStr={key || ''} />
                                </motion.div>
                            )}
                        </motion.div>
                    </AnimatePresence>
                </div>

            </div>
            </div>
        </div>
    );
}

// Freitag bis Sonntag: Erinnerung, falls seit diesem Freitag noch kein
// "Sortys Pick of the Week" gepostet wurde (auch wenn man erst Samstag reinschaut).
function PickReminder({ onCreate, refreshKey }: { onCreate: () => void; refreshKey: string }) {
    const [show, setShow] = useState(false);
    useEffect(() => {
        const today = new Date();
        const day = today.getDay(); // 5 = Freitag, 6 = Samstag, 0 = Sonntag
        if (![5, 6, 0].includes(day)) { setShow(false); return; }
        const friday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((day + 2) % 7));
        fetch('/api/posts')
            .then((r) => r.json())
            .then((posts) => {
                const hasPick = Array.isArray(posts) && posts.some((p: any) => {
                    if (p.category !== 'pick') return false;
                    const d = new Date(p.date);
                    return !isNaN(d.getTime()) && d >= friday;
                });
                setShow(!hasPick);
            })
            .catch(() => setShow(false));
    }, [refreshKey]);

    if (!show) return null;
    return (
        <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl border-2 border-primary bg-primary/10">
            <div>
                <div className="font-black uppercase italic tracking-tight">⭐ Zeit für Sortys Pick of the Week!</div>
                <p className="text-sm text-muted-foreground mt-1">Seit Freitag ist noch kein Pick gepostet. Such dir was aus, das dich diese Woche umgehauen hat.</p>
            </div>
            <button
                type="button"
                onClick={onCreate}
                className="shrink-0 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-black uppercase italic text-xs tracking-widest hover:opacity-90"
            >
                Pick jetzt erstellen
            </button>
        </div>
    );
}

// only: nur diese Bereiche zeigen (z. B. Skateshops im Skatemap-Reiter).
// Ohne only: alle Community-Bereiche außer den Skateshops (die gehören zur Skatemap).
function ManageCommunity({ keyStr, only }: { keyStr: string; only?: string[] }) {
    const showSection = (id: string) => (only ? only.includes(id) : id !== "sec_shops");
    const { t } = useLanguage();
    const [data, setData] = useState<any>({ sections: [] });
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState<string | null>(null);
    const [expandedSection, setExpandedSection] = useState<string | null>(null);

    const fetchData = async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/community');
            const json = await res.json();
            setData(json);
            // Auto-expand first section
            const first = (json.sections || []).find((sec: any) => showSection(sec.id));
            if (first) setExpandedSection(first.id);
        } catch (e) {
            console.error(e);
            alert("Failed to load community data.");
        } finally {
            setLoading(false);
        }
    };

    const authenticatedSave = (newData: any, silent = false) => {
        fetch('/api/community', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${keyStr}`
            },
            body: JSON.stringify(newData)
        }).then(res => {
            if (res.ok) {
                if (!silent) alert("Saved!");
                setData(newData);
            } else {
                alert("Failed to save. Check your secret key.");
                if (silent) fetchData();
            }
        });
    }

    const resizeImage = (file: File, maxWidth: number): Promise<File> => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = (event) => {
                const img = new Image();
                img.src = event.target?.result as string;
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    let width = img.width;
                    let height = img.height;

                    if (width > maxWidth) {
                        height = (height * maxWidth) / width;
                        width = maxWidth;
                    }

                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext('2d');
                    ctx?.drawImage(img, 0, 0, width, height);

                    canvas.toBlob((blob) => {
                        if (blob) {
                            const newFile = new File([blob], file.name, {
                                type: 'image/jpeg',
                                lastModified: Date.now(),
                            });
                            resolve(newFile);
                        } else {
                            reject(new Error('Canvas is empty'));
                        }
                    }, 'image/jpeg', 0.8);
                };
            };
            reader.onerror = (error) => reject(error);
        });
    };

    const handleUpload = async (file: File, sectionId: string, itemId: string) => {
        setUploading(itemId);

        try {
            const resizedFile = await resizeImage(file, 800);

            const formData = new FormData();
            formData.append('file', resizedFile);

            const res = await fetch('/api/upload', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${keyStr}`
                },
                body: formData
            });
            if (res.ok) {
                const json = await res.json();

                const newData = { ...data };
                const section = newData.sections.find((s: any) => s.id === sectionId);
                const item = section.items.find((i: any) => i.id === itemId);
                item.image = json.url;

                authenticatedSave(newData);
            } else {
                alert("Upload failed.");
            }
        } catch (e) {
            console.error(e);
            alert("Error uploading.");
        } finally {
            setUploading(null);
        }
    };

    useState(() => {
        fetchData();
    });

    const addSection = () => {
        const title = prompt("New Section Title:");
        if (!title) return;
        const newData = { ...data };
        const newSectionId = `sec_${Date.now()}`;
        newData.sections.push({
            id: newSectionId,
            title,
            items: []
        });
        setExpandedSection(newSectionId);
        authenticatedSave(newData);
    };

    const deleteSection = (sectionIndex: number) => {
        if (!confirm("Delete this entire section?")) return;
        const newData = { ...data };
        newData.sections.splice(sectionIndex, 1);
        authenticatedSave(newData);
    };

    const addItem = (sectionIndex: number) => {
        const newData = { ...data };
        newData.sections[sectionIndex].items.push({
            id: `item_${Date.now()}`,
            name: "New Item",
            url: "#",
            description: "Description...",
            image: ""
        });
        authenticatedSave(newData);
    };

    const deleteItem = (sectionIndex: number, itemIndex: number) => {
        if (!confirm("Delete this item?")) return;
        const newData = { ...data };
        newData.sections[sectionIndex].items.splice(itemIndex, 1);
        authenticatedSave(newData);
    };

    const updateItem = (sectionIndex: number, itemIndex: number, field: string, value: string) => {
        const newData = { ...data };
        newData.sections[sectionIndex].items[itemIndex][field] = value;
        setData(newData);
    };

    // Bereiche der Community-Seite (Kreise) ein-/ausblenden – sofort speichern
    const PAGE_SECTIONS = [
        { id: "sec_clubs", label: "Skateboard-Vereine" },
        { id: "sec_projects", label: "Projekte" },
        { id: "sec_learn", label: "Lern-Center" },
    ];
    const isSectionVisible = (id: string) => data.visibility?.[id] !== false;
    const toggleSectionVisible = (id: string) => {
        const newData = { ...data, visibility: { ...(data.visibility || {}), [id]: !isSectionVisible(id) } };
        setData(newData);
        authenticatedSave(newData, true);
    };

    // Einzelnen Eintrag ein-/ausblenden – sofort speichern
    const toggleItemHidden = (sectionIndex: number, itemIndex: number) => {
        const newData = { ...data, sections: [...data.sections] };
        const section = { ...newData.sections[sectionIndex], items: [...newData.sections[sectionIndex].items] };
        const item = { ...section.items[itemIndex] };
        if (item.hidden) delete item.hidden; else item.hidden = true;
        section.items[itemIndex] = item;
        newData.sections[sectionIndex] = section;
        setData(newData);
        authenticatedSave(newData, true);
    };

    const updateSectionTitle = (sectionIndex: number, title: string) => {
        const newData = { ...data };
        newData.sections[sectionIndex].title = title;
        setData(newData);
    };

    return (
        <div className="space-y-6">
            {loading && <div className="text-center py-8">Loading...</div>}

            {/* Welche Bereiche auf der Community-Seite erscheinen */}
            {!only && <div className="bg-card border-2 border-border rounded-2xl p-6 shadow-sm">
                <h3 className="text-xl font-black uppercase italic tracking-tight">Bereiche auf der Community-Seite</h3>
                <p className="text-xs text-muted-foreground mt-1 mb-4">Antippen zum Ein- oder Ausblenden. Wird sofort gespeichert und ist nach dem nächsten Veröffentlichen live. Ist mindestens ein Bereich an, wird „Community anzeigen“ in den Einstellungen automatisch eingeschaltet – sind alle aus, automatisch ausgeschaltet.</p>
                <div className="flex flex-wrap gap-2">
                    {PAGE_SECTIONS.map((sec) => {
                        const on = isSectionVisible(sec.id);
                        return (
                            <button
                                key={sec.id}
                                type="button"
                                onClick={() => toggleSectionVisible(sec.id)}
                                className={cn(
                                    "flex items-center gap-2 px-4 py-2 rounded-full border-2 text-sm font-bold transition-all",
                                    on ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground line-through"
                                )}
                            >
                                {on ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                                {sec.label}
                            </button>
                        );
                    })}
                </div>
            </div>}

            {data.sections.map((section: any, sIdx: number) => {
                if (!showSection(section.id)) return null;
                const isExpanded = expandedSection === section.id;

                return (
                    <div key={section.id} className="bg-card border-2 border-border rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
                        {/* Section Header */}
                        <div
                            className={cn(
                                "p-6 cursor-pointer transition-colors",
                                isExpanded ? "bg-primary/5 border-b-2 border-border" : "hover:bg-muted/30"
                            )}
                            onClick={() => setExpandedSection(isExpanded ? null : section.id)}
                        >
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-4 flex-1">
                                    <div className={cn(
                                        "p-2 rounded-xl transition-colors",
                                        isExpanded ? "bg-primary text-primary-foreground" : "bg-muted"
                                    )}>
                                        <Globe className="h-5 w-5" />
                                    </div>
                                    <div className="flex-1">
                                        <h3 className="text-xl font-black uppercase italic tracking-tight">
                                            {section.title}
                                        </h3>
                                        <p className="text-xs text-muted-foreground font-mono mt-1">
                                            {section.items.length} {section.items.length === 1 ? 'Item' : 'Items'}
                                            {section.items.some((i: any) => i.hidden) && ` · ${section.items.filter((i: any) => i.hidden).length} ausgeblendet`}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            const newTitle = prompt("Section Title:", section.title);
                                            if (newTitle) {
                                                updateSectionTitle(sIdx, newTitle);
                                                authenticatedSave(data);
                                            }
                                        }}
                                        className="p-2 hover:bg-muted rounded-lg transition-colors"
                                        title="Edit Title"
                                    >
                                        <FileText className="h-4 w-4" />
                                    </button>
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            deleteSection(sIdx);
                                        }}
                                        className="p-2 hover:bg-destructive/10 text-destructive rounded-lg transition-colors"
                                        title="Delete Section"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                    <div className={cn(
                                        "p-2 transition-transform",
                                        isExpanded && "rotate-180"
                                    )}>
                                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                        </svg>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Section Content */}
                        <AnimatePresence>
                            {isExpanded && (
                                <motion.div
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: "auto", opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    transition={{ duration: 0.2 }}
                                    className="overflow-hidden"
                                >
                                    <div className="p-6 space-y-4">
                                        {section.items.map((item: any, iIdx: number) => (
                                            <div key={item.id} className={cn("bg-muted/20 border-2 border-border rounded-xl p-4 hover:border-primary/30 transition-colors", item.hidden && "opacity-50 border-dashed")}>
                                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                                    {/* Left Column - Main Info */}
                                                    <div className="space-y-3">
                                                        <div>
                                                            <label className="block text-[10px] font-black uppercase mb-1 text-muted-foreground tracking-widest">Name</label>
                                                            <input
                                                                className="w-full p-2 bg-background border border-input rounded-lg text-sm font-bold focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                                                value={item.name}
                                                                onChange={(e) => updateItem(sIdx, iIdx, 'name', e.target.value)}
                                                                placeholder="Name"
                                                            />
                                                        </div>
                                                        <div className="grid grid-cols-2 gap-2">
                                                            <div>
                                                                <label className="block text-[10px] font-black uppercase mb-1 text-muted-foreground tracking-widest">Bundesland</label>
                                                                <input
                                                                    className="w-full p-2 bg-background border border-input rounded-lg text-sm focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                                                    value={item.state || ""}
                                                                    onChange={(e) => updateItem(sIdx, iIdx, 'state', e.target.value)}
                                                                    placeholder="z.B. Bayern"
                                                                />
                                                            </div>
                                                            <div>
                                                                <label className="block text-[10px] font-black uppercase mb-1 text-muted-foreground tracking-widest">URL</label>
                                                                <input
                                                                    className="w-full p-2 bg-background border border-input rounded-lg text-xs font-mono focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                                                    value={item.url}
                                                                    onChange={(e) => updateItem(sIdx, iIdx, 'url', e.target.value)}
                                                                    placeholder="https://..."
                                                                />
                                                            </div>
                                                        </div>
                                                        <div>
                                                            <label className="block text-[10px] font-black uppercase mb-1 text-muted-foreground tracking-widest">Anschrift</label>
                                                            <input
                                                                className="w-full p-2 bg-background border border-input rounded-lg text-sm focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                                                value={item.address || ""}
                                                                onChange={(e) => updateItem(sIdx, iIdx, 'address', e.target.value)}
                                                                placeholder="Straße, PLZ Stadt"
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-[10px] font-black uppercase mb-1 text-muted-foreground tracking-widest">Öffnungszeiten</label>
                                                            <input
                                                                className="w-full p-2 bg-background border border-input rounded-lg text-sm focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                                                value={item.hours || ""}
                                                                onChange={(e) => updateItem(sIdx, iIdx, 'hours', e.target.value)}
                                                                placeholder="Mo-Fr 10-18 Uhr"
                                                            />
                                                        </div>
                                                    </div>

                                                    {/* Right Column - Image & Description */}
                                                    <div className="space-y-3">
                                                        <div>
                                                            <label className="block text-[10px] font-black uppercase mb-2 text-muted-foreground tracking-widest">Bild</label>
                                                            <div className="flex items-start gap-3">
                                                                {item.image && (
                                                                    <img
                                                                        src={item.image}
                                                                        className="h-20 w-20 object-cover rounded-lg border-2 border-border"
                                                                        alt="preview"
                                                                    />
                                                                )}
                                                                <div className="flex-1">
                                                                    <input
                                                                        type="file"
                                                                        accept="image/*"
                                                                        onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0], section.id, item.id)}
                                                                        className="text-xs file:mr-2 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-primary file:text-primary-foreground hover:file:opacity-90"
                                                                        disabled={uploading === item.id}
                                                                    />
                                                                    {uploading === item.id && (
                                                                        <span className="text-xs ml-2 animate-pulse text-primary font-bold">Uploading...</span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div>
                                                            <label className="block text-[10px] font-black uppercase mb-1 text-muted-foreground tracking-widest">Beschreibung</label>
                                                            <textarea
                                                                className="w-full p-2 bg-background border border-input rounded-lg text-sm resize-none focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                                                value={item.description}
                                                                onChange={(e) => updateItem(sIdx, iIdx, 'description', e.target.value)}
                                                                placeholder="Kurze Beschreibung..."
                                                                rows={4}
                                                            />
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Item Actions */}
                                                <div className="flex justify-end gap-2 mt-4 pt-4 border-t border-border">
                                                    <button
                                                        onClick={() => toggleItemHidden(sIdx, iIdx)}
                                                        className={cn(
                                                            "mr-auto px-3 py-1.5 text-xs font-bold rounded-lg border-2 transition-colors flex items-center gap-1",
                                                            item.hidden ? "border-border text-muted-foreground" : "border-primary text-primary"
                                                        )}
                                                        title="Auf der Website anzeigen oder ausblenden"
                                                    >
                                                        {item.hidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                                                        {item.hidden ? "Ausgeblendet" : "Wird angezeigt"}
                                                    </button>
                                                    <button
                                                        onClick={() => deleteItem(sIdx, iIdx)}
                                                        className="px-3 py-1.5 text-xs font-bold text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                                                    >
                                                        <Trash2 className="inline h-3 w-3 mr-1" />
                                                        Delete
                                                    </button>
                                                    <button
                                                        onClick={() => authenticatedSave(data)}
                                                        className="px-4 py-1.5 text-xs font-bold bg-primary text-primary-foreground rounded-lg hover:opacity-90 transition-opacity"
                                                    >
                                                        <Save className="inline h-3 w-3 mr-1" />
                                                        Save Item
                                                    </button>
                                                </div>
                                            </div>
                                        ))}

                                        {/* Add Item Button */}
                                        <button
                                            onClick={() => addItem(sIdx)}
                                            className="w-full py-3 border-2 border-dashed border-muted-foreground/30 rounded-xl text-muted-foreground hover:bg-muted/20 hover:border-primary/50 hover:text-primary font-bold uppercase text-xs transition-all flex items-center justify-center gap-2"
                                        >
                                            <Plus className="h-4 w-4" />
                                            Add Item to {section.title}
                                        </button>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                );
            })}

            {/* Add Section Button */}
            <button
                onClick={addSection}
                className="w-full py-4 bg-foreground text-background font-black uppercase italic rounded-2xl hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
            >
                <PlusCircle className="h-5 w-5" />
                Add New Section
            </button>

            {/* Sticky Save Bar */}
            <div className="sticky bottom-6 z-50">
                <button
                    onClick={() => authenticatedSave(data)}
                    className="w-full py-4 bg-primary text-primary-foreground font-black uppercase italic rounded-2xl flex items-center justify-center gap-2 hover:scale-[1.02] transition-all shadow-2xl shadow-primary/20 border-2 border-primary/20 backdrop-blur-sm"
                >
                    <Save className="h-5 w-5" />
                    {t("buttons.save")} Community Changes
                </button>
            </div>
        </div>
    );
}

function ManageAbout({ keyStr }: { keyStr: string }) {
    const { t } = useLanguage();
    const [aboutData, setAboutData] = useState<any>({ de: {}, en: {} });
    const [loading, setLoading] = useState(false);
    const [activeLanguage, setActiveLanguage] = useState<'de' | 'en'>('de');

    useEffect(() => {
        fetchAboutData();
    }, []);

    const fetchAboutData = async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/about');
            const data = await res.json();
            setAboutData(data);
        } catch (e) {
            console.error(e);
            alert("Failed to load about content.");
        } finally {
            setLoading(false);
        }
    };

    const saveAboutData = async () => {
        try {
            const res = await fetch('/api/about', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ about: aboutData, key: keyStr })
            });
            if (res.ok) {
                alert("About page updated!");
            } else {
                alert("Failed to save. Check your secret key.");
            }
        } catch (e) {
            console.error(e);
            alert("Error saving data.");
        }
    };

    const updateField = (lang: 'de' | 'en', field: string, value: string) => {
        setAboutData({
            ...aboutData,
            [lang]: {
                ...aboutData[lang],
                [field]: value
            }
        });
    };

    if (loading) return <div className="text-center py-8">Loading...</div>;

    const currentLang = aboutData[activeLanguage] || {};
    const fields = ['title', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7'];

    return (
        <div className="space-y-8">
            {/* Language Switcher */}
            <div className="flex gap-2 p-1 bg-muted/30 border border-border rounded-2xl w-fit">
                <button
                    onClick={() => setActiveLanguage('de')}
                    className={cn(
                        "px-6 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all",
                        activeLanguage === 'de' ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20" : "text-muted-foreground hover:bg-muted"
                    )}
                >
                    🇩🇪 Deutsch
                </button>
                <button
                    onClick={() => setActiveLanguage('en')}
                    className={cn(
                        "px-6 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all",
                        activeLanguage === 'en' ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20" : "text-muted-foreground hover:bg-muted"
                    )}
                >
                    🇬🇧 English
                </button>
            </div>

            {/* Content Editor */}
            <div className="space-y-6">
                {fields.map((field) => (
                    <div key={field} className="bg-card border-2 border-border rounded-2xl p-6">
                        <label className="block text-xs font-black uppercase mb-3 text-muted-foreground tracking-widest">
                            {field === 'title' ? 'Title' : field.toUpperCase()}
                        </label>
                        <textarea
                            value={currentLang[field] || ''}
                            onChange={(e) => updateField(activeLanguage, field, e.target.value)}
                            className="w-full p-4 bg-muted/20 border border-input rounded-xl text-sm resize-none focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                            rows={field === 'title' ? 1 : field === 'p3' ? 2 : 4}
                            placeholder={`Enter ${field}...`}
                        />
                    </div>
                ))}
            </div>

            {/* Sticky Save Bar */}
            <div className="sticky bottom-6 z-50">
                <button
                    onClick={saveAboutData}
                    className="w-full py-4 bg-primary text-primary-foreground font-black uppercase italic rounded-2xl flex items-center justify-center gap-2 hover:scale-[1.02] transition-all shadow-2xl shadow-primary/20 border-2 border-primary/20 backdrop-blur-sm"
                >
                    <Save className="h-5 w-5" />
                    {t("buttons.save")} About Page ({activeLanguage.toUpperCase()})
                </button>
            </div>
        </div>
    );
}

function ManageEvents({ keyStr }: { keyStr: string }) {
    const { t } = useLanguage();
    const [events, setEvents] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [currentMonth, setCurrentMonth] = useState(new Date());
    const [editingEvent, setEditingEvent] = useState<any | null>(null);
    const [showEditModal, setShowEditModal] = useState(false);

    // Event-Scanner
    const [scanLoading, setScanLoading] = useState(false);
    const [scanInternational, setScanInternational] = useState(false);
    const [scanStatus, setScanStatus] = useState("");
    const [suggestions, setSuggestions] = useState<any[]>([]);

    const fetchEvents = async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/events');
            const data = await res.json();
            setEvents(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchEvents();
    }, []);

    const saveEvents = async (newEvents: any[], silent = false) => {
        try {
            const res = await fetch('/api/events', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ events: newEvents, key: keyStr })
            });
            if (res.ok) {
                if (!silent) alert("Events saved successfully!");
                setEvents(newEvents);
            } else {
                alert("Failed to save events.");
            }
        } catch (e) {
            console.error(e);
            alert("Error saving events.");
        }
    };

    // Sucht europaweit nach Skate-Events (The Boardr, Skateboard Germany, Blue Tomato,
    // Kalender-Seiten, Websuche) – Ergebnisse sind nur Vorschläge.
    const scanForEvents = async () => {
        setScanLoading(true);
        setScanStatus(scanInternational ? "Durchsuche Kalender & Web nach Skate-Events in Europa und große Contests weltweit… (ca. 10–60 Sek.)" : "Durchsuche Kalender & Web nach Skate-Events in Europa… (ca. 10–60 Sek.)");
        try {
            const res = await fetch(`/api/events/scan?key=${keyStr}${scanInternational ? '&international=1' : ''}`, { cache: 'no-store' });
            if (!res.ok) {
                setScanStatus(res.status === 404
                    ? "Scan-API nicht gefunden – Server mit 'Stop Admin' + 'Start Admin' neu starten."
                    : `Scan fehlgeschlagen (HTTP ${res.status}).`);
                return;
            }
            const data = await res.json();
            const found = Array.isArray(data.events) ? data.events : [];
            setSuggestions(found);
            const perSource = Object.entries(data.stats || {}).map(([k, v]) => `${k}: ${v}`).join(' · ');
            setScanStatus(found.length > 0
                ? `${found.length} neue Events gefunden${perSource ? ` (${perSource})` : ''}.`
                : "Keine neuen Events gefunden – alles schon im Kalender oder gerade Nebensaison.");
        } catch (e) {
            console.error(e);
            setScanStatus("Fehler beim Event-Scan. Siehe server.log.");
        } finally {
            setScanLoading(false);
        }
    };

    const toCalendarEvent = (s: any) => ({
        id: `event_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        title: s.title,
        date: s.date,
        startDateUtc: s.startDateUtc,
        location: s.location || 'TBA',
        link: s.link || '',
        description: s.description || '',
        flyerUrl: s.flyerUrl || ''
    });

    const acceptSuggestion = async (s: any) => {
        await saveEvents([toCalendarEvent(s), ...events], true);
        setSuggestions(prev => prev.filter(x => x.id !== s.id));
    };

    const acceptAllSuggestions = async () => {
        if (!confirm(`Alle ${suggestions.length} Events in den Kalender übernehmen?`)) return;
        await saveEvents([...suggestions.map(toCalendarEvent), ...events], true);
        setSuggestions([]);
        setScanStatus("Alle Vorschläge übernommen.");
    };

    const editSuggestion = (s: any) => {
        setSuggestions(prev => prev.filter(x => x.id !== s.id));
        setEditingEvent(toCalendarEvent(s));
        setShowEditModal(true);
    };

    const toLocalDateKey = (date: Date) => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };

    const normalizeDateKey = (value: string | undefined) => {
        if (!value) return '';
        const isoMatch = value.match(/^\d{4}-\d{2}-\d{2}$/);
        if (isoMatch) return value;

        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return '';
        return toLocalDateKey(date);
    };

    const formatDisplayDate = (value: string | undefined) => {
        if (!value) return 'Coming Soon';
        const normalized = normalizeDateKey(value);
        if (!normalized) return 'Coming Soon';
        const [year, month, day] = normalized.split('-').map(Number);
        return new Date(year, month - 1, day).toLocaleDateString('de-DE', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    };

    const addEvent = () => {
        const todayKey = toLocalDateKey(new Date());
        const newEvent = {
            id: `event_${Date.now()}`,
            title: "New Event",
            date: formatDisplayDate(todayKey),
            startDateUtc: todayKey,
            location: "TBA",
            link: "",
            description: "",
            flyerUrl: ""
        };
        setEditingEvent(newEvent);
        setShowEditModal(true);
    };

    const addEventForDate = (date: Date) => {
        const dateKey = toLocalDateKey(date);
        const newEvent = {
            id: `event_${Date.now()}`,
            title: "New Event",
            date: formatDisplayDate(dateKey),
            startDateUtc: dateKey,
            location: "TBA",
            link: "",
            description: "",
            flyerUrl: ""
        };
        setEditingEvent(newEvent);
        setShowEditModal(true);
    };

    const updateEvent = (field: string, value: string) => {
        if (editingEvent) {
            const nextEvent = { ...editingEvent, [field]: value };
            if (field === 'startDateUtc' && value) {
                nextEvent.date = formatDisplayDate(value);
            }
            setEditingEvent(nextEvent);
        }
    };

    const saveEditedEvent = () => {
        if (!editingEvent) return;

        const normalizedDate = normalizeDateKey(editingEvent.startDateUtc || editingEvent.date);
        const finalEvent = {
            ...editingEvent,
            startDateUtc: normalizedDate || '',
            date: normalizedDate ? formatDisplayDate(normalizedDate) : (editingEvent.date || 'Coming Soon')
        };

        const existingIndex = events.findIndex(e => e.id === finalEvent.id);
        let newEvents;

        if (existingIndex >= 0) {
            newEvents = [...events];
            newEvents[existingIndex] = finalEvent;
        } else {
            newEvents = [finalEvent, ...events];
        }

        saveEvents(newEvents);
        setShowEditModal(false);
        setEditingEvent(null);
    };

    const deleteEvent = (eventId: string) => {
        if (!confirm("Delete this event?")) return;
        const newEvents = events.filter(e => e.id !== eventId);
        saveEvents(newEvents);
        setShowEditModal(false);
        setEditingEvent(null);
    };

    const openEditModal = (event: any) => {
        setEditingEvent({ ...event });
        setShowEditModal(true);
    };

    // Calendar logic
    const getDaysInMonth = (date: Date) => {
        const year = date.getFullYear();
        const month = date.getMonth();
        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);
        const daysInMonth = lastDay.getDate();
        const startingDayOfWeek = firstDay.getDay();

        const days: (Date | null)[] = [];

        for (let i = 0; i < startingDayOfWeek; i++) {
            days.push(null);
        }

        for (let day = 1; day <= daysInMonth; day++) {
            days.push(new Date(year, month, day));
        }

        return days;
    };

    const getEventsForDate = (date: Date | null) => {
        if (!date) return [];
        const dateStr = toLocalDateKey(date);
        return events.filter(event => normalizeDateKey(event.startDateUtc || event.date) === dateStr);
    };

    const monthNames = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
    const dayNames = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

    const prevMonth = () => {
        setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1));
    };

    const nextMonth = () => {
        setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1));
    };

    const goToToday = () => {
        setCurrentMonth(new Date());
    };

    const days = getDaysInMonth(currentMonth);

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-2xl font-black uppercase italic tracking-tighter">Event Kalender</h2>
                <button
                    onClick={addEvent}
                    className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground font-bold rounded-lg hover:opacity-90 transition-all shadow-lg shadow-primary/20"
                >
                    <Plus className="h-4 w-4" /> Neues Event
                </button>
            </div>

            {/* Event-Scanner */}
            <div className="bg-card border-2 border-border rounded-2xl p-5 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="bg-primary/10 p-2 rounded-xl">
                            <Globe className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                            <h3 className="font-black uppercase italic tracking-tight">Event-Scanner · Europa</h3>
                            <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest">
                                {scanStatus || "The Boardr · Skateboard Germany · Blue Tomato · Kalender-Seiten · Websuche"}
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-2 flex-wrap">
                        <label className="flex items-center gap-2 text-xs font-bold text-muted-foreground cursor-pointer select-none" title="Zusätzlich große Contests außerhalb Europas (The Boardr, Skateboard Germany), z. B. World Skate Tour oder Olympia-Qualis">
                            <input type="checkbox" checked={scanInternational} onChange={e => setScanInternational(e.target.checked)} className="h-4 w-4 accent-primary" />
                            Auch international
                        </label>
                        <button
                            onClick={scanForEvents}
                            disabled={scanLoading}
                            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground font-bold rounded-lg hover:opacity-90 transition-all shadow-lg shadow-primary/20 disabled:opacity-50"
                        >
                            {scanLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                            Events scannen
                        </button>
                        {suggestions.length > 1 && (
                            <button
                                onClick={acceptAllSuggestions}
                                className="flex items-center gap-2 px-4 py-2 bg-muted font-bold rounded-lg hover:bg-muted/70 transition-all"
                            >
                                <CheckCircle className="h-4 w-4" /> Alle übernehmen
                            </button>
                        )}
                    </div>
                </div>

                {suggestions.length > 0 && (
                    <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                        {suggestions.map((s) => (
                            <div key={s.id} className="flex flex-col md:flex-row md:items-center gap-3 p-3 bg-muted/20 border border-border rounded-xl hover:border-primary/30 transition-colors">
                                {s.flyerUrl ? (
                                    <img src={s.flyerUrl} alt="" className="h-14 w-14 object-cover rounded-lg border border-border flex-shrink-0" />
                                ) : (
                                    <div className="h-14 w-14 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                                        <Calendar className="h-5 w-5 text-muted-foreground" />
                                    </div>
                                )}
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <span className="font-bold truncate">{s.title}</span>
                                        <span className={cn(
                                            "text-[9px] font-black uppercase px-1.5 py-0.5 rounded",
                                            s.confidence === 'hoch' ? "bg-green-500/15 text-green-600" :
                                                s.confidence === 'mittel' ? "bg-yellow-500/15 text-yellow-600" : "bg-orange-500/15 text-orange-600"
                                        )} title="Wie sicher Datum/Ort erkannt wurden">
                                            {s.confidence === 'niedrig' ? 'bitte prüfen' : s.confidence}
                                        </span>
                                    </div>
                                    <div className="text-xs text-muted-foreground flex items-center gap-3 flex-wrap mt-0.5">
                                        <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{s.date}</span>
                                        {s.location && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{s.location}</span>}
                                        <span className="opacity-70">{s.source}</span>
                                        {s.link && <a href={s.link} target="_blank" rel="noopener noreferrer" className="underline hover:text-primary">Quelle öffnen</a>}
                                    </div>
                                </div>
                                <div className="flex gap-1 flex-shrink-0">
                                    <button onClick={() => acceptSuggestion(s)} title="In Kalender übernehmen" className="flex items-center gap-1 px-3 py-1.5 bg-primary text-primary-foreground text-xs font-bold rounded-lg hover:opacity-90">
                                        <Plus className="h-3 w-3" /> Übernehmen
                                    </button>
                                    <button onClick={() => editSuggestion(s)} title="Vor dem Übernehmen bearbeiten" className="p-1.5 bg-muted rounded-lg hover:bg-muted/70">
                                        <Edit className="h-4 w-4" />
                                    </button>
                                    <button onClick={() => setSuggestions(prev => prev.filter(x => x.id !== s.id))} title="Ignorieren" className="p-1.5 bg-muted rounded-lg hover:bg-destructive/10 hover:text-destructive">
                                        <X className="h-4 w-4" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {loading && <div className="text-sm">Loading events...</div>}

            {/* Calendar Navigation */}
            <div className="flex items-center justify-between bg-card border-2 border-border rounded-2xl p-4">
                <button
                    onClick={prevMonth}
                    className="p-2 hover:bg-muted rounded-lg transition-colors"
                >
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                </button>

                <div className="flex items-center gap-4">
                    <h3 className="text-xl font-black uppercase italic">
                        {monthNames[currentMonth.getMonth()]} {currentMonth.getFullYear()}
                    </h3>
                    <button
                        onClick={goToToday}
                        className="px-3 py-1 text-xs font-bold uppercase bg-muted hover:bg-muted/70 rounded transition-colors"
                    >
                        Heute
                    </button>
                </div>

                <button
                    onClick={nextMonth}
                    className="p-2 hover:bg-muted rounded-lg transition-colors"
                >
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                </button>
            </div>

            {/* Calendar Grid */}
            <div className="bg-card border-2 border-border rounded-2xl p-4">
                <div className="grid grid-cols-7 gap-2 mb-2">
                    {dayNames.map(day => (
                        <div key={day} className="text-center text-xs font-black uppercase text-muted-foreground py-2">
                            {day}
                        </div>
                    ))}
                </div>

                <div className="grid grid-cols-7 gap-2">
                    {days.map((day, index) => {
                        const dayEvents = getEventsForDate(day);
                        const isToday = day && day.toDateString() === new Date().toDateString();

                        return (
                            <div
                                key={index}
                                onClick={() => day && dayEvents.length === 0 && addEventForDate(day)}
                                className={cn(
                                    "min-h-[100px] p-2 rounded-lg border-2 transition-all",
                                    day ? "bg-background border-border hover:border-primary/50" : "bg-muted/20 border-transparent",
                                    isToday && "ring-2 ring-primary",
                                    day && dayEvents.length === 0 && "cursor-pointer hover:bg-primary/5"
                                )}
                            >
                                {day && (
                                    <>
                                        <div className={cn(
                                            "text-sm font-bold mb-1",
                                            isToday && "text-primary"
                                        )}>
                                            {day.getDate()}
                                        </div>
                                        <div className="space-y-1">
                                            {dayEvents.map(event => (
                                                <button
                                                    key={event.id}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        openEditModal(event);
                                                    }}
                                                    className="w-full text-left px-2 py-1 bg-primary/10 hover:bg-primary/20 border border-primary/30 rounded text-[10px] font-bold uppercase truncate transition-colors"
                                                    title={event.title}
                                                >
                                                    {event.title}
                                                </button>
                                            ))}
                                            {dayEvents.length === 0 && (
                                                <div className="text-[10px] text-muted-foreground/50 italic text-center py-2">
                                                    Klicken zum Erstellen
                                                </div>
                                            )}
                                        </div>
                                    </>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Edit Modal */}
            {showEditModal && editingEvent && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-background border-2 border-border rounded-2xl p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-xl font-black uppercase italic">Event bearbeiten</h3>
                            <button
                                onClick={() => {
                                    setShowEditModal(false);
                                    setEditingEvent(null);
                                }}
                                className="p-2 hover:bg-muted rounded-lg transition-colors"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-[10px] font-black uppercase mb-1 text-muted-foreground tracking-widest">Title</label>
                                <input
                                    type="text"
                                    value={editingEvent.title}
                                    onChange={(e) => updateEvent('title', e.target.value)}
                                    className="w-full p-2 bg-muted/20 border border-input rounded-lg font-bold"
                                />
                            </div>

                            <div>
                                <label className="block text-[10px] font-black uppercase mb-1 text-muted-foreground tracking-widest">Event Date</label>
                                <input
                                    type="date"
                                    value={editingEvent.startDateUtc || ''}
                                    onChange={(e) => updateEvent('startDateUtc', e.target.value)}
                                    className="w-full p-2 bg-muted/20 border border-input rounded-lg text-sm"
                                />
                                <div className="mt-2 text-xs text-muted-foreground">
                                    Anzeige: {editingEvent.startDateUtc ? formatDisplayDate(editingEvent.startDateUtc) : 'Noch kein Datum'}
                                </div>
                            </div>

                            <div>
                                <label className="block text-[10px] font-black uppercase mb-1 text-muted-foreground tracking-widest">Location</label>
                                <input
                                    type="text"
                                    value={editingEvent.location}
                                    onChange={(e) => updateEvent('location', e.target.value)}
                                    className="w-full p-2 bg-muted/20 border border-input rounded-lg text-sm"
                                />
                            </div>

                            <div>
                                <label className="block text-[10px] font-black uppercase mb-1 text-muted-foreground tracking-widest">Link (Optional)</label>
                                <input
                                    type="text"
                                    value={editingEvent.link || ''}
                                    onChange={(e) => updateEvent('link', e.target.value)}
                                    className="w-full p-2 bg-muted/20 border border-input rounded-lg text-xs font-mono"
                                    placeholder="https://..."
                                />
                            </div>

                            <div>
                                <label className="block text-[10px] font-black uppercase mb-2 text-muted-foreground tracking-widest">Flyer Image</label>

                                {/* File Upload */}
                                <div className="mb-3">
                                    <input
                                        type="file"
                                        accept=".jpg,.jpeg,.png"
                                        onChange={(e) => {
                                            const file = e.target.files?.[0];
                                            if (file) {
                                                const reader = new FileReader();
                                                reader.onloadend = () => {
                                                    updateEvent('flyerUrl', reader.result as string);
                                                };
                                                reader.readAsDataURL(file);
                                            }
                                        }}
                                        className="hidden"
                                        id="flyer-upload"
                                    />
                                    <label
                                        htmlFor="flyer-upload"
                                        className="flex items-center justify-center gap-2 px-4 py-2 bg-muted hover:bg-muted/70 border border-input rounded-lg cursor-pointer transition-colors text-sm font-bold"
                                    >
                                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                        </svg>
                                        Bild hochladen (JPEG/PNG)
                                    </label>
                                </div>

                                {/* OR Divider */}
                                <div className="flex items-center gap-3 my-3">
                                    <div className="flex-1 border-t border-border"></div>
                                    <span className="text-xs text-muted-foreground font-bold">ODER</span>
                                    <div className="flex-1 border-t border-border"></div>
                                </div>

                                {/* URL Input */}
                                <input
                                    type="text"
                                    value={editingEvent.flyerUrl || ''}
                                    onChange={(e) => updateEvent('flyerUrl', e.target.value)}
                                    className="w-full p-2 bg-muted/20 border border-input rounded-lg text-xs font-mono"
                                    placeholder="https://... (Image URL)"
                                />

                                {/* Image Preview */}
                                {editingEvent.flyerUrl && (
                                    <div className="mt-3">
                                        <div className="text-[10px] font-black uppercase mb-1 text-muted-foreground tracking-widest">Vorschau</div>
                                        <img
                                            src={editingEvent.flyerUrl}
                                            alt="Flyer preview"
                                            className="w-full max-h-48 object-contain bg-muted/20 rounded-lg border border-border"
                                            onError={(e) => {
                                                (e.target as HTMLImageElement).style.display = 'none';
                                            }}
                                        />
                                    </div>
                                )}
                            </div>

                            <div>
                                <label className="block text-[10px] font-black uppercase mb-1 text-muted-foreground tracking-widest">Description</label>
                                <textarea
                                    value={editingEvent.description || ''}
                                    onChange={(e) => updateEvent('description', e.target.value)}
                                    className="w-full p-3 bg-muted/20 border border-input rounded-lg text-sm resize-none"
                                    rows={4}
                                    placeholder="Event details..."
                                />
                            </div>
                        </div>

                        <div className="flex gap-3 mt-6">
                            <button
                                onClick={saveEditedEvent}
                                className="flex-1 py-3 bg-primary text-primary-foreground font-black uppercase italic rounded-xl hover:opacity-90 transition-all shadow-lg shadow-primary/20"
                            >
                                <Save className="inline h-4 w-4 mr-2" />
                                Speichern
                            </button>
                            <button
                                onClick={() => deleteEvent(editingEvent.id)}
                                className="px-6 py-3 bg-destructive text-destructive-foreground font-black uppercase italic rounded-xl hover:opacity-90 transition-all"
                            >
                                <Trash2 className="inline h-4 w-4 mr-2" />
                                Löschen
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {events.length === 0 && !loading && (
                <div className="text-center py-12 bg-muted/5 border-2 border-dashed border-border rounded-2xl">
                    <Calendar className="h-12 w-12 mx-auto mb-2 text-muted-foreground/20" />
                    <p className="text-muted-foreground text-sm italic">Keine Events gefunden. Klicke auf "Neues Event" um zu starten.</p>
                </div>
            )}
        </div>
    );
}

function ManagePosts({ keyStr }: { keyStr: string }) {
    const [posts, setPosts] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState("");
    const [filterType, setFilterType] = useState("all");
    const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');

    // Editing state
    const [editingPost, setEditingPost] = useState<any | null>(null);
    const [showEditModal, setShowEditModal] = useState(false);

    const fetchPosts = async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/posts');
            const data = await res.json();
            setPosts(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    // Load on mount
    useState(() => {
        fetchPosts();
    });

    const deletePost = async (title: string) => {
        if (!confirm("Are you sure you want to delete this post? This cannot be undone.")) return;

        try {
            const res = await fetch('/api/posts', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ title, key: keyStr })
            });
            if (res.ok) {
                alert("Post deleted.");
                fetchPosts(); // Refresh list
            } else {
                alert("Failed to delete.");
            }
        } catch (e) {
            console.error(e);
            alert("Error deleting post.");
        }
    };

    const repostPost = async (post: any) => {
        if (!confirm(`„${post.title}“ wieder posten?\n\nDer Beitrag bekommt das heutige Datum und steht wieder ganz oben. Live geht er mit „Publish to Git“.`)) return;
        try {
            const res = await fetch('/api/posts/repost', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: post.id, key: keyStr })
            });
            if (res.ok) {
                alert("Beitrag steht wieder oben. Zum Veröffentlichen „Publish to Git“ klicken.");
                fetchPosts();
            } else {
                alert("Wieder posten hat nicht geklappt.");
            }
        } catch (e) {
            console.error(e);
            alert("Fehler beim Wieder-Posten.");
        }
    };

    const handleEditPost = (post: any) => {
        // Ensure post has the new media structure for editing convenience
        const postToEdit = {
            ...post,
            media: post.media || {
                images: post.type === 'image' ? [post.content] : [],
                videoUrl: post.type === 'video' ? post.content : '',
                externalLink: post.type === 'link' ? post.content : ''
            }
        };
        setEditingPost(postToEdit);
        setShowEditModal(true);
    };

    const updateEditingPost = (field: string, value: any) => {
        if (editingPost) {
            setEditingPost({ ...editingPost, [field]: value });
        }
    };

    const saveEditedPost = async () => {
        if (!editingPost) return;

        try {
            const res = await fetch('/api/posts/update', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ post: editingPost, key: keyStr })
            });

            if (res.ok) {
                alert("Post updated!");
                setShowEditModal(false);
                setEditingPost(null);
                fetchPosts();
            } else {
                alert("Update failed.");
            }
        } catch (e) {
            console.error(e);
            alert("Error updating post.");
        }
    };

    const filteredPosts = posts
        .filter(post => {
            const matchesSearch = post.title.toLowerCase().includes(search.toLowerCase()) ||
                (post.description && post.description.toLowerCase().includes(search.toLowerCase()));
            const matchesType = filterType === 'all' || post.type === filterType;
            return matchesSearch && matchesType;
        })
        .sort((a, b) => {
            const dateA = new Date(a.date).getTime();
            const dateB = new Date(b.date).getTime();
            return sortOrder === 'newest' ? dateB - dateA : dateA - dateB;
        });

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row gap-4 justify-between items-end bg-card p-4 rounded-xl border border-border">
                <div className="flex-1 w-full space-y-2">
                    <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider">Search Posts</label>
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Find post..."
                            className="w-full pl-9 p-2 bg-muted/50 border border-input rounded-lg text-sm"
                        />
                    </div>
                </div>
                <div className="flex gap-2 w-full md:w-auto">
                    <div className="space-y-2 flex-1">
                        <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider">Type</label>
                        <select
                            value={filterType}
                            onChange={(e) => setFilterType(e.target.value)}
                            className="w-full p-2 bg-muted/50 border border-input rounded-lg text-sm"
                        >
                            <option value="all">All Types</option>
                            <option value="video">Video</option>
                            <option value="image">Image</option>
                            <option value="text">Text</option>
                        </select>
                    </div>
                    <div className="space-y-2 flex-1">
                        <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider">Sort</label>
                        <select
                            value={sortOrder}
                            onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
                            className="w-full p-2 bg-muted/50 border border-input rounded-lg text-sm"
                        >
                            <option value="newest">Newest First</option>
                            <option value="oldest">Oldest First</option>
                        </select>
                    </div>
                </div>
                <button
                    onClick={fetchPosts}
                    title="Refresh"
                    className="p-2.5 bg-secondary text-secondary-foreground rounded-lg hover:opacity-80 transition-colors"
                >
                    <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
                </button>
            </div>

            <div className="grid gap-2">
                <div className="flex justify-between items-center text-xs font-bold uppercase text-muted-foreground px-4 mb-2">
                    <div>{filteredPosts.length} Posts Found</div>
                    <div>Archive</div>
                </div>

                {filteredPosts.map((post, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 bg-card border border-border rounded-xl hover:border-primary/30 transition-colors group">
                        <div className="flex items-center gap-4 overflow-hidden">
                            {(post.media?.images?.[0] || post.type === 'image' || (post.type === 'video' && post.content?.includes('youtube'))) ? (
                                <img
                                    src={post.media?.images?.[0] || (post.type === 'video' ? `https://img.youtube.com/vi/${post.content.split('v=')[1]?.split('&')[0]}/default.jpg` : post.content)}
                                    className="w-12 h-12 object-cover rounded-lg bg-muted border border-border"
                                    alt="thumbnail"
                                    onError={(e) => (e.currentTarget.style.display = 'none')}
                                />
                            ) : (
                                <div className="w-12 h-12 bg-muted rounded-lg flex items-center justify-center text-xs font-bold text-muted-foreground border border-border">
                                    TXT
                                </div>
                            )}
                            <div className="min-w-0">
                                <h3 className="font-bold truncate pr-4 text-sm group-hover:text-primary transition-colors">{post.title}</h3>
                                <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                                    <span className="uppercase font-bold bg-muted px-1.5 py-0.5 rounded">{post.type}</span>
                                    <span>{post.date}</span>
                                    {post.originalDate && post.originalDate !== post.date && <span className="text-green-500">• wieder gepostet (zuerst {post.originalDate})</span>}
                                    {post.source && <span className="truncate max-w-[100px]">• {post.source}</span>}
                                </div>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                                onClick={() => repostPost(post)}
                                className="p-2 text-green-500 hover:bg-green-500/10 rounded-lg transition-colors"
                                title="Wieder posten (Datum auf heute, nach oben)"
                            >
                                <Repeat className="h-4 w-4" />
                            </button>
                            <button
                                onClick={() => handleEditPost(post)}
                                className="p-2 text-primary hover:bg-primary/10 rounded-lg transition-colors"
                                title="Edit Post"
                            >
                                <Edit className="h-4 w-4" />
                            </button>
                            <button
                                onClick={() => deletePost(post.title)}
                                className="p-2 text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                                title="Delete Post"
                            >
                                <Trash2 className="h-4 w-4" />
                            </button>
                        </div>
                    </div>
                ))}

                {!loading && filteredPosts.length === 0 && (
                    <div className="text-center py-12">
                        <p className="text-muted-foreground text-sm italic">No posts match your filters.</p>
                    </div>
                )}
            </div>

            {/* Edit Post Modal */}
            {showEditModal && editingPost && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
                    <div className="bg-background border-2 border-border rounded-2xl p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-xl font-black uppercase italic">Post bearbeiten</h3>
                            <button
                                onClick={() => {
                                    setShowEditModal(false);
                                    setEditingPost(null);
                                }}
                                className="p-2 hover:bg-muted rounded-lg transition-colors"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-[10px] font-black uppercase mb-1 text-muted-foreground tracking-widest">Titel</label>
                                <input
                                    type="text"
                                    value={editingPost.title}
                                    onChange={(e) => updateEditingPost('title', e.target.value)}
                                    className="w-full p-2 bg-muted/20 border border-input rounded-lg font-bold"
                                />
                            </div>

                            <div>
                                <label className="block text-[10px] font-black uppercase mb-1 text-muted-foreground tracking-widest">Beschreibung</label>
                                <textarea
                                    value={editingPost.description || ''}
                                    onChange={(e) => updateEditingPost('description', e.target.value)}
                                    className="w-full p-2 bg-muted/20 border border-input rounded-lg text-sm h-20"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[10px] font-black uppercase mb-1 text-muted-foreground tracking-widest">Typ</label>
                                    <select
                                        value={editingPost.type}
                                        onChange={(e) => updateEditingPost('type', e.target.value)}
                                        className="w-full p-2 bg-muted/20 border border-input rounded-lg text-sm"
                                    >
                                        <option value="image">Image</option>
                                        <option value="video">Video</option>
                                        <option value="text">Text</option>
                                        <option value="link">Link</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase mb-1 text-muted-foreground tracking-widest">Datum</label>
                                    <input
                                        type="text"
                                        value={editingPost.date}
                                        onChange={(e) => updateEditingPost('date', e.target.value)}
                                        className="w-full p-2 bg-muted/20 border border-input rounded-lg text-sm"
                                    />
                                </div>
                            </div>

                            {/* Media Section */}
                            <div className="p-4 bg-muted/10 border border-border rounded-xl space-y-4">
                                <h4 className="text-xs font-black uppercase tracking-widest border-b border-border pb-2">Media Assets</h4>

                                <div>
                                    <label className="block text-[10px] font-black uppercase mb-1 text-muted-foreground tracking-widest">Bild URLs (kommagetrennt)</label>
                                    <input
                                        type="text"
                                        value={editingPost.media?.images?.join(', ') || ''}
                                        onChange={(e) => {
                                            const images = e.target.value.split(',').map(s => s.trim()).filter(s => s);
                                            updateEditingPost('media', { ...editingPost.media, images });
                                        }}
                                        className="w-full p-2 bg-muted/20 border border-input rounded-lg text-xs font-mono"
                                        placeholder="https://... , https://..."
                                    />
                                    {editingPost.media?.images?.length > 0 && (
                                        <div className="flex gap-2 mt-2 overflow-x-auto py-2">
                                            {editingPost.media.images.map((img: string, i: number) => (
                                                <img key={i} src={img} className="h-16 w-16 object-cover rounded border border-border flex-shrink-0" alt="preview" />
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-[10px] font-black uppercase mb-1 text-muted-foreground tracking-widest">Video URL (YouTube)</label>
                                    <input
                                        type="text"
                                        value={editingPost.media?.videoUrl || ''}
                                        onChange={(e) => updateEditingPost('media', { ...editingPost.media, videoUrl: e.target.value })}
                                        className="w-full p-2 bg-muted/20 border border-input rounded-lg text-xs font-mono"
                                        placeholder="https://youtube.com/watch?v=..."
                                    />
                                </div>

                                <div>
                                    <label className="block text-[10px] font-black uppercase mb-1 text-muted-foreground tracking-widest">Externer Link</label>
                                    <input
                                        type="text"
                                        value={editingPost.media?.externalLink || ''}
                                        onChange={(e) => updateEditingPost('media', { ...editingPost.media, externalLink: e.target.value })}
                                        className="w-full p-2 bg-muted/20 border border-input rounded-lg text-xs font-mono"
                                        placeholder="https://..."
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-[10px] font-black uppercase mb-1 text-muted-foreground tracking-widest">Tags (kommagetrennt)</label>
                                <input
                                    type="text"
                                    value={editingPost.tags?.join(', ') || ''}
                                    onChange={(e) => updateEditingPost('tags', e.target.value.split(',').map(s => s.trim()).filter(s => s))}
                                    className="w-full p-2 bg-muted/20 border border-input rounded-lg text-sm"
                                />
                            </div>
                        </div>

                        <div className="flex gap-3 mt-6">
                            <button
                                onClick={saveEditedPost}
                                className="flex-1 py-3 bg-primary text-primary-foreground font-black uppercase italic rounded-xl hover:opacity-90 transition-all shadow-lg shadow-primary/20"
                            >
                                <Save className="inline h-4 w-4 mr-2" />
                                Speichern
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}


// Lern-Center auf der Community-Seite ein-/ausblenden (gleiche Einstellung wie unter Vereine & Projekte)
function LearnVisibilityToggle({ keyStr }: { keyStr: string }) {
    const [community, setCommunity] = useState<any>(null);
    const [saving, setSaving] = useState(false);
    useEffect(() => {
        fetch('/api/community').then((r) => r.json()).then(setCommunity).catch(() => setCommunity(null));
    }, []);
    if (!community) return null;
    const on = community.visibility?.sec_learn !== false;
    const toggle = async () => {
        const newData = { ...community, visibility: { ...(community.visibility || {}), sec_learn: !on } };
        setSaving(true);
        const res = await fetch('/api/community', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${keyStr}` },
            body: JSON.stringify(newData),
        });
        setSaving(false);
        if (res.ok) setCommunity(newData); else alert("Speichern fehlgeschlagen.");
    };
    return (
        <div className="bg-card border-2 border-border rounded-2xl p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
            <div>
                <h3 className="text-xl font-black uppercase italic tracking-tight">Auf der Community-Seite</h3>
                <p className="text-xs text-muted-foreground mt-1">Zeigt oder versteckt den Kreis „Skaten lernen“. Live nach „Publish to Git“.</p>
            </div>
            <button
                type="button"
                onClick={toggle}
                disabled={saving}
                className={cn(
                    "flex items-center gap-2 px-4 py-2 rounded-full border-2 text-sm font-bold transition-all disabled:opacity-60",
                    on ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground line-through"
                )}
            >
                {on ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                Lern-Center {on ? "sichtbar" : "ausgeblendet"}
            </button>
        </div>
    );
}

function ManageLearn({ keyStr, settings, onSaveSettings }: { keyStr: string; settings?: any; onSaveSettings?: (newSettings: any) => void }) {
    const { t } = useLanguage();
    const [data, setData] = useState<any>({ basics: [], coaches: [], randomizer: { beginner: [], intermediate: [], pro: [] }, channels: [] });
    const [loading, setLoading] = useState(false);
    const [expandedSections, setExpandedSections] = useState<string[]>(["basics"]);
    const [showExistingBasics, setShowExistingBasics] = useState(false);
    const [showExistingCoaches, setShowExistingCoaches] = useState(false);
    const [showExistingChannels, setShowExistingChannels] = useState(false);

    const toggleSection = (id: string) => {
        setExpandedSections(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
    };

    const fetchData = async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/learn');
            const json = await res.json();
            setData(json);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    const authenticatedSave = (newData: any) => {
        fetch('/api/learn', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${keyStr}`
            },
            body: JSON.stringify(newData)
        }).then(res => {
            if (res.ok) {
                alert("Saved Learn Data!");
                setData(newData);
            } else {
                alert("Failed to save Learn Data.");
            }
        });
    };

    useState(() => { fetchData(); });

    const updateItem = (category: string, index: number, field: string, value: string) => {
        const newData = { ...data };
        newData[category][index][field] = value;
        setData(newData);
    };

    const addItem = (category: string, defaultObj: any) => {
        const newData = { ...data };
        newData[category].push({ ...defaultObj, id: `${category}_${Date.now()}` });
        setData(newData);
    };

    const deleteItem = (category: string, index: number) => {
        if (!confirm("Delete this?")) return;
        const newData = { ...data };
        newData[category].splice(index, 1);
        setData(newData);
    };

    const updateTrick = (level: string, index: number, value: string) => {
        const newData = { ...data };
        newData.randomizer[level][index] = value;
        setData(newData);
    };

    const addTrick = (level: string) => {
        const newData = { ...data };
        newData.randomizer[level].push("New Trick");
        setData(newData);
    };

    const deleteTrick = (level: string, index: number) => {
        const newData = { ...data };
        newData.randomizer[level].splice(index, 1);
        setData(newData);
    };

    if (loading) return <div className="p-8 text-center text-muted-foreground uppercase font-black italic">Lade Lern-Daten...</div>;

    return (
        <div className="space-y-6">
            <LearnVisibilityToggle keyStr={keyStr} />
            {/* Basics Section */}
            <CollapsibleSection
                title="Basics (Videos)"
                icon={Youtube}
                isOpen={expandedSections.includes("basics")}
                onToggle={() => toggleSection("basics")}
                badge={data.basics?.length}
            >
                <div className="space-y-6">
                    {/* Add Form First */}
                    <div className="bg-card p-6 rounded-2xl border-2 border-border bg-muted/5 shadow-sm space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest pl-1">Video Titel</label>
                                <input
                                    id="new-basic-title"
                                    className="w-full p-3 bg-muted/30 border border-input rounded-xl font-bold focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                    placeholder="z.B. Ollie Grundkurs"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest pl-1">YouTube URL</label>
                                <input
                                    id="new-basic-url"
                                    className="w-full p-3 bg-muted/30 border border-input rounded-xl text-xs font-mono focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                    placeholder="https://youtube.com/..."
                                />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest pl-1">Beschreibung</label>
                            <textarea
                                id="new-basic-desc"
                                className="w-full p-3 bg-muted/30 border border-input rounded-xl text-sm focus:ring-2 focus:ring-primary/20 outline-none transition-all h-20 resize-none"
                                placeholder="Kurze Info zum Video..."
                            />
                        </div>
                        <div className="flex justify-end pt-2 border-t border-border/50">
                            <button
                                onClick={() => {
                                    const title = (document.getElementById('new-basic-title') as HTMLInputElement).value;
                                    const videoUrl = (document.getElementById('new-basic-url') as HTMLInputElement).value;
                                    const description = (document.getElementById('new-basic-desc') as HTMLTextAreaElement).value;
                                    if (title && videoUrl) {
                                        addItem('basics', { title, videoUrl, description });
                                        (document.getElementById('new-basic-title') as HTMLInputElement).value = '';
                                        (document.getElementById('new-basic-url') as HTMLInputElement).value = '';
                                        (document.getElementById('new-basic-desc') as HTMLTextAreaElement).value = '';
                                    }
                                }}
                                className="px-8 py-3 bg-primary text-primary-foreground rounded-xl hover:scale-105 transition-all font-black uppercase italic text-xs tracking-widest shadow-lg shadow-primary/20"
                            >
                                Video hinzufügen
                            </button>
                        </div>
                    </div>

                    {/* Collapsible List of Existing Items */}
                    <div className="border border-border rounded-2xl overflow-hidden">
                        <div
                            onClick={() => setShowExistingBasics(!showExistingBasics)}
                            className="p-4 bg-muted/30 cursor-pointer hover:bg-muted/50 transition-colors flex items-center justify-between"
                        >
                            <div className="flex items-center gap-2">
                                <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Hinterlegte Videos</span>
                                <span className="px-2 py-0.5 bg-primary/10 text-primary text-[10px] font-black rounded-md">{data.basics?.length || 0}</span>
                            </div>
                            <div className={cn("transition-transform duration-200", showExistingBasics && "rotate-180")}>
                                <ChevronDown size={16} />
                            </div>
                        </div>
                        <AnimatePresence>
                            {showExistingBasics && (
                                <motion.div
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: "auto", opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    className="overflow-hidden bg-background/50 border-t border-border"
                                >
                                    <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {data.basics.map((b: any, idx: number) => (
                                            <div key={b.id} className="p-5 border border-border rounded-2xl bg-muted/10 relative group hover:border-primary/20 transition-all space-y-3">
                                                <button
                                                    onClick={() => deleteItem('basics', idx)}
                                                    className="absolute top-4 right-4 p-2 text-destructive opacity-0 group-hover:opacity-100 hover:bg-destructive/10 rounded-lg transition-all"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </button>
                                                <input
                                                    className="w-full p-2 bg-transparent border-b border-border font-bold focus:border-primary outline-none transition-all"
                                                    value={b.title}
                                                    onChange={e => updateItem('basics', idx, 'title', e.target.value)}
                                                />
                                                <input
                                                    className="w-full p-2 bg-transparent border-b border-border text-xs font-mono focus:border-primary outline-none transition-all"
                                                    value={b.videoUrl}
                                                    onChange={e => updateItem('basics', idx, 'videoUrl', e.target.value)}
                                                />
                                                <textarea
                                                    className="w-full p-2 bg-transparent border-b border-border text-sm focus:border-primary outline-none transition-all h-16 resize-none"
                                                    value={b.description}
                                                    onChange={e => updateItem('basics', idx, 'description', e.target.value)}
                                                />
                                            </div>
                                        ))}
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </div>
            </CollapsibleSection>

            {/* Coaches Section */}
            <CollapsibleSection
                title="Skateboard Coaches"
                icon={MapPin}
                isOpen={expandedSections.includes("coaches")}
                onToggle={() => toggleSection("coaches")}
                badge={data.coaches?.length}
            >
                <div className="space-y-6">
                    {/* Add Form First */}
                    <div className="bg-card p-6 rounded-2xl border-2 border-border bg-muted/5 shadow-sm space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-3">
                                <div>
                                    <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest pl-1">Name</label>
                                    <input
                                        id="new-coach-name"
                                        className="w-full p-2.5 bg-muted/30 border border-border rounded-xl font-bold focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                        placeholder="Coach Name"
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest pl-1">Stadt</label>
                                        <input
                                            id="new-coach-loc"
                                            className="w-full p-2.5 bg-muted/30 border border-border rounded-xl text-sm focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                            placeholder="Ort"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest pl-1">Bundesland</label>
                                        <input
                                            id="new-coach-state"
                                            className="w-full p-2.5 bg-muted/30 border border-border rounded-xl text-sm focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                            placeholder="z.B. NRW"
                                        />
                                    </div>
                                </div>
                            </div>
                            <div className="space-y-3">
                                <div>
                                    <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest pl-1">Kontakt / Website</label>
                                    <input
                                        id="new-coach-contact"
                                        className="w-full p-2.5 bg-muted/30 border border-border rounded-xl text-sm focus:ring-2 focus:ring-primary/20 outline-none transition-all font-mono"
                                        placeholder="Email oder Instagram Link"
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest pl-1">Beschreibung</label>
                                    <textarea
                                        id="new-coach-desc"
                                        className="w-full p-2.5 bg-muted/30 border border-border rounded-xl text-sm h-[74px] resize-none focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                        placeholder="Kurze Info zum Coach..."
                                    />
                                </div>
                            </div>
                        </div>
                        <div className="flex justify-end pt-2 border-t border-border/50">
                            <button
                                onClick={() => {
                                    const name = (document.getElementById('new-coach-name') as HTMLInputElement).value;
                                    const location = (document.getElementById('new-coach-loc') as HTMLInputElement).value;
                                    const state = (document.getElementById('new-coach-state') as HTMLInputElement).value;
                                    const contact = (document.getElementById('new-coach-contact') as HTMLInputElement).value;
                                    const description = (document.getElementById('new-coach-desc') as HTMLTextAreaElement).value;
                                    if (name) {
                                        addItem('coaches', { name, location, state, contact, description });
                                        ['new-coach-name', 'new-coach-loc', 'new-coach-state', 'new-coach-contact', 'new-coach-desc'].forEach(id => {
                                            const el = document.getElementById(id) as any;
                                            if (el) el.value = '';
                                        });
                                    }
                                }}
                                className="px-8 py-3 bg-primary text-primary-foreground rounded-xl hover:scale-105 transition-all font-black uppercase italic text-xs tracking-widest shadow-lg shadow-primary/20"
                            >
                                Coach hinzufügen
                            </button>
                        </div>
                    </div>

                    {/* Collapsible List of Existing Items */}
                    <div className="border border-border rounded-2xl overflow-hidden">
                        <div
                            onClick={() => setShowExistingCoaches(!showExistingCoaches)}
                            className="p-4 bg-muted/30 cursor-pointer hover:bg-muted/50 transition-colors flex items-center justify-between"
                        >
                            <div className="flex items-center gap-2">
                                <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Hinterlegte Coaches</span>
                                <span className="px-2 py-0.5 bg-primary/10 text-primary text-[10px] font-black rounded-md">{data.coaches?.length || 0}</span>
                            </div>
                            <div className={cn("transition-transform duration-200", showExistingCoaches && "rotate-180")}>
                                <ChevronDown size={16} />
                            </div>
                        </div>
                        <AnimatePresence>
                            {showExistingCoaches && (
                                <motion.div
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: "auto", opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    className="overflow-hidden bg-background/50 border-t border-border"
                                >
                                    <div className="p-4 space-y-4">
                                        {data.coaches.map((c: any, idx: number) => (
                                            <div key={c.id} className="p-6 border border-border rounded-3xl bg-muted/10 relative group hover:border-primary/20 transition-all grid grid-cols-1 md:grid-cols-2 gap-6">
                                                <button
                                                    onClick={() => deleteItem('coaches', idx)}
                                                    className="absolute top-4 right-4 p-2 text-destructive opacity-0 group-hover:opacity-100 hover:bg-destructive/10 rounded-lg transition-all"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </button>
                                                <div className="space-y-2">
                                                    <input
                                                        className="w-full p-2 bg-transparent border-b border-border font-bold focus:border-primary outline-none transition-all"
                                                        value={c.name}
                                                        onChange={e => updateItem('coaches', idx, 'name', e.target.value)}
                                                    />
                                                    <div className="grid grid-cols-2 gap-2">
                                                        <input
                                                            className="p-2 bg-transparent border-b border-border text-sm focus:border-primary outline-none transition-all"
                                                            value={c.location}
                                                            onChange={e => updateItem('coaches', idx, 'location', e.target.value)}
                                                        />
                                                        <input
                                                            className="p-2 bg-transparent border-b border-border text-sm focus:border-primary outline-none transition-all"
                                                            value={c.state}
                                                            onChange={e => updateItem('coaches', idx, 'state', e.target.value)}
                                                        />
                                                    </div>
                                                </div>
                                                <div className="space-y-2">
                                                    <input
                                                        className="w-full p-2 bg-transparent border-b border-border text-sm font-mono focus:border-primary outline-none transition-all"
                                                        value={c.contact}
                                                        onChange={e => updateItem('coaches', idx, 'contact', e.target.value)}
                                                    />
                                                    <textarea
                                                        className="w-full p-2 bg-transparent border-b border-border text-sm h-12 resize-none focus:border-primary outline-none transition-all"
                                                        value={c.description}
                                                        onChange={e => updateItem('coaches', idx, 'description', e.target.value)}
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </div>
            </CollapsibleSection>

            {/* Randomizer Section */}
            <CollapsibleSection
                title="Trick Randomizer Listen"
                icon={RefreshCw}
                isOpen={expandedSections.includes("randomizer")}
                onToggle={() => toggleSection("randomizer")}
            >
                <label className="flex items-center gap-3 mb-6 cursor-pointer select-none">
                    <input
                        type="checkbox"
                        className="h-5 w-5 accent-current"
                        checked={!(data.hiddenSections || []).includes('randomizer')}
                        onChange={(e) => {
                            const hidden = (data.hiddenSections || []).filter((x: string) => x !== 'randomizer');
                            const newData = { ...data, hiddenSections: e.target.checked ? hidden : [...hidden, 'randomizer'] };
                            setData(newData);
                            authenticatedSave(newData);
                        }}
                    />
                    <span className="font-bold">Trick Randomizer auf der Lern-Seite anzeigen</span>
                    <span className="text-xs text-muted-foreground">(live erst nach „Publish to Git“)</span>
                </label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    {(['beginner', 'intermediate', 'pro'] as const).map(lvl => (
                        <div key={lvl} className="bg-muted/10 border-2 border-border rounded-[2rem] p-6 space-y-4">
                            <header className="flex justify-between items-center border-b-2 border-border pb-3">
                                <h4 className="font-black uppercase italic tracking-tighter text-lg text-primary">{lvl}</h4>
                                <button
                                    onClick={() => addTrick(lvl)}
                                    className="p-1.5 bg-primary/10 text-primary rounded-lg hover:bg-primary hover:text-white transition-all"
                                >
                                    <Plus size={16} />
                                </button>
                            </header>
                            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                                {data.randomizer[lvl].map((trick: string, idx: number) => (
                                    <div key={idx} className="flex gap-2 items-center group bg-background border border-border rounded-xl p-1 shadow-sm hover:border-primary/30 transition-all">
                                        <input
                                            className="flex-1 px-3 py-1.5 bg-transparent text-[11px] font-bold uppercase outline-none"
                                            value={trick}
                                            onChange={e => updateTrick(lvl, idx, e.target.value)}
                                        />
                                        <button
                                            onClick={() => deleteTrick(lvl, idx)}
                                            className="p-1 px-2 text-destructive opacity-0 group-hover:opacity-100 hover:bg-destructive/10 rounded-lg transition-all"
                                        >
                                            <X size={14} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                            <div className="text-[10px] font-black uppercase text-muted-foreground text-center tracking-widest">
                                {data.randomizer[lvl].length} Tricks
                            </div>
                        </div>
                    ))}
                </div>
            </CollapsibleSection>

            {/* Channels Section */}
            <CollapsibleSection
                title="Learning Channels"
                icon={Globe}
                isOpen={expandedSections.includes("channels")}
                onToggle={() => toggleSection("channels")}
                badge={data.channels?.length}
            >
                <div className="space-y-6">
                    {/* Add Form First */}
                    <div className="bg-card p-6 rounded-2xl border-2 border-border bg-muted/5 shadow-sm space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest pl-1">Kanal Name</label>
                                <input
                                    id="new-channel-name"
                                    className="w-full p-3 bg-muted/30 border border-border rounded-xl font-bold focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                    placeholder="Name"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest pl-1">YouTube URL</label>
                                <input
                                    id="new-channel-url"
                                    className="w-full p-3 bg-muted/30 border border-border rounded-xl text-xs font-mono focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                    placeholder="YouTube URL"
                                />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest pl-1">Kurz-Info</label>
                            <input
                                id="new-channel-desc"
                                className="w-full p-3 bg-muted/30 border border-border rounded-xl text-sm focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                placeholder="Z.B. English Trick Tips"
                            />
                        </div>
                        <div className="flex justify-end pt-2 border-t border-border/50">
                            <button
                                onClick={() => {
                                    const name = (document.getElementById('new-channel-name') as HTMLInputElement).value;
                                    const url = (document.getElementById('new-channel-url') as HTMLInputElement).value;
                                    const description = (document.getElementById('new-channel-desc') as HTMLInputElement).value;
                                    if (name && url) {
                                        addItem('channels', { name, url, description });
                                        ['new-channel-name', 'new-channel-url', 'new-channel-desc'].forEach(id => {
                                            const el = document.getElementById(id) as any;
                                            if (el) el.value = '';
                                        });
                                    }
                                }}
                                className="px-8 py-3 bg-primary text-primary-foreground rounded-xl hover:scale-105 transition-all font-black uppercase italic text-xs tracking-widest shadow-lg shadow-primary/20"
                            >
                                Kanal hinzufügen
                            </button>
                        </div>
                    </div>

                    {/* Collapsible List of Existing Items */}
                    <div className="border border-border rounded-2xl overflow-hidden">
                        <div
                            onClick={() => setShowExistingChannels(!showExistingChannels)}
                            className="p-4 bg-muted/30 cursor-pointer hover:bg-muted/50 transition-colors flex items-center justify-between"
                        >
                            <div className="flex items-center gap-2">
                                <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Hinterlegte Kanäle</span>
                                <span className="px-2 py-0.5 bg-primary/10 text-primary text-[10px] font-black rounded-md">{data.channels?.length || 0}</span>
                            </div>
                            <div className={cn("transition-transform duration-200", showExistingChannels && "rotate-180")}>
                                <ChevronDown size={16} />
                            </div>
                        </div>
                        <AnimatePresence>
                            {showExistingChannels && (
                                <motion.div
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: "auto", opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    className="overflow-hidden bg-background/50 border-t border-border"
                                >
                                    <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {data.channels.map((ch: any, idx: number) => (
                                            <div key={ch.id} className="p-6 border border-border rounded-3xl bg-muted/10 relative group hover:border-primary/20 transition-all space-y-3">
                                                <button
                                                    onClick={() => deleteItem('channels', idx)}
                                                    className="absolute top-4 right-4 p-2 text-destructive opacity-0 group-hover:opacity-100 hover:bg-destructive/10 rounded-lg transition-all"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </button>
                                                <input
                                                    className="w-full p-2 bg-transparent border-b border-border font-bold focus:border-primary outline-none transition-all"
                                                    value={ch.name}
                                                    onChange={e => updateItem('channels', idx, 'name', e.target.value)}
                                                />
                                                <input
                                                    className="w-full p-2 bg-transparent border-b border-border text-xs font-mono focus:border-primary outline-none transition-all"
                                                    value={ch.url}
                                                    onChange={e => updateItem('channels', idx, 'url', e.target.value)}
                                                />
                                                <input
                                                    className="w-full p-2 bg-transparent border-b border-border text-sm focus:border-primary outline-none transition-all"
                                                    value={ch.description}
                                                    onChange={e => updateItem('channels', idx, 'description', e.target.value)}
                                                />
                                            </div>
                                        ))}
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </div>
            </CollapsibleSection>

            <div className="sticky bottom-6 z-50 mt-12">
                <button
                    onClick={() => authenticatedSave(data)}
                    className="w-full py-5 bg-primary text-primary-foreground font-black uppercase italic rounded-2xl flex items-center justify-center gap-3 hover:scale-[1.02] transition-all shadow-2xl shadow-primary/30 border-4 border-background group"
                >
                    <div className="bg-background/20 p-2 rounded-xl group-hover:bg-background/30 transition-colors">
                        <Save className="h-5 w-5" />
                    </div>
                    <span className="tracking-tighter text-lg">Änderungen im Lern-Center speichern</span>
                </button>
            </div>
        </div>
    );
}




export default function AdminPage() {
    return (
        <Suspense fallback={<div className="p-8 text-center">Loading Admin...</div>}>
            <AdminDashboardContent />
        </Suspense>
    )
}
