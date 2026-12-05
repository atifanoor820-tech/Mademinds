/* Product photography — free-to-use images from Unsplash (unsplash.com/license),
   served from Unsplash's CDN at the size each slot needs.
   Swap these for your own sellers' product shots when you have them. */

export const PHOTOS = {
  kurtaMan: "1727835523545-70ee992b5763",
  kurtaWoman: "1773439878533-77383b20577c",
  tote: "1524679813234-66a389fe1a42",
  flats: "1769981654964-e65981aecd75",
  headphones: "1505740420928-5e560c06d30e",
  watch: "1660844817855-3ecc7ef21f12",
  charger: "1586254116951-5263e2cdb44c",
  desk: "1614624532983-4ce03382d63d",
  oud: "1738414808975-201966230c59",
  vase: "1612196808214-b8e1d6145a8c",
  vases: "1631125915902-d8abe9225ff2",
  candle: "1603905179139-db12ab535ca9",
  candles: "1643122966676-29e8597257f7",
  bowls: "1577576223085-3eb295cd414f",
  pottery: "1595351298020-038700609878",
  boots: "1575987116913-e96e7d490b8a",
  cards: "1777652918753-d66882b15391",
  poster: "1543487945-139a97f387d5",
  workspace: "1758640920659-0bb864175983",
  abaya: "1728487235101-664d87965931",
  rack: "1532453288672-3a27e9be9efd",
  boutique: "1562347174-7370ad83dc47",
  skincare: "1580870069867-74c57ee1bb07",
  faceOil: "1608571423902-eed4a5ad8108",
  makeup: "1596462502278-27bfdc403348",
  serum: "1781344116880-029945a42b75",
  sofa: "1583847268964-b28dc8f51f92",
  lamp: "1580130281320-0ef0754f2bf7",
  rug: "1652634213812-f0deeb1de78e",
  embroidery: "1622378158084-f2221260e688",
  baskets: "1567696154083-9547fd0c8e1d",
  woodwork: "1544164560-adac3045edb2",
  spices: "1716816211590-c15a328a5ff0",
  dates: "1784043437426-3261c7f2c3de",
  coffee: "1524350876685-274059332603",
  honey: "1587049352851-8d4e89133924",
  gold: "1633934542430-0905ccb5f050",
  ring: "1589674781759-c21c37956a44",
  pearls: "1704957205327-9fbd44d683b7",
  chains: "1778000000743-87e855360c51",
  lens: "1512790182412-b19e6d62bc39",
  uiLaptop: "1602576666092-bf6447a729fc",
  planner: "1435527173128-983b87201f4d",
};

export function photo(key, w = 600, h) {
  const id = PHOTOS[key] || key;
  const size = h ? `&w=${w}&h=${h}` : `&w=${w}`;
  return `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&q=75${size}`;
}
