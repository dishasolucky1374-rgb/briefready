# BriefReady

BriefReady turns a rough client request into a grounded first-draft project brief. It highlights recognized scope, points out details to clarify, and suggests questions to ask before work begins.

## The problem

Client requests often leave important decisions open: what features are in scope, who supplies the content, when work is due, and what counts as complete. Starting without those answers can lead to misunderstandings, rework, and unrealistic expectations. BriefReady helps make those gaps visible before a project starts.

## Run locally

Requirements: Node.js and npm.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Paste a request (at least 5 characters and no more than 5,000), or try one of the sample requests. You can edit the generated draft, copy its sections, or download the brief as a Markdown file.

## Architecture

- **Interface — `app/page.tsx`:** A Next.js client page for entering a request and reviewing the analysis. It displays the source text and verified quotes, detected contradictions, scope risk, requirements, questions, and editable brief/checklist drafts.
- **Analysis endpoint — `app/api/analyze/route.ts`:** Accepts `POST` requests with a JSON `text` field and calls the analyzer. It rejects malformed JSON, non-string text, and text outside the supported length. It returns a friendly `405` for unsupported methods and enforces a process-local rate limit.
- **Rules engine — `lib/analyze.ts`:** Uses predefined regular-expression patterns and decision rules. Recognized feature mentions become requirements; predefined project decisions are marked confirmed, unclear, or missing depending on whether a specific or vague pattern is found.
- **Quote verifier:** Checks that every extracted quote appears in the original request, allowing differences in capitalization and repeated whitespace. An item with an unverified quote is downgraded to missing. This makes the displayed evidence traceable to the submitted text; it does not prove that the rule interpreted the request correctly.
- **Impact and question ordering:** Unresolved items receive a suggested impact level from their configured weight. Questions are prioritized by impact and by how many still-active decisions they are marked as unblocking; ties retain their rule order. This is a lightweight prioritization heuristic, not a general dependency planner.
- **Contradiction rules:** The engine checks a limited set of patterns, including a one-page request alongside extra features, urgent timing alongside a distant duration/date, “simple” or “minimal” alongside several features, a low/no budget alongside certain costly features, and no-login alongside admin or user accounts. Each finding includes source phrases when the patterns match.
- **Scope Risk:** Confirmed items score 0 and missing items score 1. Unclear items score 0.25 when no contradiction is detected, or 0.5 when at least one is detected. Each score is multiplied by its configured weight; the weighted average is rounded to a percentage, then 5 points per detected contradiction are added, capped at 100. Bands are Low below 25, Medium through 60, and High above 60.
- **Brief generator:** Only items that are both confirmed and quote-verified are presented as confirmed scope. Other recognized items appear as items to confirm, rather than being presented as facts. Checklist entries follow the same distinction.

## Technology stack

- Next.js App Router and Route Handlers
- React and TypeScript
- Tailwind CSS with project-specific CSS
- Browser clipboard and Blob/object-URL APIs for copying and downloading drafts

There is no database or LLM integration in the current implementation.

## Privacy and security

- Requests are analyzed by the app's own API route using local rules; request text is not stored, and the route does not log the submitted text.
- The API accepts between 5 and 5,000 characters, rejects non-string text and invalid JSON, and returns errors for unsupported methods.
- The API limits each IP to 20 requests per minute using the first IP in `x-forwarded-for`, falling back to `"unknown"`. Entries older than the rolling one-minute window are removed. This in-memory limit is per server process, resets on restart, and is not shared between multiple server instances.
- `next.config.ts` applies `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, and `Permissions-Policy` headers to routes.
- Generated drafts are held in page state in the current browser session. They are not written to local storage or a database.

## Known limitations

- Matching is English-only and based on predefined patterns. Unusual wording, context, negation, or synonyms may be missed or classified incorrectly.
- Quote verification confirms that displayed evidence is present in the input; it cannot guarantee that the evidence supports the interpretation.
- Contradiction checks, impact levels, dependency ordering, and risk scores are rule-based heuristics and are not exhaustive or a substitute for human review.
- There is no AI/LLM-based extraction yet. The current analyzer does not understand requests beyond its implemented rules.
- The rate limiter is process-local, so deployments with multiple instances do not have a single shared request limit. Its IP behavior also depends on the hosting proxy setting `x-forwarded-for` correctly.

## Changes from the Round 1 plan

- The planned FastAPI and Pydantic backend was replaced by a Next.js App Router Route Handler at `/api/analyze`.
- LLM-based extraction is planned for Round 3; it is not part of the current application.

## AI assistance and disclosure

GitHub Copilot and other AI tools helped write code for this project. The project was started from `create-next-app`.
