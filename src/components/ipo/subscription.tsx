import Link from "next/link";
import type { IpoStatus, Subscription } from "@/lib/types";
import { SourceRef } from "@/components/ui/source-ref";
import { Term } from "@/components/ui/term";

/** "9.47×". Multiples above 100 drop decimals they don't need. */
export function formatTimes(v: number | null | undefined): string | null {
  if (v == null || !Number.isFinite(v)) return null;
  return `${v.toLocaleString("en-IN", { maximumFractionDigits: v >= 100 ? 1 : 2, minimumFractionDigits: v >= 100 ? 0 : 2 })}×`;
}

function asOfText(s: Subscription) {
  const when = new Date(s.asOf).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
  return `${s.final ? "Final" : "Live, bidding still open"} · ${when} IST`;
}

/** Subscription only exists once bidding has started. */
export function subscriptionRelevant(status: IpoStatus, sub: Subscription | null | undefined) {
  return sub != null || status === "open" || status === "closed";
}

/** Compact row for IPO cards, styled like the GMP row: neutral, sourced, timestamped. */
export function SubscriptionRow({ sub, publisher }: { sub: Subscription | null; publisher: string | null }) {
  const total = formatTimes(sub?.total.value);
  return (
    <div className="relative z-10 mt-2 rounded-lg border border-line bg-sunken px-3 py-2 text-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="text-ink-2">
          <Term id="subscription">Subscribed</Term>
        </span>
        {sub && total ? <span className="font-semibold num">{total}</span> : <span className="text-xs text-ink-3 italic">Not available</span>}
      </div>
      {sub && total && (
        <p className="mt-0.5 text-[11px] text-ink-3">
          {publisher ?? "Source on IPO page"} · {asOfText(sub)} · measures demand, not quality
        </p>
      )}
    </div>
  );
}

/** Header stat tile on the IPO page. */
export function SubscriptionTile({ slug, sub }: { slug: string; sub: Subscription | null }) {
  const total = formatTimes(sub?.total.value);
  return (
    <div>
      <dt className="text-xs text-ink-3">
        <Term id="subscription">Subscribed</Term>
      </dt>
      <dd className="mt-1 font-semibold num">{total ?? <span className="text-sm font-normal text-ink-3 italic">Data unavailable</span>}</dd>
      {sub && total && (
        <dd className="mt-1 text-[11px] text-ink-3">
          {asOfText(sub)} <SourceRef slug={slug} citation={sub.total.citation} className="ml-0.5 align-middle" />
        </dd>
      )}
    </div>
  );
}

/** Category-wise breakdown with a plain-English reading of each number. */
export function SubscriptionBreakdown({ slug, sub }: { slug: string; sub: Subscription | null }) {
  if (!sub) {
    return (
      <p className="text-sm text-ink-3 italic">
        Category-wise subscription figures for this IPO are not available from a source we could check.
      </p>
    );
  }
  const rows = [
    { label: "QIB", term: "Qualified institutional buyers (ex-anchor)", v: sub.qib },
    { label: "NII", term: "Non-institutional investors (bids above ₹2 lakh)", v: sub.nii },
    { label: "Retail", term: "Retail individual investors (bids up to ₹2 lakh)", v: sub.retail },
    ...(sub.employee ? [{ label: "Employee", term: "Employee quota", v: sub.employee }] : []),
  ];
  const retail = sub.retail.value;
  return (
    <div>
      <p className="text-xs text-ink-3">{asOfText(sub)}</p>
      <table className="mt-3 w-full text-sm">
        <thead className="sr-only">
          <tr>
            <th>Investor category</th>
            <th>Times subscribed</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={r.label}>
              <td className="py-2 pr-3">
                <span className="font-medium">{r.label}</span>
                <span className="block text-xs text-ink-3">{r.term}</span>
              </td>
              <td className="py-2 text-right font-semibold num">{formatTimes(r.v.value) ?? <span className="text-sm font-normal text-ink-3 italic">Not shown</span>}</td>
            </tr>
          ))}
          <tr>
            <td className="pt-3 pr-3 font-semibold">Total</td>
            <td className="pt-3 text-right text-lg font-semibold num">{formatTimes(sub.total.value)}</td>
          </tr>
        </tbody>
      </table>
      <p className="mt-3 text-sm text-ink-2">
        {sub.final ? "Bids" : "So far, bids"} were for {formatTimes(sub.total.value)} the shares on offer.
        {retail != null && retail > 1 && " Retail was oversubscribed, so not every retail applicant will get shares; retail allotment is by lottery."}
        {retail != null && retail <= 1 && " Retail bids did not exceed the retail quota at this point."}
      </p>
      <SourceRef slug={slug} citation={sub.total.citation} className="mt-3" />
      <p className="mt-3 text-xs text-ink-3">
        Subscription shows demand at a moment in time. It says nothing about whether the business is sound or the price is fair,
        and it is not used in any assessment on this site.{" "}
        <Link href="/learn/oversubscription-is-not-quality" className="underline">Why</Link>
      </p>
    </div>
  );
}
