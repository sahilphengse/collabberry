import Link from 'next/link';

export const PER_PAGE = 50;
export const pageOf = (v: string | undefined) => Math.max(1, Math.min(10_000, Math.trunc(Number(v)) || 1));
export const rangeOf = (page: number) => [(page - 1) * PER_PAGE, page * PER_PAGE - 1] as const;

export function Pager({ page, total, base }: { page: number; total: number; base: string }) {
  if (total <= PER_PAGE) return null;
  const to = (p: number) => `${base}${base.includes('?') ? '&' : '?'}page=${p}`;
  return (
    <nav aria-label="Pages" className="mt-6 flex items-center justify-between">
      {page > 1 ? <Link href={to(page - 1)} className="btn-ghost">Previous</Link> : <span />}
      <span className="text-sm text-muted">{(page - 1) * PER_PAGE + 1} to {Math.min(page * PER_PAGE, total)} of {total}</span>
      {page * PER_PAGE < total ? <Link href={to(page + 1)} className="btn-ghost">Next</Link> : <span />}
    </nav>
  );
}
