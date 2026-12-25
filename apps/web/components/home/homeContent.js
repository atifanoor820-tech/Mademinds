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
  // Real stores built on Mademinds, with their permission: [{ name: "Store", src: "/clients/store.svg" }]
  CLIENT_LOGOS: [],
  // Real customers only: [{ name: "", store: "", city: "", quote: "", stat: "" }]
  REVIEWS: [],
  OG_IMAGE: "/home/og.png",
};

/*
 * Facts that still have to be filled in. While one is empty, the part of the page that needs it hides itself
 * (an empty price reads "Ask for price" and opens WhatsApp). Prices are plain text, e.g. "14,999".
 */
export const CONTENT = {
  PRICE_LAUNCH_MONTHLY: "",
  PRICE_GROWTH_MONTHLY: "",
  PRICE_SCALE_MONTHLY: "",
  // Per month, billed yearly.
  PRICE_LAUNCH_YEARLY: "",
  PRICE_GROWTH_YEARLY: "",
  PRICE_SCALE_YEARLY: "",
  CURRENCY_LABEL: "Rs",
  SETUP_FEE: "",
  // Empty = "12 months for the price of 10" in the visitor's language.
  YEARLY_NOTE: "",
  // The answer to "Can I cancel my subscription?".
  CANCEL_POLICY: "",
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
export const DEMOS = ["bustaniya", "holey", "nikey"].map((id) => {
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

/* Text that is new on this page. Everything else still comes from landing/landingCopy.js and pricing/pricingCopy.js. */
export const HOME_COPY = {
  en: {
    nav: { product: "Product", how: "How it works", themes: "Themes", demos: "Demos", compare: "Compare", pricing: "Pricing", faq: "FAQ", more: "More" },
    toDark: "Switch to dark mode",
    toLight: "Switch to light mode",
    openMenu: "Open menu",
    closeMenu: "Close menu",
    language: "Language",
    cta: "Get my store built",
    askWhatsapp: "Chat on WhatsApp",
    hero: {
      badge: "CRO-optimized stores · built by our team",
      title: ["Stores built to sell,", "not just to look good"],
      sub: "Our team designs, builds and keeps improving your store for conversion, so more visitors turn into real orders. One monthly subscription, nothing to set up yourself.",
      themes: "See live themes",
      liveThemes: "Live themes",
    },
    trusted: "Registered with",
    themes: {
      tag: "Themes",
      title: ["Sell everywhere people shop.", "Themes ready to launch."],
      lead: "Every theme is built for conversion first, then made to look like your brand. Locally and globally.",
      live: "Live demo",
      fashion: { title: "Fashion & boutiques: Bustaniya", body: "Colour variants, a lookbook and a checkout that stays one tap away." },
      food: {
        title: "Food & grocery: Holey",
        body: "Quick reorders, delivery slots and COD checks built in.",
        steps: [
          { title: "Browse", sub: "Weekly basket", say: "looks good" },
          { title: "Add to cart", sub: "Sticky buy button", say: "add it" },
          { title: "Order placed", sub: "COD verified", say: "dispatched" },
        ],
        tags: ["name", "phone", "city", "slot"],
      },
      street: {
        title: "Streetwear & any brand: Nikey",
        body: "A hanging rail, “Shop the look” and pages tuned to sell.",
        trend: "Conversion trend",
        example: "Illustrative example",
        visitors: "visitors",
        orders: "orders",
      },
      all: "See all themes",
    },
    demos: {
      tag: "Store demos",
      title: [
        "Transform your existing",
        "theme page"
      ],
      lead: "Already have a store? Send us the link. We rebuild it on a Mademinds theme made for conversion, and keep your products, brand and domain.",
      choose: "Show in the frames",
      before: "Your current page",
      after: "Mademinds theme",
      example: "Example of a typical store page",
      markers: [
        "Sticky add to cart",
        "Trust badges",
        "WhatsApp order"
      ],
      live: "Live demo",
      open: "Open live demo",
      transform: "Transform my existing theme page",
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
      summary: "{name}, a {type} demo store on a Mademinds theme, shown on a laptop and a phone.",
      stores: {
        bustaniya: {
          type: "Fashion",
          points: [
            "Colour variants and a lookbook",
            "Quick-view cart",
            "Cash on delivery checkout"
          ]
        },
        holey: {
          type: "Food & grocery",
          points: [
            "Build a box of six",
            "Pick a pickup slot",
            "Order ahead"
          ]
        },
        nikey: {
          type: "Streetwear",
          points: [
            "Shop the look on a hanging rail",
            "A 3D sneaker wheel",
            "Editorial sliders"
          ]
        }
      }
    },
    layers: { title: "Three layers between a click and settled cash", names: ["Store build", "Fulfilment", "Reconciliation"] },
    cro: {
      title: ["Built for orders,", "not just for likes"],
      before: "Before",
      after: "After",
      slider: "Compare a plain product page with a CRO-optimized one",
      showing: "Showing {n}% of the after design",
      markers: ["Big gallery, first thing seen", "Price and variants near the top", "Trust badges under the price", "Buy button always on screen", "One-page checkout", "WhatsApp chat one tap away"],
      points: ["Fast pages on mobile data", "Sticky add to cart", "Trust badges where people decide", "COD confirm on WhatsApp", "One-page checkout", "We keep testing and improving every month"],
    },
    compare: { title: "Shopify, Salla and Zid give you tools. We give you a finished store.", ourPrice: "Monthly subscription" },
    pricing: {
      tag: "Pricing",
      title: "One simple monthly subscription",
      lead: "Your store, built and improved by our team. Taxes excluded.",
      monthly: "Monthly",
      yearly: "Yearly",
      billing: "Pay yearly",
      question: "How many orders a month?",
      orders: "{n} orders a month",
      fits: "{plan} fits",
      perMonth: "/ month",
      ask: "Ask for price",
      setup: "One-time setup: {fee}",
      ctas: { launch: "Start with Launch", growth: "Start with Growth", scale: "Talk to us about Scale" },
    },
    faq: {
      croQ: "What does CRO-optimized mean?",
      croA: "We build every page around one goal, turning visitors into orders: fast mobile pages, a clear price and buy button, trust marks where people decide, COD confirmation on WhatsApp and a short checkout. Then we keep improving it every month.",
      cancelQ: "Can I cancel my subscription?",
      unsure: "Still unsure?",
      ask: "Ask us on WhatsApp",
    },
    closing: "Close the laptop with every order already dispatched",
    blurb: "We build CRO-optimized online stores, keep improving them, and give you one workspace to run them, on one monthly subscription.",
    footer: { legal: "Legal", terms: "Terms of service", privacy: "Privacy policy", refund: "Refund policy", contact: "Contact us", email: "Email", features: "Features", about: "About", sdk: "Storefront SDK" },
  },

  ar: {
    nav: { product: "المنتج", how: "كيف يعمل", themes: "القوالب", demos: "العروض", compare: "المقارنة", pricing: "الأسعار", faq: "الأسئلة", more: "المزيد" },
    toDark: "التبديل إلى الوضع الداكن",
    toLight: "التبديل إلى الوضع الفاتح",
    openMenu: "افتح القائمة",
    closeMenu: "أغلق القائمة",
    language: "اللغة",
    cta: "ابنوا متجري",
    askWhatsapp: "تواصل عبر واتساب",
    hero: {
      badge: "متاجر محسّنة للتحويل · يبنيها فريقنا",
      title: ["متاجر مبنية لتبيع،", "لا لتبدو جميلة فقط"],
      sub: "يصمم فريقنا متجرك ويبنيه ويواصل تحسينه لرفع التحويل، فيصبح عدد أكبر من الزوار طلبات حقيقية. اشتراك شهري واحد، ولا شيء عليك إعداده بنفسك.",
      themes: "شاهد القوالب المباشرة",
      liveThemes: "قوالب مباشرة",
    },
    trusted: "مسجّلون لدى",
    themes: {
      tag: "القوالب",
      title: ["بِع في كل مكان يتسوق فيه عملاؤك.", "قوالب جاهزة للإطلاق."],
      lead: "كل قالب مبني للتحويل أولًا، ثم يُصمم ليشبه علامتك. محليًا وعالميًا.",
      live: "عرض مباشر",
      fashion: { title: "الأزياء والبوتيكات: Bustaniya", body: "ألوان متعددة، ولوك بوك، ودفع لا يبعد أكثر من نقرة." },
      food: {
        title: "الأطعمة والبقالة: Holey",
        body: "إعادة طلب سريعة، ومواعيد توصيل، وتأكيد الدفع عند الاستلام.",
        steps: [
          { title: "تصفّح", sub: "سلة الأسبوع", say: "يبدو رائعًا" },
          { title: "أضف للسلة", sub: "زر شراء ثابت", say: "أضفه" },
          { title: "تم الطلب", sub: "تم تأكيد COD", say: "تم الشحن" },
        ],
        tags: ["الاسم", "الهاتف", "المدينة", "الموعد"],
      },
      street: {
        title: "أزياء الشارع وأي علامة: Nikey",
        body: "علّاقة ملابس، و«تسوّق الإطلالة»، وصفحات مضبوطة للبيع.",
        trend: "اتجاه التحويل",
        example: "مثال توضيحي",
        visitors: "زائر",
        orders: "طلب",
      },
      all: "كل القوالب",
    },
    demos: {
      tag: "متاجر تجريبية",
      title: [
        "حوّل صفحة متجرك",
        "الحالية"
      ],
      lead: "لديك متجر بالفعل؟ أرسل لنا الرابط. نعيد بناءه على قالب من Mademinds مصمم للتحويل، ونحافظ على منتجاتك وعلامتك ونطاقك.",
      choose: "ما يظهر على الشاشات",
      before: "صفحتك الحالية",
      after: "قالب Mademinds",
      example: "مثال لصفحة متجر عادية",
      markers: [
        "زر سلة ثابت",
        "شارات الثقة",
        "طلب عبر واتساب"
      ],
      live: "عرض مباشر",
      open: "افتح العرض المباشر",
      transform: "حوّلوا صفحة متجري الحالية",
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
      summary: "{name}، متجر تجريبي ({type}) على قالب من Mademinds، معروض على حاسوب محمول وهاتف.",
      stores: {
        bustaniya: {
          type: "أزياء",
          points: [
            "ألوان متعددة ولوك بوك",
            "سلة بعرض سريع",
            "الدفع عند الاستلام"
          ]
        },
        holey: {
          type: "أطعمة وبقالة",
          points: [
            "كوّن علبة من ست قطع",
            "اختر موعد الاستلام",
            "اطلب مسبقًا"
          ]
        },
        nikey: {
          type: "أزياء الشارع",
          points: [
            "تسوّق الإطلالة من علّاقة الملابس",
            "عجلة أحذية ثلاثية الأبعاد",
            "شرائح تحريرية"
          ]
        }
      }
    },
    layers: { title: "ثلاث طبقات بين النقرة واستلام الأرباح", names: ["بناء المتجر", "تجهيز الطلبات", "تسوية المدفوعات"] },
    cro: {
      title: ["مبني للطلبات،", "لا للإعجابات فقط"],
      before: "قبل",
      after: "بعد",
      slider: "قارن صفحة منتج عادية بصفحة محسّنة للتحويل",
      showing: "يظهر {n}% من التصميم بعد التحسين",
      markers: ["معرض كبير أول ما يُرى", "السعر والخيارات في الأعلى", "شارات الثقة تحت السعر", "زر الشراء ظاهر دائمًا", "دفع في صفحة واحدة", "واتساب على بُعد نقرة"],
      points: ["صفحات سريعة على بيانات الجوال", "زر سلة ثابت", "شارات ثقة حيث يُتخذ القرار", "تأكيد الدفع عند الاستلام عبر واتساب", "دفع في صفحة واحدة", "نختبر ونحسّن كل شهر"],
    },
    compare: { title: "Shopify وسلة وزد تعطيك أدوات. نحن نعطيك متجرًا جاهزًا.", ourPrice: "اشتراك شهري" },
    pricing: {
      tag: "الأسعار",
      title: "اشتراك شهري واحد وبسيط",
      lead: "متجرك، يبنيه فريقنا ويواصل تحسينه. الأسعار لا تشمل الضرائب.",
      monthly: "شهري",
      yearly: "سنوي",
      billing: "الدفع سنويًا",
      question: "كم طلبًا لديك في الشهر؟",
      orders: "{n} طلب شهريًا",
      fits: "تناسبك {plan}",
      perMonth: "/ شهريًا",
      ask: "اسأل عن السعر",
      setup: "إعداد لمرة واحدة: {fee}",
      ctas: { launch: "ابدأ مع Launch", growth: "ابدأ مع Growth", scale: "تحدث معنا عن Scale" },
    },
    faq: {
      croQ: "ما معنى متجر محسّن للتحويل (CRO)؟",
      croA: "نبني كل صفحة حول هدف واحد هو تحويل الزوار إلى طلبات: صفحات سريعة على الجوال، وسعر وزر شراء واضحان، وعلامات ثقة حيث يُتخذ القرار، وتأكيد الدفع عند الاستلام عبر واتساب، ودفع مختصر. ثم نواصل تحسينها كل شهر.",
      cancelQ: "هل يمكنني إلغاء اشتراكي؟",
      unsure: "ما زلت مترددًا؟",
      ask: "اسألنا على واتساب",
    },
    closing: "أغلق الحاسوب وكل طلباتك قد شُحنت بالفعل",
    blurb: "نبني متاجر إلكترونية محسّنة للتحويل ونواصل تحسينها، ونعطيك لوحة واحدة لإدارتها، باشتراك شهري واحد.",
    footer: { legal: "قانوني", terms: "شروط الخدمة", privacy: "سياسة الخصوصية", refund: "سياسة الاسترداد", contact: "تواصل معنا", email: "البريد", features: "المزايا", about: "من نحن", sdk: "Storefront SDK" },
  },

  es: {
    nav: { product: "Producto", how: "Cómo funciona", themes: "Temas", demos: "Demos", compare: "Comparar", pricing: "Precios", faq: "FAQ", more: "Más" },
    toDark: "Cambiar a modo oscuro",
    toLight: "Cambiar a modo claro",
    openMenu: "Abrir menú",
    closeMenu: "Cerrar menú",
    language: "Idioma",
    cta: "Quiero mi tienda",
    askWhatsapp: "Escríbenos por WhatsApp",
    hero: {
      badge: "Tiendas optimizadas para CRO · hechas por nuestro equipo",
      title: ["Tiendas hechas para vender,", "no solo para verse bien"],
      sub: "Nuestro equipo diseña, construye y sigue mejorando tu tienda para convertir, y así más visitas acaban en pedidos reales. Una sola suscripción mensual, sin nada que configurar.",
      themes: "Ver temas en vivo",
      liveThemes: "Temas en vivo",
    },
    trusted: "Registrados en",
    themes: {
      tag: "Temas",
      title: ["Vende donde compran tus clientes.", "Temas listos para lanzar."],
      lead: "Cada tema se crea primero para convertir y después para parecerse a tu marca. Local y globalmente.",
      live: "Demo en vivo",
      fashion: { title: "Moda y boutiques: Bustaniya", body: "Variantes de color, un lookbook y un pago siempre a un toque." },
      food: {
        title: "Comida y supermercado: Holey",
        body: "Recompra rápida, franjas de entrega y verificación contra reembolso.",
        steps: [
          { title: "Explorar", sub: "Cesta semanal", say: "se ve bien" },
          { title: "Añadir", sub: "Botón fijo", say: "añádelo" },
          { title: "Pedido hecho", sub: "COD verificado", say: "despachado" },
        ],
        tags: ["nombre", "teléfono", "ciudad", "franja"],
      },
      street: {
        title: "Streetwear y cualquier marca: Nikey",
        body: "Un perchero, “Compra el look” y páginas afinadas para vender.",
        trend: "Tendencia de conversión",
        example: "Ejemplo ilustrativo",
        visitors: "visitas",
        orders: "pedidos",
      },
      all: "Ver todos los temas",
    },
    demos: {
      tag: "Tiendas demo",
      title: [
        "Transforma la página",
        "de tu tienda actual"
      ],
      lead: "¿Ya tienes una tienda? Envíanos el enlace. La rehacemos sobre un tema de Mademinds pensado para convertir y mantenemos tus productos, tu marca y tu dominio.",
      choose: "Mostrar en las pantallas",
      before: "Tu página actual",
      after: "Tema Mademinds",
      example: "Ejemplo de una tienda típica",
      markers: [
        "Botón de compra fijo",
        "Sellos de confianza",
        "Pedido por WhatsApp"
      ],
      live: "Demo en vivo",
      open: "Abrir demo en vivo",
      transform: "Transformar mi página actual",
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
      summary: "{name}, tienda demo de {type} con un tema de Mademinds, en un portátil y un móvil.",
      stores: {
        bustaniya: {
          type: "Moda",
          points: [
            "Variantes de color y lookbook",
            "Carrito de vista rápida",
            "Pago contra reembolso"
          ]
        },
        holey: {
          type: "Comida y supermercado",
          points: [
            "Arma una caja de seis",
            "Elige la hora de recogida",
            "Pide por adelantado"
          ]
        },
        nikey: {
          type: "Streetwear",
          points: [
            "Compra el look en un perchero",
            "Rueda de zapatillas en 3D",
            "Sliders editoriales"
          ]
        }
      }
    },
    layers: { title: "Tres capas entre un clic y el dinero en tu banco", names: ["Creación de la tienda", "Preparación de pedidos", "Conciliación"] },
    cro: {
      title: ["Hecha para pedidos,", "no solo para likes"],
      before: "Antes",
      after: "Después",
      slider: "Compara una página normal con una optimizada para CRO",
      showing: "Se muestra el {n}% del diseño final",
      markers: ["Galería grande, lo primero que se ve", "Precio y variantes arriba", "Sellos de confianza bajo el precio", "Botón de compra siempre visible", "Pago en una página", "WhatsApp a un toque"],
      points: ["Páginas rápidas con datos móviles", "Botón de compra fijo", "Confianza donde se decide", "Confirmación COD por WhatsApp", "Pago en una sola página", "Probamos y mejoramos cada mes"],
    },
    compare: { title: "Shopify, Salla y Zid te dan herramientas. Nosotros, una tienda terminada.", ourPrice: "Suscripción mensual" },
    pricing: {
      tag: "Precios",
      title: "Una sola suscripción mensual",
      lead: "Tu tienda, creada y mejorada por nuestro equipo. Impuestos no incluidos.",
      monthly: "Mensual",
      yearly: "Anual",
      billing: "Pagar el año",
      question: "¿Cuántos pedidos al mes?",
      orders: "{n} pedidos al mes",
      fits: "Te va bien {plan}",
      perMonth: "/ mes",
      ask: "Consultar precio",
      setup: "Configuración única: {fee}",
      ctas: { launch: "Empezar con Launch", growth: "Empezar con Growth", scale: "Hablemos de Scale" },
    },
    faq: {
      croQ: "¿Qué significa optimizada para CRO?",
      croA: "Creamos cada página con un solo objetivo, convertir visitas en pedidos: páginas móviles rápidas, precio y botón de compra claros, señales de confianza donde se decide, confirmación COD por WhatsApp y un pago corto. Después la seguimos mejorando cada mes.",
      cancelQ: "¿Puedo cancelar mi suscripción?",
      unsure: "¿Aún con dudas?",
      ask: "Pregúntanos por WhatsApp",
    },
    closing: "Cierra el portátil con todos los pedidos ya despachados",
    blurb: "Creamos tiendas online optimizadas para CRO, las seguimos mejorando y te damos un solo panel para gestionarlas, con una única suscripción mensual.",
    footer: { legal: "Legal", terms: "Términos del servicio", privacy: "Política de privacidad", refund: "Política de reembolso", contact: "Contacto", email: "Email", features: "Funciones", about: "Nosotros", sdk: "Storefront SDK" },
  },
};

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? "");
