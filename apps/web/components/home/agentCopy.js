/*
 * "Start with your agent": the button in the hero and on /developers, and the window it opens.
 * The message has no key: SKILL.md makes the agent ask for it. Merchants get the message with their own key in the
 * dashboard, under Settings → Connect Your Website (lib/storeConnect.js).
 */
export const AGENT_MESSAGE = "Read https://www.mademinds.site/SKILL.md and follow it to connect this website to my MadeMinds store.";

export const AGENT_COPY = {
  en: {
    button: "Start with your agent",
    title: "Connect your website with your AI agent",
    lead: "Already have a coded website? Your agent reads our guide and connects it to a MadeMinds store. Your design stays the same.",
    steps: ["Open your website's folder in Claude Code, Codex, Gemini or Cursor.", "Paste this message.", "Give it your storefront key when it asks. The key is in your dashboard, under Settings → Connect Your Website."],
    copy: "Copy message",
    copied: "Copied",
    failed: "Your browser blocked copying. Select the message and copy it by hand.",
    more: "How it works",
    noStore: "No store yet? Get a demo call",
    close: "Close",
  },
  ar: {
    button: "ابدأ مع وكيلك الذكي",
    title: "اربط موقعك بمساعدة وكيل الذكاء الاصطناعي",
    lead: "لديك موقع مبرمج بالفعل؟ يقرأ وكيلك دليلنا ويربط الموقع بمتجر MadeMinds، ويبقى التصميم كما هو.",
    steps: ["افتح مجلد موقعك في Claude Code أو Codex أو Gemini أو Cursor.", "الصق هذه الرسالة.", "أعطه مفتاح المتجر عندما يطلبه. تجده في لوحة التحكم: Settings → Connect Your Website."],
    copy: "نسخ الرسالة",
    copied: "تم النسخ",
    failed: "منع المتصفح النسخ. حدد الرسالة وانسخها يدويًا.",
    more: "كيف يعمل",
    noStore: "ليس لديك متجر بعد؟ اطلب مكالمة عرض",
    close: "إغلاق",
  },
  es: {
    button: "Empieza con tu agente",
    title: "Conecta tu web con tu agente de IA",
    lead: "¿Ya tienes una web programada? Tu agente lee nuestra guía y la conecta a una tienda MadeMinds. El diseño no cambia.",
    steps: ["Abre la carpeta de tu web en Claude Code, Codex, Gemini o Cursor.", "Pega este mensaje.", "Dale tu clave de tienda cuando la pida. Está en tu panel, en Settings → Connect Your Website."],
    copy: "Copiar mensaje",
    copied: "Copiado",
    failed: "El navegador bloqueó la copia. Selecciona el mensaje y cópialo a mano.",
    more: "Cómo funciona",
    noStore: "¿Aún no tienes tienda? Pide una demo",
    close: "Cerrar",
  },
};
