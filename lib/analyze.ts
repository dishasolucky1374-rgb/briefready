export type Status = "confirmed" | "unclear" | "missing";
export type ImpactLevel = "High" | "Medium" | "Low";
export type ProjectType = "online shop" | "mobile app" | "NGO or donation site" | "website" | "unknown";
type ProjectTypeDetection = { type: ProjectType; quote?: string };

export type Contradiction = {
  a: string;
  b: string;
  reason: string;
  resolved?: boolean;
};

export type Item = {
  label: string;
  status: Status;
  quote?: string;
  why?: string;
  weight: number;
  verified?: boolean;
  source?: "reply";
  impact?: ImpactLevel;
  impactWeight?: 1 | 2 | 3;
  impactReason?: string;
};

export type RiskRow = {
  label: string;
  status: Status;
  weight: number;
  score: number;
  contribution: number;
};

export type Result = {
  items: Item[];
  contradictions: Contradiction[];
  projectType: ProjectType;
  projectTypeQuote?: string;
  previousRiskPercent?: number;
  verification: { verified: number; total: number };
  risk: {
    percent: number;
    basePercent: number;
    contradictionPenalty: number;
    band: "Low" | "Medium" | "High";
    rows: RiskRow[];
  };
  brief: string;
  checklist: string[];
  questions: { text: string; unlocks: string }[];
};

export const UNCLEAR_SCORE_WITHOUT_CONTRADICTIONS = 0.5;
export const UNCLEAR_SCORE_WITH_CONTRADICTIONS = 0.5;

export function isValidReply(reply: string): boolean {
  return reply.trim().length >= 5;
}

type Rule = {
  id: string;
  label: string;
  weight: number;
  stated: RegExp;
  preferredStated?: RegExp;
  vague?: RegExp;
  active?: (features: Set<string>) => boolean;
  prompt: string;
  unblocks: string[];
};

type Feature = {
  label: string;
  weight: number;
  pattern: RegExp;
  replyPattern?: RegExp;
};

type ProjectTypeIndicator = {
  type: ProjectType;
  pattern: RegExp;
};

const PROJECT_TYPE_INDICATORS: ProjectTypeIndicator[] = [
  { type: "online shop", pattern: /\b(?:shop|stores?|products?|cart|dukaan)\b/i },
  { type: "mobile app", pattern: /\b(?:app|android|ios)\b/i },
  { type: "NGO or donation site", pattern: /\b(?:ngo|charity|donations?)\b/i },
  { type: "website", pattern: /\bwebsite\b/i },
];

const ADMIN_ACTION_OBJECTS =
  /\b(?:manage|view|edit|update|approve|track|export|delete)\s+(?:the\s+)?(?:orders?|products?|users?|customers?|pages?|posts?|bookings?|donations?|payments?)(?:\s*(?:,|and|&)\s*(?:the\s+)?(?:orders?|products?|users?|customers?|pages?|posts?|bookings?|donations?|payments?)){0,8}\b/i;

const DEADLINE_MONTH =
  "(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)";
const DEADLINE_DAY_MONTH =
  `(?:\\d{1,2}(?:st|nd|rd|th)?\\s+${DEADLINE_MONTH}(?:,?\\s+\\d{4})?|${DEADLINE_MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?)`;
const DEADLINE_DATE =
  `(?:\\d{4}-\\d{1,2}-\\d{1,2}|\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?|${DEADLINE_DAY_MONTH})`;
const DEADLINE_DURATION =
  String.raw`(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:days?|weeks?|months?)`;
const DEADLINE_WEEKDAY =
  String.raw`(?:Mon(?:day)?|Tue(?:sday)?|Wed(?:nesday)?|Thu(?:rsday)?|Fri(?:day)?|Sat(?:urday)?|Sun(?:day)?)(?:\s+\d{1,2})?`;
const DEADLINE_STATED_PATTERN = new RegExp(
  String.raw`(?:\b(?:latest\s+by|no\s+later\s+than|need(?:ed)?\s+(?:it\s+)?by|by|before|till|until|on|due(?:\s+date)?(?:\s+is)?|deadline(?:\s+is)?|launch(?:ing)?\s+on|up\s+to)\s+(?:${DEADLINE_DATE}|${DEADLINE_WEEKDAY}|${DEADLINE_DURATION})\b|\b${DEADLINE_DAY_MONTH}\s+(?:tak|se\s+pehle)\b|\b${DEADLINE_DAY_MONTH}\b|\b\d+\s+(?:din|hafte|mahine)\s+(?:mein|me|tak)\b|\b(?:in|within)\s+${DEADLINE_DURATION}\b)`,
  "i",
);

const FEATURES: Feature[] = [
  {
    label: "Website / web app",
    weight: 3,
    pattern: /\b(?:website\s+bana\s+do|site\s+banwani\s+hai|website|web\s+app(?:lication)?)\b/i,
    replyPattern: /\b(?:website\s+bana\s+do|site\s+banwani\s+hai)\b/i,
  },
  {
    label: "Payments",
    weight: 3,
    pattern: /\b(?:payment\s+lagana|payment\s+bhi\s+chahiye|payments?|payment processing|online payments?|checkout|pay online|upi)\b/i,
    replyPattern: /\b(?:payment\s+lagana|payment\s+bhi\s+chahiye)\b/i,
  },
  { label: "Admin dashboard", weight: 3, pattern: /\b(?:admin(?:istrator)? dashboard|admin panel|dashboard)\b/i },
  {
    label: "Login",
    weight: 2,
    pattern: /\b(?:login\s+chahiye|login|log\s*in|sign\s*in|authentication)\b/i,
    replyPattern: /\blogin\s+chahiye\b/i,
  },
  { label: "Blog", weight: 1, pattern: /\b(?:blog\s+chahiye|blog)\b/i, replyPattern: /\bblog\s+chahiye\b/i },
  {
    label: "Online shop",
    weight: 3,
    pattern: /\b(?:online shop|online store|e-?commerce|dukaan|shop)\b/i,
    replyPattern: /\b(?:dukaan|shop)\b/i,
  },
  { label: "Contact form", weight: 1, pattern: /\bcontact form\b/i },
  {
    label: "Donations",
    weight: 2,
    pattern: /\b(?:donations?|donate|accept donations|give money)\b/i,
    replyPattern: /\bdonations?\b/i,
  },
  { label: "Mobile app", weight: 3, pattern: /\bmobile app(?:lication)?\b/i },
  { label: "Mobile-friendly layout", weight: 2, pattern: /\b(?:mobile[- ]friendly|mobile[- ]responsive|responsive (?:design|layout)|works on phones)\b/i },
  { label: "SEO", weight: 2, pattern: /\b(?:seo|search engine optimization)\b/i },
  { label: "Multilingual site", weight: 2, pattern: /\b(?:multi[- ]?lingual|multiple languages|language switcher)\b/i },
  { label: "Newsletter signup", weight: 1, pattern: /\bnewsletter\s+(?:sign[ -]?up|signup|subscription)\b|\bsign[ -]?up\s+for\s+(?:the\s+)?newsletter\b|\bsubscribe\s+to\s+(?:the\s+)?newsletter\b/i },
  { label: "Image gallery", weight: 1, pattern: /\b(?:image|photo) gallery\b|\bgallery of (?:images|photos)\b/i },
  { label: "Booking / appointments", weight: 2, pattern: /\b(?:booking|bookings|booking system|appointments?|appointment scheduling)\b/i },
  { label: "Chat widget", weight: 1, pattern: /\b(?:chat widget|live chat)\b/i },
  { label: "Social media links", weight: 1, pattern: /\bsocial (?:media )?links?\b/i },
];

const DECISIONS: Rule[] = [
  {
    id: "payment-provider",
    label: "Payment provider",
    weight: 3,
    stated: /\b(?:Stripe|PayPal|Square|Adyen|Braintree|Razorpay|authorize\.net)\b/i,
    vague: /\b(?:payment provider|processor)\b.{0,24}\b(?:tbd|to be decided|not sure|usual|default)\b/i,
    active: (features) => features.has("Payments"),
    prompt: "Which payment provider should the project use?",
    unblocks: ["dashboard-features", "definition-of-done"],
  },
  {
    id: "dashboard-features",
    label: "Admin dashboard features",
    weight: 2,
    stated: /\b(?:admin dashboard|admin panel|dashboard)\b.{0,100}\b(?:manage|view|edit|update|approve|track|export|delete)\b|\b(?:manage|view|edit|update|approve|track|export|delete)\b.{0,100}\b(?:admin dashboard|admin panel|dashboard)\b/i,
    preferredStated: ADMIN_ACTION_OBJECTS,
    vague: /\b(?:basic|simple|standard|usual)\s+(?:admin\s+)?dashboard\b|\b(?:dashboard|admin panel)\s*(?:and )?etc\b/i,
    active: (features) => features.has("Admin dashboard"),
    prompt: "Which records or actions should the admin dashboard include?",
    unblocks: ["definition-of-done"],
  },
  {
    id: "pages",
    label: "Number of pages",
    weight: 2,
    stated: /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)[ -]+pages?\b|\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+screens?\b/i,
    vague: /\b(?:a few|several|some|multiple|many)(?:\s+[\w-]+){0,2}\s+pages?\b|\b(?:a few|several|some|multiple|many)\s+screens?\b/i,
    prompt: "How many pages or screens should be included?",
    unblocks: ["content-provider", "visual-style"],
  },
  {
    id: "deadline",
    label: "Deadline",
    weight: 3,
    stated: DEADLINE_STATED_PATTERN,
    vague: /\b(?:end\s+of\s+(?:the\s+)?month|next\s+week|agle\s+hafte\s+tak|is\s+mahine\s+ke\s+end\s+tak|asap|soon|quickly|fast|urgent|as soon as possible|when possible|jaldi(?:\s+se)?|turant|kal\s+tak)\b|\b(?:latest\s+by|no\s+later\s+than|need(?:ed)?\s+(?:it\s+)?by|by|before|till|until|up\s+to|due(?:\s+date)?(?:\s+is)?|deadline(?:\s+is)?|launch(?:ing)?\s+on)\b|\b(?:deadline|due(?:\s+date)?|delivery|deliver|launch)\s+(?:is\s+)?on\b/i,
    prompt: "What is the target delivery date?",
    unblocks: ["pages", "content-provider", "visual-style", "definition-of-done"],
  },
  {
    id: "content-provider",
    label: "Who provides content",
    weight: 2,
    stated: /\b(?:we|i|you|the client|client|our team)\s+(?:will\s+)?(?:provide|provides|supply|supplies|write|writes|create|creates|deliver|delivers)\s+(?:(?:all|the)\s+)?(?:content|copy|text|photos|images|assets)\b|\b(?:content|copy|text|photos|images|assets)\s+(?:will be\s+)?provided by\s+(?:the\s+)?(?:client|us|you|our team)\b/i,
    vague: /\b(?:content|copy|photos|images)\b.{0,24}\b(?:tbd|to be decided|not sure|later|coming soon)\b/i,
    prompt: "Who will provide the copy, images, and other content?",
    unblocks: ["pages", "definition-of-done"],
  },
  {
    id: "visual-style",
    label: "Visual style",
    weight: 1,
    stated: /\b(?:existing|brand)\s+(?:brand\s+)?(?:style|design|guidelines|identity)\b|\b(?:match|follow|use)\s+(?:the\s+)?[\w-]{2,24}\s+(?:website|brand|visual style)\b|\b(?:blue|red|green|black|white|purple|orange|yellow)\s+(?:and|&)\s+(?:blue|red|green|black|white|purple|orange|yellow)\b/i,
    vague: /\b(?:simple\s+sa|modern\s+wala|achha|accha|badhiya|sundar|modern|simple|clean|minimal|professional|good-looking|eye-catching|premium)\b|\bsomething like\b/i,
    prompt: "What visual style, reference, or brand guidelines should be followed?",
    unblocks: ["pages"],
  },
  {
    id: "definition-of-done",
    label: "Definition of done",
    weight: 3,
    stated: /\b(?:done when|complete when|success means|acceptance criteria|definition of done|launch when)\b.{0,100}/i,
    vague: /\b(?:high quality|works well|user friendly|make it great|etc)\b/i,
    prompt: "What specific outcomes or acceptance criteria will define success?",
    unblocks: [],
  },
];

const PROJECT_TYPE_DECISIONS: Partial<Record<ProjectType, Rule[]>> = {
  "online shop": [
    {
      id: "product-count",
      label: "Number of products",
      weight: 2,
      stated: /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:products?|items?)\b/i,
      vague: /\b(?:a few|several|some|many|multiple|lots of|a lot of)\s+products?\b/i,
      prompt: "How many products will the shop carry?",
      unblocks: ["delivery-options", "order-management"],
    },
    {
      id: "delivery-options",
      label: "Delivery options",
      weight: 2,
      stated: /\b(?:delivery|shipping)\s+(?:options?\s+)?(?:to|within|across|via|through|by)\s+[\w-]+(?:\s+[\w-]+){0,2}\b|\b(?:deliver|ship)\s+(?:only\s+)?(?:to|within|across)\s+[\w-]+(?:\s+[\w-]+){0,2}\b|\b(?:local|store|curbside)\s+pickup\b|\bfree delivery\b/i,
      vague: /\b(?:delivery|shipping)\s+(?:options?|details?|method)\s+(?:are\s+)?(?:tbd|to be decided|not sure|later|etc)\b|\b(?:delivery|shipping)\s+(?:tbd|to be decided|not sure|later)\b/i,
      prompt: "Where and how should orders be delivered?",
      unblocks: ["returns-refunds", "order-management"],
    },
    {
      id: "returns-refunds",
      label: "Returns and refunds",
      weight: 2,
      stated: /\bno\s+(?:returns?|refunds?)\b|\b(?:returns?|refunds?)\s+(?:are\s+)?(?:accepted|allowed|available|within\s+\d+\s+days?|issued\s+within\s+\d+\s+days?)\b|\b\d+\s*[- ]day\s+return policy\b/i,
      vague: /\b(?:returns?|refunds?)\b.{0,24}\b(?:tbd|to be decided|not sure|later|etc)\b|\b(?:basic|standard|usual)\s+(?:return|refund) policy\b/i,
      prompt: "What return and refund policy should the shop follow?",
      unblocks: ["order-management"],
    },
    {
      id: "order-management",
      label: "Order management",
      weight: 2,
      stated: /\b(?:manage|view|track|update|edit|cancel|process|fulfil|fulfill|export)\s+(?:the\s+)?orders?\b|\border management\b/i,
      vague: /\b(?:basic|simple|standard|usual)\s+order management\b|\border (?:management|handling)\s+(?:tbd|later|etc)\b/i,
      prompt: "What should staff be able to do with orders?",
      unblocks: ["definition-of-done"],
    },
  ],
  "mobile app": [
    {
      id: "app-platforms",
      label: "App platforms",
      weight: 3,
      stated: /\b(?:(?:both\s+)?Android\s+(?:and|&)\s+iOS|(?:both\s+)?iOS\s+(?:and|&)\s+Android|Android|iOS)\b/i,
      vague: /\b(?:all|major|both)\s+platforms?\b|\b(?:Android|iOS)\s+or\s+(?:Android|iOS)\b|\bplatforms?\s+(?:tbd|to be decided|not sure)\b/i,
      prompt: "Should the app support Android, iOS, or both?",
      unblocks: ["login-method", "app-publisher", "data-source"],
    },
    {
      id: "login-method",
      label: "Login method",
      weight: 2,
      stated: /\b(?:login|sign[- ]in)\s+(?:method\s+(?:is\s+)?)?(?:using|with|via)\s+(?:email(?:\s+and\s+password)?|phone|otp|Google|Apple|Facebook)\b|\b(?:email\s+and\s+password|Google|Apple|phone|otp)\s+(?:login|sign[- ]in)\b/i,
      vague: /\b(?:login|sign[- ]in)\s+(?:method|type)\s+(?:tbd|to be decided|not sure|later)\b|\b(?:basic|standard|usual)\s+login\b/i,
      prompt: "How should users sign in to the app?",
      unblocks: ["data-source"],
    },
    {
      id: "app-publisher",
      label: "Who publishes to app stores",
      weight: 2,
      stated: /\b(?:the\s+)?(?:client|we|our team|developer|agency|you)\s+(?:will\s+)?(?:publish|submit|release)\b/i,
      vague: /\b(?:app store|Google Play|publishing)\b.{0,24}\b(?:tbd|to be decided|not sure|later)\b/i,
      prompt: "Who will publish and maintain the app store listings?",
      unblocks: ["app-platforms"],
    },
    {
      id: "data-source",
      label: "Data source",
      weight: 3,
      stated: /\b(?:existing|current|client(?:'s)?|our)\s+(?:database|API|backend|CRM|spreadsheet|Google Sheets|Firebase|Supabase)\b|\b(?:database|API|backend|CRM|spreadsheet)\s+(?:already exists|is in place)\b/i,
      vague: /\b(?:data source|database|backend|API)\b.{0,24}\b(?:tbd|to be decided|not sure|later|unknown)\b/i,
      prompt: "What system or source should the app get its data from?",
      unblocks: ["login-method"],
    },
  ],
  "NGO or donation site": [
    {
      id: "donation-method",
      label: "Donation method or provider",
      weight: 3,
      stated: /\b(?:Stripe|PayPal|Razorpay|Paytm|UPI|bank transfer|cash|cheque|check|donation form)\b/i,
      vague: /\b(?:donation|payment)\s+(?:method|provider)\s+(?:tbd|to be decided|not sure|usual|default|later)\b/i,
      prompt: "Which method or provider should the site use for donations?",
      unblocks: ["donation-frequency", "donor-receipts"],
    },
    {
      id: "donation-frequency",
      label: "One-time or recurring donations",
      weight: 2,
      stated: /\b(?:one[- ]time\s+or\s+recurring|recurring\s+or\s+one[- ]time|one[- ]time|recurring|monthly|weekly|quarterly|annual(?:ly)?)\s+donations?\b|\bdonations?\s+(?:are\s+)?(?:one[- ]time|recurring|monthly|weekly|quarterly|annual(?:ly)?)\b/i,
      vague: /\b(?:donations?\s+frequency|donation\s+schedule)\b.{0,24}\b(?:tbd|to be decided|not sure|later)\b|\b(?:regular|usual)\s+donations?\b/i,
      prompt: "Will donations be one-time, recurring, or both?",
      unblocks: ["donation-method", "donor-receipts"],
    },
    {
      id: "donor-receipts",
      label: "Donor receipts",
      weight: 2,
      stated: /\b(?:send|email|issue|provide|generate)\s+(?:email\s+)?(?:donation\s+)?receipts?\b|\b(?:email|tax|donor)\s+receipts?\b|\bdonors?\s+(?:will\s+)?receive\s+(?:email\s+)?receipts?\b/i,
      vague: /\b(?:donor|donation)\s+receipts?\b.{0,24}\b(?:tbd|to be decided|not sure|later|etc)\b/i,
      prompt: "Should donors receive receipts, and how should they be delivered?",
      unblocks: ["donation-method"],
    },
    {
      id: "ngo-content-writer",
      label: "Who writes the content",
      weight: 2,
      stated: /\b(?:we|i|you|the client|client|our team|agency)\s+(?:will\s+)?(?:write|writes|create|creates)\s+(?:(?:all|the)\s+)?(?:content|copy|text)\b|\b(?:content|copy|text)\s+(?:will be\s+)?written by\s+(?:the\s+)?(?:client|us|you|our team|agency)\b/i,
      vague: /\b(?:content|copy|text)\b.{0,24}\b(?:tbd|to be decided|not sure|later|coming soon)\b/i,
      prompt: "Who will write the donation site's content?",
      unblocks: ["donation-frequency", "donor-receipts"],
    },
  ],
};

const STATUS_SCORE: Record<Status, number> = {
  confirmed: 0,
  unclear: UNCLEAR_SCORE_WITH_CONTRADICTIONS,
  missing: 1,
};

const IMPACT_REASONS: Record<string, string> = {
  "Payment provider": "Affects currencies, refunds and checkout design.",
  "Admin dashboard features": "Affects the data model and user roles.",
  "Number of pages": "Affects navigation and content volume.",
  Deadline: "Affects what can fit in scope.",
  "Who provides content": "Affects the content timeline.",
  "Visual style": "Affects the design direction.",
  "Definition of done": "Defines acceptance criteria.",
  "Number of products": "Affects catalogue size and product setup.",
  "Delivery options": "Affects shipping rules, regions and checkout.",
  "Returns and refunds": "Affects customer policies and payment handling.",
  "Order management": "Affects the admin workflow and order lifecycle.",
  "App platforms": "Affects platform scope and device testing.",
  "Login method": "Affects account security and authentication flow.",
  "Who publishes to app stores": "Affects release ownership and store submissions.",
  "Data source": "Affects integrations and the app's data model.",
  "Donation method or provider": "Affects donation checkout and payment handling.",
  "One-time or recurring donations": "Affects payment schedules and donor management.",
  "Donor receipts": "Affects receipt delivery and donor records.",
  "Who writes the content": "Affects the content timeline and campaign messaging.",
  Payments: "Affects checkout, refunds and currencies.",
  "Admin dashboard": "Affects data access and user roles.",
  Login: "Affects account access and user roles.",
  "Website / web app": "Affects the core project scope.",
  Blog: "Affects the content structure and publishing workflow.",
  "Online shop": "Affects product, checkout and order flows.",
  "Contact form": "Affects how visitors send information.",
  Donations: "Affects donation and payment flows.",
  "Mobile app": "Affects platform scope and delivery effort.",
  "Mobile-friendly layout": "Affects layout and device testing.",
  SEO: "Affects search visibility and page metadata.",
  "Multilingual site": "Affects content and language handling.",
  "Newsletter signup": "Affects subscriber data and email integration.",
  "Image gallery": "Affects image presentation and content.",
  "Booking / appointments": "Affects scheduling and availability.",
  "Chat widget": "Affects visitor support and chat integration.",
  "Social media links": "Affects visitor links to social profiles.",
};

const QUESTION_UNLOCKS: Record<string, string[]> = {
  "payment-provider": ["currencies", "refunds", "checkout design"],
  "dashboard-features": ["data model", "user roles"],
  pages: ["navigation", "content volume"],
  deadline: ["what fits in scope"],
  "content-provider": ["content timeline"],
  "visual-style": ["design direction"],
  "definition-of-done": ["acceptance criteria"],
  "product-count": ["catalogue size", "product setup"],
  "delivery-options": ["shipping rules", "regions", "checkout"],
  "returns-refunds": ["return policy", "payment handling"],
  "order-management": ["admin workflow", "order lifecycle"],
  "app-platforms": ["platform scope", "device testing"],
  "login-method": ["account security", "authentication flow"],
  "app-publisher": ["release ownership", "store submissions"],
  "data-source": ["integrations", "data model"],
  "donation-method": ["donation checkout", "payment handling"],
  "donation-frequency": ["payment schedules", "donor management"],
  "donor-receipts": ["receipt delivery", "donor records"],
  "ngo-content-writer": ["content timeline", "campaign messaging"],
};

function findQuote(text: string, pattern: RegExp): string | undefined {
  return text.match(pattern)?.[0];
}

type QuoteMatch = { quote: string; start: number };

function findQuoteMatch(
  text: string,
  pattern: RegExp,
  accept: (match: QuoteMatch) => boolean = () => true,
): QuoteMatch | undefined {
  const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
  const globalPattern = new RegExp(pattern.source, flags);
  let match: RegExpExecArray | null;
  while ((match = globalPattern.exec(text)) !== null) {
    if (match.index !== undefined) {
      const quoteMatch = { quote: match[0], start: match.index };
      if (accept(quoteMatch)) return quoteMatch;
    }
    if (match[0].length === 0) globalPattern.lastIndex += 1;
  }
  return undefined;
}

function findDecisionStatement(
  text: string,
  decision: Rule,
  accept: (match: QuoteMatch) => boolean = () => true,
): QuoteMatch | undefined {
  const preferredMatch = decision.preferredStated
    ? findQuoteMatch(text, decision.preferredStated, accept)
    : undefined;
  return preferredMatch ?? findQuoteMatch(text, decision.stated, accept);
}

function verifyQuote(quote: string, original: string): boolean {
  if (original.includes(quote)) return true;
  const normalize = (value: string) => value.replace(/\s+/g, " ").trim().toLowerCase();
  return normalize(original).includes(normalize(quote));
}

export function detectProjectType(text: string): ProjectTypeDetection {
  if (typeof text !== "string") return { type: "unknown" };

  for (const indicator of PROJECT_TYPE_INDICATORS) {
    const match = findQuoteMatch(text, indicator.pattern, (candidate) =>
      !isNegatedMention(text, candidate.quote, candidate.start)
      && !(
        indicator.type === "online shop"
        && /^stores?$/i.test(candidate.quote)
        && /\bapp\s+$/i.test(text.slice(Math.max(0, candidate.start - 10), candidate.start))
      ),
    );
    if (match && verifyQuote(match.quote, text)) {
      return { type: indicator.type, quote: match.quote };
    }
  }

  return { type: "unknown" };
}

function isNegatedMention(text: string, quote: string, quoteStart?: number): boolean {
  const start = quoteStart ?? text.toLowerCase().indexOf(quote.toLowerCase());
  if (start < 0) return false;
  const precedingText = text.slice(Math.max(0, start - 80), start);
  const followingText = text.slice(start + quote.length);
  const negatedBefore = /\b(?:no|without|not|never|don['’]t\s+need|do\s+not\s+need|bina|nahi|nahin)\b(?:[\s,]+[\p{L}\p{N}_'-]+){0,3}[\s,]*$/iu.test(
    precedingText,
  );
  const negatedAfter = /^\s*(?:[\p{L}\p{N}_'-]+\s+){0,2}(?:nahi|nahin)(?:\s+chahiye)?\b/iu.test(
    followingText,
  );
  return negatedBefore || negatedAfter;
}

function isSeveralMonthsAway(dateQuote: string): boolean {
  const parsedDate = Date.parse(dateQuote);
  return Number.isFinite(parsedDate) && parsedDate - Date.now() >= 90 * 24 * 60 * 60 * 1000;
}

export function detectContradictions(text: string): Contradiction[] {
  if (typeof text !== "string") text = "";
  const contradictions: Contradiction[] = [];

  function add(a: string | undefined, b: string | undefined, reason: string) {
    if (!a || !b || !verifyQuote(a, text) || !verifyQuote(b, text)) return;
    if (contradictions.some((entry) => entry.a === a && entry.b === b && entry.reason === reason)) return;
    contradictions.push({ a, b, reason });
  }

  const singlePageQuote = findQuote(text, /\b(?:one[ -]page|single[ -]page)\b/i);
  const pageFeaturePatterns = [
    /\blogin\b/i,
    /\blog\s*in\b/i,
    /\bsign\s*in\b/i,
    /\bblog\b/i,
    /\bshop\b/i,
    /\bstore\b/i,
    /\bdashboard\b/i,
  ];
  const pageFeatures = pageFeaturePatterns
    .map((pattern) => findQuoteMatch(text, pattern, (feature) =>
      !isNegatedMention(text, feature.quote, feature.start),
    ))
    .filter((feature): feature is QuoteMatch => feature !== undefined)
    .sort((left, right) => left.start - right.start);
  if (singlePageQuote && pageFeatures.length) {
    const firstFeature = pageFeatures[0].quote;
    const otherFeatures = pageFeatures
      .map((feature) => feature.quote)
      .filter((feature, index, features) =>
        feature.toLowerCase() !== firstFeature.toLowerCase()
        && features.findIndex((other) => other.toLowerCase() === feature.toLowerCase()) === index,
      );
    const otherFeaturesText = otherFeatures.length
      ? ` Also conflicts with: ${otherFeatures.join(", ")}.`
      : "";
    add(
      singlePageQuote,
      firstFeature,
      `A single-page request may need clarification alongside the separately requested feature.${otherFeaturesText}`,
    );
  }

  const urgency = findQuoteMatch(text, /\b(?:asap|urgent|quickly|fast|soon|as soon as possible)\b/i);
  const farDuration = findQuoteMatch(
    text,
    /\b(?:(?:in|after|within)\s+)?(?:[3-9]|\d{2,}|three|four|five|six|seven|eight|nine|ten|eleven|twelve|several|many)\s+months?\b|\b(?:(?:in|after|within)\s+)?(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+years?\b/i,
  );
  const farDate = findQuoteMatch(
    text,
    /\b(?:\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:,?\s+\d{4})?|\d{1,2}\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)(?:\s+\d{4})?|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4})\b/i,
    (date) => isSeveralMonthsAway(date.quote),
  );
  const farDurationOrDate = [farDuration, farDate]
    .filter((entry): entry is QuoteMatch => entry !== undefined)
    .sort((left, right) => left.start - right.start)[0];
  if (urgency && farDurationOrDate) {
    const isDuration = farDuration?.start === farDurationOrDate.start;
    add(
      urgency.quote,
      farDurationOrDate.quote,
      isDuration
        ? "The urgent timing conflicts with a delivery duration several months away."
        : "The urgent timing conflicts with a delivery date several months away.",
    );
  }

  const simpleQuote = findQuote(text, /\b(?:simple|minimal)\b/i);
  const requestedFeatures = FEATURES.flatMap((feature) => {
    const match = findQuoteMatch(text, feature.pattern, (candidate) =>
      !isNegatedMention(text, candidate.quote, candidate.start),
    );
    if (!match) return [];
    return [{ label: feature.label, quote: match.quote, start: match.start }];
  }).sort((left, right) => left.start - right.start);
  const extraFeatures = requestedFeatures.filter((feature) => feature.label !== "Website / web app");
  if (simpleQuote && extraFeatures.length >= 3) {
    const featureNames = extraFeatures.map((feature) => feature.label);
    add(
      simpleQuote,
      extraFeatures[0].quote,
      `The request pairs "${simpleQuote}" with ${featureNames.length} extra features: ${featureNames.join(", ")}.`,
    );
  }

  const budgetQuote = findQuote(text, /\b(?:low budget|no budget)\b/i);
  const costlyFeature = findQuoteMatch(
    text,
    /\bpayments?\b|\be-?commerce\b|\bshop\b|\bstore\b|\bmobile app(?:lication)?\b/i,
    (feature) => !isNegatedMention(text, feature.quote, feature.start),
  );
  if (budgetQuote && costlyFeature) {
    add(
      budgetQuote,
      costlyFeature.quote,
      "A low or no budget may conflict with the cost of the requested platform or feature.",
    );
  }

  const noLoginQuote = findQuote(text, /\bno[ -]login\b/i);
  const accountPatterns = [/\badmin\b/i, /\buser accounts?\b/i];
  const accountFeatures = accountPatterns
    .map((pattern) => findQuoteMatch(text, pattern, (account) =>
      !isNegatedMention(text, account.quote, account.start),
    ))
    .filter((account): account is QuoteMatch => account !== undefined)
    .sort((left, right) => left.start - right.start);
  if (noLoginQuote && accountFeatures.length) {
    add(
      noLoginQuote,
      accountFeatures[0].quote,
      "The request excludes login while also asking for admin or user accounts.",
    );
  }

  return contradictions;
}

function createItem(
  label: string,
  weight: number,
  status: Status,
  quote?: string,
  why?: string,
): Item {
  return { label, weight, status, ...(quote ? { quote } : {}), ...(why ? { why } : {}) };
}

function decisionsForProjectType(projectType: ProjectType): Rule[] {
  return [...DECISIONS, ...(PROJECT_TYPE_DECISIONS[projectType] ?? [])];
}

export function analyze(text: string): Result {
  if (typeof text !== "string") text = "";
  const projectType = detectProjectType(text);
  const featureItems: Item[] = [];
  const featureLabels = new Set<string>();

  for (const feature of FEATURES) {
    const match = findQuoteMatch(text, feature.pattern, (candidate) =>
      !isNegatedMention(text, candidate.quote, candidate.start),
    );
    if (match) {
      featureLabels.add(feature.label);
      featureItems.push(createItem(feature.label, feature.weight, "confirmed", match.quote));
    }
  }

  const activeDecisions = decisionsForProjectType(projectType.type)
    .filter((decision) => !decision.active || decision.active(featureLabels));
  const decisionItems = activeDecisions.map((decision) => {
    const statedQuote = findDecisionStatement(text, decision)?.quote;
    if (statedQuote) {
      return createItem(decision.label, decision.weight, "confirmed", statedQuote);
    }

    const vagueQuote = decision.vague ? findQuote(text, decision.vague) : undefined;
    if (vagueQuote) {
      return createItem(
        decision.label,
        decision.weight,
        "unclear",
        vagueQuote,
        "This wording is subjective or does not give a specific commitment.",
      );
    }

    return createItem(decision.label, decision.weight, "missing");
  });

  const items = [...featureItems, ...decisionItems].map((item) => {
    let verifiedItem = item;
    if (item.quote) {
      const verified = verifyQuote(item.quote, text);
      if (!verified) {
        verifiedItem = {
          ...item,
          status: "missing",
          quote: undefined,
          verified,
          why: undefined,
        };
      } else {
        verifiedItem = { ...item, verified };
      }
    }

    if (verifiedItem.status === "confirmed") return verifiedItem;

    const impactWeight = Math.max(1, Math.min(3, verifiedItem.weight)) as 1 | 2 | 3;
    const impact: ImpactLevel =
      impactWeight === 3 ? "High" : impactWeight === 2 ? "Medium" : "Low";
    return {
      ...verifiedItem,
      impactWeight,
      impact,
      impactReason: IMPACT_REASONS[verifiedItem.label] ?? "Affects the project scope and planning.",
    };
  });

  return buildResult(items, detectContradictions(text), activeDecisions, undefined, projectType);
}

function buildResult(
  items: Item[],
  contradictions: Contradiction[],
  activeDecisions: Rule[],
  previousRiskPercent?: number,
  projectType: ProjectTypeDetection = { type: "unknown" },
): Result {
  const quotedItems = items.filter((item) => item.quote);
  const weightTotal = items.reduce((sum, item) => sum + item.weight, 0);
  const activeContradictions = contradictions.filter((contradiction) => !contradiction.resolved);
  const unclearScore = activeContradictions.length
    ? UNCLEAR_SCORE_WITH_CONTRADICTIONS
    : UNCLEAR_SCORE_WITHOUT_CONTRADICTIONS;
  const riskRows = items.map((item) => ({
    label: item.label,
    status: item.status,
    weight: item.weight,
    score: item.status === "unclear" ? unclearScore : STATUS_SCORE[item.status],
    contribution: item.weight * (item.status === "unclear" ? unclearScore : STATUS_SCORE[item.status]),
  }));
  const basePercent = weightTotal
    ? Math.round((riskRows.reduce((sum, row) => sum + row.contribution, 0) / weightTotal) * 100)
    : 0;
  const contradictionPenalty = activeContradictions.length * 5;
  const riskPercent = Math.min(100, basePercent + contradictionPenalty);
  const band = riskPercent < 25 ? "Low" : riskPercent <= 60 ? "Medium" : "High";

  const verifiedConfirmed = items.filter(
    (item) => item.status === "confirmed" && item.verified === true && item.quote,
  );
  const unresolvedItems = items.filter(
    (item) => !(item.status === "confirmed" && item.verified === true && item.quote),
  );
  const brief = [
    "Project brief",
    "",
    previousRiskPercent === undefined ? "Confirmed from the request" : "Confirmed from the request or reply",
    ...(verifiedConfirmed.length
      ? verifiedConfirmed.map((item) => `- ${item.label}: "${item.quote}"`)
      : ["- No verified scope yet."]),
    "",
    "To be confirmed",
    ...(unresolvedItems.length
      ? unresolvedItems.map((item) => `- ${item.label}: To be confirmed`)
      : ["- Nothing else identified."]),
  ].join("\n");
  const checklist = [
    ...verifiedConfirmed.map((item) => `Deliver: ${item.label}`),
    ...unresolvedItems.map((item) => `Confirm with client: ${item.label}`),
  ];

  const questions = activeDecisions
    .map((decision, index) => {
      const item = items.find((candidate) => candidate.label === decision.label);
      if (!item || item.status === "confirmed") return null;
      const unblockedDecisionCount = decision.unblocks.filter((id) =>
        activeDecisions.some((active) => active.id === id),
      ).length;
      return {
        question: { text: decision.prompt, unlocks: QUESTION_UNLOCKS[decision.id]?.join(", ") ?? "" },
        priority: (item.impactWeight ?? item.weight) * 10 + unblockedDecisionCount,
        index,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
    .sort((left, right) => right.priority - left.priority || left.index - right.index)
    .map(({ question }) => question);

  return {
    items,
    contradictions,
    projectType: projectType.type,
    ...(projectType.quote ? { projectTypeQuote: projectType.quote } : {}),
    ...(previousRiskPercent === undefined ? {} : { previousRiskPercent }),
    verification: {
      verified: quotedItems.filter((item) => item.verified === true).length,
      total: quotedItems.length,
    },
    risk: { percent: riskPercent, basePercent, contradictionPenalty, band, rows: riskRows },
    brief,
    checklist,
    questions,
  };
}

function quoteIsNegated(text: string, quote: string): boolean {
  const pattern = new RegExp(quote.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
  let match: RegExpExecArray | null;
  let found = false;
  while ((match = pattern.exec(text)) !== null) {
    found = true;
    if (!isNegatedMention(text, match[0], match.index)) return false;
    if (match[0].length === 0) pattern.lastIndex += 1;
  }
  return found;
}

export function analyzeWithReply(original: string, reply: string): Result {
  if (typeof original !== "string") original = "";
  if (typeof reply !== "string") reply = "";

  const initialResult = analyze(original);
  const projectType: ProjectTypeDetection = {
    type: initialResult.projectType,
    ...(initialResult.projectTypeQuote ? { quote: initialResult.projectTypeQuote } : {}),
  };
  const activeDecisions = decisionsForProjectType(projectType.type)
    .filter((decision) => initialResult.items.some((item) => item.label === decision.label));
  const items = initialResult.items.map((item) => {
    if (item.status === "confirmed") return item;

    const decision = activeDecisions.find((candidate) => candidate.label === item.label);
    if (!decision) return item;

    const statedMatch = findDecisionStatement(reply, decision, (match) =>
      !isNegatedMention(reply, match.quote, match.start),
    );
    if (statedMatch && verifyQuote(statedMatch.quote, reply)) {
      const confirmedItem = { ...item };
      delete confirmedItem.impact;
      delete confirmedItem.impactWeight;
      delete confirmedItem.impactReason;
      return {
        ...confirmedItem,
        status: "confirmed" as const,
        quote: statedMatch.quote,
        verified: true,
        source: "reply" as const,
      };
    }

    const negatedStatedMatch = findDecisionStatement(reply, decision);
    const vagueQuote = decision.vague ? findQuote(reply, decision.vague) : undefined;
    const quote = negatedStatedMatch && isNegatedMention(reply, negatedStatedMatch.quote, negatedStatedMatch.start)
      ? negatedStatedMatch.quote
      : vagueQuote;
    if (!quote || !verifyQuote(quote, reply)) return item;

    return {
      ...item,
      status: "unclear" as const,
      quote,
      verified: true,
      source: "reply" as const,
      why: "The reply mentions this, but does not give a clear commitment.",
    };
  });
  const replyFeatureItems = FEATURES.flatMap((feature) => {
    if (
      !feature.replyPattern
      || initialResult.items.some((item) => item.label === feature.label)
    ) {
      return [];
    }

    const match = findQuoteMatch(reply, feature.replyPattern, (candidate) =>
      !isNegatedMention(reply, candidate.quote, candidate.start),
    );
    if (!match || !verifyQuote(match.quote, reply)) return [];

    return [{
      ...createItem(feature.label, feature.weight, "confirmed", match.quote),
      verified: true,
      source: "reply" as const,
    }];
  });

  const detectedTogether = detectContradictions(`${original}\n${reply}`);
  const originalContradictions = detectContradictions(original);
  const contradictions = [...originalContradictions, ...detectedTogether]
    .filter((contradiction, index, entries) =>
      entries.findIndex((entry) =>
        entry.a === contradiction.a && entry.b === contradiction.b && entry.reason === contradiction.reason,
      ) === index,
    )
    .map((contradiction) => ({
      ...contradiction,
      resolved: quoteIsNegated(reply, contradiction.a) || quoteIsNegated(reply, contradiction.b),
    }));

  const result = buildResult(
    [...items, ...replyFeatureItems],
    contradictions,
    activeDecisions,
    initialResult.risk.percent,
    projectType,
  );
  return result;
}
