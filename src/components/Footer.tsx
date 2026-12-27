"use client";

import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";

export default function Footer() {
    const { t } = useLanguage();

    return (
        <footer className="bg-muted py-12 mt-auto">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="mb-12 rounded-[2rem] border border-border bg-background p-8 md:p-10 text-center">
                    <h2 className="text-3xl md:text-4xl font-black uppercase italic tracking-tighter text-foreground">
                        {t("footer.support_title")} 🛹
                    </h2>
                    <p className="mx-auto mt-4 max-w-2xl text-sm md:text-base leading-relaxed text-muted-foreground">
                        {t("footer.support_text")}
                    </p>
                    <div className="mt-7 flex flex-wrap justify-center gap-3">
                        <a
                            href="https://paypal.me/sortelba"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="bg-foreground text-background px-8 py-3 rounded-full text-xs font-black uppercase italic tracking-wider hover:scale-105 transition-all"
                        >
                            ❤️ {t("footer.support_donate")}
                        </a>
                        <button
                            onClick={() => window.dispatchEvent(new CustomEvent('open-contact-modal', { detail: { choose: true, topic: 'partner' } }))}
                            className="border-2 border-foreground text-foreground px-8 py-3 rounded-full text-xs font-black uppercase italic tracking-wider hover:scale-105 transition-all"
                        >
                            🤝 {t("footer.support_partner")}
                        </button>
                    </div>
                    <p className="mt-5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        {t("footer.support_note")}
                    </p>
                </div>
                <div className="flex flex-col md:flex-row justify-between items-center">
                    <div className="mb-4 md:mb-0">
                        <Link href="/" className="font-bold text-xl tracking-tighter uppercase italic text-foreground">
                            CURBSIDE
                        </Link>
                        <p className="text-muted-foreground text-sm mt-2">
                            {t("footer.tagline")}
                        </p>
                        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
                            <Link href="/archive" className="text-xs font-black uppercase italic tracking-wider hover:underline text-muted-foreground hover:text-foreground transition-colors">
                                {t("footer.archive")}
                            </Link>
                            <Link href="/faq" className="text-xs font-black uppercase italic tracking-wider hover:underline text-muted-foreground hover:text-foreground transition-colors">
                                {t("footer.faq")}
                            </Link>
                            <Link href="/impressum" className="text-xs font-black uppercase italic tracking-wider hover:underline text-muted-foreground hover:text-foreground transition-colors">
                                {t("footer.impressum")}
                            </Link>
                            <Link href="/agb" className="text-xs font-black uppercase italic tracking-wider hover:underline text-muted-foreground hover:text-foreground transition-colors">
                                {t("footer.agb")}
                            </Link>
                            <Link href="/datenschutz" className="text-xs font-black uppercase italic tracking-wider hover:underline text-muted-foreground hover:text-foreground transition-colors">
                                {t("footer.datenschutz")}
                            </Link>
                            <Link href="/about" className="text-xs font-black uppercase italic tracking-wider hover:underline text-muted-foreground hover:text-foreground transition-colors">
                                {t("nav.about")}
                            </Link>
                            <a href="/rss/" className="text-xs font-black uppercase italic tracking-wider hover:underline text-muted-foreground hover:text-foreground transition-colors">
                                {t("footer.rss")}
                            </a>
                        </div>
                    </div>
                    <div className="flex flex-col items-center md:items-end gap-6">
                        <div className="flex flex-wrap gap-3 justify-center md:justify-end">

                            <button
                                onClick={() => window.dispatchEvent(new CustomEvent('open-contact-modal'))}
                                className="bg-foreground text-background px-6 py-2 rounded-full text-xs font-black uppercase italic tracking-wider hover:scale-105 transition-all"
                            >
                                {t("footer.contact")}
                            </button>
                        </div>
                    </div>
                </div>
                <div className="mt-12 border-t border-border pt-8 text-center text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/50">
                    &copy; {new Date().getFullYear()} CURBSIDE. {t("footer.rights")}
                </div>
            </div>
        </footer>
    );
}
