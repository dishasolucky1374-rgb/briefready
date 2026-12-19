## Live demo

[Open BriefReady](https://briefready-h9e8.onrender.com)

No login is needed. Open the link, click an example, or paste a client request.

The free host can take up to a minute to wake up after being idle.

# BriefReady

BriefReady turns a rough client request into a source-backed first-draft project brief. It highlights recognized requirements, points out contradictions and details to clarify, estimates scope risk, and suggests questions to ask before work begins. You can edit the generated brief, checklist, and questions, then use a client reply to update the analysis.

## Prerequisites

- Git
- Node.js 20 or newer (npm is included with Node.js)

No environment variables, database, or login are needed.

## Clone and run

```bash
git clone https://github.com/dishasolucky1374-rgb/briefready.git
cd briefready
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Run the test suite (27 tests) and production build with:

```bash
npm test
npm run build
```

## Try it

Paste a request such as:

```text
Build a modern website quickly with a payment system and admin dashboard.
```

Or try a mixed English-Hinglish request:

```text
bhai ek website bana do for my shop, jaldi chahiye, payment bhi lagana hai
```

After reviewing the questions, paste a client's reply into the answer-back section:

```text
We want Razorpay for payments. The admin should be able to manage orders and products. We need 5 pages. Please deliver by 20 January. We will provide the content and the logo.
```

Apply the reply to see which recognized decisions it clarifies and how the analysis changes. You can edit the generated draft in the page and download the brief as a Markdown file.

## Round 3 improvements

- **Answer-back loop:** Paste the client's reply to update recognized requirements and decisions. The page shows reply-backed quotes and recalculates the analysis.
- **Hinglish and mixed-language support:** Rules recognize selected English and Hinglish phrases, including requests that mix the two.
- **Project-type detection:** The analyzer detects online shops, mobile apps, NGO or donation sites, and websites, and uses the detected type to select relevant questions.

## Architecture and data flow

The browser page sends the request to the app's same-origin API endpoint. The endpoint validates the input and passes it to the rules engine; the engine returns a JSON result that the page displays.

```text
app/page.tsx -> /api/analyze -> rules engine -> JSON -> app/page.tsx
```

For the answer-back loop, the page also sends the original request and client's reply to `/api/analyze`; the rules engine returns an updated JSON result.

The analysis uses predefined matching rules. It checks which requirements and decisions are supported by quoted text, detects a limited set of contradictions, estimates scope risk, and builds a brief, checklist, and clarification questions. This is a rule-based aid for reviewing a request, not a guarantee that every detail or interpretation will be correct.

## Project structure

- `app/page.tsx` — Request entry, results, editable drafts, reply flow, and Markdown download.
- `app/api/analyze/route.ts` — Validates API input, applies the per-IP rate limit, and returns analysis JSON.
- `lib/analyze.ts` — Rules engine for requirement matching, quote verification, project-type detection, contradictions, risk, and draft generation.
- `lib/samples.ts` — Example requests shown in the page.
- `tests/analyze.test.ts` — Tests for the analysis rules, reply flow, project types, and unusual input.

## Security and privacy

- Requests and replies are processed by the app's API and are not saved to a database or browser storage. Generated and edited drafts remain in page memory and are lost when the page is refreshed.
- Request text and client replies are limited to 5,000 characters; requests must contain at least 5 non-whitespace characters.
- The API rate limit is 20 requests per minute per IP. It is held in memory per server process, resets when the process restarts, and is not shared across multiple server instances.
- The app sets `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, and `Permissions-Policy` security headers.
- Do not paste passwords or confidential client data.

## Known limitations

- Matching is rule-based and only covers predefined phrases and cases. Wording, context, negation, or synonyms outside those rules may be missed or classified incorrectly; review the output.
- Language support is limited to English and Hinglish.
- Requests, replies, and draft edits are not saved on refresh.
- The downloadable brief is Markdown only.
- The interface has not been screen-reader tested.
- The free host can be slow on its first load.
- The in-memory rate limit is per server process rather than shared across instances.

## Roadmap

Potential future work includes expanding phrase and language coverage, adding persistent draft storage, offering additional export formats, and testing accessibility with screen readers. These improvements are not currently implemented.
