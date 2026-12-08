import { BadGatewayException, HttpException, HttpStatus, Injectable, Logger, ServiceUnavailableException } from "@nestjs/common";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { isPlaceholderSecret } from "@commerce-os/shared";
import { getEnv } from "../../config/env";

const short = (max: number) => z.string().trim().max(max);

/** What the store editor sends: the merchant's brief plus the choices and facts the design may use. */
export const StoreAiRequestSchema = z.object({
  brief: short(1500).min(10, "Describe your business in a sentence or two."),
  language: z.enum(["english", "roman_urdu", "urdu"]).default("english"),
  keepThemeId: short(40).optional().default(""),
  themes: z
    .array(
      z.object({
        id: z.string().regex(/^[a-z0-9-]{1,40}$/),
        name: short(60),
        about: short(400),
        palette: z.object({ background: short(7), text: short(7), accent: short(7) }),
        texts: z.array(z.object({ key: short(60), label: short(120), default: short(600) })).max(60),
        parts: z.array(z.object({ key: short(60), label: short(120) })).max(30),
        showsSections: z.boolean(),
      }),
    )
    .min(1)
    .max(20),
  fonts: z.array(z.object({ id: z.string().regex(/^[a-z0-9-]{1,40}$/), label: short(80) })).min(1).max(40),
  store: z.object({ name: short(160), facts: z.array(short(200)).max(12).default([]) }),
  products: z
    .array(z.object({ title: short(200), category: short(120).default(""), price: short(40).default(""), image: short(2000).default("") }))
    .max(24)
    .default([]),
});
export type StoreAiRequest = z.infer<typeof StoreAiRequestSchema>;

const SECTION_TYPES = ["split_feature", "featured_products", "rich_text", "pillars", "faq_preview", "promo_banner"] as const;
const SHAPES = ["square", "rounded", "pill"] as const;

const ResultSchema = z.object({
  themeId: z.string(),
  colors: z.object({ background: z.string(), text: z.string(), accent: z.string() }),
  headingFont: z.string(),
  bodyFont: z.string(),
  buttonShape: z.enum(SHAPES),
  announcement: z.string(),
  hero: z.object({ eyebrow: z.string(), heading: z.string(), text: z.string(), button: z.string() }),
  sections: z.array(
    z.object({
      type: z.enum(SECTION_TYPES),
      eyebrow: z.string(),
      heading: z.string(),
      text: z.string(),
      button: z.string(),
      imageProduct: z.number(),
      items: z.array(z.object({ title: z.string(), text: z.string() })),
    }),
  ),
  themeTexts: z.array(z.object({ key: z.string(), value: z.string() })),
  hiddenParts: z.array(z.string()),
});
type StoreAiResult = z.infer<typeof ResultSchema>;

function outputSchema(themeIds: string[], fontIds: string[]): Record<string, unknown> {
  const str = { type: "string" };
  const object = (properties: Record<string, unknown>) => ({
    type: "object",
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  });
  const array = (items: unknown) => ({ type: "array", items });
  return object({
    themeId: { type: "string", enum: themeIds },
    colors: object({ background: str, text: str, accent: str }),
    headingFont: { type: "string", enum: fontIds },
    bodyFont: { type: "string", enum: fontIds },
    buttonShape: { type: "string", enum: [...SHAPES] },
    announcement: str,
    hero: object({ eyebrow: str, heading: str, text: str, button: str }),
    sections: array(
      object({
        type: { type: "string", enum: [...SECTION_TYPES] },
        eyebrow: str,
        heading: str,
        text: str,
        button: str,
        imageProduct: { type: "integer" },
        items: array(object({ title: str, text: str })),
      }),
    ),
    themeTexts: array(object({ key: str, value: str })),
    hiddenParts: array(str),
  });
}

const SYSTEM = `You design the home page of a small online store. The merchant describes their business; you choose a ready-made theme, its colours and fonts, and write all the copy. The merchant reviews your design in an editor before anything goes live.

Choosing the look
- Pick the theme whose layout suits what is sold. Colours are 6-digit hex (#rrggbb); text must be clearly readable on the background, and the accent must stand out on it, because it is used for buttons.
- For copy in Urdu script use the "nastaliq" font for headings and body. Otherwise do not use it.

Writing the copy
- Write in the requested language. "roman_urdu" is everyday Pakistani Urdu in Latin letters.
- Be specific to this business: what it sells, for whom. Short, plain sentences. No clichés.
- Customers rely on this text, so state only what the brief or the store facts say. Do not invent discounts, free delivery, delivery times, return policies, materials, awards, years in business, customer numbers or reviews. With nothing factual to announce, announce the store or its range.
- In hero.heading and themeTexts, you may put *stars* around one or two words to emphasise them. Use no other markup, and no stars elsewhere.
- hero.eyebrow: 2-4 words. hero.heading: at most 6 words. hero.text: at most 25 words. Buttons: 2-3 words.

Sections (4 to 6, in page order, when the chosen theme shows sections; otherwise none)
- split_feature: image beside text. promo_banner: wide image banner. rich_text: centred text. featured_products: live product grid; text is its subtitle. pillars: exactly 3 items (title, text). faq_preview: 3-4 items (title = question, text = answer) that the facts can answer.
- imageProduct: number of the product whose photo fits a split_feature or promo_banner, or 0 for none. Use "" and [] for fields a section does not need.

themeTexts: the chosen theme comes with demo copy written for another shop. Give a replacement for every one of its text slots, about as long as the default, so nothing of the demo shop is left. Use the slot keys exactly.
hiddenParts: keys of the chosen theme's parts that make no sense for this business. Keep the rest.`;

export function buildStoreAiPrompt(input: StoreAiRequest): string {
  const themes = input.keepThemeId ? input.themes.filter((t) => t.id === input.keepThemeId) : input.themes;
  return JSON.stringify(
    {
      brief: input.brief,
      language: input.language,
      store: input.store,
      products: input.products.map((p, i) => ({ number: i + 1, title: p.title, category: p.category, price: p.price, hasPhoto: Boolean(p.image) })),
      themes,
      fonts: input.fonts,
    },
    null,
    1,
  );
}

const HEX = /^#[0-9a-f]{6}$/i;
const clean = (v: string, max: number) => v.trim().slice(0, max);
const plain = (v: string, max: number) => clean(v.replace(/\*/g, ""), max);

/** Turns the model's answer into the store editor's values. Unknown keys and malformed colours are dropped. */
export function toEditorValues(result: StoreAiResult, input: StoreAiRequest) {
  const theme = input.themes.find((t) => t.id === result.themeId) || input.themes[0];
  const color = (k: "background" | "text" | "accent") => (HEX.test(result.colors[k]) ? result.colors[k].toLowerCase() : theme.palette[k]);
  const textKeys = new Set(theme.texts.map((t) => t.key));
  const partKeys = new Set(theme.parts.map((p) => p.key));
  const announcement = plain(result.announcement, 160);

  const sections = result.sections.slice(0, 8).map((s, i) => {
    const base = { id: `ai-${Date.now().toString(36)}-${i}`, type: s.type, visible: true, heading: plain(s.heading, 160) };
    const eyebrow = plain(s.eyebrow, 60);
    const text = plain(s.text, 800);
    const cta = { ctaLabel: plain(s.button, 40), ctaHref: "#catalog" };
    const imageUrl = input.products[s.imageProduct - 1]?.image || "";
    const items = s.items.slice(0, 8).map((it) => ({ title: plain(it.title, 200), text: plain(it.text, 600) }));
    switch (s.type) {
      case "split_feature":
        return { ...base, eyebrow, body: text, imageUrl, imagePosition: i % 2 ? "right" : "left", ...cta };
      case "promo_banner":
        return { ...base, eyebrow, body: text, imageUrl, ...cta };
      case "rich_text":
        return { ...base, eyebrow, body: text, ...cta };
      case "featured_products":
        return { ...base, eyebrow, subtitle: text, limit: 8 };
      case "pillars":
        return { ...base, items };
      case "faq_preview":
        return { ...base, subtitle: text, items: items.map((it) => ({ q: it.title, a: it.text })) };
    }
  });

  return {
    storeTheme: { id: theme.id, colors: { background: color("background"), text: color("text"), accent: color("accent") } },
    storeDesign: { headingFont: result.headingFont, bodyFont: result.bodyFont, buttonShape: result.buttonShape },
    announcementEnabled: Boolean(announcement),
    announcements: announcement ? [{ text: announcement }] : [],
    heroEnabled: true,
    heroEyebrow: plain(result.hero.eyebrow, 80),
    heroHeading: clean(result.hero.heading, 120),
    heroSupportingText: plain(result.hero.text, 400),
    heroPrimaryButtonText: plain(result.hero.button, 40),
    homepageSections: theme.showsSections ? sections : [],
    themeContent: {
      texts: Object.fromEntries(result.themeTexts.filter((t) => textKeys.has(t.key) && t.value.trim()).map((t) => [t.key, clean(t.value, 1000)])),
      hidden: [...new Set(result.hiddenParts)].filter((k) => partKeys.has(k)),
    },
  };
}

@Injectable()
export class StoreAiService {
  private readonly logger = new Logger(StoreAiService.name);
  private testFetch?: typeof fetch;

  static createForTest(testFetch: typeof fetch): StoreAiService {
    const svc = new StoreAiService();
    svc.testFetch = testFetch;
    return svc;
  }

  private apiKey(): string {
    if (this.testFetch) return "test-key";
    const key = getEnv().ANTHROPIC_API_KEY.trim();
    return key && !isPlaceholderSecret(key) ? key : "";
  }

  getStatus() {
    return { configured: Boolean(this.apiKey()) };
  }

  async design(input: StoreAiRequest) {
    const apiKey = this.apiKey();
    if (!apiKey) throw new ServiceUnavailableException("The AI store builder is not set up yet. Add ANTHROPIC_API_KEY to the API service.");

    const themes = input.keepThemeId ? input.themes.filter((t) => t.id === input.keepThemeId) : input.themes;
    if (!themes.length) throw new HttpException("That theme was not found.", HttpStatus.BAD_REQUEST);

    // One attempt: a retry after a timeout would outlive the web proxy's two-minute limit.
    const client = new Anthropic({ apiKey, timeout: 100_000, maxRetries: 0, ...(this.testFetch ? { fetch: this.testFetch } : {}) });
    let message: Anthropic.Beta.BetaMessage;
    try {
      message = await client.beta.messages.create({
        model: "claude-opus-5-5",
        max_tokens: 16000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: SYSTEM,
        output_config: {
          effort: "low",
          format: { type: "json_schema", schema: outputSchema(themes.map((t) => t.id), input.fonts.map((f) => f.id)) },
        },
        messages: [{ role: "user", content: buildStoreAiPrompt(input) }],
      });
    } catch (error) {
      if (error instanceof Anthropic.RateLimitError) {
        throw new HttpException("The AI service is busy. Please try again in a minute.", HttpStatus.TOO_MANY_REQUESTS);
      }
      if (error instanceof Anthropic.AuthenticationError) {
        this.logger.error("Anthropic rejected ANTHROPIC_API_KEY.");
        throw new ServiceUnavailableException("The AI store builder's API key was rejected.");
      }
      if (error instanceof Anthropic.APIError) {
        this.logger.error(`Store design request failed (${error.status ?? "no response"}): ${error.message}`);
        throw new BadGatewayException("The AI service did not answer. Please try again.");
      }
      throw error;
    }

    if (message.stop_reason === "refusal") {
      throw new HttpException("The AI could not write a store for this description. Please reword it.", HttpStatus.UNPROCESSABLE_ENTITY);
    }
    const text = message.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    let result: StoreAiResult;
    try {
      result = ResultSchema.parse(JSON.parse(text));
    } catch {
      this.logger.error(`Store design answer was not usable (stop_reason ${message.stop_reason}).`);
      throw new BadGatewayException("The AI answer was incomplete. Please try again.");
    }
    return toEditorValues(result, input);
  }
}
