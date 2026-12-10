"use client";

import { FormEvent, useState } from "react";
import type { Item, Result } from "@/lib/analyze";
import { samples } from "@/lib/samples";

function highlightedText(text: string, items: Item[]) {
  const ranges = items
    .flatMap((item) => {
      if (!item.quote) return [];
      const start = text.toLowerCase().indexOf(item.quote.toLowerCase());
      return start < 0 ? [] : [{ start, end: start + item.quote.length }];
    })
    .sort((left, right) => left.start - right.start || left.end - right.end);

  const merged: { start: number; end: number }[] = [];
  for (const range of ranges) {
    const previous = merged[merged.length - 1];
    if (previous && range.start <= previous.end) {
      previous.end = Math.max(previous.end, range.end);
    } else {
      merged.push({ ...range });
    }
  }

  const parts: React.ReactNode[] = [];
  let cursor = 0;
  for (const range of merged) {
    if (range.start > cursor) parts.push(text.slice(cursor, range.start));
    parts.push(
      <mark className="quote-highlight" key={`${range.start}-${range.end}`}>
        {text.slice(range.start, range.end)}
      </mark>,
    );
    cursor = range.end;
  }
  if (cursor < text.length) parts.push(text.slice(cursor));
  return parts;
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setFailed(false);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setFailed(true);
      setCopied(false);
    }
  }

  return (
    <button className="copy-button" onClick={copy} type="button">
      {failed ? "Copy failed" : copied ? "Copied" : "Copy"}
    </button>
  );
}

function statusLabel(status: Item["status"]) {
  if (status === "confirmed") return { icon: "✓", word: "Confirmed" };
  if (status === "unclear") return { icon: "?", word: "Unclear" };
  return { icon: "○", word: "Missing" };
}

export default function Home() {
  const [requestText, setRequestText] = useState("");
  const [original, setOriginal] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [brief, setBrief] = useState("");
  const [checklist, setChecklist] = useState("");
  const [questions, setQuestions] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function analyse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: requestText }),
      });
      const data: { error?: string } & Partial<Result> = await response.json();
      if (!response.ok) {
        setError(data.error ?? "We couldn't analyse that request. Please try again.");
        return;
      }
      if (!data.items || !data.risk || !data.verification || !data.brief || !data.checklist || !data.questions) {
        setError("The response was incomplete. Please try again.");
        return;
      }
      const nextResult = data as Result;
      setResult(nextResult);
      setOriginal(requestText);
      setBrief(nextResult.brief);
      setChecklist(nextResult.checklist.join("\n"));
      setQuestions(nextResult.questions.map((question) => `- ${question.text}\n  Unlocks: ${question.unlocks}`).join("\n\n"));
    } catch {
      setError("We couldn't reach the analyser. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="page-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="BriefReady home">
          <span className="brand-mark">B</span>
          <span>briefready</span>
        </a>
        <span className="privacy-note"><span className="privacy-dot" /> Private by design</span>
      </header>

      <section className="intro">
        <p className="eyebrow"><span className="eyebrow-line" /> FROM VAGUE TO READY</p>
        <h1>Good projects start<br />with a <span>clear brief.</span></h1>
        <p className="intro-copy">
          Paste a client request. Get a grounded first draft, spot what&apos;s missing, and know what to ask next.
        </p>
      </section>

      <form className="request-card" onSubmit={analyse}>
        <div className="request-header">
          <label htmlFor="request" className="field-label">CLIENT REQUEST</label>
          <span className="character-count">{requestText.length.toLocaleString()} / 5,000</span>
        </div>
        <textarea
          id="request"
          className="request-input"
          maxLength={5001}
          minLength={5}
          onChange={(event) => setRequestText(event.target.value)}
          placeholder="Paste the message, email, or notes your client sent you..."
          required
          value={requestText}
        />
        <div className="request-footer">
          <div className="sample-row">
            <span>Try:</span>
            {samples.map((sample) => (
              <button
                className="sample-button"
                key={sample.label}
                onClick={() => setRequestText(sample.text)}
                type="button"
              >
                {sample.label}
              </button>
            ))}
          </div>
          <button className="analyse-button" disabled={loading || requestText.trim().length < 5} type="submit">
            {loading ? <><span className="spinner" /> Analysing</> : <>Analyse request <span aria-hidden="true">↗</span></>}
          </button>
        </div>
        {error && <p className="error-message" role="alert">{error}</p>}
      </form>

      {result && (
        <section className="results" aria-label="Analysis results">
          <div className="results-heading">
            <div>
              <p className="eyebrow"><span className="eyebrow-line" /> YOUR FIRST DRAFT</p>
              <h2>Make the next conversation count.</h2>
            </div>
            <button className="text-button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} type="button">
              Edit request <span aria-hidden="true">↑</span>
            </button>
          </div>

          <div className="results-grid">
            <section className="analysis-column">
              <article className="panel source-panel">
                <div className="panel-heading">
                  <div>
                    <p className="panel-kicker">01 / SOURCE</p>
                    <h3>What we heard</h3>
                  </div>
                  <span className="small-tag">Quoted from request</span>
                </div>
                <p className="source-text">{highlightedText(original, result.items)}</p>
                <div className="verification-row">
                  <div className="verification-label"><span aria-hidden="true">⌁</span> Quotes verified</div>
                  <strong>{result.verification.verified} <span>of {result.verification.total}</span></strong>
                </div>
                <div className="meter-track" aria-label={`${result.verification.verified} of ${result.verification.total} quotes verified`}>
                  <div
                    className="meter-fill"
                    style={{ width: `${result.verification.total ? (result.verification.verified / result.verification.total) * 100 : 0}%` }}
                  />
                </div>
              </article>

              <article className="panel risk-panel">
                <div className="risk-top">
                  <div>
                    <p className="panel-kicker">02 / SCOPE RISK</p>
                    <h3>How much is still open?</h3>
                  </div>
                  <span className={`risk-band ${result.risk.band.toLowerCase()}`}>{result.risk.band} risk</span>
                </div>
                <div className="risk-score"><strong>{result.risk.percent}</strong><span>%</span></div>
                <p className="risk-caption">of the project scope needs clarification</p>
                <details className="formula-details">
                  <summary>How is this calculated?</summary>
                  <p>Weighted average: confirmed items score 0, unclear items 0.5, and missing items 1. Each score is multiplied by its weight, divided by total weight, then converted to a percentage.</p>
                  <ul>
                    {result.risk.rows.map((row) => (
                      <li key={row.label}>
                        <span>{row.label} <small>({row.status}, weight {row.weight})</small></span>
                        <strong>{row.contribution}</strong>
                      </li>
                    ))}
                  </ul>
                </details>
              </article>

              <article className="panel items-panel">
                <div className="panel-heading">
                  <div>
                    <p className="panel-kicker">03 / REQUIREMENTS</p>
                    <h3>What&apos;s in the brief</h3>
                  </div>
                  <span className="item-count">{result.items.length} items</span>
                </div>
                <ul className="item-list">
                  {result.items.map((item, index) => {
                    const status = statusLabel(item.status);
                    return (
                      <li className="item-row" key={`${item.label}-${index}`}>
                        <div className="item-title-row">
                          <h4>{item.label}</h4>
                          <span className={`status-badge ${item.status}`}>
                            <span aria-hidden="true">{status.icon}</span> {status.word}
                          </span>
                        </div>
                        {item.quote && <blockquote>&ldquo;{item.quote}&rdquo;</blockquote>}
                        {item.why && <p className="item-why">{item.why}</p>}
                        {item.status === "missing" && <p className="item-why">To be confirmed with the client.</p>}
                        {item.status === "confirmed" && item.verified && <p className="item-why verified-note">✓ Exact quote verified</p>}
                      </li>
                    );
                  })}
                </ul>
              </article>
            </section>

            <section className="draft-column" aria-label="Editable draft">
              <article className="panel draft-panel">
                <div className="draft-heading">
                  <div>
                    <p className="panel-kicker">YOUR WORKING DRAFT</p>
                    <h3>Ready to refine</h3>
                  </div>
                  <span className="edit-tag">EDITABLE</span>
                </div>
                <div className="draft-field">
                  <div className="draft-field-heading">
                    <label htmlFor="brief">Project brief</label>
                    <CopyButton value={brief} />
                  </div>
                  <textarea id="brief" onChange={(event) => setBrief(event.target.value)} value={brief} />
                </div>
                <div className="draft-field">
                  <div className="draft-field-heading">
                    <label htmlFor="checklist">Scope checklist</label>
                    <CopyButton value={checklist} />
                  </div>
                  <textarea id="checklist" onChange={(event) => setChecklist(event.target.value)} value={checklist} />
                </div>
                <div className="draft-field">
                  <div className="draft-field-heading">
                    <label htmlFor="questions">Questions to ask</label>
                    <CopyButton value={questions} />
                  </div>
                  <textarea id="questions" onChange={(event) => setQuestions(event.target.value)} value={questions} />
                </div>
              </article>
              <p className="draft-footnote"><span aria-hidden="true">✳</span> Your drafts stay in this browser session. Nothing is saved or sent to an external service.</p>
            </section>
          </div>
        </section>
      )}
      <footer className="page-footer"><span>BRIEFREADY</span><span>Clear scope. Better starts.</span></footer>
    </main>
  );
}
