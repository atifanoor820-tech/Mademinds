/* Small working storefront a merchant can download, change and upload again, and the notes that explain it. */
export const STARTER = {
  "index.html": `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>My store</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <header>
    <b data-store-title>My store</b>
    <nav>
      <a href="/products">All products</a>
      <a href="about.html">About</a>
      <a href="/cart">Cart (<span data-store-cart-count>0</span>)</a>
    </nav>
  </header>

  <section class="hero">
    <h1>Write your headline here</h1>
    <p>One sentence about what you sell and who it is for.</p>
    <a class="button" href="#shop">Shop now</a>
  </section>

  <main id="shop">
    <h2>Products</h2>
    <!-- One copy of the template for each product of your store. 8 = how many to show. -->
    <div class="grid" data-store-products="8">
      <template>
        <article>
          <a data-store-link><img data-store-image loading="lazy"></a>
          <h3><a data-store-link data-store-name></a></h3>
          <p><b data-store-price></b> <s data-store-compare></s></p>
          <button data-store-add>Add to cart</button>
        </article>
      </template>
    </div>
  </main>

  <footer><a href="/cart">Cart</a> <a href="/checkout">Checkout</a></footer>
</body>
</html>
`,
  "about.html": `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>About</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <header>
    <b data-store-title>My store</b>
    <nav><a href="index.html">Home</a> <a href="/cart">Cart (<span data-store-cart-count>0</span>)</a></nav>
  </header>
  <main>
    <h1>About us</h1>
    <p>Tell your customers who you are.</p>
  </main>
</body>
</html>
`,
  "style.css": `* { box-sizing: border-box; }
body { margin: 0; font: 16px/1.6 system-ui, sans-serif; color: #1c1b19; background: #fff; }
a { color: inherit; text-decoration: none; }
header, main, footer { max-width: 1120px; margin: 0 auto; padding: 20px; }
header { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; }
nav { display: flex; flex-wrap: wrap; gap: 20px; }
.hero { padding: 96px 20px; text-align: center; background: #f1efe9; }
.hero h1 { margin: 0 0 8px; font-size: clamp(32px, 6vw, 60px); line-height: 1.1; }
.button, button { display: inline-block; padding: 12px 22px; border: 0; border-radius: 8px; background: #1c1b19; color: #fff; font: inherit; cursor: pointer; }
button:disabled { opacity: .5; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 28px 20px; }
.grid img { width: 100%; aspect-ratio: 4 / 5; object-fit: cover; border-radius: 10px; background: #f1efe9; }
.grid h3 { margin: 10px 0 0; font-size: 16px; }
.grid p { margin: 0 0 10px; }
.grid s { color: #77736b; }
footer { display: flex; gap: 20px; }
`,
};

/** For a developer or an AI tool that writes the page. */
export const CODE_NOTES = `Build the home page of my online store as plain HTML, CSS and JavaScript files.

Files
- index.html is the home page. Other pages, CSS, JS, images and fonts can sit next to it. Use relative paths.
- Zip the files. At most 300 files, 3 MB per file and 25 MB in total. No server code.
- If you use React, Vue or another tool, give me the built folder (dist), not the source. Do not use browser-history routing.

Products, without JavaScript
<div data-store-products="8">
  <template>
    <a data-store-link><img data-store-image></a>
    <h3 data-store-name></h3>
    <b data-store-price></b> <s data-store-compare></s>
    <button data-store-add>Add to cart</button>
  </template>
</div>
The template is repeated for each product of my store. data-store-title shows the store name and data-store-cart-count the number of items in the cart.

Links to the pages my store already has
/products  /products/<slug>  /collections/<handle>  /pages/<handle>  /blog  /cart  /checkout

With JavaScript (window.MM is ready before your scripts run)
- MM.store: { name, logoUrl, currencyCode }
- MM.products: [{ id, name, description, category, price, compare, images, sizes, colors, inStock, slug, url }]
- MM.money(price), MM.addToCart(product, { size, color, qty }), MM.cartCount(), MM.go("/cart"), MM.checkout()
- window.addEventListener("store-cart", ...) runs when the cart changes.

The page runs in a sandbox: localStorage is empty on each visit and cookies are not available. Do not build your own cart or checkout page, and never ask for passwords or card numbers.
`;
