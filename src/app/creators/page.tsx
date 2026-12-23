import type { Metadata } from 'next';
import Link from 'next/link';
import { z } from 'zod';
import { MenuList } from '@/components/menu/menu-list';
import { Shell } from '@/components/shell';
import { Empty, PageHead } from '@/components/ui/bits';
import { Field, Select } from '@/components/ui/fields';
import { CATEGORIES, label, PLATFORMS } from '@/lib/constants';
import { PAGE_SIZE, searchMenu } from '@/lib/menu';

export const metadata: Metadata = { title: 'Creators', description: 'Fixed-price creator packages, ranked by the sales they drove.' };

const filters = z.object({
  q: z.string().trim().max(80).optional().catch(undefined),
  category: z.enum(CATEGORIES).optional().catch(undefined),
  platform: z.enum(PLATFORMS).optional().catch(undefined),
  max: z.preprocess((v) => v || undefined, z.coerce.number().positive().max(1e6).optional()).catch(undefined),
  sort: z.enum(['roas', 'price', 'rating']).catch('roas'),
  page: z.coerce.number().int().min(1).max(1000).catch(1),
});

export default async function Creators({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const f = filters.parse(await searchParams);
  const { creators, total } = await searchMenu(f);
  const href = (change: Partial<Record<keyof typeof f, string | number | undefined>>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...f, page: undefined, ...change })) if (v && !(k === 'sort' && v === 'roas')) q.set(k, String(v));
    return `/creators${q.size ? `?${q}` : ''}`;
  };
  return (
    <Shell>
      <PageHead title="The Menu">Every price is fixed. The number on the right is ROAS: tracked sales for each dollar a brand spent, fee included.</PageHead>
      <nav aria-label="Categories" className="-mx-5 mb-6 flex gap-2 overflow-x-auto px-5 py-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {[undefined, ...CATEGORIES].map((c) => (
          <Link key={c ?? 'all'} href={href({ category: c })} aria-current={f.category === c ? 'true' : undefined} className={`chip ${f.category === c ? 'chip-on' : ''}`}>{c ? label(c) : 'All'}</Link>
        ))}
      </nav>
      <form action="/creators" className="mb-10 grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]">
        {f.category && <input type="hidden" name="category" value={f.category} />}
        <Field label="Search" name="q" type="search" placeholder="Name, city or topic" defaultValue={f.q} />
        <Select label="Platform" name="platform" defaultValue={f.platform ?? ''} options={[['', 'Any platform'], ...PLATFORMS.map((p) => [p, label(p)] as const)]} />
        <Field label="Max price (USD)" name="max" type="number" min={1} inputMode="numeric" placeholder="No limit" defaultValue={f.max} />
        <Select label="Sort by" name="sort" defaultValue={f.sort} options={[['roas', 'Highest ROAS'], ['price', 'Lowest price'], ['rating', 'Best rated']]} />
        <button className="btn-primary">Show</button>
      </form>
      {creators.length ? (
        <>
          <p className="mb-4 text-sm text-muted" role="status">{total} {total === 1 ? 'creator' : 'creators'}</p>
          <MenuList creators={creators} />
          {total > PAGE_SIZE && (
            <nav aria-label="Pages" className="mt-8 flex justify-between">
              {f.page > 1 ? <Link className="btn-ghost" href={href({ page: f.page - 1 })}>Previous</Link> : <span />}
              {f.page * PAGE_SIZE < total && <Link className="btn-ghost" href={href({ page: f.page + 1 })}>Next</Link>}
            </nav>
          )}
        </>
      ) : f.q || f.category || f.platform || f.max || f.page > 1 ? (
        <Empty title="No match." href="/creators" cta="Clear filters">Try a wider price or another category.</Empty>
      ) : (
        <Empty title="The first creators are being approved.">Check back soon.</Empty>
      )}
    </Shell>
  );
}
