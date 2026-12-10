export type Status = "confirmed" | "unclear" | "missing";

export type Item = {
  label: string;
  status: Status;
  quote?: string;
  why?: string;
  weight: number;
  verified?: boolean;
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
  verification: { verified: number; total: number };
  risk: { percent: number; band: "Low" | "Medium" | "High"; rows: RiskRow[] };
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

function findQuote(text: string, pattern: RegExp): string | undefined {
  return text.match(pattern)?.[0];
}

function verifyQuote(quote: string, original: string): boolean {
  const normalize = (value: string) => value.replace(/\s+/g, " ").trim().toLowerCase();
  return normalize(original).includes(normalize(quote));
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
    const quote = findQuote(text, feature.pattern);
    if (quote) {
      featureLabels.add(feature.label);
      featureItems.push(createItem(feature.label, feature.weight, "confirmed", quote));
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
    if (!item.quote) return item;
    const verified = verifyQuote(item.quote, text);
    if (item.status === "confirmed" && !verified) {
      return {
        ...item,
        status: "unclear" as const,
        verified,
        why: "The quoted text could not be verified in the original request.",
      };
    }
    return { ...item, verified };
  });

  const quotedItems = items.filter((item) => item.quote);
  const weightTotal = items.reduce((sum, item) => sum + item.weight, 0);
  const riskRows = items.map((item) => ({
    label: item.label,
    status: item.status,
    weight: item.weight,
    score: STATUS_SCORE[item.status],
    contribution: item.weight * STATUS_SCORE[item.status],
  }));
  const riskPercent = weightTotal
    ? Math.round((riskRows.reduce((sum, row) => sum + row.contribution, 0) / weightTotal) * 100)
    : 0;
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
    ...verifiedConfirmed.map((item) => `[ ] Confirm ${item.label}: "${item.quote}"`),
    ...unresolvedItems.map((item) => `[ ] To be confirmed: ${item.label}`),
  ];

  const questions = activeDecisions
    .map((decision, index) => {
      const item = decisionItems[index];
      if (item.status === "confirmed") return null;
      const unlockedDecisions = decision.unblocks
        .map((id) => DECISIONS.find((candidate) => candidate.id === id))
        .filter((candidate): candidate is Rule =>
          Boolean(candidate && activeDecisions.some((active) => active.id === candidate.id)),
        );
      return {
        question: { text: decision.prompt, unlocks: unlockedDecisions.map((entry) => entry.label).join(", ") || "Project planning" },
        priority: decision.weight * 10 + unlockedDecisions.length,
        index,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
    .sort((left, right) => right.priority - left.priority || left.index - right.index)
    .map(({ question }) => question);

  return {
    items,
    verification: {
      verified: quotedItems.filter((item) => item.verified === true).length,
      total: quotedItems.length,
    },
    risk: { percent: riskPercent, band, rows: riskRows },
    brief,
    checklist,
    questions,
  };
}
