import { SITE_INFO, whatsappLink } from "../../lib/siteInfo";
import { THEMES } from "../landing/themesData";

/*
 * Every picture, clip and logo on the home page. Swap a file here and nowhere else.
 * An empty slot ("" or []) never shows a broken picture: the page draws a plain stand-in or hides the block.
 * Grass files must sit on flat #0047FF, which the page removes. The ones in public/home were drawn by
 * scripts/render-home-grass.mjs and can be replaced with generated pictures of the same shape (21:9).
 */
export const ASSETS = {
  LOGO: "/mark.webp",
  HILLS_WIND: "/home/hills_wind.mp4",
  HILLS_STILL: "/home/hills_still.webp",
  CARD_HILL: "/home/card_hill.webp",
  CARD_GRASS: "/home/card_grass.webp",
  // Optional 1200x900 screenshots for the before/after slider. Empty = the drawn product pages.
  BEFORE_SHOT: "",
  AFTER_SHOT: "",
  DEMO_PRODUCT: "/home/demo-product.webp",
  // Small photos for the drawn "typical store page" in the Store demos section.
  PLAIN_PRODUCTS: ["/home/demos/plain-1.webp", "/home/demos/plain-2.webp"],
  // Real stores built on MadeMinds, with their permission: [{ name: "Store", src: "/clients/store.svg" }]
  CLIENT_LOGOS: [],
  // Real customers only: [{ name: "", store: "", city: "", quote: "", stat: "" }]
  REVIEWS: [],
  OG_IMAGE: "/home/og.png",
};

/*
 * Facts that still have to be filled in. While one is empty, the part of the page that needs it hides itself.
 * Prices are not here: they come from lib/pricing.js for the visitor's country.
 */
export const CONTENT = {
  // Real numbers from real stores only: { value: "38%", label: "more orders" }
  STAT_1: null,
  STAT_2: null,
  STAT_3: null,
  WHATSAPP_URL: whatsappLink(),
  CONTACT_EMAIL: SITE_INFO.contact.email,
};

/*
 * The Store demos section: one tab per store, real stores only. The pictures are full-page screenshots of the live demos,
 * taken with scripts/shoot-demo-pages.mjs. Empty slots: no screenshot = the theme's name on ivory, no beforeShot = a drawn
 * typical store page, no scrollVideo = the screenshot scrolls, no liveUrl = no "Open live demo" button.
 * The type and the three points shown beside a store are in HOME_COPY, under demos.stores.<id>.
 */
export const DEMOS = ["meva", "bustaniya", "holey", "vitrine"].map((id) => {
  const theme = THEMES.find((item) => item.id === id);
  return {
    id,
    name: theme.name,
    type: theme.category,
    domain: theme.domain,
    desktopShot: `/home/demos/${id}-desktop.webp`,
    mobileShot: `/home/demos/${id}-mobile.webp`,
    scrollVideo: "",
    beforeShot: "",
    liveUrl: `/themes?demo=${id}`,
  };
});

/* Labels of this design. The sales story is in pitchCopy.js, plan texts in pricing/pricingCopy.js, the rest in landing/landingCopy.js. */
export const HOME_COPY = {
  en: {
    nav: { product: "Product", how: "How it works", themes: "Themes", demos: "Demos", compare: "Compare", pricing: "Pricing", faq: "FAQ", more: "More" },
    toDark: "Switch to dark mode",
    toLight: "Switch to light mode",
    openMenu: "Open menu",
    closeMenu: "Close menu",
    language: "Language",
    // Every link to /start says this. The same words are in pitchCopy.js, sticky.start.
    cta: "Get a demo call",
    askWhatsapp: "Chat on WhatsApp",
    liveDemos: "Demo stores",
    demos: {
      tag: "Store demos",
      title: ["See a store for your kind of shop.", "Open it and click around."],
      lead: "These are demo stores we built, not client stores. Pick the one closest to your shop and imagine your name and products on it.",
      choose: "Show in the frames",
      before: "Your current page",
      after: "MadeMinds theme",
      example: "Example of a typical store page",
      markers: [
        "Sticky add to cart",
        "Trust badges",
        "WhatsApp order"
      ],
      live: "Live demo",
      open: "Open live demo",
      transform: "Already have a store? We rebuild it to sell more easily",
      link: "Your store link",
      platform: "Platform",
      platforms: [
        "Shopify",
        "WooCommerce",
        "Daraz shop",
        "Instagram only",
        "Other"
      ],
      send: "Send on WhatsApp",
      badLink: "Please enter the full link, starting with http:// or https://",
      note: "We keep your products, brand and domain. You see the new design before anything goes live.",
      summary: "{name}, a {type} demo store on a MadeMinds theme, shown on a laptop and a phone.",
      stores: {
        bustaniya: {
          type: "Fashion",
          points: [
            "Colour variants and a lookbook",
            "Quick-view cart",
            "Cash on delivery checkout"
          ]
        },
        vitrine: {
          type: "3D store (premium)",
          points: ["Walk around a 3D shop","Drag to look, tap to buy","For brands that want something special"]
        },
        holey: {
          type: "Food & grocery",
          points: [
            "Build a box of six",
            "Pick a pickup slot",
            "Order ahead"
          ]
        },
        meva: {
          type: "Dry fruits",
          points: ["Sell by weight", "Customers build a gift box", "Pack date on every item"]
        }
      }
    },
    cro: {
      title: ["Built for orders,", "not just for likes"],
      before: "Before",
      after: "After",
      slider: "Compare a plain product page with one built to sell",
      showing: "Showing {n}% of the after design",
      markers: ["Big gallery, first thing seen", "Price and variants near the top", "Trust badges under the price", "Buy button always on screen", "One-page checkout", "WhatsApp chat one tap away"],
      tap: "Tap a number to see what it does.",
      why: ["Customers look at the photo first, so it gets the most room.","No scrolling to find the price or the sizes.","Cash on delivery, returns and secure checkout, right where people decide.","The button stays in reach, however far they scroll.","Name, phone and city on one short page.","A question gets an answer before the customer leaves."],
    },
    pricing: {
      tag: "Pricing",
      title: "One setup fee. One small monthly fee.",
      lead: "50% of the setup fee to start, the rest at launch. We take no percentage of your sales. Taxes excluded.",
      monthly: "Monthly",
      yearly: "Annual",
      billing: "Pay annually",
      question: "How many orders a month?",
      orders: "{n} orders a month",
      fits: "{plan} fits",
      perMonth: "/ month",
    },
    faq: {
      unsure: "Still unsure?",
      ask: "Ask us on WhatsApp",
    },
    blurb: "We build online stores for shops that are not online yet, and look after them every month.",
    footer: { legal: "Legal", terms: "Terms of service", privacy: "Privacy policy", refund: "Refund policy", contact: "Contact us", email: "Email", features: "Features", about: "About", sdk: "Storefront SDK" },
  },

  ar: {
    nav: { product: "المنتج", how: "كيف يعمل", themes: "القوالب", demos: "العروض", compare: "المقارنة", pricing: "الأسعار", faq: "الأسئلة", more: "المزيد" },
    toDark: "التبديل إلى الوضع الداكن",
    toLight: "التبديل إلى الوضع الفاتح",
    openMenu: "افتح القائمة",
    closeMenu: "أغلق القائمة",
    language: "اللغة",
    // Every link to /start says this. The same words are in pitchCopy.js, sticky.start.
    cta: "اطلب مكالمة عرض",
    askWhatsapp: "تواصل عبر واتساب",
    liveDemos: "متاجر تجريبية",
    demos: {
      tag: "متاجر تجريبية",
      title: ["شاهد متجرًا لنوع نشاطك.", "افتحه وتجوّل فيه."],
      lead: "هذه متاجر تجريبية بنيناها وليست متاجر عملاء. اختر الأقرب إلى متجرك وتخيّل اسمك ومنتجاتك عليه.",
      choose: "ما يظهر على الشاشات",
      before: "صفحتك الحالية",
      after: "قالب MadeMinds",
      example: "مثال لصفحة متجر عادية",
      markers: [
        "زر سلة ثابت",
        "شارات الثقة",
        "طلب عبر واتساب"
      ],
      live: "عرض مباشر",
      open: "افتح العرض المباشر",
      transform: "لديك متجر بالفعل؟ نعيد بناءه ليسهل الشراء منه",
      link: "رابط متجرك",
      platform: "المنصة",
      platforms: [
        "Shopify",
        "WooCommerce",
        "متجر Daraz",
        "إنستغرام فقط",
        "أخرى"
      ],
      send: "أرسل عبر واتساب",
      badLink: "اكتب الرابط كاملًا، بدءًا من http:// أو https://",
      note: "نحافظ على منتجاتك وعلامتك ونطاقك. ترى التصميم الجديد قبل نشر أي شيء.",
      summary: "{name}، متجر تجريبي ({type}) على قالب من MadeMinds، معروض على حاسوب محمول وهاتف.",
      stores: {
        bustaniya: {
          type: "أزياء",
          points: [
            "ألوان متعددة ولوك بوك",
            "سلة بعرض سريع",
            "الدفع عند الاستلام"
          ]
        },
        vitrine: {
          type: "متجر ثلاثي الأبعاد (مميز)",
          points: ["تجوّل داخل متجر ثلاثي الأبعاد","اسحب للمشاهدة واضغط للشراء","للعلامات التي تريد شيئًا خاصًا"]
        },
        holey: {
          type: "أطعمة وبقالة",
          points: [
            "كوّن علبة من ست قطع",
            "اختر موعد الاستلام",
            "اطلب مسبقًا"
          ]
        },
        meva: {
          type: "فواكه مجففة",
          points: ["البيع بالوزن", "علبة هدايا يصممها العميل", "تاريخ التعبئة على كل منتج"]
        }
      }
    },
    cro: {
      title: ["مبني للطلبات،", "لا للإعجابات فقط"],
      before: "قبل",
      after: "بعد",
      slider: "قارن صفحة منتج عادية بصفحة مصممة للبيع",
      showing: "يظهر {n}% من التصميم بعد التحسين",
      markers: ["معرض كبير أول ما يُرى", "السعر والخيارات في الأعلى", "شارات الثقة تحت السعر", "زر الشراء ظاهر دائمًا", "دفع في صفحة واحدة", "واتساب على بُعد نقرة"],
      tap: "اضغط رقمًا لترى فائدته.",
      why: ["ينظر العميل إلى الصورة أولًا، لذلك نعطيها أكبر مساحة.","لا حاجة إلى التمرير لمعرفة السعر أو المقاسات.","الدفع عند الاستلام والإرجاع والدفع الآمن، حيث يقرر العميل.","يبقى الزر قريبًا مهما نزل العميل في الصفحة.","الاسم والهاتف والمدينة في صفحة قصيرة واحدة.","يحصل العميل على جواب قبل أن يغادر."],
    },
    pricing: {
      tag: "الأسعار",
      title: "رسوم إعداد واحدة. ورسوم شهرية بسيطة.",
      lead: "50% من رسوم الإعداد للبدء والباقي عند الإطلاق. لا نأخذ أي نسبة من مبيعاتك. الأسعار لا تشمل الضرائب.",
      monthly: "شهري",
      yearly: "سنوي",
      billing: "الدفع سنويًا",
      question: "كم طلبًا لديك في الشهر؟",
      orders: "{n} طلب شهريًا",
      fits: "تناسبك {plan}",
      perMonth: "/ شهريًا",
    },
    faq: {
      unsure: "ما زلت مترددًا؟",
      ask: "اسألنا على واتساب",
    },
    blurb: "نبني متاجر إلكترونية للمحلات التي ليست على الإنترنت بعد، ونعتني بها كل شهر.",
    footer: { legal: "قانوني", terms: "شروط الخدمة", privacy: "سياسة الخصوصية", refund: "سياسة الاسترداد", contact: "تواصل معنا", email: "البريد", features: "المزايا", about: "من نحن", sdk: "Storefront SDK" },
  },

  es: {
    nav: { product: "Producto", how: "Cómo funciona", themes: "Temas", demos: "Demos", compare: "Comparar", pricing: "Precios", faq: "FAQ", more: "Más" },
    toDark: "Cambiar a modo oscuro",
    toLight: "Cambiar a modo claro",
    openMenu: "Abrir menú",
    closeMenu: "Cerrar menú",
    language: "Idioma",
    // Every link to /start says this. The same words are in pitchCopy.js, sticky.start.
    cta: "Pedir una demo",
    askWhatsapp: "Escríbenos por WhatsApp",
    liveDemos: "Tiendas demo",
    demos: {
      tag: "Tiendas demo",
      title: ["Mira una tienda para tu tipo de negocio.", "Ábrela y recórrela."],
      lead: "Son tiendas demo que hicimos nosotros, no de clientes. Elige la más parecida e imagina tu nombre y tus productos.",
      choose: "Mostrar en las pantallas",
      before: "Tu página actual",
      after: "Tema MadeMinds",
      example: "Ejemplo de una tienda típica",
      markers: [
        "Botón de compra fijo",
        "Sellos de confianza",
        "Pedido por WhatsApp"
      ],
      live: "Demo en vivo",
      open: "Abrir demo en vivo",
      transform: "¿Ya tienes tienda? La rehacemos para que comprar sea fácil",
      link: "Enlace de tu tienda",
      platform: "Plataforma",
      platforms: [
        "Shopify",
        "WooCommerce",
        "Tienda Daraz",
        "Solo Instagram",
        "Otra"
      ],
      send: "Enviar por WhatsApp",
      badLink: "Escribe el enlace completo, empezando por http:// o https://",
      note: "Mantenemos tus productos, tu marca y tu dominio. Ves el nuevo diseño antes de publicar nada.",
      summary: "{name}, tienda demo de {type} con un tema de MadeMinds, en un portátil y un móvil.",
      stores: {
        bustaniya: {
          type: "Moda",
          points: [
            "Variantes de color y lookbook",
            "Carrito de vista rápida",
            "Pago contra reembolso"
          ]
        },
        vitrine: {
          type: "Tienda 3D (premium)",
          points: ["Pasea por una tienda 3D","Arrastra para mirar, toca para comprar","Para marcas que buscan algo especial"]
        },
        holey: {
          type: "Comida y supermercado",
          points: [
            "Arma una caja de seis",
            "Elige la hora de recogida",
            "Pide por adelantado"
          ]
        },
        meva: {
          type: "Frutos secos",
          points: ["Venta por peso", "Caja de regalo a medida", "Fecha de envasado"]
        }
      }
    },
    cro: {
      title: ["Hecha para pedidos,", "no solo para likes"],
      before: "Antes",
      after: "Después",
      slider: "Compara una página normal con una hecha para vender",
      showing: "Se muestra el {n}% del diseño final",
      markers: ["Galería grande, lo primero que se ve", "Precio y variantes arriba", "Sellos de confianza bajo el precio", "Botón de compra siempre visible", "Pago en una página", "WhatsApp a un toque"],
      tap: "Toca un número para ver qué hace.",
      why: ["El cliente mira primero la foto, así que ocupa más espacio.","El precio y las tallas se ven sin bajar.","Contra reembolso, devoluciones y pago seguro, justo donde se decide.","El botón sigue a mano por mucho que bajen.","Nombre, teléfono y ciudad en una sola página corta.","La duda se resuelve antes de que el cliente se vaya."],
    },
    pricing: {
      tag: "Precios",
      title: "Un pago inicial. Una pequeña cuota mensual.",
      lead: "50% del pago inicial para empezar y el resto al publicar. No cobramos porcentaje de tus ventas. Impuestos no incluidos.",
      monthly: "Mensual",
      yearly: "Anual",
      billing: "Pagar el año",
      question: "¿Cuántos pedidos al mes?",
      orders: "{n} pedidos al mes",
      fits: "Te va bien {plan}",
      perMonth: "/ mes",
    },
    faq: {
      unsure: "¿Aún con dudas?",
      ask: "Pregúntanos por WhatsApp",
    },
    blurb: "Construimos tiendas online para negocios que aún no están en internet y las cuidamos cada mes.",
    footer: { legal: "Legal", terms: "Términos del servicio", privacy: "Política de privacidad", refund: "Política de reembolso", contact: "Contacto", email: "Email", features: "Funciones", about: "Nosotros", sdk: "Storefront SDK" },
  },
};

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? "");
