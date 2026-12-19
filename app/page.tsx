"use client";

import { FormEvent, RefObject, useEffect, useRef, useState } from "react";
import {
  isValidReply,
  UNCLEAR_SCORE_WITH_CONTRADICTIONS,
  UNCLEAR_SCORE_WITHOUT_CONTRADICTIONS,
  type Item,
  type Result,
} from "@/lib/analyze";
import { samples, vagueSample } from "@/lib/samples";

function highlightedText(
  text: string,
  quote: string | null,
  quoteRef: RefObject<HTMLElement | null>,
) {
  if (!quote) return text;
  const start = text.toLowerCase().indexOf(quote.toLowerCase());
  if (start < 0) return text;
  const end = start + quote.length;
  return (
    <>
      {text.slice(0, start)}
      <mark className="quote-highlight quote-highlight-active" ref={quoteRef}>
        {text.slice(start, end)}
      </mark>
      {text.slice(end)}
    </>
  );
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const copiedTimeout = useRef<number | null>(null);

  useEffect(() => () => {
    if (copiedTimeout.current !== null) {
      window.clearTimeout(copiedTimeout.current);
    }
  }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setFailed(false);
      if (copiedTimeout.current !== null) {
        window.clearTimeout(copiedTimeout.current);
      }
      copiedTimeout.current = window.setTimeout(() => {
        setCopied(false);
        copiedTimeout.current = null;
      }, 2000);
    } catch {
      setFailed(true);
      setCopied(false);
    }
  }

  return (
    <button className="copy-button" onClick={copy} type="button">
      {failed ? "Copy failed" : copied ? "Copied!" : "Copy"}
    </button>
  );
}

function statusLabel(status: Item["status"]) {
  if (status === "confirmed") return { icon: "✓", word: "Confirmed" };
  if (status === "unclear") return { icon: "?", word: "Unclear" };
  return { icon: "○", word: "Missing" };
}

const SAMPLE_REPLY =
  "We want Razorpay for payments. The admin should be able to manage orders and products. We need 5 pages. Please deliver by 20 January. We will provide the content and the logo.";

export default function Home() {
  const [requestText, setRequestText] = useState("");
  const [original, setOriginal] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [baseResult, setBaseResult] = useState<Result | null>(null);
  const [replyText, setReplyText] = useState("");
  const [appliedReply, setAppliedReply] = useState("");
  const [replyLoading, setReplyLoading] = useState(false);
  const [replyError, setReplyError] = useState("");
  const [replyAnnouncement, setReplyAnnouncement] = useState("");
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [activeQuote, setActiveQuote] = useState<string | null>(null);
  const [brief, setBrief] = useState("");
  const [checklist, setChecklist] = useState("");
  const [questions, setQuestions] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const requestTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const sourcePanelRef = useRef<HTMLElement | null>(null);
  const activeQuoteRef = useRef<HTMLElement | null>(null);
  const resultsRef = useRef<HTMLElement | null>(null);
  const shouldScrollToResultsRef = useRef(false);

  function editRequest() {
    const textarea = requestTextareaRef.current;
    if (!textarea) return;

    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth";
    textarea.scrollIntoView({ behavior, block: "center" });
    textarea.focus();
  }

  function updateDrafts(nextResult: Result) {
    setBrief(nextResult.brief);
    setChecklist(nextResult.checklist.join("\n"));
    setQuestions(nextResult.questions.map((question) =>
      `- ${question.text}${question.unlocks ? `\n  Unlocks: ${question.unlocks}` : ""}`,
    ).join("\n\n"));
  }

  function startNewRequest() {
    shouldScrollToResultsRef.current = false;
    setRequestText("");
    setOriginal("");
    setResult(null);
    setBaseResult(null);
    setReplyText("");
    setAppliedReply("");
    setReplyLoading(false);
    setReplyError("");
    setReplyAnnouncement("");
    setActiveItemId(null);
    setActiveQuote(null);
    setBrief("");
    setChecklist("");
    setQuestions("");
    setError("");
  }

  function downloadBrief() {
    const file = new Blob([brief], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = "BriefReady-brief.md";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  useEffect(() => {
    if (activeItemId) {
      (activeQuoteRef.current ?? sourcePanelRef.current)?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [activeItemId, activeQuote]);

  useEffect(() => {
    if (result && shouldScrollToResultsRef.current) {
      shouldScrollToResultsRef.current = false;
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [result]);

  async function analyseText(text: string, scrollToResults = false) {
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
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
      shouldScrollToResultsRef.current = scrollToResults;
      setResult(nextResult);
      setBaseResult(nextResult);
      setOriginal(text);
      setReplyText("");
      setAppliedReply("");
      setReplyError("");
      setReplyAnnouncement("");
      setActiveItemId(null);
      setActiveQuote(null);
      updateDrafts(nextResult);
    } catch {
      setError("We couldn't reach the analyser. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function analyse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await analyseText(requestText);
  }

  async function seeInAction() {
    setRequestText(vagueSample.text);
    await analyseText(vagueSample.text, true);
  }

  async function applyReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setReplyError("");
    setReplyAnnouncement("");
    if (!isValidReply(replyText)) {
      setReplyError("Please paste the client's reply first.");
      return;
    }
    setReplyLoading(true);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: original, reply: replyText }),
      });
      const data: { error?: string } & Partial<Result> = await response.json();
      if (!response.ok) {
        setReplyError(data.error ?? "We couldn't apply that reply. Please try again.");
        return;
      }
      if (!data.items || !data.risk || !data.verification || !data.brief || !data.checklist || !data.questions
        || typeof data.previousRiskPercent !== "number") {
        setReplyError("The response was incomplete. Please try again.");
        return;
      }
      const nextResult = data as Result;
      if (!nextResult.items.some((item) => item.source === "reply")) {
        setReplyAnnouncement("This reply did not answer any open question.");
        return;
      }
      setResult(nextResult);
      setAppliedReply(replyText);
      setActiveItemId(null);
      setActiveQuote(null);
      updateDrafts(nextResult);
      setReplyAnnouncement(
        `Reply applied. ${nextResult.questions.length} questions remain open. Risk changed from ${nextResult.previousRiskPercent}% to ${nextResult.risk.percent}%.`,
      );
    } catch {
      setReplyError("We couldn't reach the analyser. Check your connection and try again.");
    } finally {
      setReplyLoading(false);
    }
  }

  function removeReply() {
    if (!baseResult) return;
    setResult(baseResult);
    setReplyText("");
    setAppliedReply("");
    setReplyError("");
    setReplyAnnouncement("Reply removed. The original analysis has been restored.");
    setActiveItemId(null);
    setActiveQuote(null);
    updateDrafts(baseResult);
  }

  const activeItem = result?.items.find((item, index) => `${item.label}-${index}` === activeItemId);
  const displayedSource = activeItem?.source === "reply" ? appliedReply : original;

  return (
    <main className="page-shell">
      <a className="skip-link" href="#results">Skip to results</a>
      <header className="topbar">
        <a className="brand" href="#" aria-label="BriefReady home">
          <span className="brand-mark">B</span>
          <span>briefready</span>
        </a>
        <span className="privacy-note"><span className="privacy-dot" /> Private by design</span>
      </header>

      <section className="intro">
        <p className="eyebrow"><span className="eyebrow-line" /> FROM VAGUE TO READY</p>
        <svg className="hero-illustration" viewBox="0 0 240 180" aria-hidden="true" focusable="false">
          <rect x="34" y="18" width="132" height="148" rx="13" fill="#ffffff" stroke="#dfe7df" strokeWidth="2" />
          <path d="M136 19v27h29" fill="#edf4ed" stroke="#dfe7df" strokeWidth="2" strokeLinejoin="round" />
          <rect x="53" y="53" width="58" height="7" rx="3.5" fill="#dce8df" />
          <rect x="53" y="71" width="91" height="5" rx="2.5" fill="#e7ebe4" />
          <rect x="53" y="84" width="79" height="5" rx="2.5" fill="#e7ebe4" />
          <rect x="53" y="97" width="67" height="5" rx="2.5" fill="#e7ebe4" />
          <circle cx="68" cy="127" r="11" fill="#e9f1eb" />
          <path d="m63 127 4 4 7-8" fill="none" stroke="#2e6353" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="88" y="124" width="54" height="5" rx="2.5" fill="#dce8df" />
          <circle cx="185" cy="119" r="25" fill="#f7ece7" stroke="#ead1c5" strokeWidth="2" />
          <path d="M181 112a5 5 0 1 1 8 4c-3 2-4 3-4 6" fill="none" stroke="#c96e51" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="185" cy="128" r="1.5" fill="#c96e51" />
        </svg>
        <h1>Vague requests.<br />Clear <span>briefs.</span></h1>
        <p className="intro-copy">
          Paste a client request to find confirmed details, open questions and next steps.
        </p>
        <button
          className="analyse-button hero-cta"
          disabled={loading || replyLoading}
          onClick={seeInAction}
          type="button"
        >
          See it in action
        </button>
      </section>

      <section className="how-it-works" aria-labelledby="whats-new-heading">
        <h2 id="whats-new-heading">What&apos;s new</h2>
        <ol>
          <li><span>01</span><p><strong>Answer-back loop</strong> (paste the client&apos;s reply to close open questions)</p></li>
          <li><span>02</span><p><strong>Hinglish support</strong> (works with mixed-language requests)</p></li>
          <li><span>03</span><p><strong>Project-type detection</strong> (checks what matters for shops, apps and NGOs)</p></li>
        </ol>
      </section>

      <section className="how-it-works" aria-labelledby="how-it-works-heading">
        <h2 id="how-it-works-heading">How it works</h2>
        <ol className="process-steps">
          <li><span>01</span><p><strong>Paste a request</strong>: Add the client request.</p></li>
          <li><span>02</span><p><strong>Review what is confirmed, unclear and missing</strong>: Check the scope and gaps.</p></li>
          <li><span>03</span><p><strong>Edit and copy</strong>: Refine your working draft.</p></li>
        </ol>
        <div className="example-preview" aria-label="Static before and after example">
          <article className="example-card">
            <p className="panel-kicker">BEFORE</p>
            <p className="example-quote">&ldquo;{vagueSample.text}&rdquo;</p>
          </article>
          <article className="example-card">
            <p className="panel-kicker">AFTER / PREVIEW</p>
            <ul className="example-status-list">
              <li><span className="status-badge confirmed"><span aria-hidden="true">✓</span> Confirmed</span> Website, payments, admin dashboard</li>
              <li><span className="status-badge unclear"><span aria-hidden="true">?</span> Unclear</span> Deadline, visual style</li>
              <li><span className="status-badge missing"><span aria-hidden="true">○</span> Missing</span> Payment provider, page count, dashboard actions</li>
            </ul>
          </article>
        </div>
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
          ref={requestTextareaRef}
          value={requestText}
        />
        <p className="confidentiality-note">Please do not paste passwords or confidential client data.</p>
        <div className="request-footer">
          <div className="sample-row">
            <span>Try:</span>
            {samples.map((sample) => (
              <button
                className="sample-button"
                aria-label={`Try: ${sample.label}`}
                key={sample.label}
                onClick={() => setRequestText(sample.text)}
                type="button"
              >
                {sample.label}
              </button>
            ))}
          </div>
          <div className="request-actions">
            <button className="start-button" disabled={loading || replyLoading} onClick={startNewRequest} type="button">
              Start a new request
            </button>
            <button className="analyse-button" disabled={loading || requestText.trim().length < 5} type="submit">
              {loading ? <><span className="spinner" /> Analysing</> : <>Analyse request <span aria-hidden="true">↗</span></>}
            </button>
          </div>
        </div>
        {error && <p className="error-message" role="status" aria-live="polite">{error}</p>}
      </form>

      {result && (
        <section className="results" id="results" ref={resultsRef} tabIndex={-1} aria-label="Analysis results" aria-live="polite">
          <div className="results-heading">
            <div>
              <p className="eyebrow"><span className="eyebrow-line" /> YOUR FIRST DRAFT</p>
              <h2>Make the next conversation count.</h2>
            </div>
            <button className="text-button edit-request-button" onClick={editRequest} type="button">
              Edit request <span aria-hidden="true">↑</span>
            </button>
          </div>
          <p className="project-type-note">
            Detected project type: {result.projectType}
            {result.projectTypeQuote ? <> (because &apos;{result.projectTypeQuote}&apos;)</> : null}
          </p>

          <div className="results-grid">
            <section className="analysis-column">
              <article className="panel source-panel" ref={sourcePanelRef}>
                <div className="panel-heading">
                  <div>
                    <p className="panel-kicker">01 / SOURCE</p>
                    <h3>{activeItem?.source === "reply" ? "What the client replied" : "What we heard"}</h3>
                  </div>
                  <span className="small-tag">{activeItem?.source === "reply" ? "Quoted from reply" : "Quoted from request"}</span>
                </div>
                <p className="source-text">{highlightedText(displayedSource, activeQuote, activeQuoteRef)}</p>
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

              {result.contradictions.length > 0 && (
                <article className="panel contradiction-panel">
                  <div className="panel-heading">
                    <div>
                      <p className="panel-kicker">POSSIBLE CONTRADICTIONS</p>
                      <h3>Worth a second look</h3>
                    </div>
                    <span className="item-count">
                      {result.previousRiskPercent === undefined
                        ? `${result.contradictions.length} found`
                        : `${result.contradictions.filter((contradiction) => !contradiction.resolved).length} active · ${result.contradictions.filter((contradiction) => contradiction.resolved).length} resolved`}
                    </span>
                  </div>
                  <ul className="contradiction-list">
                    {result.contradictions.map((contradiction, index) => (
                      <li key={`${contradiction.a}-${contradiction.b}-${index}`}>
                        <div className="contradiction-quotes">
                          <blockquote><span>QUOTE A</span>{contradiction.a}</blockquote>
                          <blockquote><span>QUOTE B</span>{contradiction.b}</blockquote>
                        </div>
                        {contradiction.resolved && <p className="verified-note">Resolved by reply</p>}
                        <p>{contradiction.reason}</p>
                      </li>
                    ))}
                  </ul>
                </article>
              )}

              <article className="panel risk-panel">
                <div className="risk-top">
                  <div>
                    <p className="panel-kicker">02 / SCOPE RISK</p>
                    <h3>How much is still open?</h3>
                  </div>
                  <span className={`risk-band ${result.risk.band.toLowerCase()}`}>
                    <span aria-hidden="true">{result.risk.band.toLowerCase() === "low" ? "✓" : "!"}</span>
                    {" "}{result.risk.band} risk
                  </span>
                </div>
                <div className="risk-score"><strong>{result.risk.percent}</strong><span>%</span></div>
                {result.previousRiskPercent !== undefined && (
                  <p className="risk-caption" aria-label={`Risk changed from ${result.previousRiskPercent} percent to ${result.risk.percent} percent`}>
                    {result.previousRiskPercent}% &rarr; {result.risk.percent}%
                  </p>
                )}
                <p className="risk-caption">of the project scope needs clarification</p>
                <details className="formula-details">
                  <summary>How is this calculated?</summary>
                  <p>
                    Weighted average: confirmed items score 0, unclear items score {UNCLEAR_SCORE_WITHOUT_CONTRADICTIONS} when there are no unresolved contradictions or {UNCLEAR_SCORE_WITH_CONTRADICTIONS} when at least one remains, and missing items score 1. Each score is multiplied by its weight, divided by total weight, then converted to a percentage.
                  </p>
                  <p>
                    Base risk {result.risk.basePercent}% + contradiction penalty {result.risk.contradictionPenalty} points = {result.risk.percent}% (capped at 100). Each unresolved contradiction adds 5 points.
                  </p>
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
                    const itemId = `${item.label}-${index}`;
                    return (
                      <li className="item-row" key={itemId}>
                        <button
                          aria-pressed={activeItemId === itemId}
                          className={`item-select-button${activeItemId === itemId ? " selected" : ""}`}
                          aria-label={`${item.label}: ${status.word}${item.source === "reply" ? ", from reply" : ""}. Select to show its source.`}
                          onClick={() => {
                            if (activeItemId === itemId) {
                              setActiveItemId(null);
                              setActiveQuote(null);
                            } else {
                              setActiveItemId(itemId);
                              setActiveQuote(item.quote ?? null);
                            }
                          }}
                          type="button"
                        >
                          <span className="item-title-row">
                            <span className="item-name">{item.label}</span>
                            <span className={`status-badge ${item.status}`}>
                              <span aria-hidden="true">{status.icon}</span> {status.word}
                            </span>
                            {item.source === "reply" && <span className="small-tag">From reply</span>}
                          </span>
                          {item.quote && <span className="item-quote">&ldquo;{item.quote}&rdquo;</span>}
                          {item.status === "unclear" && item.why && <span className="item-why">{item.why}</span>}
                          {item.status === "missing" && <span className="item-why">To be confirmed with the client.</span>}
                          {item.status === "confirmed" && item.verified && <span className="item-why verified-note">✓ Exact quote verified</span>}
                          {item.status !== "confirmed" && (
                            <span className="impact-row">
                              <span className={`impact-badge impact-${item.impact?.toLowerCase()}`}>
                                Impact: {item.impact} ({item.impactWeight})
                              </span>
                              <span className="impact-reason">{item.impactReason}</span>
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <p className="impact-note">Impact levels are suggestions for review, not predictions.</p>
              </article>
            </section>

            <section className="draft-column" aria-label="Editable draft">
              <article className="panel draft-panel">
                <div className="draft-heading">
                  <div>
                    <p className="panel-kicker">YOUR WORKING DRAFT</p>
                    <h3>Ready to refine</h3>
                  </div>
                  <div className="draft-actions">
                    <button className="download-button" onClick={downloadBrief} type="button">
                      Download brief (.md)
                    </button>
                    <span className="edit-tag">EDITABLE</span>
                  </div>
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
          <section className="panel items-panel" aria-labelledby="reply-heading">
            <div className="panel-heading">
              <div>
                <p className="panel-kicker">04 / ANSWER-BACK LOOP</p>
                <h3 id="reply-heading">Client&apos;s reply</h3>
              </div>
              {result.previousRiskPercent !== undefined && (
                <span className="item-count">{result.questions.length} questions still open</span>
              )}
            </div>
            <form onSubmit={applyReply}>
              <label htmlFor="client-reply" className="field-label">CLIENT&apos;S REPLY</label>
              <textarea
                id="client-reply"
                className="request-input"
                maxLength={5000}
                onChange={(event) => setReplyText(event.target.value)}
                placeholder="Paste the client's answer to your questions..."
                value={replyText}
              />
              <div className="request-actions reply-actions">
                <button
                  aria-controls="client-reply"
                  className="sample-button"
                  disabled={replyLoading}
                  onClick={() => {
                    setReplyText(SAMPLE_REPLY);
                    setReplyError("");
                    setReplyAnnouncement("");
                  }}
                  type="button"
                >
                  Try sample reply
                </button>
                <button className="analyse-button" disabled={replyLoading || !replyText.trim()} type="submit">
                  {replyLoading ? <><span className="spinner" /> Applying reply</> : "Apply reply"}
                </button>
                <button className="text-button" disabled={replyLoading || !appliedReply} onClick={removeReply} type="button">
                  Remove reply
                </button>
              </div>
              {replyError && <p className="error-message" role="alert" aria-live="assertive">{replyError}</p>}
              {replyAnnouncement && <p role="status" aria-live="polite">{replyAnnouncement}</p>}
            </form>
          </section>
        </section>
      )}
      <footer className="page-footer"><span>BRIEFREADY</span><span>Clear scope. Better starts.</span></footer>
    </main>
  );
}
