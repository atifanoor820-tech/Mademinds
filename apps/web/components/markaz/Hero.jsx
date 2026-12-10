"use client";

import Link from "next/link";
import Icon from "./Icon";
import { photo } from "./photos";
import { Rich, useLang } from "@/i18n";

export default function Hero() {
  const { t } = useLang();
  const h = t.hero;

  return (
    <section className="zhero mmHero29" id="top">
      <div className="mmHero29__glow" aria-hidden="true" />
      <div className="container mmHero29__inner">
        <div className="mmHero29__copy">
          <Link href="/how-it-works" className="mmHero__pill">
            <span>{h.pillTag}</span>
            <b>{h.pill}</b>
            <Icon name="arrowRight" size={14} />
          </Link>

          <h1 className="mmHero29__title">{h.headline.join(" ")}</h1>

          <p className="mmHero29__sub">
            <Rich text={h.sub} />
          </p>

          <div className="mmHero29__ctas">
            <Link href="/start" className="btn btn--primary btn--lg">
              {h.ctaPrimary}
              <Icon name="arrowRight" size={16} />
            </Link>
            <Link href="/themes" className="btn btn--ghost btn--lg">
              {h.ctaSecondary}
            </Link>
          </div>

          <ul className="mmHero29__trust">
            {h.trust.map((x) => (
              <li key={x}>
                <span className="mmHero__check">
                  <Icon name="check" size={12} />
                </span>
                {x}
              </li>
            ))}
          </ul>
        </div>

        <div className="mmHero29__stage" aria-hidden="true">
          <div className="mmMacbook">
            <div className="mmMacbook__lid">
              <div className="mmMacbook__notch">
                <span className="mmMacbook__cam" />
              </div>
              <div className="mmMacbook__screen">
                <div className="mmHero__chrome">
                  <div className="mmHero__dots">
                    <i className="isRed" />
                    <i className="isYellow" />
                    <i className="isGreen" />
                  </div>
                  <div className="mmHero__url">store.mademinds.app</div>
                  <div className="mmHero__live">
                    <span />
                    Live
                  </div>
                </div>

                <div className="mmHero__photoWrap mmHero29__photoWrap">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo("rack", 1600, 980)} alt="Clothing rack in a boutique store" fetchPriority="high" decoding="async" />

                  <div className="mmHero__badgeTop">
                    <span className="mmHero__badgeDot" />
                    <div>
                      <strong>COD &amp; Card Checkout</strong>
                      <small>7 markets · Zero monthly fees</small>
                    </div>
                  </div>

                  <div className="mmHero__metricCard">
                    <div className="mmHero__metricHead">
                      <span>Store Performance</span>
                      <b>+28.4%</b>
                    </div>
                    <div className="mmHero__metricVal">$14,820</div>
                    <div className="mmHero__metricBars">
                      <i style={{ height: "44%" }} />
                      <i style={{ height: "62%" }} />
                      <i style={{ height: "54%" }} />
                      <i style={{ height: "78%" }} />
                      <i style={{ height: "68%" }} />
                      <i style={{ height: "92%" }} />
                      <i className="isPeak" style={{ height: "100%" }} />
                    </div>
                    <div className="mmHero__metricFoot">142 orders fulfilled · Auto-dispatched</div>
                  </div>
                </div>
              </div>
            </div>
            <div className="mmMacbook__base">
              <div className="mmMacbook__lip" />
            </div>
            <div className="mmMacbook__shadow" />
          </div>
        </div>
      </div>
    </section>
  );
}
