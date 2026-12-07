// As a merchant storefront (window.MM) the bag is per store and prices use the store currency.
const MM = typeof window !== 'undefined' ? window.MM : null;
const STORAGE_KEY = MM ? `vitrine-bag:${MM.slug}` : 'vitrine-store-bag-v1';

const parsePrice = (str) => Number(String(str || '0').replace(/[^0-9.]/g, '')) || 0;
const lineAmount = (line) => (typeof line.amount === 'number' ? line.amount : parsePrice(line.price));
const formatMoney = (n) => (MM ? MM.money(n) : `$${n.toFixed(2)}`);

/**
 * Interactive local cart + frosted-glass slide-over Cart Drawer + floating bag trigger.
 */
export function createCartController(rootEl, { onToast } = {}) {
  let lines = [];
  try {
    lines = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(lines)) lines = [];
  } catch {
    lines = [];
  }

  const trigger = rootEl.querySelector('[data-cart-open]');
  const badge = rootEl.querySelector('[data-cart-count]');
  const backdrop = rootEl.querySelector('[data-drawer-backdrop]');
  const drawer = rootEl.querySelector('[data-drawer]');
  const listEl = rootEl.querySelector('[data-drawer-list]');
  const totalEl = rootEl.querySelector('[data-drawer-total]');
  const countHeading = rootEl.querySelector('[data-drawer-count]');
  const checkoutBtn = rootEl.querySelector('[data-drawer-checkout]');

  const persist = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      /* ignore quota errors */
    }
  };

  const totalQty = () => lines.reduce((sum, item) => sum + item.qty, 0);
  const totalAmount = () => lines.reduce((sum, item) => sum + lineAmount(item) * item.qty, 0);

  const render = () => {
    const qty = totalQty();
    if (badge) {
      badge.textContent = String(qty);
      badge.hidden = qty === 0;
    }
    if (countHeading) countHeading.textContent = qty === 1 ? '1 item' : `${qty} items`;
    if (totalEl) totalEl.textContent = formatMoney(totalAmount());
    if (checkoutBtn) checkoutBtn.disabled = qty === 0;

    if (!listEl) return;
    listEl.textContent = '';

    if (!lines.length) {
      const empty = document.createElement('div');
      empty.className = 'vs-bag-empty';
      empty.innerHTML =
        '<p>Your bag is empty</p><span>Click any piece inside the store to explore sizes and add it here.</span>';
      listEl.appendChild(empty);
      return;
    }

    lines.forEach((line, idx) => {
      const row = document.createElement('div');
      row.className = 'vs-bag-row';

      const thumb = document.createElement('div');
      thumb.className = 'vs-bag-thumb';
      const img = document.createElement('img');
      img.src = line.image;
      img.alt = line.title;
      thumb.appendChild(img);

      const meta = document.createElement('div');
      meta.className = 'vs-bag-meta';

      const title = document.createElement('p');
      title.className = 'vs-bag-title';
      title.textContent = line.title;

      const sub = document.createElement('p');
      sub.className = 'vs-bag-sub';
      const parts = [line.variantLabel, line.planName].filter(Boolean);
      sub.textContent = parts.join(' · ') || line.kind || '';

      const foot = document.createElement('div');
      foot.className = 'vs-bag-foot';

      const step = document.createElement('div');
      step.className = 'vs-bag-step';
      const minus = document.createElement('button');
      minus.type = 'button';
      minus.textContent = '−';
      minus.setAttribute('aria-label', 'Decrease quantity');
      minus.addEventListener('click', () => updateQty(idx, -1));

      const qtySpan = document.createElement('span');
      qtySpan.textContent = String(line.qty);

      const plus = document.createElement('button');
      plus.type = 'button';
      plus.textContent = '+';
      plus.setAttribute('aria-label', 'Increase quantity');
      plus.addEventListener('click', () => updateQty(idx, 1));
      step.append(minus, qtySpan, plus);

      const price = document.createElement('span');
      price.className = 'vs-bag-price';
      price.textContent = formatMoney(lineAmount(line) * line.qty);

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'vs-bag-rm';
      remove.textContent = 'Remove';
      remove.addEventListener('click', () => removeAt(idx));

      foot.append(step, price, remove);
      meta.append(title, sub, foot);
      row.append(thumb, meta);
      listEl.appendChild(row);
    });
  };

  const updateQty = (idx, delta) => {
    if (!lines[idx]) return;
    lines[idx].qty += delta;
    if (lines[idx].qty <= 0) lines.splice(idx, 1);
    persist();
    render();
  };

  const removeAt = (idx) => {
    lines.splice(idx, 1);
    persist();
    render();
  };

  const add = ({ variantId, title, kind, variantLabel, planName, price, amount, image, qty }) => {
    const key = `${variantId}::${planName || ''}`;
    const existing = lines.find((l) => l.key === key);
    if (existing) {
      existing.qty += qty;
    } else {
      lines.unshift({ key, variantId, title, kind, variantLabel, planName, price, amount, image, qty });
    }
    persist();
    render();
  };

  const open = () => {
    if (!drawer || !backdrop) return;
    drawer.classList.add('is-open');
    backdrop.classList.add('is-open');
    drawer.removeAttribute('inert');
  };

  const close = () => {
    if (!drawer || !backdrop) return;
    drawer.classList.remove('is-open');
    backdrop.classList.remove('is-open');
    drawer.setAttribute('inert', '');
  };

  const isOpen = () => Boolean(drawer && drawer.classList.contains('is-open'));

  const pulseIcon = () => {
    if (!trigger) return;
    trigger.classList.remove('vs-landed');
    void trigger.offsetWidth;
    trigger.classList.add('vs-landed');
  };

  if (trigger) trigger.addEventListener('click', open);
  if (backdrop) backdrop.addEventListener('click', close);
  rootEl.querySelectorAll('[data-drawer-close]').forEach((b) => b.addEventListener('click', close));
  if (checkoutBtn) {
    checkoutBtn.addEventListener('click', () => {
      // Store mode: items are already in the storefront cart; continue to its cart & checkout.
      if (MM) return MM.go('/cart');
      const count = totalQty();
      const subtotal = formatMoney(totalAmount());
      lines = [];
      persist();
      render();
      close();
      if (onToast) onToast(`Order placed · ${count} ${count === 1 ? 'item' : 'items'} (${subtotal})`);
    });
  }

  render();

  return {
    add,
    open,
    close,
    isOpen,
    pulseIcon,
    getIconEl: () => trigger,
    getCount: totalQty,
  };
}
