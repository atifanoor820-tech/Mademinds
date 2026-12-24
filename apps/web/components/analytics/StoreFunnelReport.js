"use client";

/** Analytics → Store Funnel: how many visitors got to each step, and which products lose them. */

const STEP_LABELS = { visit: "Visited the store", product: "Viewed a product", cart: "Added to cart", checkout: "Started checkout", order: "Placed an order" };
const ADVICE = {
  product: "Many visitors never open a product. Put your best sellers at the top of the home page.",
  cart: "Many look at a product but do not add it. Check photos, price, sizes in stock and reviews.",
  checkout: "Many leave with items in the cart. Free delivery from a certain amount and trust badges help here.",
  order: "Many start checkout but do not order. Check your delivery fee, payment methods and COD advance.",
};
const n = (v) => Number(v || 0).toLocaleString("en-US");

/** The step that loses the largest share of the visitors who reached the one before it. */
export function weakestStep(steps) {
  const candidates = steps.slice(1).filter((s, i) => steps[i].count >= 20);
  return candidates.length ? candidates.reduce((worst, s) => (s.ofPreviousPct < worst.ofPreviousPct ? s : worst)) : null;
}
export const funnelCsv = (report) => [
  ["Step", "Visitors", "% of visitors", "% of previous step"],
  [
    ...report.steps.map((s) => [STEP_LABELS[s.step], s.count, s.ofVisitsPct, s.ofPreviousPct]),
    [],
    ["Product", "Views", "Added to cart", "Ordered"],
    ...report.products.map((p) => [p.title, p.views, p.carts, p.orders]),
  ],
];

export default function StoreFunnelReport({ report }) {
  const weakest = weakestStep(report.steps);
  if (!report.steps[0].count) {
    return (
      <div className="pcFunnel">
        <h3>Store Funnel</h3>
        <p>No visits in this period yet. Your store counts them by itself, no ad pixel needed. Open your store on a phone and look at a product: it shows up here.</p>
      </div>
    );
  }
  return (
    <div className="pcFunnel">
      <div className="pcFunnel__head">
        <div>
          <h3>Store Funnel</h3>
          <p>Visitors counted once a day per step. Bots are left out.</p>
        </div>
        <p className="pcFunnel__rate">
          <b>{report.conversionPct}%</b> of visitors ordered
          {report.priorConversionPct != null && <span>Before: {report.priorConversionPct}%</span>}
        </p>
      </div>

      <ol className="pcFunnel__steps">
        {report.steps.map((s, i) => (
          <li key={s.step} data-weak={weakest?.step === s.step ? "" : undefined}>
            <div>
              <b>{STEP_LABELS[s.step]}</b>
              <span>
                {n(s.count)} {i > 0 && <small>{s.ofPreviousPct}% of the step before</small>}
              </span>
            </div>
            <div className="pcFunnel__track">
              <i style={{ width: `${Math.min(100, s.ofVisitsPct)}%` }} />
            </div>
          </li>
        ))}
      </ol>
      {weakest && (
        <p className="pcFunnel__tip">
          <b>Biggest loss: {STEP_LABELS[weakest.step].toLowerCase()}.</b> {ADVICE[weakest.step]}
        </p>
      )}

      <div className="adminTableWrap">
        <table className="adminTable">
          <thead>
            <tr><th>Device</th><th>Visitors</th><th>Viewed a product</th><th>Added to cart</th><th>Started checkout</th><th>Ordered</th><th>Conversion</th></tr>
          </thead>
          <tbody>
            {report.devices.map((d) => (
              <tr key={d.device}>
                <td><b>{d.device === "mobile" ? "Phone" : "Computer"}</b></td>
                <td>{n(d.visit)}</td>
                <td>{n(d.product)}</td>
                <td>{n(d.cart)}</td>
                <td>{n(d.checkout)}</td>
                <td>{n(d.order)}</td>
                <td><b>{d.conversionPct}%</b></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {report.products.length > 0 && (
        <div className="adminTableWrap">
          <table className="adminTable">
            <thead>
              <tr><th>Product</th><th>Views</th><th>Added to cart</th><th>Ordered</th></tr>
            </thead>
            <tbody>
              {report.products.map((p) => (
                <tr key={p.id}>
                  <td><b>{p.title}</b></td>
                  <td>{n(p.views)}</td>
                  <td>{n(p.carts)} {p.views > 0 && <small>({p.cartPct}%)</small>}</td>
                  <td>{n(p.orders)} {p.views > 0 && <small>({p.orderPct}%)</small>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
