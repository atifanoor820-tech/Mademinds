"use client";

import Link from "next/link";
import { useLang } from "@/i18n";
import { whatsappLink } from "@/lib/siteInfo";
import { PITCH } from "../home/pitchCopy";

/** The last thing on an inner page: one clear next step. */
export default function ClosingCta() {
  const { lang } = useLang();
  const { final, sticky } = PITCH[lang] || PITCH.en;
  return (
    <section className="mm-closing" aria-labelledby="closing-title">
      <div className="container">
        <h2 id="closing-title">{final.title}</h2>
        <p>{final.sub}</p>
        <div>
          <a href={whatsappLink(final.message)} target="_blank" rel="noopener noreferrer" className="mm-closing__main">{final.cta}</a>
          <Link href="/start">{sticky.start}</Link>
        </div>
      </div>
    </section>
  );
}
