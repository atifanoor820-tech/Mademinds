"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import "../../app/faq-list.css";

/** Questions that open one at a time, on the home page and /pricing. Each question is a heading. */
export default function FaqList({ items, id }) {
  const [open, setOpen] = useState(0);
  return (
    <div className="mm-faqlist">
      {items.map((item, i) => (
        <div key={item.q} data-open={open === i || undefined}>
          <h3>
            <button type="button" id={`${id}-q-${i}`} aria-expanded={open === i} aria-controls={`${id}-a-${i}`} onClick={() => setOpen(open === i ? -1 : i)}>
              {item.q}
              <Plus size={20} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </h3>
          <div id={`${id}-a-${i}`} role="region" aria-labelledby={`${id}-q-${i}`} className="mm-faqlist__answer">
            <div>
              <p>{item.a}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
