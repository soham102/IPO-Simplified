/**
 * Curated live IPO records, compiled on 25 Oct 2026 (late-November batch
 * added 28 Nov 2026) from public sources:
 * Chittorgarh.com IPO pages (issue details, restated financials, KPIs,
 * listing-day prices) and Chittorgarh review pages (peer table reproduced
 * from each RHP's "Basis for Offer Price" section). Each record links its
 * RHP. All values are "unverified" until checked against the RHP itself.
 *
 * Deliberately NOT included (shown as unavailable instead): operating cash
 * flow where no source gave it, peer revenue/margins, RHP risk-factor text,
 * post-listing price history.
 *
 * Subscription multiples (added 29 Nov 2026) are recorded only where the
 * source showed a timestamped category-wise table. For Jio, Paras, Tonbo,
 * SMT and Zetwerk the source gave an untimestamped total that contradicted
 * its own headline, with category rows paywalled, so they are left out.
 *
 * GMP (grey market premium) is unofficial. It is recorded with its source and
 * timestamp for display on cards only and is never used in any assessment.
 */
import type { Ipo, ListingPerformance, LockIn, Subscription } from "@/lib/types";
import { COMPILED_AT, liveKit, NOV_UPDATE_AT } from "./kit";

type Kit = ReturnType<typeof liveKit>;

const RHP_TITLE = "Red Herring Prospectus";

function stdSources(k: Kit, name: string, cgUrl: string, reviewUrl: string | null, rhpUrl: string, rhpPublisher = "SEBI") {
  const cg = k.source("cg", {
    title: `${name} IPO: issue details and restated financials`,
    kind: "data_provider",
    publisher: "Chittorgarh.com",
    url: cgUrl,
    documentDate: null,
  });
  const pr = reviewUrl
    ? k.source("peers", {
        title: `${name} IPO review: peer comparison reproduced from RHP`,
        kind: "data_provider",
        publisher: "Chittorgarh.com",
        url: reviewUrl,
        documentDate: null,
      })
    : null;
  const rhp = k.source("rhp", {
    title: `${name}: ${RHP_TITLE}`,
    kind: rhpPublisher === "SEBI" ? "sebi_offer_document" : "company_filing",
    publisher: rhpPublisher,
    url: rhpUrl,
    documentDate: null,
  });
  return { cg, pr, rhp };
}

const GMP_URL = "https://www.investorgain.com/report/live-ipo-gmp/331/";
const GMP_AS_OF = "2026-10-25T13:37:00+05:30";

/** 28 Nov 2026 snapshot: the page's per-row "Updated-On" showed 28-Nov 20:02 (no timezone shown; IST assumed). */
const GMP_AS_OF_NOV = "2026-11-28T20:02:00+05:30";

/** Grey market premium snapshot from Investorgain (unofficial; reference only). */
function gmp(k: Kit, value: number, asOf = GMP_AS_OF, when = "25 Oct 2026, 1:37 pm") {
  const src = k.source("gmp", {
    title: "Live IPO GMP report (unofficial grey-market quotes)",
    kind: "data_provider",
    publisher: "Investorgain",
    url: GMP_URL,
    documentDate: asOf.slice(0, 10),
  });
  return k.v(value, "INR", src, `GMP as of ${when} IST`, asOf);
}

/** When the SEBI abridged prospectuses and anchor lock-in tables were read. */
const ABRIDGED_READ_AT = "2026-11-29T12:00:00.000+05:30";

/**
 * SEBI abridged prospectus: the regulator-mandated summary of the RHP. Source of
 * the revenue mix, customer and risk-factor points added on 29 Nov 2026.
 */
function abridged(k: Kit, name: string, url: string) {
  const id = k.source("abr", {
    title: `${name}: Abridged Prospectus (SEBI-mandated summary of the RHP)`,
    kind: "sebi_offer_document",
    publisher: "SEBI",
    url,
    documentDate: null,
  });
  k.sources.find((x) => x.id === id)!.accessedAt = ABRIDGED_READ_AT;
  return id;
}

/** Anchor-investor lock-in: 50% for 30 days after allotment, the rest for 90 days. */
function anchorLockIn(k: Kit, src: string, half: string, rest: string): LockIn {
  return {
    description: `Anchor investors: half of their shares are locked in until ${half} (30 days) and the rest until ${rest} (90 days). Once these dates pass, those shares can be sold on the market.`,
    citation: k.cite(src, "IPO anchor investors: lock-in end dates"),
    status: "unverified",
  };
}

const PRE_ANCHOR_NOTE = "Anchor investors have not been allotted yet. Their lock-in end dates are fixed once the anchor round closes, the day before the issue opens.";

/** When the subscription figures were retrieved. */
const SUBS_RETRIEVED_AT = "2026-11-29T12:00:00.000+05:30";

/** Category-wise subscription snapshot (times subscribed). Reference only, never an assessment input. */
function subscription(
  k: Kit,
  name: string,
  url: string,
  f: { qib: number; nii: number; retail: number; total: number },
  asOf: string,
  label: string,
  final: boolean,
): Subscription {
  const src = k.source("subs", {
    title: `${name} IPO: subscription status by investor category`,
    kind: "data_provider",
    publisher: "Chittorgarh.com",
    url,
    documentDate: asOf.slice(0, 10),
  });
  // The rest of this record was compiled earlier; stamp these values with when they were actually retrieved.
  k.sources.find((x) => x.id === src)!.accessedAt = SUBS_RETRIEVED_AT;
  const sv = (value: number, cat: string) => ({ ...k.v(value, "RATIO", src, `Subscription status: ${cat}`, label), updatedAt: SUBS_RETRIEVED_AT });
  return {
    qib: sv(f.qib, "QIB (ex-anchor)"),
    nii: sv(f.nii, "NII"),
    retail: sv(f.retail, "Retail"),
    total: sv(f.total, "Total"),
    asOf,
    final,
  };
}

function dates(k: Kit, src: string, open: string, close: string, allot: string, listing: string, listed = false) {
  return {
    open: k.v(open, "DATE", src, "IPO timeline"),
    close: k.v(close, "DATE", src, "IPO timeline"),
    allotment: k.v(allot, "DATE", src, "IPO timeline"),
    listing: k.v(listing, "DATE", src, listed ? "IPO timeline (listed)" : "IPO timeline (tentative)"),
  };
}

function listing(k: Kit, src: string, date: string, open: number, close: number): ListingPerformance {
  return {
    listingDate: k.v(date, "DATE", src, "Listing day trading information"),
    listingOpen: k.v(open, "INR", src, "Listing day trading information (NSE open)", date),
    listingClose: k.v(close, "INR", src, "Listing day trading information (NSE close)", date),
    history: { points: [], citation: null, status: "unavailable" },
    // 23 Oct 2026 was a Friday; it is the latest trading day before this dataset was compiled.
    latest: k.v(close, "INR", src, "NSE close on listing day (latest trading day before 25 Oct 2026)", date),
  };
}


// ---------------------------------------------------------------------------

function jio(): Ipo {
  const slug = "jio-platforms";
  const k = liveKit(slug);
  const { cg, pr, rhp } = stdSources(
    k,
    "Jio Platforms",
    "https://www.chittorgarh.com/ipo/jio-platforms-ipo/3152/",
    "https://www.chittorgarh.com/ipo-recommendation/jio-platforms-ipo/3152/",
    "https://www.sebi.gov.in/filings/public-issues/oct-2026/jio-platforms-limited-rhp_105274.html",
  );
  const ab = abridged(k, "Jio Platforms", "https://www.sebi.gov.in/filings/public-issues/oct-2026/jio-platforms-limited-rhp_105274.html");
  const fp = k.source("5paisa", {
    title: "Jio Platforms IPO financials: FY26 revenue and profit",
    kind: "data_provider",
    publisher: "5paisa",
    url: "https://www.5paisa.com/index.php/blog/jio-platforms-fy26-financials-revenue-profit",
    documentDate: null,
  });
  return {
    id: "live-jio-platforms",
    slug,
    dataMode: "live",
    company: {
      name: "Jio Platforms Ltd",
      tagline: "Reliance's digital and telecom arm: mobile and fibre connectivity, apps, enterprise, cloud and AI services.",
      sector: "Telecom & digital services",
      incorporated: "2019",
    },
    exchanges: ["NSE", "BSE"],
    board: "Mainboard",
    issueMethod: "Book built",
    coverage: "partial",
    dates: dates(k, cg, "2026-10-21", "2026-10-23", "2026-10-26", "2026-10-28"),
    priceBand: { low: k.v(1065, "INR", cg, "Price band"), high: k.v(1119, "INR", cg, "Price band") },
    faceValue: k.v(10, "INR", cg, "Issue details"),
    lotSize: k.v(12, "SHARES", cg, "Lot size"),
    issueSize: {
      total: k.v(30213, "INR_CRORE", cg, "Issue details"),
      fresh: k.v(30213, "INR_CRORE", cg, "Issue details"),
      ofs: k.v(0, "INR_CRORE", cg, "Issue details (entirely fresh issue)"),
    },
    postIssueShares: k.v(9209030830, "SHARES", cg, "Share holding post issue"),
    promoterHolding: {
      pre: k.v(66.43, "PERCENT", cg, "Promoter holding"),
      post: k.v(64.48, "PERCENT", cg, "Promoter holding"),
    },
    proceedsUse: [
      { label: "Prepay borrowings of Reliance Jio Infocomm", amount: k.v(27500, "INR_CRORE", cg, "Objects of the issue"), explanation: "Most of the money repays debt in the main operating subsidiary, which reduces interest costs." },
      { label: "General corporate purposes", amount: k.na("INR_CRORE"), explanation: "Amount not stated in the source we used." },
    ],
    ofsSellers: [],
    lockIns: [anchorLockIn(k, cg, "Tue, 24 Nov 2026", "Sat, 23 Jan 2027")],
    documents: [{ type: "RHP", sourceId: rhp }],
    business: {
      whatItDoes: k.c("Jio Platforms operates digital connectivity, consumer applications, enterprise solutions, cloud services, IoT and AI, with pan-India 4G/5G and fibre networks.", cg, "About the company"),
      products: [
        k.c("Mobile connectivity (4G/5G) through its subsidiary Reliance Jio", cg, "About the company"),
        k.c("Fixed-line fibre broadband", cg, "About the company"),
        k.c("Consumer apps, enterprise solutions, cloud, IoT and AI services", cg, "About the company"),
      ],
      customers: k.c("Its subsidiary Reliance Jio served 533.3 million customers as of 30 June 2026.", cg, "About the company"),
      revenueModel: k.c("Mainly sells mobile and home broadband plans (4G, 5G, JioFiber, AirFiber) to consumers. Streaming, cloud and AI apps are bundled into those plans rather than sold separately, and businesses buy connectivity, cloud and IoT services on contract subscriptions. Connectivity is substantially all revenue, and India was 96.62% of FY2026 revenue.", ab, "Abridged Prospectus: Business overview; Key geographies"),
      growthDrivers: [],
      challenges: [
        k.c("Its subsidiary Reliance Jio Infocomm contributed 87.74% of FY2026 revenue, so group results depend on that one company.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("Telecom licences and spectrum are critical; failing to renew them or win spectrum auctions would materially hurt the business.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("Depends on agreements with Reliance Group companies, including Reliance Retail for distributing prepaid connectivity, and shares the \"Jio\" brand with them.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("Relies on a limited group of tower and optic-fibre infrastructure providers; disruptions there or in its own network could interrupt service.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
      ],
    },
    financials: {
      basis: "consolidated",
      revenueBasis: "total_income",
      note: "Total income includes other income. A separate source reports FY2026 revenue from operations of ₹1,46,885.3 crore.",
      years: [
        k.fy("FY2024", "2024-03-31", cg, { rev: 110175.4, pat: 21434.0, nw: 277866.1, debt: 54348.9 }),
        k.fy("FY2025", "2025-03-31", cg, { rev: 129333.0, pat: 26120.3, nw: 304022.4, debt: 73060.3 }),
        k.fy("FY2026", "2026-03-31", cg, { rev: 149759.1, pat: 30052.7, nw: 334013.4, debt: 70781.0, ocf: 77556.3, eps: 33.59 }, { ocfSource: fp, epsSource: pr! }),
      ],
    },
    peers: [k.peer("Bharti Airtel Ltd", 40.71, pr!, "the RHP's reference date"), k.peer("Vodafone Idea Ltd", 3.99, pr!, "the RHP's reference date")],
    risks: [
      { id: "r1", category: "debt_cashflow", title: "Large borrowings, though falling", summary: "Total borrowings were ₹70,781 crore at 31 March 2026, down from ₹73,060 crore a year earlier. The IPO is mainly being used to prepay ₹27,500 crore of debt.", whyItMatters: "Debt carries interest costs. Repaying it can lift future profit, but the remaining debt is still large in absolute terms.", severity: "caution", citation: k.cite(cg, "Financial information; Objects of the issue") },
      { id: "r2", category: "promoter_ofs", title: "Controlled by a single promoter", summary: "Reliance Industries will hold 64.48% after the IPO.", whyItMatters: "Minority shareholders have limited say; group-level decisions (pricing, related-party dealings) can affect the company.", severity: "caution", citation: k.cite(cg, "Promoter holding") },
    ],
    bullCase: [
      k.c("Total income grew from ₹1,10,175 crore (FY2024) to ₹1,49,759 crore (FY2026).", cg, "Financial information (restated)"),
      k.c("Profit after tax rose from ₹21,434 crore to ₹30,053 crore over the same period.", cg, "Financial information (restated)"),
      k.c("The entire issue is fresh capital; the main use is repaying debt.", cg, "Issue details; Objects of the issue"),
      k.c("Operating cash flow of ₹77,556 crore in FY2026, well above profit.", fp),
    ],
    bearCase: [
      k.c("Post-issue market capitalisation at the upper band is about ₹10.3 lakh crore, a very large valuation to grow into.", cg, "KPIs: market capitalisation"),
      k.c("Only two listed telecom peers are available for comparison, and one of them (Vodafone Idea) shows a negative net asset value per share in the RHP table.", pr!, "Peer comparison"),
      k.c("Borrowings were still ₹70,781 crore at FY2026.", cg, "Financial information (restated)"),
    ],
    listing: null,
    gmp: gmp(k, 250),
    sources: k.sources,
    lastReviewed: COMPILED_AT,
  };
}

// ---------------------------------------------------------------------------

function paras(): Ipo {
  const slug = "paras-healthcare";
  const k = liveKit(slug);
  const { cg, pr, rhp } = stdSources(
    k,
    "Paras Healthcare",
    "https://www.chittorgarh.com/ipo/paras-healthcare-ipo/2256/",
    "https://www.chittorgarh.com/ipo-recommendation/paras-healthcare-ipo/2256/",
    "https://www.sebi.gov.in/filings/public-issues/oct-2026/paras-healthcare-limited-rhp_105284.html",
  );
  const ab = abridged(k, "Paras Healthcare", "https://www.sebi.gov.in/filings/public-issues/oct-2026/paras-healthcare-limited-rhp_105284.html");
  const asOf = "BSE close on 5 Oct 2026";
  return {
    id: "live-paras-healthcare",
    slug,
    dataMode: "live",
    company: {
      name: "Paras Healthcare Ltd",
      tagline: "Hospital chain in North India, Bihar and Jharkhand focused on cardiac, cancer, neuro and kidney care; recently turned profitable.",
      sector: "Healthcare services",
    },
    exchanges: ["NSE", "BSE"],
    board: "Mainboard",
    issueMethod: "Book built",
    coverage: "partial",
    dates: dates(k, cg, "2026-10-21", "2026-10-23", "2026-10-26", "2026-10-28"),
    priceBand: { low: k.v(660, "INR", cg, "Price band"), high: k.v(693, "INR", cg, "Price band") },
    faceValue: k.v(1, "INR", cg, "Issue details"),
    lotSize: k.v(21, "SHARES", cg, "Lot size"),
    issueSize: {
      total: k.v(1450, "INR_CRORE", cg, "Issue details"),
      fresh: k.v(500, "INR_CRORE", cg, "Issue details"),
      ofs: k.v(950, "INR_CRORE", cg, "Issue details"),
    },
    postIssueShares: k.v(108201194, "SHARES", cg, "Share holding post issue"),
    promoterHolding: { pre: k.v(72.8, "PERCENT", cg, "Promoter holding"), post: k.na("PERCENT") },
    proceedsUse: [
      { label: "Repay borrowings", amount: k.v(320.9, "INR_CRORE", cg, "Objects of the issue"), explanation: "Reduces debt and interest costs." },
      { label: "Investment in subsidiary (PMHPL)", amount: k.v(54.1, "INR_CRORE", cg, "Objects of the issue"), explanation: "Money passed to a subsidiary hospital company." },
      { label: "General corporate purposes", amount: k.na("INR_CRORE"), explanation: "Amount not stated in the source we used." },
    ],
    ofsSellers: [
      { name: "Dharminder Kumar Nagar", type: "Promoter", amount: k.v(300, "INR_CRORE", cg, "Selling shareholders") },
      { name: "Commelina Ltd", type: "Investor", amount: k.v(650, "INR_CRORE", cg, "Selling shareholders") },
    ],
    lockIns: [anchorLockIn(k, cg, "Tue, 24 Nov 2026", "Sat, 23 Jan 2027")],
    documents: [{ type: "RHP", sourceId: rhp }],
    business: {
      whatItDoes: k.c("Paras Healthcare runs specialty hospitals providing advanced (tertiary and quaternary) care across North India, Bihar and Jharkhand: 8 hospitals with 2,211 beds as of 30 June 2026.", cg, "About the company"),
      products: [k.c("Cardiac, oncology, neuro, gastro, orthopaedic and renal care (CONGOR specialties) together contributed 74.70% of revenue from operations in FY2026.", ab, "Abridged Prospectus: Risk factor 6")],
      customers: k.c("Patients, who pay in one of three ways: out of pocket (self-pay), through insurance and third-party administrators (TPAs), or through government schemes and public sector undertakings.", ab, "Abridged Prospectus: Industries served and typical customers"),
      revenueModel: k.c("Earns from treating patients: in-patient and out-patient hospital services, pharmacy sales and other operating revenue, all in India. High-acuity specialties (cardiac, oncology, neuro, gastro, orthopaedics and renal, which it calls CONGOR) were 74.70% of FY2026 revenue.", ab, "Abridged Prospectus: Business overview; Risk factor 6"),
      growthDrivers: [],
      challenges: [
        k.c("Two subsidiaries, Paras Healthcare (Ranchi) and Plus Medicare Hospitals, together lost ₹52.09 crore in FY2026 and are not yet profitable.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("Staff attrition among doctors, nurses and support staff was 60.38% in FY2026.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("Five of its eight hospitals are in North India and produced 66.07% of FY2026 revenue, so regional problems would hit hard.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("Contingent liabilities were 89.55% of net worth as of 30 June 2026; if they materialise they could hit profits and cash.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
      ],
    },
    financials: {
      basis: "consolidated",
      revenueBasis: "total_income",
      note: "Total income includes other income. Borrowings by year were not given in the source we used.",
      years: [
        k.fy("FY2024", "2024-03-31", cg, { rev: 1151.02, pat: -15.33, nw: 338.51, debt: null }),
        k.fy("FY2025", "2025-03-31", cg, { rev: 1314.21, pat: -57.98, nw: 280.49, debt: null }),
        k.fy("FY2026", "2026-03-31", cg, { rev: 1628.78, pat: 43.83, nw: 394.94, debt: null, eps: 4.34 }, { epsSource: pr! }),
      ],
    },
    peers: [
      k.peer("Aster DM Healthcare Ltd", 91.89, pr!, asOf),
      k.peer("Apollo Hospitals Enterprise Ltd", 59.36, pr!, asOf),
      k.peer("Fortis Healthcare Ltd", 55.43, pr!, asOf),
      k.peer("Global Health Ltd", 64.46, pr!, asOf),
      k.peer("Jupiter Life Line Hospitals Ltd", 42.92, pr!, asOf),
      k.peer("Krishna Institute of Medical Sciences Ltd", 116.41, pr!, asOf),
      k.peer("Manipal Health Enterprises Ltd", 87.0, pr!, asOf),
      k.peer("Max Healthcare Institute Ltd", 62.1, pr!, asOf),
      k.peer("Narayana Hrudayalaya Ltd", 43.41, pr!, asOf),
      k.peer("Yatharth Hospital & Trauma Care Services Ltd", 55.16, pr!, asOf),
    ],
    risks: [
      { id: "r1", category: "debt_cashflow", title: "Losses until recently", summary: "The company lost ₹15.33 crore in FY2024 and ₹57.98 crore in FY2025 before earning ₹43.83 crore in FY2026.", whyItMatters: "One profitable year is a short track record. A P/E built on a small, newly positive profit can look very high.", severity: "material", citation: k.cite(cg, "Financial information (restated)") },
      { id: "r2", category: "promoter_ofs", title: "About two-thirds of the issue is an offer for sale", summary: "₹950 crore of the ₹1,450 crore issue goes to selling shareholders, including ₹300 crore to the promoter.", whyItMatters: "That money doesn't go into the hospitals; the sellers are cashing out.", severity: "caution", citation: k.cite(cg, "Issue details; Selling shareholders") },
      { id: "r3", category: "debt_cashflow", title: "Most fresh money repays debt", summary: "₹320.90 crore of the fresh issue is earmarked to repay borrowings.", whyItMatters: "Lower debt helps, but it also means little of the IPO money funds new growth.", severity: "caution", citation: k.cite(cg, "Objects of the issue") },
    ],
    bullCase: [
      k.c("Total income grew from ₹1,151 crore (FY2024) to ₹1,629 crore (FY2026).", cg, "Financial information (restated)"),
      k.c("Turned profitable in FY2026 after two loss-making years.", cg, "Financial information (restated)"),
      k.c("Fresh-issue money reduces borrowings.", cg, "Objects of the issue"),
    ],
    bearCase: [
      k.c("Loss-making in FY2024 and FY2025; only one profitable year.", cg, "Financial information (restated)"),
      k.c("About 66% of the issue is an offer for sale.", cg, "Issue details"),
      k.c("At the upper band, P/E on FY2026 EPS is far above the listed hospital peers named in the RHP.", pr!, "Peer comparison"),
    ],
    listing: null,
    gmp: gmp(k, 12),
    sources: k.sources,
    lastReviewed: COMPILED_AT,
  };
}

// ---------------------------------------------------------------------------

function tonbo(): Ipo {
  const slug = "tonbo-imaging-india";
  const k = liveKit(slug);
  const { cg, pr, rhp } = stdSources(
    k,
    "Tonbo Imaging India",
    "https://www.chittorgarh.com/ipo/tonbo-imaging-india-ipo/3215/",
    "https://www.chittorgarh.com/ipo-recommendation/tonbo-imaging-india-ipo/3215/",
    "https://www.sebi.gov.in/filings/public-issues/oct-2026/tonbo-imaging-india-limited-rhp_105141.html",
  );
  const ab = abridged(k, "Tonbo Imaging India", "https://www.sebi.gov.in/filings/public-issues/oct-2026/tonbo-imaging-india-limited-rhp_105141.html");
  const asOf = "BSE close on 7 Oct 2026";
  return {
    id: "live-tonbo-imaging-india",
    slug,
    dataMode: "live",
    company: {
      name: "Tonbo Imaging India Ltd",
      tagline: "Defence electronics maker of thermal imaging, night vision and surveillance systems; the IPO was entirely an offer for sale.",
      sector: "Defence electronics",
      incorporated: "2003",
    },
    exchanges: ["NSE", "BSE"],
    board: "Mainboard",
    issueMethod: "Book built",
    coverage: "partial",
    dates: dates(k, cg, "2026-10-15", "2026-10-19", "2026-10-21", "2026-10-23", true),
    priceBand: { low: k.v(665, "INR", cg, "Price band"), high: k.v(700, "INR", cg, "Price band; final issue price ₹700") },
    faceValue: k.v(2, "INR", cg, "Issue details"),
    lotSize: k.v(21, "SHARES", cg, "Lot size"),
    issueSize: {
      total: k.v(852.09, "INR_CRORE", cg, "Issue details"),
      fresh: k.v(0, "INR_CRORE", cg, "Issue details (100% offer for sale)"),
      ofs: k.v(852.09, "INR_CRORE", cg, "Issue details"),
    },
    postIssueShares: k.v(57282100, "SHARES", cg, "Share holding post issue"),
    promoterHolding: { pre: k.v(18.58, "PERCENT", cg, "Promoter holding"), post: k.v(14.56, "PERCENT", cg, "Promoter holding") },
    proceedsUse: [],
    ofsSellers: [],
    lockIns: [anchorLockIn(k, cg, "Thu, 19 Nov 2026", "Mon, 18 Jan 2027")],
    documents: [{ type: "RHP", sourceId: rhp }],
    business: {
      whatItDoes: k.c("Tonbo designs, develops and manufactures electro-optic and infrared (EO/IR) imaging, embedded vision, communication, guidance and surveillance systems for defence and security customers.", cg, "About the company"),
      products: [k.c("Thermal and night-vision imaging, embedded vision, guidance and surveillance systems", cg, "About the company")],
      customers: k.c("Armed forces, police, paramilitary and other security forces, including NATO forces, US Special Operations Command, homeland-security agencies and global defence OEMs. The top 5 customers were 53.03% of FY2026 revenue and 86.36% of FY2025 revenue.", ab, "Abridged Prospectus: Industries served and typical customers; Top 5 customers"),
      revenueModel: k.c("Sells defence electronics (thermal imaging, night vision, targeting and seeker systems), mostly through short-term, tender-based contracts. Tactical systems were 58.37% of FY2026 revenue. Its geographic mix swings sharply: India was 93.06% of FY2026 revenue, but in FY2025 Europe was 65.34% and India 33.49%.", ab, "Abridged Prospectus: Segment reporting and revenue contribution; Key geographies; Risk factor 10"),
      growthDrivers: [k.c("Approved supplier under 'Make in India', with export capability free of US ITAR restrictions.", cg, "Key strengths")],
      challenges: [
        k.c("Orders follow government budgets and tenders, which makes revenue cyclical and hard to predict.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("The top 10 suppliers accounted for 68.77% of total expenses in FY2026, and some critical components come from a few global suppliers.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("Highly regulated industry: losing or failing to renew defence licences and approvals would hurt operations.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("Strict customer quality standards can trigger order cancellations, liquidated damages or performance bank guarantees if not met.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
      ],
    },
    financials: {
      basis: "consolidated",
      revenueBasis: "total_income",
      note: "Total income includes other income. The source also reports a loss of ₹17.74 crore for the quarter to 30 June 2026 (not included in the yearly figures).",
      years: [
        k.fy("FY2024", "2024-03-31", cg, { rev: 431.9, pat: 68.54, nw: 230.13, debt: 96.36 }),
        k.fy("FY2025", "2025-03-31", cg, { rev: 474.39, pat: 72.76, nw: 490.14, debt: 78.14 }),
        k.fy("FY2026", "2026-03-31", cg, { rev: 369.94, pat: 50.88, nw: 553.16, debt: 116.06, eps: 8.88 }, { epsSource: pr! }),
      ],
    },
    peers: [
      k.peer("Paras Defence and Space Technologies Ltd", 117.88, pr!, asOf),
      k.peer("Data Patterns (India) Ltd", 87.29, pr!, asOf),
      k.peer("Astra Microwave Products Ltd", 83.92, pr!, asOf),
      k.peer("Zen Technologies Ltd", 73.44, pr!, asOf),
      k.peer("Bharat Electronics Ltd", 45.7, pr!, asOf),
    ],
    risks: [
      { id: "r1", category: "dependence", title: "Revenue and profit fell in FY2026", summary: "Total income fell from ₹474.39 crore (FY2025) to ₹369.94 crore (FY2026), and profit from ₹72.76 crore to ₹50.88 crore.", whyItMatters: "Defence orders can be lumpy; a down year shows revenue isn't guaranteed to grow steadily.", severity: "material", citation: k.cite(cg, "Financial information (restated)") },
      { id: "r2", category: "debt_cashflow", title: "Loss in the June 2026 quarter", summary: "A loss of ₹17.74 crore on total income of ₹37.32 crore in the three months to 30 June 2026.", whyItMatters: "The most recent period before listing was loss-making, which the full-year P/E doesn't capture.", severity: "material", citation: k.cite(cg, "Financial information (restated): 30 Jun 2026") },
      { id: "r3", category: "promoter_ofs", title: "100% offer for sale; low promoter stake", summary: "The company received no money from the IPO. Promoter holding fell from 18.58% to 14.56%.", whyItMatters: "Founders with a small stake have less financial alignment with other shareholders.", severity: "caution", citation: k.cite(cg, "Issue details; Promoter holding") },
    ],
    bullCase: [
      k.c("Profitable in each of FY2024–FY2026.", cg, "Financial information (restated)"),
      k.c("At the issue price, P/E on FY2026 diluted EPS (about 78.8x) was below the median of the defence peers named in the RHP (83.9x), though above Bharat Electronics (45.7x).", pr!, "Peer comparison"),
      k.c("Systems deployed in 24 countries.", cg, "Key strengths"),
    ],
    bearCase: [
      k.c("FY2026 total income was about 22% lower than FY2025.", cg, "Financial information (restated)"),
      k.c("Loss-making in the June 2026 quarter.", cg, "Financial information (restated): 30 Jun 2026"),
      k.c("The company received none of the IPO money (100% offer for sale).", cg, "Issue details"),
    ],
    listing: listing(k, cg, "2026-10-23", 1160, 1133.8),
    sources: k.sources,
    lastReviewed: COMPILED_AT,
  };
}

// ---------------------------------------------------------------------------

function smt(): Ipo {
  const slug = "sahajanand-medical-technologies";
  const k = liveKit(slug);
  const { cg, pr, rhp } = stdSources(
    k,
    "Sahajanand Medical Technologies",
    "https://www.chittorgarh.com/ipo/sahajanand-medical-technologies-ipo/2550/",
    "https://www.chittorgarh.com/ipo-recommendation/sahajanand-medical-technologies-ipo/2550/",
    "https://www.sebi.gov.in/filings/public-issues/oct-2026/sahajanand-medical-technologies-limited-rhp_105149.html",
  );
  const ab = abridged(k, "Sahajanand Medical Technologies", "https://www.sebi.gov.in/filings/public-issues/oct-2026/sahajanand-medical-technologies-limited-rhp_105149.html");
  const asOf = "BSE close on 6 Oct 2026";
  return {
    id: "live-sahajanand-medical-technologies",
    slug,
    dataMode: "live",
    company: {
      name: "Sahajanand Medical Technologies Ltd",
      tagline: "Maker of coronary stents, balloons and heart-valve (TAVI) devices sold in 77 countries; the IPO was entirely an offer for sale.",
      sector: "Medical devices",
      incorporated: "2001",
    },
    exchanges: ["NSE", "BSE"],
    board: "Mainboard",
    issueMethod: "Book built",
    coverage: "partial",
    dates: dates(k, cg, "2026-10-15", "2026-10-19", "2026-10-21", "2026-10-23", true),
    priceBand: { low: k.v(327, "INR", cg, "Price band"), high: k.v(344, "INR", cg, "Price band; final issue price ₹344") },
    faceValue: k.v(1, "INR", cg, "Issue details"),
    lotSize: k.v(43, "SHARES", cg, "Lot size"),
    issueSize: {
      total: k.v(475.48, "INR_CRORE", cg, "Issue details"),
      fresh: k.v(0, "INR_CRORE", cg, "Issue details (100% offer for sale)"),
      ofs: k.v(475.48, "INR_CRORE", cg, "Issue details"),
    },
    postIssueShares: k.na("SHARES"),
    promoterHolding: { pre: k.v(40.82, "PERCENT", cg, "Shareholding structure"), post: k.v(36.2, "PERCENT", cg, "Shareholding structure") },
    proceedsUse: [],
    ofsSellers: [
      { name: "Shree Hari Trust", type: "Promoter group", amount: k.na("INR_CRORE") },
      { name: "Dhirajkumar Savjibhai Vasoya", type: "Other", amount: k.na("INR_CRORE") },
      { name: "Samara Capital Markets Holding Ltd", type: "Investor", amount: k.na("INR_CRORE") },
      { name: "Kotak Pre-IPO Opportunities Fund", type: "Investor", amount: k.na("INR_CRORE") },
      { name: "NHPEA Sparkle Holding BV", type: "Investor", amount: k.na("INR_CRORE") },
    ],
    lockIns: [anchorLockIn(k, cg, "Thu, 19 Nov 2026", "Mon, 18 Jan 2027")],
    documents: [{ type: "RHP", sourceId: rhp }],
    business: {
      whatItDoes: k.c("Sahajanand Medical Technologies makes devices for treating blocked arteries and heart-valve disease, including coronary stents, balloons and TAVI (transcatheter heart valve) devices.", cg, "About the company"),
      products: [k.c("Coronary stents and balloons", cg, "About the company"), k.c("Structural heart devices including TAVI", cg, "About the company")],
      customers: k.c("Hospitals, interventional cardiologists and surgeons, hospital purchasing agents, government tendering agencies and distributors, across 77 countries in FY2026. The top 5 distributors were 9.77% of FY2026 revenue.", ab, "Abridged Prospectus: Industries served and typical customers; Top 5 distributors"),
      revenueModel: k.c("Sells cardiovascular devices it makes. In FY2026, vascular intervention products (coronary stents and balloons) were 61.14% of revenue, structural heart products (TAVI valves, occluders) 16.77%, and others 22.09%. By region: Europe 38.66%, rest of world 35.21%, India 26.13%.", ab, "Abridged Prospectus: Segment reporting and revenue contribution; Key geographies"),
      growthDrivers: [],
      challenges: [
        k.c("One stent, Supraflex Cruz, contributed 37.17% of FY2026 revenue; any setback to it would hit sales.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("The top 10 suppliers provided 59.15% of FY2026 purchases, and a single supplier provides certain components.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("Extensive regulation, including possible price controls on medical devices in India, could limit sales or pricing.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("Exposed to foreign-exchange swings, since most revenue comes from outside India.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
      ],
    },
    financials: {
      basis: "consolidated",
      revenueBasis: "total_income",
      note: "Total income includes other income.",
      years: [
        k.fy("FY2024", "2024-03-31", cg, { rev: 908.59, pat: -7.35, nw: 526.3, debt: 175.27 }),
        k.fy("FY2025", "2025-03-31", cg, { rev: 1035.96, pat: 25.15, nw: 545.23, debt: 224.96 }),
        k.fy("FY2026", "2026-03-31", cg, { rev: 1218.73, pat: 69.08, nw: 616.05, debt: 269.53, eps: 6.48 }, { epsSource: pr! }),
      ],
    },
    peers: [k.peer("Poly Medicure Ltd", 51.4, pr!, asOf), k.peer("Laxmi Dental Ltd", 36.35, pr!, asOf)],
    risks: [
      { id: "r1", category: "debt_cashflow", title: "Borrowings rising every year", summary: "Total borrowings rose from ₹175.27 crore (FY2024) to ₹269.53 crore (FY2026).", whyItMatters: "No IPO money goes to the company, so the IPO doesn't reduce this debt.", severity: "caution", citation: k.cite(cg, "Financial information (restated)") },
      { id: "r2", category: "promoter_ofs", title: "100% offer for sale", summary: "All ₹475.48 crore went to selling shareholders, including a promoter-group trust and private-equity investors.", whyItMatters: "The company received no new capital from the IPO.", severity: "caution", citation: k.cite(cg, "Issue details; Selling shareholders") },
      { id: "r3", category: "debt_cashflow", title: "Short profit history", summary: "Loss of ₹7.35 crore in FY2024, then profits of ₹25.15 crore and ₹69.08 crore.", whyItMatters: "Profit margins are still thin (about 5.7% in FY2026), leaving little buffer.", severity: "caution", citation: k.cite(cg, "Financial information (restated)") },
    ],
    bullCase: [
      k.c("Total income grew from ₹909 crore (FY2024) to ₹1,219 crore (FY2026).", cg, "Financial information (restated)"),
      k.c("Profit rose from a loss in FY2024 to ₹69.08 crore in FY2026.", cg, "Financial information (restated)"),
      k.c("Sells in 77 countries.", cg, "About the company"),
    ],
    bearCase: [
      k.c("The company received none of the IPO money (100% offer for sale).", cg, "Issue details"),
      k.c("Borrowings increased each year from FY2024 to FY2026.", cg, "Financial information (restated)"),
      k.c("Only two listed peers are named for comparison.", pr!, "Peer comparison"),
    ],
    listing: listing(k, cg, "2026-10-23", 371.15, 377.65),
    sources: k.sources,
    lastReviewed: COMPILED_AT,
  };
}

// ---------------------------------------------------------------------------

function zetwerk(): Ipo {
  const slug = "zetwerk";
  const k = liveKit(slug);
  const { cg, rhp } = stdSources(
    k,
    "Zetwerk Manufacturing Businesses",
    "https://www.chittorgarh.com/ipo/zetwerk-ipo/3091/",
    null,
    "https://www.sebi.gov.in/filings/public-issues/oct-2026/zetwerk-manufacturing-businesses-limited-rhp_105195.html",
  );
  const ab = abridged(k, "Zetwerk Manufacturing Businesses", "https://www.sebi.gov.in/filings/public-issues/oct-2026/zetwerk-manufacturing-businesses-limited-rhp_105195.html");
  return {
    id: "live-zetwerk",
    slug,
    dataMode: "live",
    company: {
      name: "Zetwerk Manufacturing Businesses Ltd",
      tagline: "Tech-led contract-manufacturing marketplace linking enterprises with a network of factories; loss-making.",
      sector: "Manufacturing platform",
      incorporated: "2017",
    },
    exchanges: ["NSE", "BSE"],
    board: "Mainboard",
    issueMethod: "Book built",
    coverage: "partial",
    dates: dates(k, cg, "2026-10-15", "2026-10-19", "2026-10-21", "2026-10-23", true),
    priceBand: { low: k.v(143, "INR", cg, "Price band"), high: k.v(151, "INR", cg, "Price band; final issue price ₹151") },
    faceValue: k.v(1, "INR", cg, "Issue details"),
    lotSize: k.v(99, "SHARES", cg, "Lot size"),
    issueSize: {
      total: k.v(5012.33, "INR_CRORE", cg, "Issue details"),
      fresh: k.v(2830.43, "INR_CRORE", cg, "Issue details"),
      ofs: k.v(2181.9, "INR_CRORE", cg, "Issue details"),
    },
    postIssueShares: k.v(1694300000, "SHARES", cg, "Share holding post issue (169.43 crore, rounded in source)"),
    promoterHolding: { pre: k.v(21.08, "PERCENT", cg, "Shareholding"), post: k.v(15.71, "PERCENT", cg, "Shareholding") },
    proceedsUse: [
      { label: "Repay debt", amount: k.v(1300, "INR_CRORE", cg, "Objects of the issue"), explanation: "Reduces borrowings and interest costs." },
      { label: "Investment in subsidiaries", amount: k.v(860, "INR_CRORE", cg, "Objects of the issue"), explanation: "Money passed to operating subsidiaries." },
      { label: "Acquisitions (inorganic growth)", amount: k.v(533.84, "INR_CRORE", cg, "Objects of the issue"), explanation: "Earmarked for buying other businesses; targets are typically not named in advance." },
    ],
    ofsSellers: [],
    lockIns: [anchorLockIn(k, cg, "Thu, 19 Nov 2026", "Mon, 18 Jan 2027")],
    documents: [{ type: "RHP", sourceId: rhp }],
    business: {
      whatItDoes: k.c("Zetwerk is a managed marketplace connecting industrial and consumer companies with a global network of manufacturing partners for custom and large-scale production.", cg, "About the company"),
      products: [k.c("Custom and large-scale manufacturing delivered through partner factories, managed via its Zetwerk OS software", cg, "About the company")],
      customers: k.c("Companies of all sizes in utilities, renewables, consumer electronics, AI infrastructure, aerospace and defence, oil and gas, and industrial automation. The top 5 customers were 26.87% of FY2026 revenue.", ab, "Abridged Prospectus: Industries served and typical customers; Top 5 customers"),
      revenueModel: k.c("Two segments. Manufacturing (energy products, precision parts and capital goods, made in its own 26 plants or by partner suppliers) was 58.91% of FY2026 revenue. Ecosystem (Terra91), which buys industrial commodities from suppliers and resells them to customers, was 41.09%. India was 82.54% of FY2026 revenue and the USA 14.33%.", ab, "Abridged Prospectus: Segment reporting and revenue contribution; Key geographies"),
      growthDrivers: [],
      challenges: [
        k.c("Lost ₹964.39 crore from continuing operations in FY2026 and has been loss-making in each of the last three years.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("Depends on third-party suppliers for manufacturing and raw materials; the top 10 were 38.18% of FY2026 expenses.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("Many customers have no firm long-term purchase commitments, so orders can be cut, cancelled or delayed.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("Its statutory auditors included emphasis of matters and modifications in their reports.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
      ],
    },
    financials: {
      basis: "consolidated",
      revenueBasis: "total_income",
      note: "Total income includes other income. EPS is calculated by IPO Simplified from FY2026 profit and pre-issue shares (150.67 crore).",
      years: [
        k.fy("FY2024", "2024-03-31", cg, { rev: 12523.46, pat: -917.95, nw: 4062.46, debt: 1232.1 }),
        k.fy("FY2025", "2025-03-31", cg, { rev: 11492.23, pat: -370.71, nw: 4453.76, debt: 1746.55 }),
        k.fy("FY2026", "2026-03-31", cg, { rev: 16100.63, pat: -1606.17, nw: 4813.72, debt: 1936.16, eps: -10.66 }, { epsLocator: "Calculated: FY2026 PAT ÷ pre-issue shares (both from source)" }),
      ],
    },
    peers: [],
    risks: [
      { id: "r1", category: "debt_cashflow", title: "Loss-making in every year shown", summary: "Losses of ₹917.95 crore (FY2024), ₹370.71 crore (FY2025) and ₹1,606.17 crore (FY2026), plus ₹732.98 crore in the June 2026 quarter.", whyItMatters: "Losses widened in the latest year even as revenue grew, so it's unclear when the business will turn profitable.", severity: "material", citation: k.cite(cg, "Financial information (restated)") },
      { id: "r2", category: "debt_cashflow", title: "Borrowings rising", summary: "Borrowings rose from ₹1,232 crore (FY2024) to ₹1,936 crore (FY2026). ₹1,300 crore of fresh money goes to debt repayment.", whyItMatters: "A loss-making company with growing debt depends on outside funding.", severity: "material", citation: k.cite(cg, "Financial information; Objects of the issue") },
      { id: "r3", category: "promoter_ofs", title: "Large offer for sale; small founder stake", summary: "₹2,181.90 crore (44%) of the issue was an offer for sale. Promoter holding fell from 21.08% to 15.71%.", whyItMatters: "Existing investors cashed out a large amount, and founders own a relatively small share.", severity: "caution", citation: k.cite(cg, "Issue details; Shareholding") },
    ],
    bullCase: [
      k.c("Total income rose to ₹16,101 crore in FY2026 from ₹11,492 crore in FY2025.", cg, "Financial information (restated)"),
      k.c("More than half of the issue (₹2,830 crore) was fresh capital for the company.", cg, "Issue details"),
      k.c("Serves 1,100+ customers in 25+ countries.", cg, "About the company"),
    ],
    bearCase: [
      k.c("Losses in every year shown, widening to ₹1,606 crore in FY2026.", cg, "Financial information (restated)"),
      k.c("P/E is not meaningful because the company makes losses; valuation can't be compared on earnings.", cg, "KPIs"),
      k.c("Listed on 23 Oct 2026 and closed the day 8.44% below the issue price.", cg, "Listing day trading information"),
    ],
    listing: listing(k, cg, "2026-10-23", 159.25, 138.25),
    sources: k.sources,
    lastReviewed: COMPILED_AT,
  };
}

// ---------------------------------------------------------------------------

function eaaa(): Ipo {
  const slug = "eaaa-india-alternatives";
  const k = liveKit(slug);
  const { cg, pr, rhp } = stdSources(
    k,
    "EAAA India Alternatives",
    "https://www.chittorgarh.com/ipo/eaaa-india-alternatives-ipo/2061/",
    "https://www.chittorgarh.com/ipo-recommendation/eaaa-india-alternatives-ipo/2061/",
    "https://www.eaaa.in/wp-content/uploads/2026/09/Red-Herring-Prospectus.pdf",
    "EAAA India Alternatives (company website)",
  );
  const asOf = "NSE close on 8 Oct 2026";
  return {
    id: "live-eaaa-india-alternatives",
    slug,
    dataMode: "live",
    company: {
      name: "EAAA India Alternatives Ltd",
      tagline: "Edelweiss group's alternative-investment manager for infrastructure, real estate and private-credit funds; the IPO is entirely an offer for sale.",
      sector: "Asset management",
      incorporated: "2008",
    },
    exchanges: ["NSE", "BSE"],
    board: "Mainboard",
    issueMethod: "Book built",
    coverage: "partial",
    dates: dates(k, cg, "2026-10-26", "2026-10-28", "2026-10-29", "2026-11-02"),
    priceBand: { low: k.v(1585, "INR", cg, "Price band"), high: k.v(1665, "INR", cg, "Price band") },
    faceValue: k.v(5, "INR", cg, "Issue details"),
    lotSize: k.v(9, "SHARES", cg, "Lot size"),
    issueSize: {
      total: k.v(1200, "INR_CRORE", cg, "Issue details"),
      fresh: k.v(0, "INR_CRORE", cg, "Issue details (100% offer for sale)"),
      ofs: k.v(1200, "INR_CRORE", cg, "Issue details"),
    },
    postIssueShares: k.v(64655246, "SHARES", cg, "Share holding post issue"),
    promoterHolding: { pre: k.v(95.03, "PERCENT", cg, "Shareholding"), post: k.v(83.88, "PERCENT", cg, "Shareholding") },
    proceedsUse: [],
    ofsSellers: [{ name: "Edelweiss Securities & Investments Pvt Ltd", type: "Promoter", amount: k.v(1200, "INR_CRORE", cg, "Selling shareholder") }],
    lockIns: [anchorLockIn(k, cg, "Fri, 27 Nov 2026", "Tue, 26 Jan 2027")],
    documents: [{ type: "RHP", sourceId: rhp }],
    business: {
      whatItDoes: k.c("EAAA is an alternative investment manager focused on India's real assets (infrastructure, commercial real estate) and private credit, managing funds for institutional investors and wealthy individuals.", cg, "About the company"),
      products: [
        k.c("10 active Real Assets funds, including two Infrastructure Investment Trusts (InvITs)", cg, "About the company"),
        k.c("16 active Private Credit funds", cg, "About the company"),
      ],
      customers: k.c("Institutional investors, high and ultra-high net worth individuals, and family offices, in India and abroad.", cg, "About the company"),
      revenueModel: k.c("An alternative asset manager with two verticals: Real Assets (infrastructure, commercial real estate, perpetual capital, energy transition) and Private Credit (performing credit, special situations, real estate credit), plus portfolio management services. It manages ₹95,345 crore of assets, of which ₹48,623 crore is fee-paying, as of 30 June 2026.", cg, "About the company"),
      growthDrivers: [],
      challenges: [],
    },
    financials: {
      basis: "consolidated",
      revenueBasis: "total_income",
      note: "Total income includes other income. The RHP peer table shows EAAA's EPS on a standalone basis.",
      years: [
        k.fy("FY2024", "2024-03-31", cg, { rev: 584.25, pat: 175.16, nw: 729.48, debt: 444.83 }),
        k.fy("FY2025", "2025-03-31", cg, { rev: 786.54, pat: 229.78, nw: 966.45, debt: 507.49 }),
        k.fy("FY2026", "2026-03-31", cg, { rev: 963.76, pat: 265.2, nw: 1075.54, debt: 441.03, eps: 40.36 }, { epsSource: pr!, epsLocator: "Peer comparison (from RHP): diluted EPS, standalone" }),
      ],
    },
    peers: [
      k.peer("360 One WAM Ltd", 35.67, pr!, asOf),
      k.peer("Aditya Birla Sun Life AMC Ltd", 29.84, pr!, asOf),
      k.peer("Anand Rathi Wealth Ltd", 90.69, pr!, asOf),
      k.peer("HDFC Asset Management Co Ltd", 33.76, pr!, asOf),
      k.peer("Gaja Alternative Asset Management Ltd", 16.47, pr!, asOf),
      k.peer("Nippon Life India Asset Management Ltd", 43.99, pr!, asOf),
      k.peer("Nuvama Wealth Management Ltd", 30.99, pr!, asOf),
      k.peer("UTI Asset Management Co Ltd", 27.93, pr!, asOf),
      k.peer("ICICI Prudential Asset Management Co Ltd", 45.95, pr!, asOf),
    ],
    risks: [
      { id: "r1", category: "promoter_ofs", title: "100% offer for sale by the promoter group", summary: "Edelweiss Securities & Investments sells ₹1,200 crore of shares; promoter holding falls from 95.03% to 83.88%.", whyItMatters: "The company receives no money. The promoter group remains firmly in control.", severity: "caution", citation: k.cite(cg, "Issue details; Shareholding") },
      { id: "r2", category: "debt_cashflow", title: "Borrowings on the balance sheet", summary: "Borrowings were ₹441.03 crore at 31 March 2026.", whyItMatters: "Asset managers usually carry little debt; it's worth understanding why this one does.", severity: "caution", citation: k.cite(cg, "Financial information (restated)") },
    ],
    bullCase: [
      k.c("Total income grew from ₹584 crore (FY2024) to ₹964 crore (FY2026).", cg, "Financial information (restated)"),
      k.c("Profit after tax rose from ₹175 crore to ₹265 crore over the same period.", cg, "Financial information (restated)"),
      k.c("High profitability relative to income: FY2026 profit was over 27% of total income.", cg, "Financial information (restated)"),
    ],
    bearCase: [
      k.c("No money goes to the company; the promoter group is selling.", cg, "Issue details"),
      k.c("Peers in the RHP are mostly mutual-fund and wealth managers whose businesses differ from alternative-asset management.", pr!, "Peer comparison"),
    ],
    listing: null,
    gmp: gmp(k, 36),
    subscription: subscription(k, "EAAA India Alternatives", "https://www.chittorgarh.com/ipo/eaaa-india-alternatives-ipo/2061/", { qib: 13.8, nii: 4.81, retail: 1.08, total: 5.51 }, "2026-10-28T17:54:49+05:30", "Day 3 (final), 28 Oct 2026, 5:54 pm IST", true),
    sources: k.sources,
    lastReviewed: COMPILED_AT,
  };
}

// ---------------------------------------------------------------------------

function sfc(): Ipo {
  const slug = "sfc-environmental-technologies";
  const k = liveKit(slug);
  const { cg, pr, rhp } = stdSources(
    k,
    "SFC Environmental Technologies",
    "https://www.chittorgarh.com/ipo/sfc-environmental-technologies-ipo/2070/",
    "https://www.chittorgarh.com/ipo-recommendation/sfc-environmental-technologies-ipo/2070/",
    "https://sfcenvironment.com/wp-content/uploads/2026/10/SFC-Environmental-Technologies-Ltd_RHP-1.pdf",
    "SFC Environmental Technologies (company website)",
  );
  const ab = abridged(k, "SFC Environmental Technologies", "https://www.sebi.gov.in/sebi_data/commondocs/oct-2026/SFC%20Environmental%20Technologies%20Ltd.%20%20-%20Abridged%20Prospectus_p.pdf");
  const asOf = "BSE close on 16 Oct 2026";
  return {
    id: "live-sfc-environmental-technologies",
    slug,
    dataMode: "live",
    company: {
      name: "SFC Environmental Technologies Ltd",
      tagline: "Wastewater-treatment and waste-management technology company with 728 installations across 23 states.",
      sector: "Environmental engineering",
      incorporated: "2005",
    },
    exchanges: ["NSE", "BSE"],
    board: "Mainboard",
    issueMethod: "Book built",
    coverage: "partial",
    dates: dates(k, cg, "2026-10-27", "2026-10-29", "2026-10-30", "2026-11-03"),
    priceBand: { low: k.v(313, "INR", cg, "Price band"), high: k.v(330, "INR", cg, "Price band") },
    faceValue: k.v(2, "INR", cg, "Issue details"),
    lotSize: k.v(45, "SHARES", cg, "Lot size"),
    issueSize: {
      total: k.v(667.53, "INR_CRORE", cg, "Issue details"),
      fresh: k.v(150, "INR_CRORE", cg, "Issue details"),
      ofs: k.v(517.53, "INR_CRORE", cg, "Issue details"),
    },
    postIssueShares: k.v(97956724, "SHARES", cg, "Share holding post issue"),
    promoterHolding: { pre: k.v(48.18, "PERCENT", cg, "Shareholding"), post: k.v(41.18, "PERCENT", cg, "Shareholding") },
    proceedsUse: [
      { label: "Prepay debt", amount: k.v(42.23, "INR_CRORE", cg, "Objects of the issue"), explanation: "Reduces borrowings." },
      { label: "Working capital", amount: k.v(74.92, "INR_CRORE", cg, "Objects of the issue"), explanation: "Funds the cash tied up in ongoing projects." },
      { label: "General corporate purposes", amount: k.na("INR_CRORE"), explanation: "Amount not stated in the source we used." },
    ],
    ofsSellers: [],
    lockIns: [anchorLockIn(k, cg, "Sat, 28 Nov 2026", "Wed, 27 Jan 2027")],
    documents: [{ type: "RHP", sourceId: rhp }],
    business: {
      whatItDoes: k.c("SFC builds and supplies technology for wastewater treatment, recycling and reuse, and solid-waste management, using its proprietary C-Tech (advanced SBR) and OREX technologies.", cg, "About the company"),
      products: [
        k.c("Wastewater treatment plants: 728 installations commissioned, treating 17,511 million litres a day (as of 31 July 2026)", cg, "About the company"),
        k.c("Solid-waste management technology (OREX)", cg, "About the company"),
      ],
      customers: k.c("Mainly EPC contractors that bid for sewage-treatment and recycling projects awarded by municipalities and government agencies; in solid waste, Goa Waste Management Corporation and oil marketing companies. The top 5 customers were 47.10% of FY2026 revenue.", ab, "Abridged Prospectus: Industries served and typical customers; Top 5 customers"),
      revenueModel: k.c("Supplies technology, equipment and engineering for wastewater treatment plants (about 68% of FY2026 revenue) and runs solid-waste treatment (about 17%), plus smaller wastewater-recycling work (about 2%) and process-automation sales through a subsidiary (about 13%). Shares calculated from FY2026 segment revenue of ₹542.76 crore, ₹140.16 crore, ₹14.21 crore and ₹106.50 crore.", ab, "Abridged Prospectus: Segment reporting and revenue contribution"),
      growthDrivers: [k.c("Claims over 80% share of the SBR wastewater-treatment market in India.", cg, "Key strengths")],
      challenges: [
        k.c("Heavily dependent on government-funded work: 92.35% of FY2026 wastewater-treatment revenue was directly or indirectly attributable to government entities or tenders.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("A large share of revenue comes from its top 10 customers, most without long-term contracts.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("High working-capital needs: working capital was 65.19% of FY2026 revenue, and operating cash flow has been negative in some past periods.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("Some corporate records and filings are untraceable or have discrepancies, which could draw regulatory penalties.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
      ],
    },
    financials: {
      basis: "consolidated",
      revenueBasis: "total_income",
      note: "Total income includes other income. The source also reports profit of only ₹1.48 crore for the quarter to 30 June 2026.",
      years: [
        k.fy("FY2024", "2024-03-31", cg, { rev: 676.74, pat: 144.17, nw: 534.3, debt: 139.16 }),
        k.fy("FY2025", "2025-03-31", cg, { rev: 726.96, pat: 152.01, nw: 648.68, debt: 83.71 }),
        k.fy("FY2026", "2026-03-31", cg, { rev: 821.27, pat: 160.21, nw: 804.17, debt: 195.64, eps: 16.52 }, { epsSource: pr! }),
      ],
    },
    peers: [k.peer("Thermax Ltd", 52.01, pr!, asOf), k.peer("Praj Industries Ltd", 220.77, pr!, asOf), k.peer("Ion Exchange (India) Ltd", 31.34, pr!, asOf)],
    risks: [
      { id: "r1", category: "dependence", title: "Very weak June 2026 quarter", summary: "Profit of ₹1.48 crore on total income of ₹137.90 crore in the three months to 30 June 2026, against ₹160.21 crore profit for FY2026.", whyItMatters: "Project businesses can be seasonal or lumpy. Check the RHP for the reason before relying on full-year figures.", severity: "material", citation: k.cite(cg, "Financial information (restated): 30 Jun 2026") },
      { id: "r2", category: "promoter_ofs", title: "Most of the issue is an offer for sale", summary: "₹517.53 crore of the ₹667.53 crore issue (78%) goes to selling shareholders.", whyItMatters: "Only ₹150 crore reaches the company.", severity: "caution", citation: k.cite(cg, "Issue details") },
      { id: "r3", category: "debt_cashflow", title: "Borrowings more than doubled in FY2026", summary: "From ₹83.71 crore (FY2025) to ₹195.64 crore (FY2026).", whyItMatters: "Rising debt in a profitable company can signal cash tied up in projects.", severity: "caution", citation: k.cite(cg, "Financial information (restated)") },
    ],
    bullCase: [
      k.c("Profitable in all three years, with profit rising from ₹144 crore to ₹160 crore.", cg, "Financial information (restated)"),
      k.c("Profit was about 20% of total income in FY2026.", cg, "Financial information (restated)"),
      k.c("At the upper band, P/E on FY2026 diluted EPS is below all three peers named in the RHP.", pr!, "Peer comparison"),
    ],
    bearCase: [
      k.c("About 78% of the issue is an offer for sale.", cg, "Issue details"),
      k.c("Profit fell to ₹1.48 crore in the June 2026 quarter.", cg, "Financial information (restated): 30 Jun 2026"),
      k.c("Total income growth was modest: about 7% (FY2025) and 13% (FY2026).", cg, "Financial information (restated)"),
    ],
    listing: null,
    gmp: gmp(k, 32),
    subscription: subscription(k, "SFC Environmental Technologies", "https://www.chittorgarh.com/ipo/sfc-environmental-technologies-ipo/2070/", { qib: 18.81, nii: 12.81, retail: 2.71, total: 9.47 }, "2026-10-29T17:54:23+05:30", "Day 3 (final), 29 Oct 2026, 5:54 pm IST", true),
    sources: k.sources,
    lastReviewed: COMPILED_AT,
  };
}

// ---------------------------------------------------------------------------

function bls(): Ipo {
  const slug = "bls-polymers";
  const k = liveKit(slug);
  const { cg, pr, rhp } = stdSources(
    k,
    "BLS Polymers",
    "https://www.chittorgarh.com/ipo/bls-polymers-ipo/2559/",
    "https://www.chittorgarh.com/ipo-recommendation/bls-polymers-ipo/2559/",
    "https://www.sebi.gov.in/filings/public-issues/oct-2026/bls-polymers-limited-rhp_105327.html",
  );
  const ab = abridged(k, "BLS Polymers", "https://www.sebi.gov.in/sebi_data/commondocs/oct-2026/BLS%20Polymers%20Limited_p.pdf");
  const asOf = "NSE close on 12 Oct 2026";
  return {
    id: "live-bls-polymers",
    slug,
    dataMode: "live",
    company: {
      name: "BLS Polymers Ltd",
      tagline: "Goa-based maker of specialised polymer compounds for wires, cables and pipelines; the entire issue is fresh capital.",
      sector: "Specialty polymers",
    },
    exchanges: ["NSE", "BSE"],
    board: "Mainboard",
    issueMethod: "Book built",
    coverage: "partial",
    dates: dates(k, cg, "2026-10-27", "2026-10-29", "2026-10-30", "2026-11-03"),
    priceBand: { low: k.v(142, "INR", cg, "Price band"), high: k.v(150, "INR", cg, "Price band") },
    faceValue: k.v(10, "INR", cg, "Issue details"),
    lotSize: k.v(100, "SHARES", cg, "Lot size"),
    issueSize: {
      total: k.v(255, "INR_CRORE", cg, "Issue details"),
      fresh: k.v(255, "INR_CRORE", cg, "Issue details (fresh issue only)"),
      ofs: k.v(0, "INR_CRORE", cg, "Issue details (fresh issue only)"),
    },
    postIssueShares: k.v(62031834, "SHARES", cg, "Share holding post issue"),
    promoterHolding: { pre: k.v(98.53, "PERCENT", cg, "Shareholding"), post: k.v(71.53, "PERCENT", cg, "Shareholding") },
    proceedsUse: [
      { label: "Expand manufacturing facility", amount: k.v(77.56, "INR_CRORE", cg, "Objects of the issue"), explanation: "Adds production capacity." },
      { label: "Working capital", amount: k.v(89.5, "INR_CRORE", cg, "Objects of the issue"), explanation: "Funds inventory and customer credit." },
      { label: "General corporate purposes", amount: k.na("INR_CRORE"), explanation: "Amount not stated in the source we used." },
    ],
    ofsSellers: [],
    lockIns: [anchorLockIn(k, cg, "Sat, 28 Nov 2026", "Wed, 27 Jan 2027")],
    documents: [{ type: "RHP", sourceId: rhp }],
    business: {
      whatItDoes: k.c("BLS Polymers manufactures specialised polymer compounds used in wires, cables and underground pipelines.", cg, "About the company"),
      products: [k.c("Polymer compounds for wire and cable insulation and for pipelines, made at a 24,220 sq. metre facility in Goa with 11 machines", cg, "About the company")],
      customers: k.c("Mainly private wire-and-cable manufacturers and pipeline-coating companies in India, with exports to 13 countries. Most revenue is from repeat customers; the top 10 were 66.81% of FY2026 revenue.", ab, "Abridged Prospectus: Industries served and typical customers"),
      revenueModel: k.c("Makes and sells custom-formulated polymer compounds used to insulate and sheath wires and cables and to coat oil, gas and water pipelines, mostly through direct sales. Wire-and-cable compounds were 80.93% of FY2026 revenue.", ab, "Abridged Prospectus: Business overview; Risk factor 1"),
      growthDrivers: [k.c("IPO money funds expansion of the manufacturing facility.", cg, "Objects of the issue")],
      challenges: [
        k.c("Customer concentration: the top 10 customers contributed 66.81% of FY2026 revenue.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("Operating cash flow was negative in each of the last three financial years and in the June 2026 quarter.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("Profitability is exposed to swings in the price of polymer resins, its main raw material.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("Some corporate records are untraceable or incorrect, and there were past Companies Act non-compliances.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
      ],
    },
    financials: {
      basis: "consolidated",
      revenueBasis: "total_income",
      note: "Total income includes other income.",
      years: [
        k.fy("FY2024", "2024-03-31", cg, { rev: 301.5, pat: 7.52, nw: 46.83, debt: 93.77 }),
        k.fy("FY2025", "2025-03-31", cg, { rev: 336.7, pat: 21.14, nw: 67.94, debt: 73.92 }),
        k.fy("FY2026", "2026-03-31", cg, { rev: 354.41, pat: 27.01, nw: 94.93, debt: 51.72, eps: 5.99 }, { epsSource: pr! }),
      ],
    },
    peers: [
      k.peer("Kingfa Science & Technology (India) Ltd", 46.25, pr!, asOf),
      k.peer("Ddev Plastiks Industries Ltd", 12.97, pr!, asOf),
      k.peer("Plastiblends India Ltd", 14.53, pr!, asOf),
    ],
    risks: [
      { id: "r1", category: "debt_cashflow", title: "Thin profit margins until recently", summary: "Profit was ₹7.52 crore on ₹301.50 crore of total income in FY2024 (about 2.5%), improving to about 7.6% in FY2026.", whyItMatters: "Compounders depend on raw-material prices; margins can shrink again if costs rise.", severity: "caution", citation: k.cite(cg, "Financial information (restated)") },
      { id: "r2", category: "dependence", title: "Small company relative to the issue", summary: "Net worth was ₹94.93 crore at FY2026, against a ₹255 crore fresh issue.", whyItMatters: "Deploying a large amount of new money well is a test of execution for a small company.", severity: "caution", citation: k.cite(cg, "Financial information; Issue details") },
    ],
    bullCase: [
      k.c("Profit rose from ₹7.52 crore (FY2024) to ₹27.01 crore (FY2026).", cg, "Financial information (restated)"),
      k.c("Borrowings fell from ₹93.77 crore to ₹51.72 crore over the same period.", cg, "Financial information (restated)"),
      k.c("The entire issue is fresh capital going to the company.", cg, "Issue details"),
    ],
    bearCase: [
      k.c("Total income growth slowed to about 5% in FY2026.", cg, "Financial information (restated)"),
      k.c("Peer P/E ratios in the RHP range widely (about 13x to 46x), making the comparison less informative.", pr!, "Peer comparison"),
    ],
    listing: null,
    gmp: gmp(k, 38),
    subscription: subscription(k, "BLS Polymers", "https://www.chittorgarh.com/ipo/bls-polymers-ipo/2559/", { qib: 200.25, nii: 559.2, retail: 128.36, total: 241.22 }, "2026-10-29T17:54:06+05:30", "Day 3 (final), 29 Oct 2026, 5:54 pm IST", true),
    sources: k.sources,
    lastReviewed: COMPILED_AT,
  };
}

// ---------------------------------------------------------------------------
// Late-November 2026 batch, compiled on 28 Nov 2026 from the same kinds of
// sources (Chittorgarh IPO and review pages, each linking its RHP). GMP is the
// Investorgain snapshot of 28 Nov 2026, 8:02 pm (IST assumed).

function foodlink(): Ipo {
  const slug = "foodlink-fb-holdings";
  const k = liveKit(slug, NOV_UPDATE_AT);
  const { cg, rhp } = stdSources(
    k,
    "Foodlink F&B Holdings (India)",
    "https://www.chittorgarh.com/ipo/foodlink-fb-ipo/2493/",
    null,
    "https://www.bseindia.com/corporates/download/357045/IPO%20Open/RedHerringProspectus_20261123155046.pdf",
    "BSE",
  );
  const ab = abridged(k, "Foodlink F&B Holdings (India)", "https://www.sebi.gov.in/sebi_data/commondocs/nov-2026/Foodlink%20F%26B%20Holdings%20India%20Limited_RHP_p.pdf");
  return {
    id: "live-foodlink-fb-holdings",
    slug,
    dataMode: "live",
    company: {
      name: "Foodlink F&B Holdings (India) Ltd",
      tagline: "Premium caterer and restaurant operator (China Bistro, India Bistro, Glocal, Art of Dum) with banquets and cloud kitchens.",
      sector: "Restaurants & catering",
      incorporated: "2003",
    },
    exchanges: ["NSE", "BSE"],
    board: "Mainboard",
    issueMethod: "Book built",
    coverage: "partial",
    dates: dates(k, cg, "2026-11-26", "2026-11-30", "2026-12-01", "2026-12-03"),
    priceBand: { low: k.v(181, "INR", cg, "Price band"), high: k.v(191, "INR", cg, "Price band") },
    faceValue: k.v(2, "INR", cg, "Issue details"),
    lotSize: k.v(78, "SHARES", cg, "Lot size"),
    issueSize: {
      total: k.v(360.76, "INR_CRORE", cg, "Issue details"),
      fresh: k.v(192, "INR_CRORE", cg, "Issue details"),
      ofs: k.v(168.76, "INR_CRORE", cg, "Issue details"),
    },
    postIssueShares: k.v(62350956, "SHARES", cg, "Share holding post issue"),
    promoterHolding: { pre: k.v(63.4, "PERCENT", cg, "Shareholding"), post: k.v(49.51, "PERCENT", cg, "Shareholding") },
    proceedsUse: [
      { label: "New casual-dining restaurants", amount: k.v(50.81, "INR_CRORE", cg, "Objects of the issue"), explanation: "Invested in subsidiary FGRCS to open four restaurants." },
      { label: "Two new banquets", amount: k.v(41.5, "INR_CRORE", cg, "Objects of the issue"), explanation: "Capital spending on banquet venues." },
      { label: "Two central kitchens", amount: k.v(21.4, "INR_CRORE", cg, "Objects of the issue"), explanation: "Capital spending on centralised kitchens." },
      { label: "Repay debt", amount: k.v(21, "INR_CRORE", cg, "Objects of the issue"), explanation: "Reduces borrowings." },
      { label: "General corporate purposes", amount: k.na("INR_CRORE"), explanation: "Amount not stated in the source we used." },
    ],
    // The three largest of about 70 selling shareholders (₹168.76 crore in total).
    ofsSellers: [
      { name: "Sanjay Manohar Vazirani", type: "Promoter", amount: k.v(43.67, "INR_CRORE", cg, "Selling shareholders") },
      { name: "Arpit Khandelwal", type: "Other", amount: k.v(35, "INR_CRORE", cg, "Selling shareholders") },
      { name: "V'Ocean Investments Ltd", type: "Investor", amount: k.v(32.22, "INR_CRORE", cg, "Selling shareholders") },
    ],
    lockIns: [anchorLockIn(k, cg, "Thu, 31 Dec 2026", "Mon, 1 Mar 2027")],
    documents: [{ type: "RHP", sourceId: rhp }],
    business: {
      whatItDoes: k.c("Foodlink runs premium catering for weddings and corporate events, casual-dining restaurants and cloud kitchens, and banquet venues.", cg, "About the company"),
      products: [
        k.c("Premium catering for weddings and corporate events", cg, "About the company"),
        k.c("Restaurant brands including China Bistro, India Bistro, Glocal and Art of Dum", cg, "About the company"),
        k.c("Banquets and cloud kitchens", cg, "About the company"),
      ],
      customers: k.c("Hosts of weddings, sports, social and corporate events, including film actors, cricketers' families, high net worth individuals, large corporates and some government entities; plus diners at its restaurants and cloud kitchens. The prospectus marks top-5 customer concentration as not applicable.", ab, "Abridged Prospectus: Industries served and typical customers; Top 5 customers"),
      revenueModel: k.c("Three businesses: luxury events catering (52.89% of FY2026 revenue), casual dining restaurants and cloud kitchens in India and the UAE (24.17%), and Jade banquet venues plus integrated F&B services at convention venues (22.51%).", ab, "Abridged Prospectus: Business overview"),
      growthDrivers: [k.c("IPO money funds four new restaurants, two banquets and two central kitchens.", cg, "Objects of the issue")],
      challenges: [
        k.c("Locations for the new centralised kitchen, banquets and restaurants that the IPO money is meant to fund have not been identified, and equipment orders have not been placed.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("It has shut 11 casual dining restaurants and 10 cloud kitchens since 1 April 2023.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("The company and some subsidiaries have made losses in the past, and some subsidiaries generated no revenue.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("Events catering, its largest business, is concentrated at specific locations in India; a fall in event demand would hit revenue.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
      ],
    },
    financials: {
      basis: "consolidated",
      revenueBasis: "total_income",
      note: "Total income includes other income. FY2024 borrowings were not shown in the source. In the six months to 30 Sep 2026 the company reported a loss of ₹16.15 crore on total income of ₹222.18 crore. EPS is the source's pre-IPO EPS; no RHP peer table was available.",
      years: [
        k.fy("FY2024", "2024-03-31", cg, { rev: 380.17, pat: -15.35, nw: 79.59, debt: null }),
        k.fy("FY2025", "2025-03-31", cg, { rev: 455.4, pat: 14.26, nw: 106.22, debt: 35.3 }),
        k.fy("FY2026", "2026-03-31", cg, { rev: 572.26, pat: 29.11, nw: 229.35, debt: 35.88, eps: 5.57 }, { epsSource: cg, epsLocator: "Key performance indicators: pre-IPO EPS" }),
      ],
    },
    peers: [],
    risks: [
      { id: "r1", category: "debt_cashflow", title: "Loss in the latest six months", summary: "A loss of ₹16.15 crore on total income of ₹222.18 crore in the six months to 30 September 2026, after a ₹29.11 crore profit in FY2026.", whyItMatters: "Catering and events can be seasonal, but a half-year loss means full-year profit is not a safe guide. Check the RHP for the reason.", severity: "material", citation: k.cite(cg, "Financial information (restated): 30 Sep 2026") },
      { id: "r2", category: "debt_cashflow", title: "Short and uneven profit record", summary: "A loss of ₹15.35 crore in FY2024, then profits of ₹14.26 crore (FY2025) and ₹29.11 crore (FY2026).", whyItMatters: "Two profitable years is a short track record for judging a price-to-earnings multiple.", severity: "caution", citation: k.cite(cg, "Financial information (restated)") },
      { id: "r3", category: "promoter_ofs", title: "Promoters drop below 50%", summary: "Promoter holding falls from 63.40% to 49.51%, and ₹168.76 crore of the ₹360.76 crore issue (about 47%) is an offer for sale by existing shareholders, including the promoter.", whyItMatters: "Money from the offer for sale goes to the sellers, not the company.", severity: "caution", citation: k.cite(cg, "Issue details; Shareholding") },
    ],
    bullCase: [
      k.c("Total income grew about 20% in FY2025 and about 26% in FY2026.", cg, "Financial information (restated)"),
      k.c("Borrowings were ₹35.88 crore at FY2026, small next to net worth of ₹229.35 crore.", cg, "Financial information (restated)"),
      k.c("More than half the issue (₹192 crore) is fresh capital going to the company.", cg, "Issue details"),
    ],
    bearCase: [
      k.c("Loss-making in FY2024 and again in the six months to 30 Sep 2026.", cg, "Financial information (restated)"),
      k.c("Profit was only about 5% of total income in FY2026.", cg, "Key performance indicators: PAT margin"),
      k.c("The source showed no peer comparison, so the price cannot be checked against listed peers here.", cg, "IPO review"),
    ],
    listing: null,
    gmp: gmp(k, 3.5, GMP_AS_OF_NOV, "28 Nov 2026, 8:02 pm"),
    // Bidding closes 30 Nov: this is the day-2 snapshot, not the final figure.
    subscription: subscription(k, "Foodlink F&B Holdings", "https://www.chittorgarh.com/ipo_subscription/foodlink-fb-ipo/2493/", { qib: 1.0, nii: 0.74, retail: 4.09, total: 1.49 }, "2026-11-27T17:54:00+05:30", "Day 2 of 3, 27 Nov 2026, 5:54 pm IST", false),
    sources: k.sources,
    lastReviewed: NOV_UPDATE_AT,
  };
}

// ---------------------------------------------------------------------------

function matangi(): Ipo {
  const slug = "matangi-rubber";
  const k = liveKit(slug, NOV_UPDATE_AT);
  const { cg, pr, rhp } = stdSources(
    k,
    "Matangi Rubber",
    "https://www.chittorgarh.com/ipo/matangi-rubber-ipo/3136/",
    "https://www.chittorgarh.com/ipo-recommendation/matangi-rubber-ipo/3136/",
    "https://matangirubber.com/wp-content/uploads/2026/11/Matangi_Red-Herring-Prospectus.pdf",
    "Matangi Rubber (company website)",
  );
  const ab = abridged(k, "Matangi Rubber", "https://www.sebi.gov.in/sebi_data/commondocs/nov-2026/Matangi%20Rubber%20Limited-prospectus_p.pdf");
  const asOf = "NSE close on 19 Nov 2026";
  return {
    id: "live-matangi-rubber",
    slug,
    dataMode: "live",
    company: {
      name: "Matangi Rubber Ltd",
      tagline: "Maker of tyres, tubes, flaps and rubber compounds, mainly for two- and three-wheelers, with five plants.",
      sector: "Tyres & rubber products",
      incorporated: "2004",
    },
    exchanges: ["NSE", "BSE"],
    board: "Mainboard",
    issueMethod: "Book built",
    coverage: "partial",
    dates: dates(k, cg, "2026-12-01", "2026-12-03", "2026-12-04", "2026-12-08"),
    priceBand: { low: k.v(163, "INR", cg, "Price band"), high: k.v(172, "INR", cg, "Price band") },
    faceValue: k.v(10, "INR", cg, "Issue details"),
    lotSize: k.v(87, "SHARES", cg, "Lot size"),
    issueSize: {
      total: k.v(125.16, "INR_CRORE", cg, "Issue details"),
      fresh: k.v(99.1, "INR_CRORE", cg, "Issue details"),
      ofs: k.v(26.06, "INR_CRORE", cg, "Issue details"),
    },
    postIssueShares: k.v(28617281, "SHARES", cg, "Share holding post issue"),
    promoterHolding: { pre: k.v(81.11, "PERCENT", cg, "Shareholding"), post: k.v(60.01, "PERCENT", cg, "Shareholding") },
    proceedsUse: [
      { label: "Repay loans", amount: k.v(45, "INR_CRORE", cg, "Objects of the issue"), explanation: "Reduces borrowings." },
      { label: "Rubber recycling plant (Bhind)", amount: k.v(19.06, "INR_CRORE", cg, "Objects of the issue"), explanation: "New green-field facility." },
      { label: "Solid tyres plant (Bhind)", amount: k.v(8.44, "INR_CRORE", cg, "Objects of the issue"), explanation: "New green-field facility." },
      { label: "General corporate purposes", amount: k.na("INR_CRORE"), explanation: "Amount not stated in the source we used." },
    ],
    ofsSellers: [
      { name: "Vandana Rubber & Chemicals Pvt Ltd", type: "Promoter", amount: k.v(23.44, "INR_CRORE", cg, "Selling shareholders") },
      { name: "Anju Khanna", type: "Other", amount: k.v(1.03, "INR_CRORE", cg, "Selling shareholders") },
      { name: "Priyanka Khanna", type: "Other", amount: k.v(1.03, "INR_CRORE", cg, "Selling shareholders") },
      { name: "Pratyush Handa", type: "Other", amount: k.v(0.52, "INR_CRORE", cg, "Selling shareholders") },
      { name: "Radhika Gupta", type: "Promoter", amount: k.v(0.04, "INR_CRORE", cg, "Selling shareholders") },
    ],
    lockIns: [{ description: PRE_ANCHOR_NOTE, citation: null, status: "unavailable" }],
    documents: [{ type: "RHP", sourceId: rhp }],
    business: {
      whatItDoes: k.c("Matangi Rubber manufactures tyres, tyre flaps, tyre tubes and rubber compounds, mainly for two- and three-wheeler tyres, and also does contract manufacturing and job work.", cg, "About the company"),
      products: [
        k.c("Tyres, tubes and flaps for two- and three-wheelers", cg, "About the company"),
        k.c("Rubber compounds, contract manufacturing and job work, from five plants in Dehradun, Bhind and Chennai", cg, "About the company"),
      ],
      customers: k.c("Large tyre makers, above all JK Tyre & Industries, which alone was 88.67% of revenue in the June 2026 quarter. The top 10 customers were 96.04% of FY2026 revenue.", ab, "Abridged Prospectus: Industries served and typical customers; Risk factor 1"),
      revenueModel: k.c("Mostly contract manufacturing: it makes tyre flaps carrying the client's brand (73.43% of FY2026 revenue). Job work, converting a client's own raw material into tyres, flaps and tubes for a conversion fee, was 21.22%. Selling its own-brand tubes and tyres was 2.48%.", ab, "Abridged Prospectus: Business overview: revenue bifurcation"),
      growthDrivers: [k.c("IPO money funds new rubber-recycling and solid-tyre plants at Bhind.", cg, "Objects of the issue")],
      challenges: [
        k.c("Extreme customer concentration: JK Tyre alone was 88.67% of revenue in the June 2026 quarter.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("Exposed to rising and volatile prices of natural and synthetic rubber, with no long-term supplier agreements (top 10 suppliers: 73.69% of FY2026 purchases).", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("A shift from tube-type to tubeless tyres could shrink demand for tyre flaps and tubes, its main products.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("Uttarakhand, Rajasthan and Madhya Pradesh produced 87.14% of revenue in the June 2026 quarter.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
      ],
    },
    financials: {
      basis: "consolidated",
      revenueBasis: "total_income",
      note: "Total income includes other income. The source notes FY2024 figures are standalone. EPS is basic EPS from the RHP peer table; the source's own pre-issue EPS figure (₹9.77) is slightly lower.",
      years: [
        k.fy("FY2024", "2024-03-31", cg, { rev: 91.26, pat: 4.81, nw: 40.2, debt: 61.86 }),
        k.fy("FY2025", "2025-03-31", cg, { rev: 106.3, pat: 20.03, nw: 85.16, debt: 93.68 }),
        k.fy("FY2026", "2026-03-31", cg, { rev: 132.22, pat: 22.33, nw: 127.75, debt: 108.91, eps: 10.36 }, { epsSource: pr!, epsLocator: "Peer comparison (from RHP Basis for Offer Price): basic EPS" }),
      ],
    },
    peers: [k.peer("Ceat Ltd", 20.5, pr!, asOf), k.peer("TVS Srichakra Ltd", 49.54, pr!, asOf), k.peer("Tolins Tyres Ltd", 9.51, pr!, asOf)],
    risks: [
      { id: "r1", category: "debt_cashflow", title: "Borrowings close to net worth", summary: "Borrowings were ₹108.91 crore at FY2026 against net worth of ₹127.75 crore, and have risen every year since FY2024 (₹61.86 crore).", whyItMatters: "₹45 crore of the IPO goes to repaying loans, which helps, but interest still takes a share of profit.", severity: "caution", citation: k.cite(cg, "Financial information (restated)") },
      { id: "r2", category: "concentration", title: "One customer is almost all of revenue", summary: "JK Tyre & Industries alone was 88.67% of revenue in the June 2026 quarter; the top 10 customers were 96.04% in FY2026.", whyItMatters: "If JK Tyre cuts orders, renegotiates prices or switches supplier, most of the business is at stake.", severity: "material", citation: k.cite(ab, "Abridged Prospectus: Top 10 internal risk factors") },
      { id: "r3", category: "dependence", title: "Small company with a recent profit jump", summary: "Profit jumped from ₹4.81 crore (FY2024) to ₹20.03 crore (FY2025), then grew about 11% to ₹22.33 crore in FY2026.", whyItMatters: "A single big jump can reflect one-off factors; the steadier FY2026 growth may be the better guide.", severity: "caution", citation: k.cite(cg, "Financial information (restated)") },
    ],
    bullCase: [
      k.c("Profit was about 17% of total income in FY2026.", cg, "Key performance indicators: PAT margin"),
      k.c("At the upper band, P/E on FY2026 EPS (about 16.6x) is below the median of the three peers named in the RHP.", pr!, "Peer comparison"),
      k.c("About 79% of the issue is fresh capital going to the company.", cg, "Issue details"),
    ],
    bearCase: [
      k.c("Borrowings rose from ₹61.86 crore to ₹108.91 crore between FY2024 and FY2026.", cg, "Financial information (restated)"),
      k.c("Profit growth slowed to about 11% in FY2026.", cg, "Financial information (restated)"),
      k.c("Peer P/E ratios range widely (about 9.5x to 49.5x), and the listed peers are much larger tyre makers.", pr!, "Peer comparison"),
    ],
    listing: null,
    gmp: gmp(k, 30, GMP_AS_OF_NOV, "28 Nov 2026, 8:02 pm"),
    sources: k.sources,
    lastReviewed: NOV_UPDATE_AT,
  };
}

// ---------------------------------------------------------------------------

function monomark(): Ipo {
  const slug = "monomark-engineering";
  const k = liveKit(slug, NOV_UPDATE_AT);
  const { cg, pr, rhp } = stdSources(
    k,
    "Monomark Engineering (India)",
    "https://www.chittorgarh.com/ipo/monomark-engineering-ipo/2972/",
    "https://www.chittorgarh.com/ipo-recommendation/monomark-engineering-ipo/2972/",
    "https://www.sebi.gov.in/filings/public-issues/nov-2026/monomark-engineering-india-limited-rhp_105932.html",
  );
  const ab = abridged(k, "Monomark Engineering (India)", "https://www.sebi.gov.in/sebi_data/commondocs/nov-2026/Monomark%20Engineering%20(India)%20Limited-prospectus_p.pdf");
  const asOf = "NSE close on 30 Oct 2026";
  return {
    id: "live-monomark-engineering",
    slug,
    dataMode: "live",
    company: {
      name: "Monomark Engineering (India) Ltd",
      tagline: "Industrial maintenance, metal fabrication and project-execution contractor for metals, cement and port clients; the entire issue is fresh capital.",
      sector: "Industrial services & engineering",
      incorporated: "2005",
    },
    exchanges: ["NSE", "BSE"],
    board: "Mainboard",
    issueMethod: "Book built",
    coverage: "partial",
    dates: dates(k, cg, "2026-12-02", "2026-12-04", "2026-12-07", "2026-12-09"),
    priceBand: { low: k.v(60, "INR", cg, "Price band"), high: k.v(65, "INR", cg, "Price band") },
    faceValue: k.v(10, "INR", cg, "Issue details"),
    lotSize: k.v(225, "SHARES", cg, "Lot size"),
    issueSize: {
      total: k.v(175.5, "INR_CRORE", cg, "Issue details"),
      fresh: k.v(175.5, "INR_CRORE", cg, "Issue details (fresh issue only)"),
      ofs: k.v(0, "INR_CRORE", cg, "Issue details (fresh issue only)"),
    },
    postIssueShares: k.v(96041200, "SHARES", cg, "Share holding post issue"),
    promoterHolding: { pre: k.v(91.37, "PERCENT", cg, "Shareholding"), post: k.v(65.69, "PERCENT", cg, "Shareholding") },
    proceedsUse: [
      { label: "Working capital", amount: k.v(120, "INR_CRORE", cg, "Objects of the issue"), explanation: "Funds the cash tied up in ongoing contracts." },
      { label: "General corporate purposes", amount: k.na("INR_CRORE"), explanation: "Amount not stated in the source we used." },
    ],
    ofsSellers: [],
    lockIns: [{ description: PRE_ANCHOR_NOTE, citation: null, status: "unavailable" }],
    documents: [{ type: "RHP", sourceId: rhp }],
    business: {
      whatItDoes: k.c("Monomark provides industrial operations and maintenance, metal fabrication and project execution (EPC and erection) for metals, cement, port and engineering clients.", cg, "About the company"),
      products: [
        k.c("Operations and maintenance services at client plants", cg, "About the company"),
        k.c("Metal fabrication at a 4,000 MT plant in Kapasan, Chittorgarh", cg, "About the company"),
        k.c("Industrial project execution (EPC and erection), with a UAE subsidiary", cg, "About the company"),
      ],
      customers: k.c("Large metals, cement, port and engineering companies. Hindustan Zinc alone was 35.35% of FY2026 revenue, and the top 5 customers 79.30%.", ab, "Abridged Prospectus: Top 10 internal risk factors 1"),
      revenueModel: k.c("Earns from contracts with industrial plants. Operations and maintenance (O&M) services were 80.14% of FY2026 revenue; the rest came from metal fabrication and project execution (EPC and erection) contracts. Metal and cement clients were 92.69% of FY2026 revenue.", ab, "Abridged Prospectus: Top 10 internal risk factors 2 and 3"),
      growthDrivers: [k.c("Unexecuted order book of ₹1,761.92 crore across 28 ongoing projects as of 30 Sep 2026, about three times FY2026 total income.", cg, "About the company")],
      challenges: [
        k.c("Customer concentration: Hindustan Zinc was 35.35% of FY2026 revenue and the top 5 customers 79.30% (91.37% in the June 2026 quarter).", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("Working capital is mainly funded by borrowings, which covered 58.09% of the FY2026 working-capital gap.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("Labour-intensive: employee costs were 55.85% of total FY2026 expenses, so wage increases or workforce shortages squeeze margins.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
        k.c("Past delays in paying statutory dues and in filings with the Registrar of Companies could attract penalties.", ab, "Abridged Prospectus: Top 10 internal risk factors"),
      ],
    },
    financials: {
      basis: "consolidated",
      revenueBasis: "total_income",
      note: "Total income includes other income. EPS is diluted EPS from the RHP peer table; the source's own pre-issue EPS figure (₹3.75) is slightly lower.",
      years: [
        k.fy("FY2024", "2024-03-31", cg, { rev: 392.14, pat: 14.83, nw: 60.11, debt: 80.16 }),
        k.fy("FY2025", "2025-03-31", cg, { rev: 477.29, pat: 18.21, nw: 73.26, debt: 84.77 }),
        k.fy("FY2026", "2026-03-31", cg, { rev: 564.74, pat: 25.9, nw: 116.74, debt: 87.34, eps: 3.84 }, { epsSource: pr! }),
      ],
    },
    peers: [
      k.peer("Ani Integrated Services Ltd", 5.99, pr!, asOf),
      k.peer("Thejo Engineering Ltd", 44.24, pr!, asOf),
      k.peer("Power Mech Projects Ltd", 18.79, pr!, asOf),
      k.peer("Thermax Ltd", 48.66, pr!, asOf),
    ],
    risks: [
      { id: "r1", category: "debt_cashflow", title: "Thin profit margins", summary: "Profit was ₹25.90 crore on ₹564.74 crore of total income in FY2026 (about 4.6%).", whyItMatters: "With thin margins, small cost overruns on contracts can wipe out much of the profit.", severity: "caution", citation: k.cite(cg, "Financial information (restated)") },
      { id: "r2", category: "debt_cashflow", title: "Working-capital-heavy business", summary: "₹120 crore of the ₹175.50 crore raised (about 68%) goes to working capital.", whyItMatters: "Contractors often wait a long time to be paid. Money spent on working capital does not build new capacity.", severity: "caution", citation: k.cite(cg, "Objects of the issue") },
      { id: "r3", category: "dependence", title: "Peers are not closely comparable", summary: "The RHP says its listed peers are not strictly comparable, and their P/E ratios range from about 6x to 49x.", whyItMatters: "A wide, loosely matched peer set makes the valuation comparison a weak guide.", severity: "caution", citation: k.cite(pr!, "Peer comparison") },
    ],
    bullCase: [
      k.c("Total income grew about 22% (FY2025) and 18% (FY2026); profit grew about 42% in FY2026.", cg, "Financial information (restated)"),
      k.c("The entire issue is fresh capital going to the company.", cg, "Issue details"),
      k.c("At the upper band, P/E on FY2026 diluted EPS (about 16.9x) is below the median of the peers named in the RHP.", pr!, "Peer comparison"),
    ],
    bearCase: [
      k.c("Profit is under 5% of total income.", cg, "Financial information (restated)"),
      k.c("Borrowings have edged up each year, from ₹80.16 crore (FY2024) to ₹87.34 crore (FY2026).", cg, "Financial information (restated)"),
      k.c("Most of the money raised goes to working capital rather than growth assets.", cg, "Objects of the issue"),
    ],
    listing: null,
    gmp: gmp(k, 20, GMP_AS_OF_NOV, "28 Nov 2026, 8:02 pm"),
    sources: k.sources,
    lastReviewed: NOV_UPDATE_AT,
  };
}

export const LIVE_IPOS: Ipo[] = [jio(), paras(), tonbo(), smt(), zetwerk(), eaaa(), sfc(), bls(), foodlink(), matangi(), monomark()];
