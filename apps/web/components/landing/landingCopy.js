export const LANDING_LANGUAGES = [
  { code: "en", short: "EN", label: "English", native: "English", dir: "ltr" },
  { code: "ar", short: "AR", label: "Arabic", native: "العربية", dir: "rtl" },
  { code: "es", short: "ES", label: "Spanish", native: "Español", dir: "ltr" },
];

export const LANDING_COPY = {
  en: {
    dir: "ltr",
    header: {
      tagline: "A product of Nexthorne (Pvt) Ltd",
      launch: "Launch",
      store: "store",
      signIn: "Sign in",
      workspace: "Workspace",
      menu: [
        { href: "#product", label: "Product", sub: "Workspace" },
        { href: "#cro", label: "Built to sell", sub: "CRO" },
        { href: "#how-it-works", label: "How it works", sub: "3 layers" },
        { href: "#why", label: "Compare", sub: "vs Shopify, Salla & Zid" },
        { href: "#global", label: "Global reach", sub: "3D globe" },
        { href: "#integrations", label: "Integrations", sub: "12+ tools" },
        { href: "#security", label: "Security", sub: "Isolated" },
        { href: "#pricing", label: "Pricing", sub: "Plans" },
        { href: "#faq", label: "Questions", sub: "FAQ" },
      ],
      extraLinks: [
        { href: "/themes", label: "Themes", sub: "Live demos" },
        { href: "/docs", label: "Developer docs", sub: "API & SDK" },
      ],
    },
    hero: {
      title: "We build online stores that turn visitors into buyers.",
      sub: "Every store we build is CRO-optimized: clear product pages, a short checkout and reminders for abandoned carts. Live in 5–7 working days, for one setup fee and a small monthly fee.",
      cta: "Get my store built",
      scroll: "Scroll",
      toOpen: "to open",
      seeInAction: "See it in action",
    },
    trusted: "Registered with the Pakistan Software Export Board, SECP and local chambers of commerce",
    liveProjects: {
      eyebrow: "Our Work",
      title: "Explore",
      titleAccent: "Live Demos",
      sub: "Real stores you can click through, designed to sell. Open one and shop around.",
      liveTag: "Theme",
      pill: "Live demo",
      openDemo: "Open live demo",
      allThemes: "See all themes",
    },
    cro: {
      title: "Every part of the page has one job: get the order",
      lead: "CRO means conversion rate optimization: removing whatever stops a visitor from buying. Most stores add it later, app by app. We build it into yours from day one.",
      // Order matters: the numbers match the pins on the example phone in CroSection.js.
      notes: [
        { title: "Price and saving together", body: "Shoppers see what they pay and how much they save, without doing the maths." },
        { title: "Reviews where people decide", body: "Your customers' own reviews sit on the product page, not on a page nobody opens." },
        { title: "Size help beside the sizes", body: "The size chart opens right there, so nobody leaves the page to check." },
        { title: "Stock that tells the truth", body: "“Only 3 left” comes from your real inventory. We never fake urgency." },
        { title: "Trust under the button", body: "Cash on delivery, secure payment and your exchange promise, in plain sight." },
        { title: "A buy bar that stays", body: "On phones, the price and cart button stay on screen while shoppers scroll." },
      ],
      afterTitle: "It keeps working after the product page",
      after: [
        { title: "A cart that adds up", body: "The cart opens at the side and shows how much more gets free delivery." },
        { title: "A checkout with no surprises", body: "Cities are suggested while typing, and the full total is on the order button." },
        { title: "A second chance", body: "Shoppers who leave a full cart behind get a reminder with a link back to it." },
        { title: "A report on every step", body: "See each step from visit to order, and where you lose the most buyers." },
      ],
      promise:
        "Nobody can honestly promise you a sales figure. We build in what helps people buy, then show you your real conversion rate so you can keep improving it.",
    },
    layers: {
      title: "More orders only help if you can deliver them",
      items: [
        {
          num: "1",
          plateLabel: "Your storefronts & channels",
          title: "Your CRO-optimized store, live in 5–7 working days",
          body: "We design it, load your products and connect your domain with SSL, in up to five languages with local currencies.",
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
      title: "Shopify, Salla and Zid give you tools. We give you a finished store that's built to sell.",
      lead: "On DIY platforms, building the store is your job. With MadeMinds, it's ours.",
      recommended: "Done for you",
      cta: "Get my store built",
      note: "Based on publicly available information, December 2026. Shopify, Salla and Zid are trademarks of their respective owners; MadeMinds is not affiliated with them.",
      rows: [
        ["Who builds your store", "Our team, end to end", "You do", "You do", "You do"],
        ["Conversion (CRO)", "Built in: buy bar, trust badges, free delivery bar, funnel report", "Depends on your theme and apps", "Depends on your theme and apps", "Depends on your theme and apps"],
        ["Pricing", "Setup fee + small monthly fee, store included", "Monthly subscription, store not included", "Subscription plans", "Subscription plans"],
        ["Product upload", "We upload 30 to 300 products, by plan", "You add every product", "You add every product", "You add every product"],
        ["Time to launch", "5–7 working days", "Depends on your setup", "Depends on your setup", "Depends on your setup"],
        ["Main markets", "US, UK, UAE, Saudi Arabia, Pakistan, Canada, Australia", "Global", "Saudi Arabia & GCC", "Saudi Arabia & GCC"],
        ["Support", "A dedicated person on WhatsApp", "Help center & chat", "Help center & support team", "Help center & support team"],
      ],
    },
    global: {
      eyebrow: "Real Company, Real People",
      titleLine1: "A Remote-First Team",
      titleLine2: "with a Global Vision",
      stat1: "Worldwide Markets",
      stat2: "Team members",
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
          body: "We take no percentage of your sales — sell $100 or $100,000, our fee stays the same. Money goes straight from your payment processor or courier to your bank; they charge their own standard fees, and we never hold your payouts.",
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
            "I was paying more for my old store subscription than for fabric. Our kurtas now ship to Toronto and Dubai every week.",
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
          q: "What does CRO-optimized mean, and will my sales grow?",
          a: "It means the store is built to turn more of your visitors into buyers: clear prices and savings, reviews, size charts, trust badges, a buy bar on phones, a short checkout and abandoned cart reminders. We can't promise a sales figure, because that also depends on your product, price and traffic. You can see your real conversion rate and where shoppers drop off in your dashboard. Growth includes a CRO review every 3 months, and Scale includes one every month.",
          sources: [
            { label: "Pricing breakdown", href: "/pricing" },
            { label: "Browse themes", href: "/themes" },
          ],
        },
        {
          q: "What do I pay, and when?",
          a: "One setup fee, then a monthly fee. You pay 50% of the setup fee to start. The other 50% and your first month are due at launch. After that the monthly fee is paid in advance each month, or you can take the annual bundle: setup plus 12 months for the price of 10. Prices are shown in your local currency.",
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
          a: "You can try a demo admin panel free for 7 days before you pay. If you're not happy in the first 30 days after launch, cancel the monthly plan and take a full export of your data. The setup fee is non-refundable because the work is already done.",
          sources: [
            { label: "Refund policy", href: "/refund-policy" },
            { label: "Start your store", href: "/start" },
          ],
        },
      ],
    },
    closing: {
      title: "Give your visitors a store that's built to sell",
      sub: "We build it in 5–7 working days. You connect your couriers, take orders and watch your conversion rate.",
      ctaPrimary: "Get my store built",
      ctaSecondary: "Open workspace",
    },
    footer: {
      blurb: "We build CRO-optimized online stores and give you one workspace to run them, for one setup fee and a small monthly fee.",
      details:
        "MadeMinds CommerceOS unifies custom multilingual storefronts, multi-warehouse inventory ledgers, automated COD risk verification, regional courier booking, and real-time P&L settlements inside one tenant-isolated platform — engineered for fast-growing e-commerce brands across North America, Europe, GCC, and South Asia.",
      credentialsLabel: "Company registrations",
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
      tagline: "من منتجات Nexthorne (Pvt) Ltd",
      launch: "أطلق",
      store: "متجرك",
      signIn: "تسجيل الدخول",
      workspace: "لوحة التحكم",
      menu: [
        { href: "#product", label: "المنتج", sub: "مساحة العمل" },
        { href: "#cro", label: "مصمم للبيع", sub: "CRO" },
        { href: "#how-it-works", label: "كيف يعمل", sub: "٣ طبقات" },
        { href: "#why", label: "المقارنة", sub: "مقابل شوبيفاي وسلة وزد" },
        { href: "#global", label: "انتشار عالمي", sub: "خريطة ٣D" },
        { href: "#integrations", label: "التكاملات", sub: "+١٢ أداة" },
        { href: "#security", label: "الأمان", sub: "معزول بالكامل" },
        { href: "#pricing", label: "الأسعار", sub: "الباقات" },
        { href: "#faq", label: "الأسئلة", sub: "الشائعة" },
      ],
      extraLinks: [
        { href: "/themes", label: "القوالب", sub: "عروض مباشرة" },
        { href: "/docs", label: "توثيق المطورين", sub: "API و SDK" },
      ],
    },
    hero: {
      title: "نبني متاجر إلكترونية تحوّل الزوار إلى مشترين.",
      sub: "كل متجر نبنيه محسّن لزيادة التحويل (CRO): صفحات منتجات واضحة، دفع مختصر، وتذكير بالسلات المتروكة. جاهز خلال 5–7 أيام عمل، برسوم إعداد مرة واحدة ورسوم شهرية بسيطة.",
      cta: "ابنوا متجري",
      scroll: "مرّر للأسفل",
      toOpen: "للفتح",
      seeInAction: "شاهده يعمل",
    },
    trusted: "مسجّلون لدى مجلس تصدير البرمجيات الباكستاني وهيئة SECP وغرف التجارة المحلية",
    liveProjects: {
      eyebrow: "أعمالنا",
      title: "استكشف",
      titleAccent: "العروض المباشرة",
      sub: "متاجر حقيقية يمكنك تصفحها، مصممة للبيع. افتح أحدها وتجوّل فيه.",
      liveTag: "قالب",
      pill: "عرض مباشر",
      openDemo: "افتح العرض المباشر",
      allThemes: "كل القوالب",
    },
    cro: {
      title: "لكل جزء في الصفحة مهمة واحدة: إتمام الطلب",
      lead: "تحسين معدل التحويل (CRO) يعني إزالة كل ما يمنع الزائر من الشراء. معظم المتاجر تضيفه لاحقًا، تطبيقًا بعد تطبيق. نحن نبنيه في متجرك من اليوم الأول.",
      // Order matters: the numbers match the pins on the example phone in CroSection.js.
      notes: [
        { title: "السعر والتوفير معًا", body: "يرى المتسوق ما سيدفعه وكم سيوفّر دون أي حساب." },
        { title: "التقييمات حيث يُتخذ القرار", body: "تقييمات عملائك تظهر في صفحة المنتج نفسها، لا في صفحة لا يفتحها أحد." },
        { title: "دليل المقاسات بجانب المقاسات", body: "يفتح جدول المقاسات في مكانه، فلا يغادر أحد الصفحة للتأكد." },
        { title: "مخزون صادق", body: "عبارة «بقي 3 فقط» مصدرها مخزونك الحقيقي. لا نصطنع الاستعجال أبدًا." },
        { title: "الثقة تحت زر الشراء", body: "الدفع عند الاستلام والدفع الآمن ووعد الاستبدال، كلها أمام العين." },
        { title: "شريط شراء ثابت", body: "على الجوال يبقى السعر وزر السلة ظاهرين أثناء التمرير." },
      ],
      afterTitle: "ويستمر العمل بعد صفحة المنتج",
      after: [
        { title: "سلة تشجّع على الإكمال", body: "تفتح السلة جانبيًا وتوضح كم تبقّى للحصول على توصيل مجاني." },
        { title: "دفع بلا مفاجآت", body: "اقتراح المدن أثناء الكتابة، والمبلغ الكامل ظاهر على زر الطلب." },
        { title: "فرصة ثانية", body: "من يترك سلته ممتلئة يصله تذكير مع رابط يعيده إليها." },
        { title: "تقرير لكل خطوة", body: "شاهد كل خطوة من الزيارة إلى الطلب، وأين تخسر أكثر المشترين." },
      ],
      promise:
        "لا أحد يستطيع أن يعدك بصدق برقم مبيعات. نحن نبني ما يساعد الناس على الشراء، ثم نعرض لك معدل التحويل الحقيقي لتواصل تحسينه.",
    },
    layers: {
      title: "زيادة الطلبات لا تفيد إلا إذا استطعت توصيلها",
      items: [
        {
          num: "١",
          plateLabel: "واجهات متجرك وقنواتك",
          title: "متجرك المحسّن للتحويل جاهز خلال 5–7 أيام عمل",
          body: "نصممه ونرفع منتجاتك ونربط نطاقك مع شهادة SSL، بما يصل إلى خمس لغات وبالعملات المحلية.",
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
      title: "Shopify وسلة وزد تعطيك أدوات. نحن نعطيك متجرًا جاهزًا ومصممًا للبيع.",
      lead: "في منصات البناء الذاتي، بناء المتجر مهمتك. مع MadeMinds، هو مهمتنا.",
      recommended: "ننجزه عنك",
      cta: "ابنوا متجري الآن",
      note: "بناءً على معلومات متاحة للعامة، ديسمبر 2026. Shopify وسلة وزد علامات تجارية لأصحابها؛ ولا ترتبط MadeMinds بها.",
      rows: [
        ["من يبني متجرك", "فريقنا من البداية للنهاية", "أنت", "أنت", "أنت"],
        ["تحسين التحويل (CRO)", "مدمج: شريط شراء، شارات ثقة، شريط التوصيل المجاني، تقرير مسار الشراء", "حسب القالب والتطبيقات", "حسب القالب والتطبيقات", "حسب القالب والتطبيقات"],
        ["التسعير", "رسوم إعداد + رسوم شهرية بسيطة، والمتجر مشمول", "اشتراك شهري، والمتجر غير مشمول", "باقات اشتراك", "باقات اشتراك"],
        ["رفع المنتجات", "نرفع من 30 إلى 300 منتج حسب الباقة", "تضيف كل منتج بنفسك", "تضيف كل منتج بنفسك", "تضيف كل منتج بنفسك"],
        ["وقت الإطلاق", "5–7 أيام عمل", "حسب إعدادك", "حسب إعدادك", "حسب إعدادك"],
        ["الأسواق الرئيسية", "أمريكا، بريطانيا، الإمارات، السعودية، باكستان، كندا، أستراليا", "عالمي", "السعودية والخليج", "السعودية والخليج"],
        ["الدعم", "شخص مخصص على واتساب", "مركز مساعدة ومحادثة", "مركز مساعدة وفريق دعم", "مركز مساعدة وفريق دعم"],
      ],
    },
    global: {
      eyebrow: "شركة حقيقية، فريق حقيقي",
      titleLine1: "فريق عالمي يعمل عن بُعد",
      titleLine2: "برؤية تجارية بلا حدود",
      stat1: "أسواق رئيسية",
      stat2: "أعضاء الفريق",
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
          body: "لا نأخذ أي نسبة من مبيعاتك — سواء بعت بـ 100$ أو 100,000$ تبقى رسومنا كما هي. تصل الأموال مباشرة من بوابة الدفع أو شركة الشحن إلى حسابك البنكي، وهي تتقاضى رسومها المعتادة، ولا نحتجز أرباحك أبدًا.",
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
            "كنت أدفع لاشتراك متجري القديم أكثر مما أدفع للأقمشة. ومنتجاتنا تصل الآن إلى دبي وتورونتو أسبوعيًا.",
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
          q: "ما معنى متجر محسّن للتحويل (CRO)، وهل ستزيد مبيعاتي؟",
          a: "يعني أن المتجر مبني لتحويل عدد أكبر من زوارك إلى مشترين: أسعار وتوفير واضحان، تقييمات، جداول مقاسات، شارات ثقة، شريط شراء على الجوال، دفع مختصر وتذكير بالسلات المتروكة. لا يمكننا أن نعدك برقم مبيعات، فذلك يعتمد أيضًا على منتجك وسعرك وعدد زوارك. يمكنك رؤية معدل التحويل الحقيقي وأين يتوقف المتسوقون في لوحة التحكم. تشمل باقة Growth مراجعة CRO كل 3 أشهر، وباقة Scale مراجعة كل شهر.",
          sources: [
            { label: "تفاصيل الأسعار", href: "/pricing" },
            { label: "تصفح القوالب", href: "/themes" },
          ],
        },
        {
          q: "كم أدفع، ومتى؟",
          a: "رسوم إعداد مرة واحدة ثم رسوم شهرية. تدفع 50% من رسوم الإعداد للبدء، والنصف الآخر مع الشهر الأول عند الإطلاق. بعد ذلك تُدفع الرسوم الشهرية مقدمًا كل شهر، أو تختار الباقة السنوية: الإعداد و12 شهرًا بسعر 10 أشهر. تظهر الأسعار بعملتك المحلية.",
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
          a: "يمكنك تجربة لوحة تحكم تجريبية مجانًا لمدة 7 أيام قبل الدفع. وإن لم تكن راضيًا خلال أول 30 يومًا بعد الإطلاق، فألغِ الباقة الشهرية وخذ نسخة كاملة من بياناتك. رسوم الإعداد غير مستردة لأن العمل قد أُنجز.",
          sources: [{ label: "سياسة الاسترداد", href: "/refund-policy" }],
        },
      ],
    },
    closing: {
      title: "امنح زوارك متجرًا مصممًا للبيع",
      sub: "نبنيه خلال 5–7 أيام عمل. وأنت تربط شركات الشحن وتستقبل الطلبات وتتابع معدل التحويل.",
      ctaPrimary: "ابنوا متجري",
      ctaSecondary: "افتح لوحة التحكم",
    },
    footer: {
      blurb: "نبني متاجر إلكترونية محسّنة للتحويل (CRO) ونعطيك لوحة واحدة لإدارتها، برسوم إعداد مرة واحدة ورسوم شهرية بسيطة.",
      details:
        "يوحّد MadeMinds CommerceOS واجهات المتاجر متعددة اللغات، إدارة المخزون عبر عدة مستودعات، تأكيد طلبات الدفع عند الاستلام، الربط الآلي مع شركات الشحن، وتسويات الأرباح الفورية في منصة واحدة معزولة بالكامل لخدمة العلامات التجارية في الخليج وأوروبا وأمريكا وجنوب آسيا.",
      credentialsLabel: "تسجيلات الشركة",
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
      tagline: "Un producto de Nexthorne (Pvt) Ltd",
      launch: "Lanzar",
      store: "tienda",
      signIn: "Iniciar sesión",
      workspace: "Panel",
      menu: [
        { href: "#product", label: "Producto", sub: "Espacio de trabajo" },
        { href: "#cro", label: "Hecha para vender", sub: "CRO" },
        { href: "#how-it-works", label: "Cómo funciona", sub: "3 capas" },
        { href: "#why", label: "Comparar", sub: "vs Shopify, Salla y Zid" },
        { href: "#global", label: "Alcance global", sub: "Globo 3D" },
        { href: "#integrations", label: "Integraciones", sub: "12+ herramientas" },
        { href: "#security", label: "Seguridad", sub: "Aislado" },
        { href: "#pricing", label: "Precios", sub: "Planes" },
        { href: "#faq", label: "Preguntas", sub: "FAQ" },
      ],
      extraLinks: [
        { href: "/themes", label: "Temas", sub: "Demos en vivo" },
        { href: "/docs", label: "Documentación", sub: "API y SDK" },
      ],
    },
    hero: {
      title: "Creamos tiendas online que convierten visitas en compradores.",
      sub: "Cada tienda que creamos está optimizada para convertir (CRO): fichas de producto claras, un checkout corto y recordatorios de carritos abandonados. Lista en 5–7 días laborables, por un pago inicial y una pequeña cuota mensual.",
      cta: "Quiero mi tienda",
      scroll: "Desliza",
      toOpen: "para abrir",
      seeInAction: "Verlo en acción",
    },
    trusted: "Registrados en la Junta de Exportación de Software de Pakistán, la SECP y cámaras de comercio locales",
    liveProjects: {
      eyebrow: "Nuestro trabajo",
      title: "Explora",
      titleAccent: "demos en vivo",
      sub: "Tiendas reales que puedes recorrer, diseñadas para vender. Abre una y date una vuelta.",
      liveTag: "Tema",
      pill: "Demo en vivo",
      openDemo: "Abrir demo en vivo",
      allThemes: "Ver todos los temas",
    },
    cro: {
      title: "Cada parte de la página tiene una misión: conseguir el pedido",
      lead: "CRO es la optimización de la tasa de conversión: quitar todo lo que frena la compra. La mayoría de las tiendas lo añade después, app por app. Nosotros lo incluimos en la tuya desde el primer día.",
      // Order matters: the numbers match the pins on the example phone in CroSection.js.
      notes: [
        { title: "Precio y ahorro juntos", body: "El comprador ve lo que paga y cuánto ahorra, sin hacer cuentas." },
        { title: "Reseñas donde se decide", body: "Las opiniones de tus clientes están en la ficha del producto, no en una página que nadie abre." },
        { title: "Ayuda junto a las tallas", body: "La guía de tallas se abre ahí mismo, y nadie sale de la página para comprobarla." },
        { title: "Stock que dice la verdad", body: "«Solo quedan 3» sale de tu inventario real. Nunca fingimos urgencia." },
        { title: "Confianza bajo el botón", body: "Contra reembolso, pago seguro y tu política de cambios, a la vista." },
        { title: "Una barra de compra fija", body: "En el móvil, el precio y el botón siguen en pantalla al desplazarse." },
      ],
      afterTitle: "Y sigue trabajando después de la ficha de producto",
      after: [
        { title: "Un carrito que anima", body: "Se abre a un lado y muestra cuánto falta para el envío gratis." },
        { title: "Un checkout sin sorpresas", body: "Sugiere ciudades al escribir y muestra el total en el botón de pedido." },
        { title: "Una segunda oportunidad", body: "Quien deja el carrito lleno recibe un recordatorio con un enlace para volver." },
        { title: "Un informe de cada paso", body: "Mira cada paso de la visita al pedido y dónde pierdes más compradores." },
      ],
      promise:
        "Nadie puede prometerte con honestidad una cifra de ventas. Incluimos lo que ayuda a comprar y te mostramos tu tasa de conversión real para que sigas mejorándola.",
    },
    layers: {
      title: "Más pedidos solo ayudan si puedes entregarlos",
      items: [
        {
          num: "1",
          plateLabel: "Tus tiendas y canales",
          title: "Tu tienda optimizada para vender, en 5–7 días laborables",
          body: "La diseñamos, cargamos tus productos y conectamos tu dominio con SSL, en hasta cinco idiomas y con monedas locales.",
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
      title: "Shopify, Salla y Zid te dan herramientas. Nosotros, una tienda terminada y hecha para vender.",
      lead: "En las plataformas DIY, construir la tienda es tu trabajo. Con MadeMinds, es el nuestro.",
      recommended: "Hecho por nosotros",
      cta: "Quiero mi tienda",
      note: "Basado en información pública, diciembre de 2026. Shopify, Salla y Zid son marcas de sus respectivos propietarios; MadeMinds no está afiliado a ellos.",
      rows: [
        ["Quién construye tu tienda", "Nuestro equipo, de principio a fin", "Tú", "Tú", "Tú"],
        ["Conversión (CRO)", "Incluida: barra de compra, sellos de confianza, barra de envío gratis, informe de embudo", "Depende de tu tema y apps", "Depende de tu tema y apps", "Depende de tu tema y apps"],
        ["Precio", "Pago inicial + pequeña cuota mensual, tienda incluida", "Suscripción mensual, tienda no incluida", "Planes de suscripción", "Planes de suscripción"],
        ["Carga de productos", "Subimos de 30 a 300 productos, según el plan", "Subes cada producto", "Subes cada producto", "Subes cada producto"],
        ["Tiempo hasta publicar", "5–7 días laborables", "Depende de tu configuración", "Depende de tu configuración", "Depende de tu configuración"],
        ["Mercados principales", "EE. UU., Reino Unido, EAU, Arabia Saudí, Pakistán, Canadá, Australia", "Global", "Arabia Saudí y Golfo", "Arabia Saudí y Golfo"],
        ["Soporte", "Una persona dedicada por WhatsApp", "Centro de ayuda y chat", "Centro de ayuda y equipo de soporte", "Centro de ayuda y equipo de soporte"],
      ],
    },
    global: {
      eyebrow: "Empresa Real, Personas Reales",
      titleLine1: "Un Equipo Remoto",
      titleLine2: "con Visión Global",
      stat1: "Mercados Principales",
      stat2: "Miembros del equipo",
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
          body: "No nos quedamos con ningún porcentaje de tus ventas: vendas $100 o $100.000, nuestra tarifa es la misma. El dinero va directo del procesador o courier a tu banco; ellos cobran sus tarifas habituales y nunca retenemos tus fondos.",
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
            "Pagaba más por mi suscripción anterior que por tela. Hoy enviamos a Toronto y Dubái cada semana.",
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
          q: "¿Qué significa optimizada para CRO? ¿Crecerán mis ventas?",
          a: "Significa que la tienda está hecha para convertir más visitas en compradores: precios y ahorros claros, reseñas, guías de tallas, sellos de confianza, barra de compra en el móvil, checkout corto y recordatorios de carritos abandonados. No podemos prometer una cifra de ventas, porque también depende de tu producto, tu precio y tu tráfico. En tu panel ves tu tasa de conversión real y dónde se van los compradores. Growth incluye una revisión de CRO cada 3 meses y Scale, una cada mes.",
          sources: [
            { label: "Detalle de precios", href: "/pricing" },
            { label: "Ver temas", href: "/themes" },
          ],
        },
        {
          q: "¿Qué pago y cuándo?",
          a: "Un pago inicial y después una cuota mensual. Pagas el 50% del pago inicial para empezar; el otro 50% y el primer mes se pagan al publicar. Después la cuota se paga por adelantado cada mes, o puedes elegir el paquete anual: pago inicial y 12 meses al precio de 10. Los precios se muestran en tu moneda local.",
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
          a: "Puedes probar gratis un panel de demostración durante 7 días antes de pagar. Si no te convence en los 30 días tras el lanzamiento, cancela el plan mensual y llévate todos tus datos. El pago inicial no es reembolsable porque el trabajo ya está hecho.",
          sources: [{ label: "Política de reembolso", href: "/refund-policy" }],
        },
      ],
    },
    closing: {
      title: "Dale a tus visitas una tienda hecha para vender",
      sub: "La creamos en 5–7 días laborables. Tú conectas tus couriers, recibes pedidos y sigues tu tasa de conversión.",
      ctaPrimary: "Quiero mi tienda",
      ctaSecondary: "Abrir panel",
    },
    footer: {
      blurb: "Creamos tiendas online optimizadas para CRO y te damos un solo panel para gestionarlas, por un pago inicial y una pequeña cuota mensual.",
      details:
        "MadeMinds CommerceOS unifica tiendas multilingües, inventario multialmacén, verificación automática contra entrega (COD), reserva directa de couriers y conciliación de ganancias en vivo dentro de una plataforma aislada para marcas en Norteamérica, Europa, el Golfo y Asia del Sur.",
      credentialsLabel: "Registros de la empresa",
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
