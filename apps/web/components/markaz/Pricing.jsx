"use client";

import Icon from "./Icon";
import { useInView, useTween } from "./motion";
import { useLang } from "@/i18n";

const COPY = {
  en: {
    included: "Everything included",
    callout: "Typical store builders cost **$468 – $1,260 a year** on base plans alone — before paid apps and themes.",
    compare: "See the full comparison",
  },
  es: {
    included: "Todo incluido",
    callout: "Los creadores de tiendas típicos cuestan **$468 – $1.260 al año** solo en el plan base — sin contar apps ni plantillas.",
    compare: "Ver la comparación completa",
  },
  ar: {
    included: "كل شيء مشمول",
    callout: "تكلّف منصات المتاجر التقليدية **468$ – 1,260$ سنويًا** للخطة الأساسية وحدها — قبل التطبيقات والقوالب المدفوعة.",
    compare: "شاهد المقارنة الكاملة",
  },
  ur: {
    included: "سب کچھ شامل",
    callout: "عام اسٹور بلڈرز صرف بنیادی پلان پر **$468 – $1,260 سالانہ** لیتے ہیں — پیڈ ایپس اور تھیمز اس کے علاوہ۔",
    compare: "مکمل موازنہ دیکھیں",
  },
  hi: {
    included: "सब कुछ शामिल",
    callout: "आम स्टोर बिल्डर सिर्फ़ बेसिक प्लान पर **$468 – $1,260 सालाना** लेते हैं — पेड ऐप्स और थीम अलग से।",
    compare: "पूरी तुलना देखें",
  },
};

function Bold({ text }) {
  return text.split("**").map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : <span key={i}>{part}</span>));
}

export default function Pricing() {
  const { t, lang } = useLang();
  const p = t.pricing;
  const c = COPY[lang] || COPY.en;
  const [ref, inView] = useInView({ threshold: 0.35 });
  const price = useTween(50, { active: inView, duration: 1600 });

  return (
    <section className="section section--tint" id="pricing">
      <div className="container">
        <div className="section__head section__head--center" data-reveal>
          <p className="eyebrow">{p.eyebrow}</p>
          <h2>{p.title}</h2>
          <p className="lead">{p.lead}</p>
        </div>

        <div className="plan" ref={ref} data-reveal="scale">
          <div className="plan__card">
            <div className="plan__top">
              <p className="plan__name">{p.plan}</p>
              <span className="plan__badge">{p.badge}</span>
            </div>
            <div className="plan__amount" dir="ltr">
              <span className="plan__cur">$</span>
              <span className="plan__num tabular">{Math.round(price)}</span>
              <span className="plan__once">{p.once}</span>
            </div>
            <p className="plan__sub">{p.sub}</p>
            <a href="/start" className="btn btn--accent btn--lg btn--block">
              {p.cta}
              <Icon name="arrowRight" size={18} />
            </a>
            <p className="plan__fine">{p.fine}</p>
          </div>

          <div className="plan__features">
            <p className="plan__ftitle">{c.included}</p>
            <ul className="plan__list">
              {p.list.map((x) => (
                <li key={x}>
                  <span className="plan__check">
                    <Icon name="check" size={13} stroke={2.4} />
                  </span>
                  {x}
                </li>
              ))}
            </ul>
            <div className="plan__callout">
              <p>
                <Bold text={c.callout} />
              </p>
              <a href="#why">
                {c.compare}
                <Icon name="arrowRight" size={15} />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
