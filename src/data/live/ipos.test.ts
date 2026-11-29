import { describe, expect, it } from "vitest";
import { assessAll } from "@/lib/analysis";
import { deriveStatus } from "@/lib/format";
import { computeValuation } from "@/lib/metrics";
import { ipoSchema } from "@/lib/schema";
import { LIVE_IPOS } from "./ipos";

describe("curated live dataset", () => {
  it.each(LIVE_IPOS.map((i) => [i.slug, i]))("%s passes schema validation", (_s, ipo) => {
    const r = ipoSchema.safeParse(ipo);
    if (!r.success) throw new Error(JSON.stringify(r.error.issues.slice(0, 3), null, 2));
  });

  it("contains no sample values and every source has a real URL", () => {
    for (const ipo of LIVE_IPOS) {
      expect(ipo.dataMode).toBe("live");
      expect(JSON.stringify(ipo)).not.toContain('"status":"sample"');
      for (const s of ipo.sources) expect(s.url).toMatch(/^https:\/\//);
      expect(ipo.documents.length).toBeGreaterThan(0);
    }
  });

  it("issue size equals fresh + OFS", () => {
    for (const ipo of LIVE_IPOS) {
      const { total, fresh, ofs } = ipo.issueSize;
      expect(Math.abs(total.value! - fresh.value! - ofs.value!)).toBeLessThan(1);
    }
  });

  it("statuses as of 25 Oct 2026 match the published timelines", () => {
    const status = Object.fromEntries(LIVE_IPOS.map((i) => [i.slug, deriveStatus(i.dates, "2026-10-25")]));
    expect(status).toMatchObject({
      "jio-platforms": "closed",
      "paras-healthcare": "closed",
      "tonbo-imaging-india": "listed",
      "sahajanand-medical-technologies": "listed",
      zetwerk: "listed",
      "eaaa-india-alternatives": "upcoming",
      "sfc-environmental-technologies": "upcoming",
      "bls-polymers": "upcoming",
    });
  });

  it("statuses as of 28 Nov 2026 include the late-November batch as open/upcoming", () => {
    const status = Object.fromEntries(LIVE_IPOS.map((i) => [i.slug, deriveStatus(i.dates, "2026-11-28")]));
    expect(status).toMatchObject({
      "foodlink-fb-holdings": "open",
      "matangi-rubber": "upcoming",
      "monomark-engineering": "upcoming",
      "bls-polymers": "listed",
    });
  });

  it("P/E at upper band for the late-November batch matches the cited EPS", () => {
    const pe = (slug: string) => {
      const v = computeValuation(LIVE_IPOS.find((i) => i.slug === slug)!).peUpper;
      return v.kind === "ok" ? v.value : null;
    };
    expect(pe("foodlink-fb-holdings")).toBeCloseTo(34.29, 1); // source: 34.29x pre-IPO
    expect(pe("matangi-rubber")).toBeCloseTo(16.6, 1);
    expect(pe("monomark-engineering")).toBeCloseTo(16.93, 1);
  });

  it("P/E at upper band matches the source's own KPI where given", () => {
    const pe = (slug: string) => {
      const v = computeValuation(LIVE_IPOS.find((i) => i.slug === slug)!).peUpper;
      return v.kind === "ok" ? v.value : null;
    };
    expect(pe("paras-healthcare")).toBeCloseTo(159.68, 0); // source: 159.68x pre-IPO
    expect(pe("tonbo-imaging-india")).toBeCloseTo(78.83, 0); // source: 78.83x
    expect(pe("bls-polymers")).toBeCloseTo(25.04, 0); // source: 25x on basic EPS 6.00
    expect(computeValuation(LIVE_IPOS.find((i) => i.slug === "zetwerk")!).peUpper.kind).toBe("negative_earnings");
  });

  it("assessments never crash on partial real data", () => {
    for (const ipo of LIVE_IPOS) expect(assessAll(ipo)).toHaveLength(6);
  });

  it("GMP never changes any assessment label", () => {
    for (const ipo of LIVE_IPOS) {
      const base = assessAll(ipo).map((a) => a.label);
      const tweaked = { ...ipo, gmp: ipo.gmp ? { ...ipo.gmp, value: (ipo.gmp.value ?? 0) * 100 } : null };
      expect(assessAll(tweaked).map((a) => a.label)).toEqual(base);
    }
  });

  it("any recorded GMP is cited, timestamped and predates listing", () => {
    for (const ipo of LIVE_IPOS) {
      if (ipo.gmp == null) continue;
      expect(ipo.gmp.citation).toBeTruthy();
      expect(ipo.gmp.period).toMatch(/^\d{4}-\d{2}-\d{2}T/);
      expect(ipo.gmp.period!.slice(0, 10) < ipo.dates.listing.value!).toBe(true);
    }
  });

  it("every IPO explains how it makes money and who its customers are, with a citation", () => {
    for (const ipo of LIVE_IPOS) {
      expect(ipo.business?.revenueModel?.citation, ipo.slug).toBeTruthy();
      expect(ipo.business?.customers?.citation, ipo.slug).toBeTruthy();
    }
  });

  it("subscription never changes any assessment label", () => {
    for (const ipo of LIVE_IPOS) {
      const base = assessAll(ipo).map((a) => a.label);
      const x = (v: { value: number | null }) => ({ ...v, value: (v.value ?? 1) * 1000 });
      const s = ipo.subscription;
      const tweaked = { ...ipo, subscription: s ? { ...s, qib: x(s.qib), nii: x(s.nii), retail: x(s.retail), total: x(s.total) } : null };
      expect(assessAll(tweaked as typeof ipo).map((a) => a.label)).toEqual(base);
    }
  });

  it("any recorded subscription is cited, falls within the bidding window, and is final only on the closing day", () => {
    for (const ipo of LIVE_IPOS) {
      const s = ipo.subscription;
      if (s == null) continue;
      for (const v of [s.qib, s.nii, s.retail, s.total]) {
        expect(v.citation).toBeTruthy();
        expect(v.unit).toBe("RATIO");
      }
      const day = s.asOf.slice(0, 10);
      expect(day >= ipo.dates.open.value!).toBe(true);
      expect(day <= ipo.dates.close.value!).toBe(true);
      expect(s.final).toBe(day === ipo.dates.close.value);
    }
  });

  it("the original 25 Oct batch has a GMP for every IPO not yet listed on that date", () => {
    for (const ipo of LIVE_IPOS.filter((i) => i.lastReviewed.startsWith("2026-10-25"))) {
      const listed = deriveStatus(ipo.dates, "2026-10-25") === "listed";
      expect(ipo.gmp ?? null)[listed ? "toBeNull" : "toBeTruthy"]();
    }
  });
});
