import { describe, expect, it } from "vitest";
import {
  analyze,
  analyzeWithReply,
  detectProjectType,
  type Item,
  type Result,
} from "@/lib/analyze";
import { vagueSample } from "@/lib/samples";

function item(result: Result, label: string): Item | undefined {
  return result.items.find((candidate) => candidate.label === label);
}

describe("analyze", () => {
  it("only returns confirmed or unclear quotes found in each original request", () => {
    const requests = [
      vagueSample.text,
      "We need a website with a contact form and blog. Include 5 pages. The client will provide content. Launch by 15 June 2027.",
      "I need a simple one-page website, but it should also have login, a blog and an online shop. Needed ASAP.",
      "bhai ek website bana do for my shop, jaldi chahiye, payment bhi lagana hai",
      "I need an online shop to sell handmade soaps with a payment system.",
      "We are an NGO and need a website to accept donations.",
      "We need an Android app for our team.",
      "Build a website for me till 10 March and include 5 pages.",
    ];

    for (const request of requests) {
      const result = analyze(request);
      const quotedItems = result.items.filter(
        (candidate) =>
          (candidate.status === "confirmed" || candidate.status === "unclear")
          && candidate.quote !== undefined,
      );

      expect(quotedItems.length, request).toBeGreaterThan(0);
      for (const candidate of quotedItems) {
        expect(request, `${candidate.label}: ${candidate.quote}`).toContain(candidate.quote);
      }
    }
  });

  it("keeps confirmed and unclear quotes source-backed", () => {
    const original = "We need a WEBSITE and delivery by  20 January.";
    const result = analyze(original);

    for (const candidate of result.items) {
      if (candidate.status === "confirmed" || candidate.status === "unclear") {
        if (candidate.quote) expect(original).toContain(candidate.quote);
      }
    }
    expect(original).not.toContain("an invented quote");
  });

  it("preserves the known 56% Medium result and expected item statuses", () => {
    const result = analyze(vagueSample.text);

    expect(result.risk.percent).toBe(56);
    expect(result.risk.band).toBe("Medium");
    expect(item(result, "Website / web app")?.status).toBe("confirmed");
    expect(item(result, "Payments")?.status).toBe("confirmed");
    expect(item(result, "Admin dashboard")?.status).toBe("confirmed");
    expect(item(result, "Deadline")?.status).toBe("unclear");
    expect(item(result, "Visual style")?.status).toBe("unclear");
  });

  it("returns contradictions with both quotes taken from the request", () => {
    const request =
      "I need a simple one-page website, but it should also have login, a blog and an online shop. Needed ASAP.";
    const result = analyze(request);

    expect(result.contradictions.length).toBeGreaterThan(0);
    for (const contradiction of result.contradictions) {
      expect(request).toContain(contradiction.a);
      expect(request).toContain(contradiction.b);
    }
  });

  it("respects negation for login while confirming donations", () => {
    const result = analyze("We need a website with donations but no login.");

    expect(item(result, "Login")?.status).not.toBe("confirmed");
    expect(item(result, "Donations")?.status).toBe("confirmed");
  });

  it("does not confirm login in ambiguous negation wording", () => {
    const result = analyze("We need a website with no login and donations.");

    expect(item(result, "Login")?.status).not.toBe("confirmed");
  });

  it.each([
    ["build a website for me till 10 March", "confirmed"],
    ["I need a website by March 10th", "confirmed"],
    ["within 2 weeks", "confirmed"],
    ["20 January tak", "confirmed"],
    ["quickly", "unclear"],
    ["asap", "unclear"],
    ["next week", "unclear"],
    ["build a website", "missing"],
  ])("classifies deadline phrasing %j as %s", (request, expectedStatus) => {
    expect(item(analyze(request), "Deadline")?.status).toBe(expectedStatus);
  });

  it("recognizes the existing Hinglish rules", () => {
    const request =
      "bhai ek website bana do for my shop, jaldi chahiye, payment bhi lagana hai";
    const result = analyze(request);

    expect(item(result, "Website / web app")?.status).toBe("confirmed");
    expect(item(result, "Payments")?.status).toBe("confirmed");
    expect(item(result, "Deadline")?.status).toBe("unclear");

    const negatedLogin = analyze("login nahi chahiye, bas ek simple website bana do");
    expect(item(negatedLogin, "Login")?.status).not.toBe("confirmed");
  });

  it.each([
    ["I need an online shop to sell handmade soaps.", "online shop"],
    ["We are an NGO and need a website to accept donations.", "NGO or donation site"],
    ["We need an Android app for our team.", "mobile app"],
  ])("detects project type %s", (request, expectedType) => {
    expect(detectProjectType(request).type).toBe(expectedType);
  });

  describe("answer-back loop", () => {
    const reply =
      "We want Razorpay for payments. The admin should be able to manage orders and products. We need 5 pages. Please deliver by 20 January. We will provide the content and the logo.";

    it("confirms decisions from the reply using quotes from that reply and lowers risk", () => {
      const result = analyzeWithReply(vagueSample.text, reply);
      const confirmedLabels = [
        "Payment provider",
        "Admin dashboard features",
        "Number of pages",
        "Deadline",
        "Who provides content",
      ];

      for (const label of confirmedLabels) {
        const confirmedItem = item(result, label);
        expect(confirmedItem?.status, label).toBe("confirmed");
        expect(confirmedItem?.source, label).toBe("reply");
        expect(confirmedItem?.quote, label).toBeTruthy();
        expect(reply, label).toContain(confirmedItem?.quote);
      }
      expect(result.risk.percent).toBeLessThan(analyze(vagueSample.text).risk.percent);
    });

    it("leaves risk unchanged when a reply confirms nothing", () => {
      const original = analyze(vagueSample.text);
      const result = analyzeWithReply(vagueSample.text, "we will decide later");

      expect(result.risk.percent).toBe(original.risk.percent);
      expect(result.items.filter((candidate) => candidate.source === "reply")).toHaveLength(0);
    });

    it("accepts an empty reply without throwing", () => {
      expect(() => analyzeWithReply(vagueSample.text, "")).not.toThrow();
    });
  });

  it.each([
    "",
    "hello",
    "x".repeat(5000),
    "!@#$%^&*()[]{}<>/\\|",
    "A request with an emoji 🎨 ✅ 🚀",
    "हमें एक वेबसाइट चाहिए और भुगतान सुविधा भी चाहिए",
  ])("returns a result for unusual input %j", (request) => {
    expect(() => analyze(request)).not.toThrow();
    const result = analyze(request);
    expect(result).toHaveProperty("items");
    expect(result).toHaveProperty("risk");
    expect(result).toHaveProperty("verification");
  });
});
