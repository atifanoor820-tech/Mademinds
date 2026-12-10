"use client";

import { useRef } from "react";
import Icon from "./Icon";
import { testimonials } from "./data";
import { photo } from "./photos";
import { useLang } from "@/i18n";

const PHOTOS = ["kurtaWoman", "headphones", "boots", "pottery", "cards"];

/* Seller stories as a horizontal card slider: photo, store, result, quote. */
export default function Testimonials() {
  const { t } = useLang();
  const st = t.stories;
  const track = useRef(null);

  const scroll = (dir) => {
    const el = track.current;
    if (!el) return;
    const card = el.querySelector(".zstory");
    const step = card ? card.offsetWidth + 20 : 400;
    const rtl = getComputedStyle(el).direction === "rtl";
    el.scrollBy({ left: dir * step * (rtl ? -1 : 1), behavior: "smooth" });
  };

  return (
    <section className="section zstories" id="stories">
      <div className="container">
        <div className="zstories__head" data-reveal>
          <h2>{t.z.storiesTitle}</h2>
          <div className="zstories__nav">
            <button className="icon-btn" aria-label={st.prev} onClick={() => scroll(-1)}>
              <Icon name="chevronLeft" size={20} />
            </button>
            <button className="icon-btn" aria-label={st.next} onClick={() => scroll(1)}>
              <Icon name="chevronRight" size={20} />
            </button>
          </div>
        </div>
      </div>
      <div className="zstories__track" ref={track} data-lenis-prevent-wheel="false">
        {testimonials.map((x, i) => (
          <figure className="zstory" key={x.store} data-reveal style={{ "--i": i }}>
            <div className="zstory__media">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo(PHOTOS[i], 400, 400)} alt={`Product from ${x.store}`} loading="lazy" decoding="async" />
              <span className="zstory__brand">{x.store}</span>
            </div>
            <div className="zstory__body">
              <p className="zstory__name">{x.name}</p>
              <p className="zstory__stat">{st.items[i].stat}</p>
              <blockquote>{st.items[i].quote}</blockquote>
              <p className="zstory__place" dir="ltr">
                {x.place}
              </p>
            </div>
          </figure>
        ))}
      </div>
    </section>
  );
}
