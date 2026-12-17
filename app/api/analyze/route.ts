import { analyze, analyzeWithReply, isValidReply } from "@/lib/analyze";

const RATE_LIMIT = 20;
const RATE_LIMIT_WINDOW_MS = 60_000;
const requestsByIp = new Map<string, number[]>();

function isRateLimited(request: Request) {
  const forwardedFor = request.headers.get("x-forwarded-for");
  const ip = forwardedFor?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;

  for (const [storedIp, timestamps] of requestsByIp) {
    const activeTimestamps = timestamps.filter((timestamp) => timestamp > windowStart);
    if (activeTimestamps.length === 0) {
      requestsByIp.delete(storedIp);
    } else {
      requestsByIp.set(storedIp, activeTimestamps);
    }
  }

  const timestamps = requestsByIp.get(ip) ?? [];
  if (timestamps.length >= RATE_LIMIT) {
    return true;
  }

  timestamps.push(now);
  requestsByIp.set(ip, timestamps);
  return false;
}

function methodNotAllowed() {
  return Response.json(
    { error: "This method is not supported. Please use POST." },
    { status: 405, headers: { Allow: "POST" } },
  );
}

function hasReplyField(value: object): value is Record<"reply", unknown> {
  return "reply" in value;
}

export async function POST(request: Request) {
  if (isRateLimited(request)) {
    return Response.json(
      { error: "Too many requests. Please wait a minute and try again." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Please send a valid JSON request." }, { status: 400 });
  }

  if (!body || typeof body !== "object" || !("text" in body) || typeof body.text !== "string") {
    return Response.json({ error: "Please include your project request as text." }, { status: 400 });
  }

  const text = body.text;
  if (text.trim().length < 5) {
    return Response.json({ error: "Add at least 5 characters so we can build a useful brief." }, { status: 400 });
  }
  if (text.length > 5000) {
    return Response.json({ error: "Your request is too long. Keep it under 5,000 characters." }, { status: 413 });
  }

  const replyBody = hasReplyField(body) ? body : undefined;
  if (replyBody) {
    if (typeof replyBody.reply !== "string") {
      return Response.json({ error: "Your reply must be sent as text." }, { status: 400 });
    }
    if (!isValidReply(replyBody.reply)) {
      return Response.json({ error: "Please paste the client's reply first." }, { status: 400 });
    }
    if (replyBody.reply.length > 5000) {
      return Response.json({ error: "Your reply is too long. Keep it under 5,000 characters." }, { status: 413 });
    }
    return Response.json(analyzeWithReply(text, replyBody.reply));
  }

  return Response.json(analyze(text));
}

export function GET() {
  return methodNotAllowed();
}

export function PUT() {
  return methodNotAllowed();
}

export function PATCH() {
  return methodNotAllowed();
}

export function DELETE() {
  return methodNotAllowed();
}

export function HEAD() {
  return methodNotAllowed();
}

export function OPTIONS() {
  return methodNotAllowed();
}
