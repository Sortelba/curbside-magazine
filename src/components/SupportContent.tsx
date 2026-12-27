"use client";

import { useLanguage } from "@/context/LanguageContext";

export default function SupportContent() {
    const { t } = useLanguage();

    return (
        <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
            <h1 className="text-4xl md:text-5xl font-black uppercase italic tracking-tighter text-foreground">
                {t("footer.support_title")} 🛹
            </h1>
            <p className="mt-6 text-base md:text-lg leading-relaxed text-muted-foreground">
                {t("footer.support_text")}
            </p>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                {t("support.details")}
            </p>

            <div className="mt-10 rounded-[2rem] border border-border bg-muted p-8 text-center">
                <h2 className="text-2xl font-black uppercase italic tracking-tight text-foreground">
                    {t("support.donate_title")}
                </h2>
                <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
                    {t("support.donate_text")}
                </p>
                <a
                    href="https://paypal.me/sortelba"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-6 inline-block bg-foreground text-background px-8 py-3 rounded-full text-xs font-black uppercase italic tracking-wider hover:scale-105 transition-all"
                >
                    ❤️ {t("footer.support_donate")}
                </a>
            </div>

            <div className="mt-6 rounded-[2rem] border border-border bg-muted p-8 text-center">
                <h2 className="text-2xl font-black uppercase italic tracking-tight text-foreground">
                    {t("support.partner_title")}
                </h2>
                <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
                    {t("footer.support_note")}
                </p>
                <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
                    {t("support.partner_text")}
                </p>
                <button
                    onClick={() => window.dispatchEvent(new CustomEvent('open-contact-modal', { detail: { choose: true, topic: 'partner' } }))}
                    className="mt-6 border-2 border-foreground text-foreground px-8 py-3 rounded-full text-xs font-black uppercase italic tracking-wider hover:scale-105 transition-all"
                >
                    🤝 {t("footer.support_partner")}
                </button>
            </div>
        </main>
    );
}
