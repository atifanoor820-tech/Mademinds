"use client";

import { useEffect, useState } from "react";
import Icon from "./Icon";
import { photo } from "./photos";
import { useLang } from "@/i18n";

const TABS = [
  { key: "builder", icon: "layout", nav: "Online store" },
  { key: "payments", icon: "card", nav: "Payments" },
  { key: "shipping", icon: "truck", nav: "Shipping" },
  { key: "marketing", icon: "megaphone", nav: "Marketing" },
  { key: "analytics", icon: "chart", nav: "Analytics" },
];
const DURATION = 6500;

const SIDEBAR = [
  { label: "Home", icon: "home" },
  { label: "Orders", icon: "box", badge: "12" },
  { label: "Products", icon: "tag" },
  { label: "Customers", icon: "users" },
  { label: "Analytics", icon: "chart" },
  { label: "Marketing", icon: "megaphone" },
  { label: "Payments", icon: "card" },
  { label: "Shipping", icon: "truck" },
  { label: "Online store", icon: "layout" },
];

/* ---------- Panels ---------- */

function Builder() {
  const sections = ["Announcement bar", "Header", "Image banner", "Featured collection", "Testimonials", "Footer"];
  return (
    <div className="dp dp--builder">
      <div className="dp__top">
        <div>
          <p className="dp__crumb">Online store › Themes</p>
          <h4>Editing: Atelier theme</h4>
        </div>
        <div className="dp__actions">
          <span className="dp__seg">
            <Icon name="monitor" size={14} />
            <Icon name="phone" size={14} />
          </span>
          <span className="dp__btn">Preview</span>
          <span className="dp__btn dp__btn--dark">Publish</span>
        </div>
      </div>
      <div className="bld">
        <ul className="bld__list">
          {sections.map((s, i) => (
            <li key={s} className={i === 2 ? "is-on" : ""}>
              <Icon name="grip" size={14} stroke={3} />
              {s}
            </li>
          ))}
          <li className="bld__add">
            <Icon name="plus" size={14} /> Add section
          </li>
        </ul>
        <div className="bld__canvas">
          <div className="bld__store">
            <div className="bld__nav">
              <b>Noor &amp; Thread</b>
              <span>New in · Women · Men · Sale</span>
              <Icon name="cart" size={13} />
            </div>
            <div className="bld__hero">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo("kurtaWoman", 720, 360)} alt="Woman wearing an embroidered kurta" loading="lazy" />
              <div>
                <p>Summer Lawn &apos;26</p>
                <span>Shop the edit</span>
              </div>
              <i className="bld__sel" />
            </div>
            <div className="bld__row">
              {[
                ["kurtaMan", "Linen kurta", "Rs 4,500"],
                ["tote", "Woven tote", "Rs 2,900"],
                ["flats", "Khussa flats", "Rs 3,200"],
              ].map(([p, n, pr]) => (
                <div key={n}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo(p, 240, 240)} alt={n} loading="lazy" />
                  <p>{n}</p>
                  <b>{pr}</b>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Payments() {
  const methods = [
    ["Cash on delivery", "Collect at the door", true],
    ["JazzCash", "Mobile wallet", true],
    ["Easypaisa", "Mobile wallet", true],
    ["Safepay", "Debit and credit cards", true],
    ["PayFast", "Cards and bank accounts", false],
    ["Stripe", "Cards from abroad", false],
  ];
  return (
    <div className="dp">
      <div className="dp__top">
        <div>
          <p className="dp__crumb">Settings › Payments</p>
          <h4>Payments</h4>
        </div>
        <div className="dp__actions">
          <span className="dp__btn">Add method</span>
        </div>
      </div>
      <div className="pay__cards">
        <div className="kpi">
          <p>Received this week</p>
          <strong>Rs 148,250</strong>
          <span className="kpi__note">Paid straight to your own accounts</span>
        </div>
        <div className="kpi">
          <p>COD with couriers</p>
          <strong>Rs 39,200</strong>
          <span className="kpi__note">14 parcels on the way</span>
        </div>
      </div>
      <div className="card">
        <div className="card__head">
          <b>Payment methods</b>
          <span>4 active</span>
        </div>
        <ul className="pay__list">
          {methods.map(([n, d, on]) => (
            <li key={n}>
              <span className="pay__ico">
                <Icon name="card" size={15} />
              </span>
              <div>
                <b>{n}</b>
                <span>{d}</span>
              </div>
              <i className={`toggle ${on ? "is-on" : ""}`} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Shipping() {
  const rows = [
    ["#1284", "Sara Ahmed", "Lahore, PK", "PostEx", "In transit", "Rs 4,200"],
    ["#1283", "Bilal Hussain", "Multan, PK", "Leopards", "Delivered", "Rs 2,860"],
    ["#1282", "Hira Khan", "Karachi, PK", "TCS", "Label printed", "Rs 9,800"],
    ["#1281", "Usman Ali", "Faisalabad, PK", "Trax", "Out for delivery", "Rs 3,490"],
    ["#1280", "Ayesha Noor", "Islamabad, PK", "TCS", "Delivered", "Rs 5,120"],
    ["#1279", "Zain Malik", "Sialkot, PK", "PostEx", "In transit", "Rs 1,480"],
  ];
  const tone = { "In transit": "blue", Delivered: "green", "Label printed": "grey", "Out for delivery": "amber" };
  return (
    <div className="dp">
      <div className="dp__top">
        <div>
          <p className="dp__crumb">Orders</p>
          <h4>Orders</h4>
        </div>
        <div className="dp__actions">
          <span className="dp__btn">Export</span>
          <span className="dp__btn dp__btn--dark">Print 12 labels</span>
        </div>
      </div>
      <div className="chips">
        <span className="is-on">All</span>
        <span>Unfulfilled · 12</span>
        <span>In transit</span>
        <span>Delivered</span>
      </div>
      <div className="card card--flush">
        <table className="otable">
          <thead>
            <tr>
              <th>Order</th>
              <th>Customer</th>
              <th>Courier</th>
              <th>Status</th>
              <th className="num">Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r[0]}>
                <td>
                  <b>{r[0]}</b>
                </td>
                <td>
                  {r[1]}
                  <small>{r[2]}</small>
                </td>
                <td>{r[3]}</td>
                <td>
                  <span className={`status status--${tone[r[4]]}`}>{r[4]}</span>
                </td>
                <td className="num">{r[5]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Marketing() {
  return (
    <div className="dp">
      <div className="dp__top">
        <div>
          <p className="dp__crumb">Marketing</p>
          <h4>Marketing</h4>
        </div>
        <div className="dp__actions">
          <span className="dp__btn dp__btn--dark">
            <Icon name="plus" size={13} /> Create campaign
          </span>
        </div>
      </div>
      <div className="mkt">
        <div className="card">
          <div className="card__head">
            <b>Abandoned checkout recovery</b>
            <span className="status status--green">On</span>
          </div>
          <strong className="mkt__big">Rs 62,140</strong>
          <p className="mkt__sub">recovered this month · 18.6% recovery rate</p>
          <div className="mkt__bars">
            {[38, 52, 44, 61, 58, 72, 66, 80, 74, 88].map((h, i) => (
              <i key={i} style={{ height: `${h}%`, "--i": i }} />
            ))}
          </div>
        </div>
        <div className="card">
          <div className="card__head">
            <b>Discount codes</b>
            <span>3 active</span>
          </div>
          <ul className="codes">
            <li>
              <code>EID25</code>
              <span>25% off everything</span>
              <em>342 uses</em>
            </li>
            <li>
              <code>FREESHIP</code>
              <span>Free delivery over Rs 5,000</span>
              <em>1,108 uses</em>
            </li>
            <li>
              <code>WELCOME10</code>
              <span>10% off first order</span>
              <em>865 uses</em>
            </li>
          </ul>
        </div>
        <div className="card mkt__wa">
          <div className="card__head">
            <b>WhatsApp campaign</b>
            <span>Sent · 4,210</span>
          </div>
          <div className="wa">
            <div className="wa__bubble">
              Eid sale is live — <b>25% off</b> everything with code <b>EID25</b>. Free delivery in Lahore &amp; Karachi.
              <span>10:24</span>
            </div>
          </div>
          <div className="mkt__stats">
            <span>
              <b>71%</b> opened
            </span>
            <span>
              <b>12.4%</b> clicked
            </span>
            <span>
              <b>Rs 1.9M</b> sales
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function Analytics() {
  const kpis = [
    ["Total sales", "Rs 1,926,000", "+12.4%"],
    ["Orders", "642", "+8.1%"],
    ["Conversion rate", "3.2%", "+0.4%"],
    ["Avg. order value", "Rs 3,000", "+3.9%"],
  ];
  const cur = [12, 18, 15, 22, 20, 27, 24, 31, 29, 35, 33, 41, 38, 46];
  const prev = [10, 12, 13, 15, 14, 18, 17, 20, 19, 22, 23, 25, 24, 27];
  const toPath = (arr) =>
    arr.map((v, i) => `${i === 0 ? "M" : "L"}${(i / (arr.length - 1)) * 600},${150 - v * 2.8}`).join(" ");
  const line = toPath(cur);
  return (
    <div className="dp">
      <div className="dp__top">
        <div>
          <p className="dp__crumb">Analytics</p>
          <h4>Overview</h4>
        </div>
        <div className="dp__actions">
          <span className="dp__btn">Last 30 days</span>
        </div>
      </div>
      <div className="kpis">
        {kpis.map(([l, v, d]) => (
          <div className="kpi" key={l}>
            <p>{l}</p>
            <strong>{v}</strong>
            <span className="kpi__delta">{d}</span>
          </div>
        ))}
      </div>
      <div className="ana">
        <div className="card">
          <div className="card__head">
            <b>Total sales over time</b>
            <span className="legend">
              <i /> This period <i className="legend__prev" /> Previous
            </span>
          </div>
          <svg className="chart" viewBox="0 0 600 150" preserveAspectRatio="none" aria-hidden="true">
            {[0, 1, 2, 3].map((g) => (
              <line key={g} x1="0" x2="600" y1={g * 37.5 + 0.5} y2={g * 37.5 + 0.5} className="chart__grid" />
            ))}
            <path d={`${line} L600,150 L0,150 Z`} className="chart__area" />
            <path d={toPath(prev)} className="chart__prev" />
            <path d={line} className="chart__line" pathLength="1" />
          </svg>
        </div>
        <div className="card">
          <div className="card__head">
            <b>Top products</b>
          </div>
          <ul className="tops">
            {[
              ["kurtaMan", "Linen kurta", "412 sold"],
              ["tote", "Woven tote", "288 sold"],
              ["flats", "Khussa flats", "241 sold"],
            ].map(([p, n, u]) => (
              <li key={n}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo(p, 80, 80)} alt={n} loading="lazy" />
                <b>{n}</b>
                <span>{u}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

const PANELS = { builder: Builder, payments: Payments, shipping: Shipping, marketing: Marketing, analytics: Analytics };
export const PANEL_LIST = [Builder, Payments, Shipping, Marketing, Analytics];

const SAMPLE = {
  en: "Example screen with sample data.",
  ar: "شاشة توضيحية ببيانات تجريبية.",
  es: "Pantalla de ejemplo con datos ficticios.",
};

export default function Platform() {
  const { t, lang } = useLang();
  const p = t.platform;
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [cycle, setCycle] = useState(0);

  useEffect(() => {
    if (paused) return;
    const id = setTimeout(() => setActive((a) => (a + 1) % TABS.length), DURATION);
    return () => clearTimeout(id);
  }, [active, paused, cycle]);

  useEffect(() => {
    const tab = parseInt(new URLSearchParams(window.location.search).get("tab"), 10);
    if (tab >= 0 && tab < TABS.length) {
      setActive(tab);
      setCycle((c) => c + 1);
      requestAnimationFrame(() => {
        const el = document.getElementById("platform");
        if (el && window.__lenis) window.__lenis.scrollTo(el, { offset: -40, immediate: true });
      });
    }
  }, []);

  const Panel = PANELS[TABS[active].key];

  return (
    <section className="section platform" id="platform">
      <div className="container">
        <div className="section__head section__head--center" data-reveal>
          <p className="eyebrow">{p.eyebrow}</p>
          <h2>{p.title}</h2>
          <p className="lead">{p.lead}</p>
        </div>

        <div className="ptour" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
          <div className="ptabs" role="tablist" aria-label={p.eyebrow} data-reveal="left">
            {TABS.map((tab, i) => (
              <button
                key={tab.key}
                role="tab"
                aria-selected={i === active}
                className={`ptab ${i === active ? "is-on" : ""}`}
                onClick={() => {
                  setActive(i);
                  setCycle((c) => c + 1);
                }}
              >
                <span className="ptab__icon">
                  <Icon name={tab.icon} size={19} />
                </span>
                <span className="ptab__text">
                  <b>{p.tabs[i].title}</b>
                  <span className="ptab__body">
                    <span>{p.tabs[i].body}</span>
                  </span>
                </span>
                {i === active && (
                  <span
                    className={`ptab__bar ${paused ? "is-paused" : ""}`}
                    key={`${active}-${cycle}`}
                    style={{ animationDuration: `${DURATION}ms` }}
                  />
                )}
              </button>
            ))}
          </div>

          <div className="dash" dir="ltr" data-reveal="right" aria-hidden="true">
            <div className="dash__chrome">
              <span />
              <span />
              <span />
              <p>
                <Icon name="lock" size={11} stroke={2} />
                admin.mademinds.site/noorandthread
              </p>
            </div>
            <div className="dash__app">
              <aside className="dash__side">
                <div className="dash__store">
                  <span>NT</span>
                  <b>Noor &amp; Thread</b>
                  <Icon name="chevronDown" size={13} />
                </div>
                <ul>
                  {SIDEBAR.map((s) => (
                    <li key={s.label} className={s.label === TABS[active].nav ? "is-on" : ""}>
                      <Icon name={s.icon} size={15} />
                      {s.label}
                      {s.badge && <em>{s.badge}</em>}
                    </li>
                  ))}
                </ul>
                <div className="dash__settings">
                  <Icon name="gear" size={15} />
                  Settings
                </div>
              </aside>
              <div className="dash__main">
                <div className="dash__search">
                  <Icon name="search" size={14} />
                  <span>Search</span>
                  <kbd>Ctrl K</kbd>
                  <Icon name="bell" size={16} className="dash__bell" />
                  <span className="dash__avatar">AR</span>
                </div>
                <div className="dash__panel" key={TABS[active].key}>
                  <Panel />
                </div>
              </div>
            </div>
          </div>
        </div>
        <p className="platform__sample">{SAMPLE[lang] || SAMPLE.en}</p>
      </div>
    </section>
  );
}
