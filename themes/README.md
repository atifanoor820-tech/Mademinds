# Store themes and components

`npm run build:themes` builds everything here into `apps/web/public/theme-runtime`.

## Use the components in a theme

The components (slideshow, reviews, countdown, video, size chart, contact …) live in one file,
`mm-components.js`, and work in every theme. A theme needs one line in its `index.html`, where the
merchant's own sections should appear:

```html
<div data-mm-sections></div>
```

The server adds the scripts, the styles and the merchant's content. Colours, heading font and button
shape come from these variables, which the server also sets: `--mm-bg`, `--mm-ink`, `--mm-accent`,
`--mm-on-accent`, `--mm-head`, `--mm-radius`. A theme can restyle any component in its own CSS, for
example `.mm-sec--countdown { … }`.

All other hooks (`data-mm-text`, `data-mm-image`, `data-mm-menu` …) are described at the top of `mm-bridge.js`.

## The merchant's own product card

A merchant can draw the product card or write it in HTML (store editor → Product cards). `productCard` in
`mm-components.js` then shows that card in every product section; products built into a theme's own page keep the
theme's look. HTML is rebuilt from an allow-list, without scripts, inside a shadow root.

## Add a component

1. `mm-components.js`: add an entry to `RENDER`. Fill `box`; return `empty(box, ctx, "…")` when the
   merchant has not added anything yet. Write merchant text with `el(tag, class, text)`, never as HTML.
2. `mm-sections.css`: styles under `.mm-sec--<type>`, using the `--mm-*` variables.
3. `apps/web/components/commerce/storeSections.js`: its name, group, editor fields and starting values.
4. `npm run build:themes`, then `npm test --workspace=@commerce-os/web` (checks that both lists match).

## Add a theme

Add the folder to `build.mjs`, the theme to `apps/web/components/landing/themesData.js`, and the
`data-mm-*` attributes to its `index.html`.
