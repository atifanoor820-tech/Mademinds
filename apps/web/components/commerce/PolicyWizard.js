"use client";

import { useState } from "react";
import { policyDefaults, policyPage, policyProblem, POLICIES } from "../../lib/policyTemplates";
import { api, Banners, Field, Modal, PanelSkeleton, useAction, useApiResource } from "./commerceUi";

function Form({ store, existing, onClose, onDone }) {
  const [f, setF] = useState(() => policyDefaults(store));
  const [wanted, setWanted] = useState(() => POLICIES.map((x) => x.handle).filter((h) => !existing.some((p) => p.handle === h)));
  const { busy, error, run } = useAction();
  const [problem, setProblem] = useState("");
  const set = (key) => (e) => setF({ ...f, [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const input = (key, label, props = {}) => (
    <Field label={label} hint={props.hint}>
      <input className="shopifyInput" value={f[key]} onChange={set(key)} maxLength={200} {...props.input} />
    </Field>
  );
  const number = (key, label) => input(key, label, { input: { inputMode: "numeric", maxLength: 3 } });
  const replaced = existing.filter((p) => wanted.includes(p.handle));

  function save(e) {
    e.preventDefault();
    const missing = wanted.length ? policyProblem(f) : "Choose at least one page.";
    setProblem(missing);
    if (missing) return;
    if (replaced.length && !window.confirm(`Replace the text of ${replaced.map((p) => `"${p.title}"`).join(", ")}? What is written there now is lost.`)) return;
    run(async () => {
      for (const handle of wanted) {
        const page = policyPage(handle, f, { payments: store.payment?.enabledMethods || [] });
        const old = existing.find((p) => p.handle === handle);
        await api(old ? `content/pages/${old.id}` : "content/pages", { method: old ? "PATCH" : "POST", body: { ...page, status: "draft" } });
      }
      return wanted.length;
    }).then((count) => count && onDone(`${count === 1 ? "The page is" : `${count} pages are`} ready as hidden drafts. Read them, then set them to visible.`));
  }

  return (
    <Modal
      title="Policy pages"
      width={760}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="shopifyRowBtn" onClick={onClose}>Cancel</button>
          <button type="submit" form="policyForm" className="shopifyBtnPrimary" disabled={busy}>{busy ? "Writing…" : "Write the pages"}</button>
        </>
      }
    >
      <form id="policyForm" className="pcForm" onSubmit={save}>
        <Banners error={problem || error} />
        <p className="pcMuted">Answer a few questions and get finished pages to check. This is a starting point and not legal advice: rules differ by country.</p>
        <fieldset className="pcBox">
          <strong>Pages</strong>
          {POLICIES.map((x) => (
            <label key={x.handle} className="pcLineRow">
              <input type="checkbox" checked={wanted.includes(x.handle)} onChange={(e) => setWanted(e.target.checked ? [...wanted, x.handle] : wanted.filter((h) => h !== x.handle))} />
              <span className="pcGrow">{x.title}{existing.some((p) => p.handle === x.handle) && <small className="pcMuted"> · you already have this page</small>}</span>
            </label>
          ))}
        </fieldset>
        <div className="pcGrid2">
          {input("name", "Shop name")}
          {input("country", "Country")}
          {input("email", "Email for customers", { input: { type: "email" } })}
          {input("phone", "Phone or WhatsApp")}
          {input("address", "Business address (optional)", { hint: "Some countries require it." })}
        </div>
        <label className="pcLineRow"><input type="checkbox" checked={f.acceptsReturns} onChange={set("acceptsReturns")} /> <span className="pcGrow">Customers can return items they do not like</span></label>
        <div className="pcGrid2">
          {number("returnDays", f.acceptsReturns ? "Days to return" : "Days to report a problem")}
          {f.acceptsReturns && (
            <>
              <Field label="Who pays the return delivery">
                <select className="shopifySelect" value={f.returnCost} onChange={set("returnCost")}>
                  <option value="customer">The customer</option>
                  <option value="store">We do</option>
                </select>
              </Field>
              <Field label="What customers get back">
                <select className="shopifySelect" value={f.refundTo} onChange={set("refundTo")}>
                  <option value="original">Their money</option>
                  <option value="credit">Store credit</option>
                  <option value="exchange">Exchange only</option>
                </select>
              </Field>
              {number("refundDays", "Days until they get it")}
              <label className="pcLineRow"><input type="checkbox" checked={f.saleItems} onChange={set("saleItems")} /> <span className="pcGrow">Sale items can be returned too</span></label>
            </>
          )}
        </div>
        <div className="pcGrid2">
          {number("dispatchDays", "Days until you send an order")}
          {input("deliveryTime", "Delivery time after that")}
        </div>
      </form>
    </Modal>
  );
}

/** Online store → Pages: writes the policy pages from a short form. `existing`: the store's pages. */
export default function PolicyWizard({ publicSlug, existing, onClose, onDone }) {
  const { data, error } = useApiResource(`public/store/${encodeURIComponent(publicSlug)}/bootstrap`);
  if (!data) return <Modal title="Policy pages" onClose={onClose}>{error ? <Banners error={error} /> : <PanelSkeleton />}</Modal>;
  return <Form store={data.store || {}} existing={existing} onClose={onClose} onDone={onDone} />;
}
