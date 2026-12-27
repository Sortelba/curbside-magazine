"use client";

import Link from "next/link";
import { Instagram } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

export default function Footer() {
    const { t } = useLanguage();

    return (
        <footer className="bg-muted py-12 mt-auto">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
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
                            <Link href="/support" className="text-xs font-black uppercase italic tracking-wider hover:underline text-muted-foreground hover:text-foreground transition-colors">
                                {t("footer.support_title")}
                            </Link>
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
                        <a
                            href="https://www.instagram.com/curbside_sk8_mag/"
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Curbside auf Instagram"
                            title="Instagram"
                            className="p-2 -m-2 text-muted-foreground hover:text-foreground transition-colors"
                        >
                            <Instagram className="h-5 w-5" aria-hidden="true" />
                        </a>
                    </div>
                </div>
                <div className="mt-12 border-t border-border pt-8 text-center text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/50">
                    &copy; {new Date().getFullYear()} CURBSIDE. {t("footer.rights")}
                </div>
            </div>
        </footer>
    );
}
