export const LANDING_LANGUAGES = [
  { code: "en", short: "EN", label: "English", native: "English", dir: "ltr" },
  { code: "ar", short: "AR", label: "Arabic", native: "العربية", dir: "rtl" },
  { code: "es", short: "ES", label: "Spanish", native: "Español", dir: "ltr" },
];

export const LANDING_COPY = {
  en: {
    dir: "ltr",
    header: {
      tagline: "Powered by Nexthorne PVT LTD",
      launch: "Launch",
      store: "store",
      signIn: "Sign in",
      workspace: "Workspace",
      menu: [
        { href: "#product", label: "Product", sub: "Workspace" },
        { href: "#how-it-works", label: "How it works", sub: "3 layers" },
        { href: "#why", label: "Compare", sub: "vs Shopify, Salla & Zid" },
        { href: "#global", label: "Global reach", sub: "3D globe" },
        { href: "#integrations", label: "Integrations", sub: "12+ tools" },
        { href: "#security", label: "Security", sub: "Isolated" },
        { href: "#pricing", label: "Pricing", sub: "$50 once" },
        { href: "#faq", label: "Questions", sub: "FAQ" },
      ],
      extraLinks: [
        { href: "/themes", label: "Themes", sub: "Live demos" },
        { href: "/docs", label: "Developer docs", sub: "API & SDK" },
      ],
    },
    hero: {
      title: "What would you build if your entire store ran from one calm screen?",
      sub: "MadeMinds powers storefronts, multi-warehouse inventory, COD verification and courier settlements across seven markets — for a single $50.",
      cta: "Launch your store — $50",
      scroll: "Scroll",
      toOpen: "to open",
      seeInAction: "See it in action",
    },
    trusted: "Verified & registered with leading global platforms & chambers of commerce",
    liveProjects: {
      phrases: [
        "Sell everywhere people shop.",
        "Themes ready to launch.",
        "Locally and globally.",
      ],
      liveTag: "Theme",
      pill: "Live demo",
      openDemo: "Open live demo",
      allThemes: "See all themes",
    },
    layers: {
      title: "Three layers between a click and settled cash",
      items: [
        {
          num: "1",
          plateLabel: "Your storefronts & channels",
          title: "Launch your catalog in one afternoon",
          body: "Pick your store category, connect a custom domain with instant SSL, and publish in five languages with localized currencies.",
        },
        {
          num: "2",
          plateLabel: "Unified CommerceOS engine",
          title: "Verify, pick, pack and dispatch",
          body: "Every order flows into one calm workspace — stock reserves automatically, COD risk checks run, and courier labels print in bulk.",
        },
        {
          num: "3",
          plateLabel: "Settled cash & live margins",
          title: "Reconcile payouts and scale cleanly",
          body: "Track delivered parcels, courier remittances, refunds, and real unit economics across all seven markets without spreadsheets.",
        },
      ],
    },
    compare: {
      title: "Shopify, Salla and Zid give you tools. We give you a finished store.",
      lead: "On DIY platforms, building the store is your job. With MadeMinds, it's ours.",
      recommended: "Done for you",
      cta: "Get my store built",
      note: "Based on publicly available information, December 2026. Shopify, Salla and Zid are trademarks of their respective owners; MadeMinds is not affiliated with them.",
      rows: [
        ["Who builds your store", "Our team, end to end", "You do", "You do", "You do"],
        ["Pricing", "$50 one time", "Monthly subscription", "Subscription plans", "Subscription plans"],
        ["Product upload", "We upload your catalogue", "You add every product", "You add every product", "You add every product"],
        ["Time to launch", "About 72 hours", "Depends on your setup", "Depends on your setup", "Depends on your setup"],
        ["Main markets", "US, UK, GCC, Pakistan, Canada, Australia", "Global", "Saudi Arabia & GCC", "Saudi Arabia & GCC"],
        ["Support", "A dedicated person on WhatsApp", "Help center & chat", "Help center & support team", "Help center & support team"],
      ],
    },
    global: {
      eyebrow: "Real Company, Real People",
      titleLine1: "A Remote-First Team",
      titleLine2: "with a Global Vision",
      stat1: "Worldwide Markets",
      stat2: "Dedicated Experts",
      stat3: "Currencies & 5 Languages",
    },
    integrations: {
      title: "Plugs into the couriers and gateways you already use",
      lead: "MadeMinds connects directly to your payment processors, regional couriers, and storefront SDK so there is nothing to stitch together by hand.",
    },
    security: {
      title: "Your store and customer data stay yours",
      lead: "Built for serious operators who cannot afford leaking customer lists, fragile plugins, or surprise monthly platform fees.",
      cards: [
        {
          title: "Tenant-isolated workspaces",
          body: "Every brand, storefront, and warehouse ledger lives in its own isolated workspace with clean export anytime.",
        },
        {
          title: "Mandatory 2FA & RBAC",
          body: "Role-based permissions for ops, dispatch, and finance teams — backed by TOTP two-factor sign-in.",
        },
        {
          title: "Zero revenue share",
          body: "Funds settle directly from your payment processor or courier to your bank. We never hold payouts or take a cut.",
        },
        {
          title: "Custom domain & SSL",
          body: "Point your own domain with automatic HTTPS provisioning, or go live immediately on yourname.mademinds.store.",
        },
      ],
    },
    customers: {
      title: "Trusted with the orders that matter",
      lead: "Fashion houses, electronics shops, and multi-warehouse operators rely on MadeMinds every day across seven markets.",
      stories: [
        {
          initials: "AK",
          name: "Amina Khalid",
          role: "Founder · Bustaniya Atelier, Lahore",
          stat: "3.2× orders in 6 months",
          quote:
            "I was paying more for my old store subscription than for fabric. MadeMinds cost me one month of that — and our kurtas now ship to Toronto and Dubai every week.",
        },
        {
          initials: "TR",
          name: "Tariq Al-Rashid",
          role: "Operations Lead · Verve Tech, Jeddah",
          stat: "68% of sales in Arabic RTL",
          quote:
            "Proper Arabic storefront, mirrored cleanly, local cards and COD at checkout. Our customers finally trust ordering directly instead of messaging on WhatsApp.",
        },
        {
          initials: "SM",
          name: "Sana Mirza",
          role: "Director · Noor Leather, London",
          stat: "Live in 4 hours · Zero monthly bill",
          quote:
            "I sell leather goods, not software. Setting up our storefront and courier rules took one afternoon, and UK VAT plus multi-currency checkout just works.",
        },
        {
          initials: "DL",
          name: "Daniel Lim",
          role: "Co-founder · Oakline Roasters, Toronto",
          stat: "41% fewer support tickets",
          quote:
            "Orders, inventory, tracking portals, and settlements finally sit in one calm workspace. We closed five separate SaaS tabs the day we moved.",
        },
      ],
    },
    pricing: {
      title: "Pay once for your store, or scale your whole team",
      lead: "Every plan includes zero platform transaction fees, private tenant data, and instant SSL by default.",
      billYearly: "Bill ERP yearly",
      saveBadge: "Save 20%",
      plans: [
        {
          name: "Sandbox",
          desc: "Explore the full CommerceOS workspace and test checkout flows before you publish.",
          priceMonthly: "$0",
          priceYearly: "$0",
          unitMonthly: "free while building",
          unitYearly: "free while building",
          cta: "Try workspace free",
          href: "/signup",
          featured: false,
          features: [
            "Full admin workspace preview",
            "Sample catalog & COD simulator",
            "Storefront SDK & API sandbox key",
            "Upgrade to live anytime",
          ],
        },
        {
          name: "MadeMinds Store",
          badge: "Most popular",
          desc: "One payment unlocks your live storefront, hosting, SSL, and every core commerce tool.",
          priceMonthly: "$50",
          priceYearly: "$50",
          unitMonthly: "paid once · $0/mo forever",
          unitYearly: "paid once · $0/mo forever",
          cta: "Launch your store — $50",
          href: "/start",
          featured: true,
          features: [
            "Unlimited products & orders",
            "Hosting, custom domain & free SSL",
            "38 currencies & 5 languages (RTL)",
            "COD verification & courier dispatch",
            "Tax rules across 7 markets",
            "14-day no-questions full refund",
          ],
        },
        {
          name: "Multi-Brand ERP",
          desc: "For high-volume teams running multiple storefronts, warehouses, and custom ERP automation.",
          priceMonthly: "$49",
          priceYearly: "$39",
          unitMonthly: "per month",
          unitYearly: "per month · billed yearly",
          cta: "Start team workspace",
          href: "/signup",
          featured: false,
          features: [
            "Everything in MadeMinds Store",
            "Unlimited isolated brand workspaces",
            "Team RBAC roles & mandatory 2FA",
            "Real-time SSE webhooks & headless API",
            "Dedicated onboarding & SLA support",
          ],
        },
      ],
    },
    faq: {
      title: "Ask before you launch",
      lead: "Pick a question. Straight answers about pricing, COD couriers, languages, and data ownership.",
      helpCenter: "MadeMinds Help Center",
      sourcesLabel: "Sources",
      items: [
        {
          q: "Is it really $50 with no monthly fee after?",
          a: "Yes. The single $50 payment covers your storefront, hosting, checkout, SSL, and all platform updates. There is no recurring subscription for a standard store — you only pay standard payment-processor or courier charges directly to them.",
          sources: [
            { label: "Pricing breakdown", href: "/pricing" },
            { label: "Start store", href: "/start" },
          ],
        },
        {
          q: "Which couriers and COD workflows are built in?",
          a: "MadeMinds includes a native Dispatch Desk with COD risk scoring, phone verification, bulk thermal label printing, and live tracking sync for PostEx, TCS, Leopards, and DHL — plus custom webhook adapters for any regional carrier.",
          sources: [
            { label: "Courier integrations", href: "/integrations" },
            { label: "Developer docs", href: "/docs" },
          ],
        },
        {
          q: "How do the five languages and RTL layouts work?",
          a: "English, Spanish, Arabic, Urdu, and Hindi are supported natively. When a buyer switches to Arabic or Urdu, menus, product grids, prices, checkout, and transactional emails flip cleanly to right-to-left with native typography.",
          sources: [
            { label: "Browse themes", href: "/themes" },
            { label: "Features", href: "/features" },
          ],
        },
        {
          q: "Can I connect my own custom domain or headless frontend?",
          a: "Yes. Attach any custom domain with automatic SSL, or use our single-key Storefront SDK and REST API to power a bespoke Next.js or mobile storefront backed by MadeMinds inventory and order operations.",
          sources: [
            { label: "API & SDK Quickstart", href: "/docs" },
            { label: "Open workspace", href: "/workspace" },
          ],
        },
        {
          q: "How do payouts and customer data ownership work?",
          a: "Money goes straight from your connected card processor or courier settlement into your bank account — we never hold merchant funds. Every order, customer record, and catalog item is isolated to your tenant and exportable anytime.",
          sources: [
            { label: "Security overview", href: "#security" },
            { label: "About MadeMinds", href: "/about" },
          ],
        },
        {
          q: "What if I change my mind after launching?",
          a: "Every $50 store comes with an unconditional 14-day full refund. If MadeMinds isn't the cleanest way you've ever run your store, send one message and we refund you in full.",
          sources: [{ label: "Launch risk-free", href: "/start" }],
        },
      ],
    },
    closing: {
      title: "Close the laptop with every order already dispatched",
      sub: "Launch your storefront in one afternoon, connect your couriers and start taking orders across seven markets. $50 once — 14-day full refund.",
      ctaPrimary: "Launch your store — $50",
      ctaSecondary: "Open workspace",
    },
    footer: {
      blurb: "The commerce workspace where any store goes live for a single $50. Built for operators who would rather invest in inventory than software subscriptions.",
      details:
        "MadeMinds CommerceOS unifies custom multilingual storefronts, multi-warehouse inventory ledgers, automated COD risk verification, regional courier booking, and real-time P&L settlements inside one tenant-isolated platform — engineered for fast-growing e-commerce brands across North America, Europe, GCC, and South Asia.",
      credentialsLabel: "Registrations & Verified Partners",
      marketsLabel: "Operating & Selling In",
      markets: [
        { code: "US", name: "United States" },
        { code: "PK", name: "Pakistan" },
        { code: "GB", name: "United Kingdom" },
        { code: "AE", name: "UAE" },
        { code: "SA", name: "Saudi Arabia" },
        { code: "CA", name: "Canada" },
        { code: "AU", name: "Australia" },
      ],
      cols: {
        product: "Product",
        platform: "Platform",
        developers: "Developers",
        company: "Company",
      },
      rights: "© 2026 MadeMinds CommerceOS. All rights reserved.",
    },
  },

  // ==========================================================================
  // ARABIC (العربية — FULL RTL)
  // ==========================================================================
  ar: {
    dir: "rtl",
    header: {
      tagline: "Powered by Nexthorne PVT LTD",
      launch: "أطلق",
      store: "متجرك",
      signIn: "تسجيل الدخول",
      workspace: "لوحة التحكم",
      menu: [
        { href: "#product", label: "المنتج", sub: "مساحة العمل" },
        { href: "#how-it-works", label: "كيف يعمل", sub: "٣ طبقات" },
        { href: "#why", label: "المقارنة", sub: "مقابل شوبيفاي وسلة وزد" },
        { href: "#global", label: "انتشار عالمي", sub: "خريطة ٣D" },
        { href: "#integrations", label: "التكاملات", sub: "+١٢ أداة" },
        { href: "#security", label: "الأمان", sub: "معزول بالكامل" },
        { href: "#pricing", label: "الأسعار", sub: "٥٠$ لمرة واحدة" },
        { href: "#faq", label: "الأسئلة", sub: "الشائعة" },
      ],
      extraLinks: [
        { href: "/themes", label: "القوالب", sub: "عروض مباشرة" },
        { href: "/docs", label: "توثيق المطورين", sub: "API و SDK" },
      ],
    },
    hero: {
      title: "ماذا ستبني لو أُدير متجرك بالكامل من شاشة واحدة هادئة؟",
      sub: "MadeMinds يدير واجهة متجرك، المخزون متعدد المستودعات، تأكيد الدفع عند الاستلام وتسويات شركات الشحن عبر سبعة أسواق — مقابل 50$ لمرة واحدة.",
      cta: "أطلق متجرك — 50$",
      scroll: "مرّر للأسفل",
      toOpen: "للفتح",
      seeInAction: "شاهده يعمل",
    },
    trusted: "معتمدون ومسجّلون لدى أبرز المنصات العالمية وغرف التجارة",
    liveProjects: {
      phrases: [
        "بِع في كل مكان يتسوق فيه عملاؤك.",
        "قوالب جاهزة للإطلاق.",
        "محليًا وعالميًا.",
      ],
      liveTag: "قالب",
      pill: "عرض مباشر",
      openDemo: "افتح العرض المباشر",
      allThemes: "كل القوالب",
    },
    layers: {
      title: "ثلاث طبقات بين النقرة واستلام الأرباح",
      items: [
        {
          num: "١",
          plateLabel: "واجهات متجرك وقنواتك",
          title: "أطلق كتالوجك في ظهر يوم واحد",
          body: "اختر فئة متجرك، اربط نطاقك الخاص مع شهادة SSL فورية، وانشر بخمس لغات مع عملات محلية.",
        },
        {
          num: "٢",
          plateLabel: "محرك CommerceOS الموحد",
          title: "أكّد، جهّز، غلّف واشحن",
          body: "كل طلب يدخل إلى مساحة عمل هادئة — يُحجز المخزون تلقائيًا، وتُفحص طلبات COD، وتُطبع البوالص دفعة واحدة.",
        },
        {
          num: "٣",
          plateLabel: "الأرباح المسوّاة والهوامش الحقيقية",
          title: "طابق التحويلات وتوسّع بثقة",
          body: "تتبّع الطرود المسلّمة وتحويلات الشحن والمرتجعات وصافي الربح عبر سبعة أسواق دون جداول معقدة.",
        },
      ],
    },
    compare: {
      title: "Shopify وسلة وزد تعطيك أدوات. نحن نعطيك متجرًا جاهزًا.",
      lead: "في منصات البناء الذاتي، بناء المتجر مهمتك. مع MadeMinds، هو مهمتنا.",
      recommended: "ننجزه عنك",
      cta: "ابنوا متجري الآن",
      note: "بناءً على معلومات متاحة للعامة، ديسمبر 2026. Shopify وسلة وزد علامات تجارية لأصحابها؛ ولا ترتبط MadeMinds بها.",
      rows: [
        ["من يبني متجرك", "فريقنا من البداية للنهاية", "أنت", "أنت", "أنت"],
        ["التسعير", "50$ لمرة واحدة", "اشتراك شهري", "باقات اشتراك", "باقات اشتراك"],
        ["رفع المنتجات", "نرفع كتالوجك كاملًا", "تضيف كل منتج بنفسك", "تضيف كل منتج بنفسك", "تضيف كل منتج بنفسك"],
        ["وقت الإطلاق", "حوالي 72 ساعة", "حسب إعدادك", "حسب إعدادك", "حسب إعدادك"],
        ["الأسواق الرئيسية", "أمريكا، بريطانيا، الخليج، باكستان، كندا، أستراليا", "عالمي", "السعودية والخليج", "السعودية والخليج"],
        ["الدعم", "شخص مخصص على واتساب", "مركز مساعدة ومحادثة", "مركز مساعدة وفريق دعم", "مركز مساعدة وفريق دعم"],
      ],
    },
    global: {
      eyebrow: "شركة حقيقية، فريق حقيقي",
      titleLine1: "فريق عالمي يعمل عن بُعد",
      titleLine2: "برؤية تجارية بلا حدود",
      stat1: "أسواق رئيسية",
      stat2: "خبيرًا متفرغًا",
      stat3: "عملة و ٥ لغات",
    },
    integrations: {
      title: "يتصل مباشرة بشركات الشحن وبوابات الدفع التي تستخدمها",
      lead: "يتكامل MadeMinds مع بوابات الدفع وشركات التوصيل الإقليمية وواجهات API دون الحاجة لربط يدوي.",
    },
    security: {
      title: "بيانات متجرك وعملائك تبقى ملكك وحدك",
      lead: "مصمم لأصحاب المتاجر الجادين الذين لا يقبلون بتسريب بيانات عملائهم أو الاشتراكات الشهرية المفاجئة.",
      cards: [
        {
          title: "مساحات عمل معزولة بالكامل",
          body: "كل علامة تجارية ومتجر ومستودع يعمل في بيئة معزولة مع إمكانية التصدير الكامل في أي وقت.",
        },
        {
          title: "مصادقة ثنائية 2FA وصلاحيات",
          body: "صلاحيات دقيقة لفرق العمليات والشحن والمالية مدعومة بتسجيل دخول ثنائي إلزامي.",
        },
        {
          title: "٠٪ عمولة على المبيعات",
          body: "الأموال تصل مباشرة من بوابة الدفع أو شركة الشحن إلى حسابك البنكي — لا نحتجز أرباحك أبدًا.",
        },
        {
          title: "نطاقك الخاص مع SSL مجاني",
          body: "اربط نطاقك الشخصي مع تفعيل HTTPS تلقائيًا، أو ابدأ فورًا على yourname.mademinds.store.",
        },
      ],
    },
    customers: {
      title: "موثوق في الطلبات التي تصنع الفارق",
      lead: "بيوت الأزياء ومتاجر الإلكترونيات والمشغّلون يعتمدون على MadeMinds يوميًا عبر سبعة أسواق.",
      stories: [
        {
          initials: "AK",
          name: "أمينة خالد",
          role: "مؤسسة · أتيليه بستانية، لاهور",
          stat: "٣.٢× نمو الطلبات في ٦ أشهر",
          quote:
            "كنت أدفع لاشتراك متجري القديم أكثر مما أدفع للأقمشة. MadeMinds كلّفني قيمة شهر واحد فقط — ومنتجاتنا تصل الآن إلى دبي وتورونتو أسبوعيًا.",
        },
        {
          initials: "TR",
          name: "طارق الراشد",
          role: "مدير العمليات · فيرف تك، جدة",
          stat: "٦٨٪ من المبيعات بالواجهة العربية",
          quote:
            "متجر عربي احترافي بترتيب يمين-إلى-يسار مثالي، بطاقات محلية ودفع عند الاستلام. عملاؤنا يطلبون الآن مباشرة بثقة كاملة.",
        },
        {
          initials: "SM",
          name: "سناء ميرزا",
          role: "مديرة · نور للجلود، لندن",
          stat: "انطلق في ٤ ساعات · ٠$ شهريًا",
          quote:
            "أنا أبيع المنتجات الجلدية لا البرمجيات. إعداد المتجر وقواعد الشحن استغرق ظهر يوم واحد، وضرائب بريطانيا تعمل تلقائيًا.",
        },
        {
          initials: "DL",
          name: "دانيال ليم",
          role: "شريك مؤسس · أوكلاين، تورونتو",
          stat: "٤١٪ أقل في تذاكر الدعم",
          quote:
            "الطلبات والمخزون وبوابات التتبع والتسويات أصبحت أخيرًا في شاشة واحدة هادئة. أغلقنا خمسة اشتراكات منفصلة فور انتقالنا.",
        },
      ],
    },
    pricing: {
      title: "ادفع مرة واحدة لمتجرك، أو توسّع مع فريقك بالكامل",
      lead: "كل باقة تشمل ٠٪ عمولة على المبيعات وبيانات معزولة وشهادة SSL فورية.",
      billYearly: "فوترة سنوية لـ ERP",
      saveBadge: "وفّر 20%",
      plans: [
        {
          name: "تجربة مجانية",
          desc: "استكشف لوحة CommerceOS الكاملة وجرّب مسار الطلب قبل الإطلاق.",
          priceMonthly: "$0",
          priceYearly: "$0",
          unitMonthly: "مجاني أثناء البناء",
          unitYearly: "مجاني أثناء البناء",
          cta: "جرّب اللوحة مجانًا",
          href: "/signup",
          featured: false,
          features: [
            "معاينة كاملة للوحة التحكم",
            "كتالوج تجريبي ومحاكاة COD",
            "مفتاح Storefront SDK و API تجريبي",
            "ترقية للإطلاق المباشر بأي وقت",
          ],
        },
        {
          name: "متجر MadeMinds",
          badge: "الأكثر اختيارًا",
          desc: "دفعة واحدة تفتح لك متجرك المباشر والاستضافة وSSL وكل أدوات التجارة الأساسية.",
          priceMonthly: "$50",
          priceYearly: "$50",
          unitMonthly: "دفعة واحدة · 0$/شهريًا للأبد",
          unitYearly: "دفعة واحدة · 0$/شهريًا للأبد",
          cta: "أطلق متجرك — 50$",
          href: "/start",
          featured: true,
          features: [
            "منتجات وطلبات غير محدودة",
            "استضافة ونطاق مخصص وSSL مجاني",
            "٣٨ عملة و ٥ لغات مع RTL كامل",
            "تأكيد COD وربط شركات الشحن",
            "قواعد الضرائب لـ ٧ أسواق",
            "استرداد كامل خلال ١٤ يومًا دون شروط",
          ],
        },
        {
          name: "نظام ERP متعدد العلامات",
          desc: "للفرق كبيرة الحجم التي تدير عدة متاجر ومستودعات وأتمتة مخصصة.",
          priceMonthly: "$49",
          priceYearly: "$39",
          unitMonthly: "شهريًا",
          unitYearly: "شهريًا · يُدفع سنويًا",
          cta: "ابدأ مساحة الفريق",
          href: "/signup",
          featured: false,
          features: [
            "كل مميزات متجر MadeMinds",
            "مساحات عمل معزولة غير محدودة",
            "صلاحيات فريق RBAC و 2FA إلزامي",
            "ويب هوكس فورية وواجهة API متقدمة",
            "إعداد مخصص ودعم أولوية SLA",
          ],
        },
      ],
    },
    faq: {
      title: "اسأل قبل أن تطلق متجرك",
      lead: "اختر سؤالًا لتحصل على إجابة واضحة حول التسعير، شركات الشحن، اللغات وملكية البيانات.",
      helpCenter: "مركز مساعدة MadeMinds",
      sourcesLabel: "المصادر",
      items: [
        {
          q: "هل السعر فعلاً 50$ دون أي رسوم شهرية لاحقًا؟",
          a: "نعم. دفعة 50$ لمرة واحدة تغطي متجرك والاستضافة والدفع وSSL وكل التحديثات. لا يوجد اشتراك شهري للمتجر القياسي — تدفع فقط رسوم بوابة الدفع أو شركة الشحن مباشرة لهم.",
          sources: [
            { label: "تفاصيل الأسعار", href: "/pricing" },
            { label: "ابدأ متجرك", href: "/start" },
          ],
        },
        {
          q: "ما هي شركات الشحن وأنظمة الدفع عند الاستلام المدمجة؟",
          a: "يتضمن MadeMinds مكتب شحن مدمجًا مع تقييم مخاطر COD، تأكيد الهاتف، طباعة البوالص الحرارية بالجملة، وتتبع فوري مع PostEx وTCS وLeopards وDHL إضافةً لدعم Webhooks لأي ناقل محلي.",
          sources: [
            { label: "تكاملات الشحن", href: "/integrations" },
            { label: "توثيق المطورين", href: "/docs" },
          ],
        },
        {
          q: "كيف تعمل اللغات الخمس وتخطيط RTL العربي؟",
          a: "يدعم النظام العربية والإنجليزية والإسبانية والأردية والهندية أصليًا. عند اختيار العربية تنقلب القوائم والأسعار والدفع ورسائل البريد تلقائيًا من اليمين لليسار بخطوط عربية أصلية.",
          sources: [
            { label: "تصفح القوالب", href: "/themes" },
            { label: "المميزات", href: "/features" },
          ],
        },
        {
          q: "هل يمكنني ربط نطاقي الخاص أو واجهة أمامية مخصصة؟",
          a: "بالتأكيد. اربط أي نطاق تملكه مع SSL تلقائي، أو استخدم Storefront SDK وREST API لبناء واجهة Next.js أو تطبيق جوال مدعوم بمحرك MadeMinds.",
          sources: [
            { label: "دليل API السريع", href: "/docs" },
            { label: "لوحة التحكم", href: "/workspace" },
          ],
        },
        {
          q: "كيف تصلني أرباح المبيعات ومن يملك بيانات العملاء؟",
          a: "الأموال تنتقل مباشرة من بوابة الدفع أو شركة الشحن إلى حسابك البنكي ولا نحتجز أموالك أبدًا. جميع الطلبات وبيانات العملاء معزولة تمامًا وقابلة للتصدير بأي لحظة.",
          sources: [
            { label: "نظرة على الأمان", href: "#security" },
            { label: "عن MadeMinds", href: "/about" },
          ],
        },
        {
          q: "ماذا لو غيّرت رأيي بعد الإطلاق؟",
          a: "كل متجر بقيمة 50$ يشمل ضمان استرداد كامل خلال ١٤ يومًا دون أي تعقيد أو نماذج.",
          sources: [{ label: "ابدأ بدون مخاطرة", href: "/start" }],
        },
      ],
    },
    closing: {
      title: "أغلق الحاسوب وكل طلباتك قد شُحنت بالفعل",
      sub: "أطلق متجرك خلال ظهر يوم واحد، اربط شركات الشحن وابدأ باستقبال الطلبات في سبعة أسواق. 50$ لمرة واحدة مع ضمان استرداد ١٤ يومًا.",
      ctaPrimary: "أطلق متجرك — 50$",
      ctaSecondary: "افتح لوحة التحكم",
    },
    footer: {
      blurb: "منصة التجارة التي ينطلق عليها أي متجر بدفعة واحدة 50$. مبنية لأصحاب العلامات الذين يفضلون الاستثمار في البضاعة بدل اشتراكات البرمجيات.",
      details:
        "يوحّد MadeMinds CommerceOS واجهات المتاجر متعددة اللغات، إدارة المخزون عبر عدة مستودعات، تأكيد طلبات الدفع عند الاستلام، الربط الآلي مع شركات الشحن، وتسويات الأرباح الفورية في منصة واحدة معزولة بالكامل لخدمة العلامات التجارية في الخليج وأوروبا وأمريكا وجنوب آسيا.",
      credentialsLabel: "التسجيلات الرسمية والشركاء المعتمدون",
      marketsLabel: "الأسواق التي نعمل ونبيع فيها",
      markets: [
        { code: "US", name: "الولايات المتحدة" },
        { code: "PK", name: "باكستان" },
        { code: "GB", name: "المملكة المتحدة" },
        { code: "AE", name: "الإمارات" },
        { code: "SA", name: "السعودية" },
        { code: "CA", name: "كندا" },
        { code: "AU", name: "أستراليا" },
      ],
      cols: {
        product: "المنتج",
        platform: "المنصة",
        developers: "المطورون",
        company: "الشركة",
      },
      rights: "© 2026 MadeMinds CommerceOS. جميع الحقوق محفوظة.",
    },
  },

  // ==========================================================================
  // SPANISH (Español)
  // ==========================================================================
  es: {
    dir: "ltr",
    header: {
      tagline: "Powered by Nexthorne PVT LTD",
      launch: "Lanzar",
      store: "tienda",
      signIn: "Iniciar sesión",
      workspace: "Panel",
      menu: [
        { href: "#product", label: "Producto", sub: "Espacio de trabajo" },
        { href: "#how-it-works", label: "Cómo funciona", sub: "3 capas" },
        { href: "#why", label: "Comparar", sub: "vs Shopify, Salla y Zid" },
        { href: "#global", label: "Alcance global", sub: "Globo 3D" },
        { href: "#integrations", label: "Integraciones", sub: "12+ herramientas" },
        { href: "#security", label: "Seguridad", sub: "Aislado" },
        { href: "#pricing", label: "Precios", sub: "$50 pago único" },
        { href: "#faq", label: "Preguntas", sub: "FAQ" },
      ],
      extraLinks: [
        { href: "/themes", label: "Temas", sub: "Demos en vivo" },
        { href: "/docs", label: "Documentación", sub: "API y SDK" },
      ],
    },
    hero: {
      title: "¿Qué construirías si toda tu tienda funcionara desde una sola pantalla?",
      sub: "MadeMinds impulsa tu tienda online, inventario multialmacén, verificación contra reembolso y liquidaciones en siete mercados — por un único pago de $50.",
      cta: "Lanza tu tienda — $50",
      scroll: "Desliza",
      toOpen: "para abrir",
      seeInAction: "Verlo en acción",
    },
    trusted: "Verificados y registrados con plataformas globales y cámaras de comercio",
    liveProjects: {
      phrases: [
        "Vende donde compran tus clientes.",
        "Temas listos para lanzar.",
        "Local y globalmente.",
      ],
      liveTag: "Tema",
      pill: "Demo en vivo",
      openDemo: "Abrir demo en vivo",
      allThemes: "Ver todos los temas",
    },
    layers: {
      title: "Tres capas entre un clic y el dinero en tu banco",
      items: [
        {
          num: "1",
          plateLabel: "Tus tiendas y canales",
          title: "Publica tu catálogo en una tarde",
          body: "Elige tu categoría, conecta tu dominio propio con SSL automático y publica en cinco idiomas con monedas locales.",
        },
        {
          num: "2",
          plateLabel: "Motor unificado CommerceOS",
          title: "Verifica, empaca y despacha",
          body: "Cada pedido entra a un panel limpio — el stock se reserva solo, el riesgo COD se evalúa y las guías se imprimen en lote.",
        },
        {
          num: "3",
          plateLabel: "Efectivo liquidado y márgenes",
          title: "Concilia cobros y escala con calma",
          body: "Controla entregas, liquidaciones, devoluciones y márgenes reales en los siete mercados sin hojas de cálculo.",
        },
      ],
    },
    compare: {
      title: "Shopify, Salla y Zid te dan herramientas. Nosotros, una tienda terminada.",
      lead: "En las plataformas DIY, construir la tienda es tu trabajo. Con MadeMinds, es el nuestro.",
      recommended: "Hecho por nosotros",
      cta: "Quiero mi tienda",
      note: "Basado en información pública, diciembre de 2026. Shopify, Salla y Zid son marcas de sus respectivos propietarios; MadeMinds no está afiliado a ellos.",
      rows: [
        ["Quién construye tu tienda", "Nuestro equipo, de principio a fin", "Tú", "Tú", "Tú"],
        ["Precio", "$50 una sola vez", "Suscripción mensual", "Planes de suscripción", "Planes de suscripción"],
        ["Carga de productos", "Subimos tu catálogo", "Subes cada producto", "Subes cada producto", "Subes cada producto"],
        ["Tiempo hasta publicar", "Unas 72 horas", "Depende de tu configuración", "Depende de tu configuración", "Depende de tu configuración"],
        ["Mercados principales", "EE. UU., Reino Unido, Golfo, Pakistán, Canadá, Australia", "Global", "Arabia Saudí y Golfo", "Arabia Saudí y Golfo"],
        ["Soporte", "Una persona dedicada por WhatsApp", "Centro de ayuda y chat", "Centro de ayuda y equipo de soporte", "Centro de ayuda y equipo de soporte"],
      ],
    },
    global: {
      eyebrow: "Empresa Real, Personas Reales",
      titleLine1: "Un Equipo Remoto",
      titleLine2: "con Visión Global",
      stat1: "Mercados Principales",
      stat2: "Expertos Dedicados",
      stat3: "Monedas y 5 Idiomas",
    },
    integrations: {
      title: "Se conecta a los couriers y pasarelas que ya usas",
      lead: "MadeMinds se integra directo con tus procesadores de pago, paqueterías regionales y SDK sin configuraciones manuales.",
    },
    security: {
      title: "Tu tienda y los datos de tus clientes son tuyos",
      lead: "Creado para marcas serias que no pueden arriesgar filtraciones, plugins frágiles ni facturas mensuales sorpresa.",
      cards: [
        {
          title: "Espacios aislados por marca",
          body: "Cada tienda, catálogo y almacén vive en su propio entorno aislado con exportación completa cuando quieras.",
        },
        {
          title: "2FA obligatorio y roles RBAC",
          body: "Permisos por rol para operaciones, despacho y finanzas — protegidos con verificación en dos pasos.",
        },
        {
          title: "0% comisión sobre ventas",
          body: "El dinero va directo del procesador o courier a tu cuenta bancaria. Nunca retenemos tus fondos.",
        },
        {
          title: "Dominio propio y SSL gratis",
          body: "Conecta tu dominio con HTTPS automático o comienza hoy mismo en tunombre.mademinds.store.",
        },
      ],
    },
    customers: {
      title: "Confianza en los pedidos que importan",
      lead: "Marcas de moda, tiendas de tecnología y operadores multialmacén confían en MadeMinds cada día en siete mercados.",
      stories: [
        {
          initials: "AK",
          name: "Amina Khalid",
          role: "Fundadora · Bustaniya Atelier, Lahore",
          stat: "3.2× pedidos en 6 meses",
          quote:
            "Pagaba más por mi suscripción anterior que por tela. MadeMinds me costó lo de un mes — y hoy enviamos a Toronto y Dubái cada semana.",
        },
        {
          initials: "TR",
          name: "Tariq Al-Rashid",
          role: "Operaciones · Verve Tech, Yeda",
          stat: "68% de ventas en árabe RTL",
          quote:
            "Tienda en árabe perfectamente espejada, tarjetas locales y pago contra entrega. Nuestros clientes por fin compran directo con confianza.",
        },
        {
          initials: "SM",
          name: "Sana Mirza",
          role: "Directora · Noor Leather, Londres",
          stat: "En vivo en 4 horas · $0/mes",
          quote:
            "Vendo artículos de cuero, no software. Configurar la tienda y reglas de envío tomó una tarde y el IVA del Reino Unido funciona solo.",
        },
        {
          initials: "DL",
          name: "Daniel Lim",
          role: "Cofundador · Oakline Roasters, Toronto",
          stat: "41% menos tickets de soporte",
          quote:
            "Pedidos, inventario, rastreo y liquidaciones finalmente viven en un solo lugar. Cerramos cinco herramientas distintas el primer día.",
        },
      ],
    },
    pricing: {
      title: "Paga una vez por tu tienda, o escala con todo tu equipo",
      lead: "Todos los planes incluyen 0% de comisión sobre ventas, datos privados y SSL instantáneo.",
      billYearly: "Facturación anual ERP",
      saveBadge: "Ahorra 20%",
      plans: [
        {
          name: "Sandbox",
          desc: "Explora el panel completo de CommerceOS y prueba el checkout antes de publicar.",
          priceMonthly: "$0",
          priceYearly: "$0",
          unitMonthly: "gratis mientras construyes",
          unitYearly: "gratis mientras construyes",
          cta: "Probar panel gratis",
          href: "/signup",
          featured: false,
          features: [
            "Vista previa completa del panel",
            "Catálogo de ejemplo y simulador COD",
            "Clave sandbox de Storefront SDK y API",
            "Pasa a producción cuando quieras",
          ],
        },
        {
          name: "Tienda MadeMinds",
          badge: "Más popular",
          desc: "Un solo pago desbloquea tu tienda en vivo, hosting, SSL y todas las herramientas clave.",
          priceMonthly: "$50",
          priceYearly: "$50",
          unitMonthly: "pago único · $0/mes para siempre",
          unitYearly: "pago único · $0/mes para siempre",
          cta: "Lanza tu tienda — $50",
          href: "/start",
          featured: true,
          features: [
            "Productos y pedidos ilimitados",
            "Hosting, dominio propio y SSL gratis",
            "38 monedas y 5 idiomas (con RTL)",
            "Verificación COD y despacho couriers",
            "Reglas fiscales en 7 mercados",
            "Reembolso total en 14 días sin preguntas",
          ],
        },
        {
          name: "ERP Multi-Marca",
          desc: "Para equipos de alto volumen con múltiples tiendas, almacenes y automatización ERP.",
          priceMonthly: "$49",
          priceYearly: "$39",
          unitMonthly: "al mes",
          unitYearly: "al mes · facturado anual",
          cta: "Crear espacio de equipo",
          href: "/signup",
          featured: false,
          features: [
            "Todo lo incluido en Tienda MadeMinds",
            "Espacios aislados ilimitados por marca",
            "Roles RBAC y 2FA obligatorio",
            "Webhooks SSE en vivo y API headless",
            "Onboarding dedicado y soporte SLA",
          ],
        },
      ],
    },
    faq: {
      title: "Pregunta antes de lanzar",
      lead: "Elige una pregunta. Respuestas claras sobre precios, couriers COD, idiomas y propiedad de datos.",
      helpCenter: "Centro de Ayuda MadeMinds",
      sourcesLabel: "Fuentes",
      items: [
        {
          q: "¿De verdad son $50 sin mensualidades después?",
          a: "Sí. El pago único de $50 cubre tu tienda, hosting, checkout, SSL y todas las actualizaciones. No hay suscripción recurrente — solo pagas las tarifas estándar de tu pasarela o courier.",
          sources: [
            { label: "Detalle de precios", href: "/pricing" },
            { label: "Crear tienda", href: "/start" },
          ],
        },
        {
          q: "¿Qué couriers y flujos COD vienen integrados?",
          a: "MadeMinds incluye un panel de despacho con puntuación de riesgo COD, verificación telefónica, impresión masiva de guías y rastreo en vivo para PostEx, TCS, Leopards y DHL, además de webhooks personalizados.",
          sources: [
            { label: "Integraciones", href: "/integrations" },
            { label: "Documentación", href: "/docs" },
          ],
        },
        {
          q: "¿Cómo funcionan los cinco idiomas y el diseño RTL?",
          a: "Español, inglés, árabe, urdu e hindi son nativos. Cuando un comprador cambia a árabe o urdu, los menús, precios, checkout y correos se espejan de derecha a izquierda con tipografía nativa.",
          sources: [
            { label: "Ver temas", href: "/themes" },
            { label: "Funciones", href: "/features" },
          ],
        },
        {
          q: "¿Puedo conectar mi dominio propio o frontend headless?",
          a: "Sí. Conecta cualquier dominio con SSL automático o usa nuestro Storefront SDK y REST API para conectar tu propia app en Next.js o móvil.",
          sources: [
            { label: "Guía rápida API", href: "/docs" },
            { label: "Abrir panel", href: "/workspace" },
          ],
        },
        {
          q: "¿Cómo funcionan los pagos y la propiedad de datos?",
          a: "El dinero llega directo desde tu procesador o courier a tu cuenta bancaria; nunca retenemos fondos. Todos tus pedidos, clientes y productos son 100% tuyos y exportables.",
          sources: [
            { label: "Seguridad", href: "#security" },
            { label: "Sobre MadeMinds", href: "/about" },
          ],
        },
        {
          q: "¿Qué pasa si cambio de opinión después de lanzar?",
          a: "Cada tienda de $50 tiene garantía total de reembolso por 14 días. Si no te convence, envíanos un mensaje y te devolvemos el 100%.",
          sources: [{ label: "Lanzar sin riesgo", href: "/start" }],
        },
      ],
    },
    closing: {
      title: "Cierra el portátil con todos los pedidos ya despachados",
      sub: "Lanza tu tienda en una tarde, conecta tus couriers y comienza a vender en siete mercados. $50 una sola vez — 14 días de reembolso total.",
      ctaPrimary: "Lanza tu tienda — $50",
      ctaSecondary: "Abrir panel",
    },
    footer: {
      blurb: "La plataforma donde cualquier tienda sale en vivo por $50 una sola vez. Creada para marcas que prefieren invertir en inventario y no en suscripciones.",
      details:
        "MadeMinds CommerceOS unifica tiendas multilingües, inventario multialmacén, verificación automática contra entrega (COD), reserva directa de couriers y conciliación de ganancias en vivo dentro de una plataforma aislada para marcas en Norteamérica, Europa, el Golfo y Asia del Sur.",
      credentialsLabel: "Registros Oficiales y Socios Verificados",
      marketsLabel: "Operando y Vendiendo En",
      markets: [
        { code: "US", name: "Estados Unidos" },
        { code: "PK", name: "Pakistán" },
        { code: "GB", name: "Reino Unido" },
        { code: "AE", name: "EAU" },
        { code: "SA", name: "Arabia Saudí" },
        { code: "CA", name: "Canadá" },
        { code: "AU", name: "Australia" },
      ],
      cols: {
        product: "Producto",
        platform: "Plataforma",
        developers: "Desarrolladores",
        company: "Empresa",
      },
      rights: "© 2026 MadeMinds CommerceOS. Todos los derechos reservados.",
    },
  },
};
