import Link from "next/link";
import { DEMOS } from "./homeContent";

/** The hero's picture: a demo store as a customer sees it, on a computer and a phone. Says that it is a demo. */
export default function HeroShop({ t }) {
  const demo = DEMOS[0];
  return (
    <Link href={demo.liveUrl} prefetch={false} className="hm-heroshop" dir="ltr" aria-label={`${t.demos.open}: ${demo.name}, ${t.demos.stores[demo.id].type}`}>
      <span className="hm-heroshop__window">
        <span className="hm-laptop__bar">
          <i /><i /><i />
          <span>{demo.domain}</span>
        </span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/home/demos/${demo.id}-poster.webp`} alt="" decoding="async" />
      </span>
      <span className="hm-heroshop__phone">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={demo.mobileShot} alt="" decoding="async" />
      </span>
    </Link>
  );
}
