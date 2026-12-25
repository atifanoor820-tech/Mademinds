"use client";

import AppLink from "@/components/shared/AppLink";
import Icon from "./Icon";
import { PANEL_LIST } from "./Platform";
import { useLang } from "@/i18n";

const URLS = ["admin.mademinds.site/themes", "admin.mademinds.site/payments", "admin.mademinds.site/orders", "admin.mademinds.site/marketing", "admin.mademinds.site/analytics"];

/* Zid-style alternating feature rows: big title + line on one side, app UI on a brand panel on the other. */
export default function FeatureRows() {
  const { t } = useLang();
  const tabs = t.platform.tabs;
  const learn = t.z.learnMore;

  return (
    <section className="zfeat" id="features">
      <div className="container">
        <div className="section__head" data-reveal>
          <h2>{t.z.featuresTitle}</h2>
          <p className="lead">{t.platform.lead}</p>
        </div>
      </div>
      {PANEL_LIST.map((Panel, i) => (
        <div className={`zfeat__band ${i % 2 ? "is-grey" : ""}`} key={i}>
          <div className={`container zfeat__row ${i % 2 ? "is-flip" : ""}`}>
            <div className="zfeat__copy" data-reveal={i % 2 ? "right" : "left"}>
              <h3>{tabs[i].title}</h3>
              <p>{tabs[i].body}</p>
              <AppLink href={`/platform?tab=${i}`} className="zfeat__link">
                {learn}
                <Icon name="arrowRight" size={16} />
              </AppLink>
            </div>
            <div className="zfeat__panel" data-reveal={i % 2 ? "left" : "right"} aria-hidden="true">
              <div className="zfeat__win" dir="ltr">
                <div className="zfeat__chrome">
                  <span />
                  <span />
                  <span />
                  <p>{URLS[i]}</p>
                </div>
                <div className="zfeat__body">
                  <Panel />
                </div>
              </div>
            </div>
          </div>
        </div>
      ))}
    </section>
  );
}
