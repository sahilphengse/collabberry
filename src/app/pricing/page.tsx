import type { Metadata } from 'next';
import Link from 'next/link';
import { Shell } from '@/components/shell';
import { PageHead } from '@/components/ui/bits';
import { cartTotals, formatUsd } from '@/lib/money';

export const metadata: Metadata = { title: 'Pricing', description: 'Creators are free. Brands pay 15% per booking.' };

const QUESTIONS = [
  ['When am I charged?', 'When you check out. We hold the payment until the content is live.'],
  ['When does the creator get the money?', '72 hours after the post goes live, or as soon as you approve it. If you open a dispute in that time, the payment stays on hold until it is settled.'],
  ['Can I cancel?', 'Yes, until the creator delivers a draft. You get everything back, including our fee.'],
  ['Do creators pay anything?', 'No. The package price is what they receive.'],
] as const;

export default function Pricing() {
  const t = cartTotals([50000]);
  return (
    <Shell>
      <PageHead title="Pricing">No subscription. You pay per booking.</PageHead>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card p-9"><h2 className="display text-4xl">Brands</h2><p className="num mt-6 text-6xl">15%</p><p className="mt-4 text-muted">added to the package price of each booking.</p></section>
        <section className="card p-9"><h2 className="display text-4xl">Creators</h2><p className="num mt-6 text-6xl">$0</p><p className="mt-4 text-muted">always. You keep the full package price.</p></section>
      </div>
      <section className="mt-16 max-w-xl">
        <h2 className="display text-4xl">An example</h2>
        <dl className="mt-6 space-y-3 border-t border-line pt-6">
          {[['Creator’s package', t.subtotal], ['Platform fee (15%)', t.fee], ['The brand pays', t.total], ['The creator receives', t.subtotal]].map(([k, v]) => (
            <div key={k as string} className="flex justify-between"><dt>{k}</dt><dd className="num">{formatUsd(v as number)}</dd></div>
          ))}
        </dl>
      </section>
      <section className="mt-16 max-w-2xl">
        <h2 className="display mb-6 text-4xl">Questions</h2>
        {QUESTIONS.map(([q, a]) => (
          <details key={q} className="border-t border-line py-2"><summary className="flex min-h-11 items-center text-lg">{q}</summary><p className="pb-4 leading-relaxed text-muted">{a}</p></details>
        ))}
      </section>
      <Link href="/creators" className="btn-primary mt-12">Browse creators</Link>
    </Shell>
  );
}
