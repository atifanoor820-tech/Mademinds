"use client";

import Link from "next/link";
import Icon from "./Icon";
import { useLang } from "@/i18n";
import { PITCH } from "../home/pitchCopy";

const ICONS = ["globe", "box", "users", "chart"];

/** What changes for the shop owner, and what it looks like in their kind of shop. The technical list comes after this. */
export default function Benefits() {
  const { lang } = useLang();
  const c = (PITCH[lang] || PITCH.en).benefits;
  return (
    <section className="section about">
      <div className="container">
        <h2 className="about__vtitle" data-reveal>{c.title}</h2>
        <div className="about__values mm-benefits">
          {c.items.map((item, i) => (
            <div className="about__value" key={item.title} data-reveal style={{ "--i": i }}>
              <span className="about__vicon"><Icon name={ICONS[i]} size={20} /></span>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
            </div>
          ))}
        </div>
        <h2 className="about__vtitle" data-reveal>{c.forTitle}</h2>
        <div className="about__values">
          {c.shops.map((shop, i) => (
            <div className="about__value" key={shop.demo} data-reveal style={{ "--i": i }}>
              <h3>{shop.title}</h3>
              <p>{shop.body}</p>
              <Link href={`/themes?demo=${shop.demo}`} className="mm-benefits__demo">{c.open}</Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
