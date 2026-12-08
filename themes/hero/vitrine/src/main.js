import './style.css';
import { ITEMS, STORE_CONFIG } from './data.js';
import { mountVirtualStore } from './store.js';

if (window.MM) document.title = window.MM.store.name; // merchant storefront
const root = document.getElementById('vs-store');
if (root) {
  const brandEl = root.querySelector('[data-brand-name]');
  const subEl = root.querySelector('[data-brand-sub]');
  if (brandEl) brandEl.textContent = STORE_CONFIG.brand;
  if (subEl && !window.MM) subEl.textContent = STORE_CONFIG.subtitle; // a merchant's text is filled in by the bridge

  const store = mountVirtualStore(root, ITEMS, STORE_CONFIG);
  if (import.meta.env.DEV) window.vitrineStore = store;
}
