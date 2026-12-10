export type Status = "confirmed" | "unclear" | "missing";
export type ImpactLevel = "High" | "Medium" | "Low";

export type Contradiction = {
  a: string;
  b: string;
  reason: string;
};

export type Item = {
  label: string;
  status: Status;
  quote?: string;
  why?: string;
  weight: number;
  verified?: boolean;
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

type Rule = {
  id: string;
  label: string;
  weight: number;
  stated: RegExp;
  vague?: RegExp;
  active?: (features: Set<string>) => boolean;
  prompt: string;
  unblocks: string[];
};

const FEATURES = [
  { label: "Website / web app", weight: 3, pattern: /\b(?:website|web\s+app(?:lication)?)\b/i },
  { label: "Payments", weight: 3, pattern: /\b(?:payments?|payment processing|checkout)\b/i },
  { label: "Admin dashboard", weight: 3, pattern: /\b(?:admin(?:istrator)? dashboard|admin panel|dashboard)\b/i },
  { label: "Login", weight: 2, pattern: /\b(?:login|log\s*in|sign\s*in|authentication)\b/i },
  { label: "Blog", weight: 1, pattern: /\bblog\b/i },
  { label: "Online shop", weight: 3, pattern: /\b(?:online shop|online store|e-?commerce)\b/i },
  { label: "Contact form", weight: 1, pattern: /\bcontact form\b/i },
  { label: "Donations", weight: 2, pattern: /\bdonations?\b/i },
  { label: "Mobile app", weight: 3, pattern: /\bmobile app(?:lication)?\b/i },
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
    vague: /\b(?:basic|simple|standard|usual)\s+(?:admin\s+)?dashboard\b/i,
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
    stated: /\b(?:by|before|due(?:\s+date)?(?:\s+is)?|deadline(?:\s+is)?|launch(?:ing)?\s+on)\s+(?:\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|\d{1,2}\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)(?:\s+\d{4})?|(?:Mon(?:day)?|Tue(?:sday)?|Wed(?:nesday)?|Thu(?:rsday)?|Fri(?:day)?|Sat(?:urday)?|Sun(?:day)?)(?:\s+\d{1,2})?|(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:days?|weeks?|months?))\b/i,
    vague: /\b(?:asap|soon|quickly|as soon as possible|when possible)\b/i,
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
    vague: /\b(?:modern|simple|clean|minimal|professional)\b/i,
    prompt: "What visual style, reference, or brand guidelines should be followed?",
    unblocks: ["pages"],
  },
  {
    id: "definition-of-done",
    label: "Definition of done",
    weight: 3,
    stated: /\b(?:done when|complete when|success means|acceptance criteria|definition of done|launch when)\b.{0,100}/i,
    vague: /\b(?:high quality|works well|user friendly|make it great)\b/i,
    prompt: "What specific outcomes or acceptance criteria will define success?",
    unblocks: [],
  },
];

const STATUS_SCORE: Record<Status, number> = {
  confirmed: 0,
  unclear: 0.5,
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
  Payments: "Affects checkout, refunds and currencies.",
  "Admin dashboard": "Affects data access and user roles.",
  Login: "Affects account access and user roles.",
  "Website / web app": "Affects the core project scope.",
  Blog: "Affects the content structure and publishing workflow.",
  "Online shop": "Affects product, checkout and order flows.",
  "Contact form": "Affects how visitors send information.",
  Donations: "Affects donation and payment flows.",
  "Mobile app": "Affects platform scope and delivery effort.",
};

const QUESTION_UNLOCKS: Record<string, string[]> = {
  "payment-provider": ["currencies", "refunds", "checkout design"],
  "dashboard-features": ["data model", "user roles"],
  pages: ["navigation", "content volume"],
  deadline: ["what fits in scope"],
  "content-provider": ["content timeline"],
  "visual-style": ["design direction"],
  "definition-of-done": ["acceptance criteria"],
};

function findQuote(text: string, pattern: RegExp): string | undefined {
  return text.match(pattern)?.[0];
}

type QuoteMatch = { quote: string; start: number };

function findQuoteMatches(text: string, pattern: RegExp): QuoteMatch[] {
  const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
  const globalPattern = new RegExp(pattern.source, flags);
  return [...text.matchAll(globalPattern)].flatMap((match) =>
    match.index === undefined ? [] : [{ quote: match[0], start: match.index }],
  );
}

function findQuotes(text: string, pattern: RegExp): string[] {
  return findQuoteMatches(text, pattern).map((match) => match.quote);
}

function verifyQuote(quote: string, original: string): boolean {
  const normalize = (value: string) => value.replace(/\s+/g, " ").trim().toLowerCase();
  return normalize(original).includes(normalize(quote));
}

function isNegatedMention(text: string, quote: string, quoteStart?: number): boolean {
  const start = quoteStart ?? text.toLowerCase().indexOf(quote.toLowerCase());
  if (start < 0) return false;
  return /\b(?:no|without|not|never)\s+(?:any\s+)?$/i.test(text.slice(Math.max(0, start - 24), start));
}

function isSeveralMonthsAway(dateQuote: string): boolean {
  const parsedDate = Date.parse(dateQuote);
  return Number.isFinite(parsedDate) && parsedDate - Date.now() >= 90 * 24 * 60 * 60 * 1000;
}

export function detectContradictions(text: string): Contradiction[] {
  const contradictions: Contradiction[] = [];

  function add(a: string | undefined, b: string | undefined, reason: string) {
    if (!a || !b || !verifyQuote(a, text) || !verifyQuote(b, text)) return;
    if (contradictions.some((entry) => entry.a === a && entry.b === b && entry.reason === reason)) return;
    contradictions.push({ a, b, reason });
  }

  const singlePageQuotes = findQuotes(text, /\b(?:one[ -]page|single[ -]page)\b/i);
  const pageFeaturePatterns = [
    /\blogin\b/i,
    /\blog\s*in\b/i,
    /\bsign\s*in\b/i,
    /\bblog\b/i,
    /\bshop\b/i,
    /\bstore\b/i,
    /\bdashboard\b/i,
  ];
  for (const pageQuote of singlePageQuotes) {
    for (const pattern of pageFeaturePatterns) {
      for (const feature of findQuoteMatches(text, pattern)) {
        if (!isNegatedMention(text, feature.quote, feature.start)) {
          add(pageQuote, feature.quote, "A single-page request may need clarification alongside the separately requested feature.");
        }
      }
    }
  }

  const urgencyQuotes = findQuotes(text, /\b(?:asap|urgent|quickly)\b/i);
  const farDurations = findQuotes(
    text,
    /\b(?:(?:in|after|within)\s+)?(?:[3-9]|\d{2,}|three|four|five|six|seven|eight|nine|ten|eleven|twelve|several|many)\s+months?\b|\b(?:(?:in|after|within)\s+)?(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+years?\b/i,
  );
  const dateQuotes = findQuotes(
    text,
    /\b(?:\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:,?\s+\d{4})?|\d{1,2}\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)(?:\s+\d{4})?|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4})\b/i,
  ).filter(isSeveralMonthsAway);
  for (const urgency of urgencyQuotes) {
    for (const duration of farDurations) {
      add(urgency, duration, "The urgent timing conflicts with a delivery duration several months away.");
    }
    for (const date of dateQuotes) {
      add(urgency, date, "The urgent timing conflicts with a delivery date several months away.");
    }
  }

  const simpleQuotes = findQuotes(text, /\b(?:simple|minimal)\b/i);
  const requestedFeatures = FEATURES.flatMap((feature) => {
    const match = findQuoteMatches(text, feature.pattern).find(
      (candidate) => !isNegatedMention(text, candidate.quote, candidate.start),
    );
    if (!match) return [];
    return [{ quote: match.quote, start: match.start, end: match.start + match.quote.length }];
  }).sort((left, right) => left.start - right.start);
  if (requestedFeatures.length >= 3) {
    const featureSpan = text.slice(requestedFeatures[0].start, requestedFeatures[2].end);
    for (const simple of simpleQuotes) {
      add(simple, featureSpan, "The request asks for a simple or minimal build while listing at least three distinct features.");
    }
  }

  const budgetQuotes = findQuotes(text, /\b(?:low budget|no budget)\b/i);
  const costlyFeaturePatterns = [
    /\bpayments?\b|\be-?commerce\b|\bshop\b|\bstore\b|\bmobile app(?:lication)?\b/i,
  ];
  for (const budget of budgetQuotes) {
    for (const pattern of costlyFeaturePatterns) {
      for (const feature of findQuoteMatches(text, pattern)) {
        if (!isNegatedMention(text, feature.quote, feature.start)) {
          add(budget, feature.quote, "A low or no budget may conflict with the cost of the requested platform or feature.");
        }
      }
    }
  }

  const noLoginQuotes = findQuotes(text, /\bno[ -]login\b/i);
  const accountPatterns = [/\badmin\b/i, /\buser accounts?\b/i];
  for (const noLogin of noLoginQuotes) {
    for (const pattern of accountPatterns) {
      for (const account of findQuoteMatches(text, pattern)) {
        if (!isNegatedMention(text, account.quote, account.start)) {
          add(noLogin, account.quote, "The request excludes login while also asking for admin or user accounts.");
        }
      }
    }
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

export function analyze(text: string): Result {
  const featureItems: Item[] = [];
  const featureLabels = new Set<string>();

  for (const feature of FEATURES) {
    const match = findQuoteMatches(text, feature.pattern).find(
      (candidate) => !isNegatedMention(text, candidate.quote, candidate.start),
    );
    if (match) {
      featureLabels.add(feature.label);
      featureItems.push(createItem(feature.label, feature.weight, "confirmed", match.quote));
    }
  }

  const activeDecisions = DECISIONS.filter((decision) => !decision.active || decision.active(featureLabels));
  const decisionItems = activeDecisions.map((decision) => {
    const statedQuote = findQuote(text, decision.stated);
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
      if (item.status === "confirmed" && !verified) {
        verifiedItem = {
          ...item,
          status: "unclear",
          verified,
          why: "The quoted text could not be verified against the original request.",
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

  const contradictions = detectContradictions(text);
  const quotedItems = items.filter((item) => item.quote);
  const weightTotal = items.reduce((sum, item) => sum + item.weight, 0);
  const riskRows = items.map((item) => ({
    label: item.label,
    status: item.status,
    weight: item.weight,
    score: STATUS_SCORE[item.status],
    contribution: item.weight * STATUS_SCORE[item.status],
  }));
  const basePercent = weightTotal
    ? Math.round((riskRows.reduce((sum, row) => sum + row.contribution, 0) / weightTotal) * 100)
    : 0;
  const contradictionPenalty = contradictions.length * 5;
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
    "Confirmed from the request",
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
