import { analyze } from "@/lib/analyze";

export async function POST(request: Request) {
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

  return Response.json(analyze(text));
}
