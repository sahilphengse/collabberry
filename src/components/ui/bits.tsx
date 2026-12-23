import Link from 'next/link';
import type { ReactNode } from 'react';
import { label, type Stage } from '@/lib/constants';

export function PageHead({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
      <div>
        <h1 className="display text-5xl sm:text-6xl">{title}</h1>
        {children && <p className="mt-4 max-w-xl text-muted">{children}</p>}
      </div>
      {action}
    </div>
  );
}

export function Empty({ title, children, href, cta }: { title: string; children: ReactNode; href?: string; cta?: string }) {
  return (
    <div className="card px-6 py-16 text-center">
      <h2 className="display text-3xl">{title}</h2>
      <p className="mx-auto mt-3 max-w-md text-muted">{children}</p>
      {href && <Link href={href} className="btn-primary mt-7">{cta}</Link>}
    </div>
  );
}

const DOT: Partial<Record<Stage, string>> = { live: 'bg-berry-bright', results: 'bg-leaf', refunded: 'bg-muted', cancelled: 'bg-muted' };
export function StageTag({ stage }: { stage: Stage }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-sm">
      <span aria-hidden className={`size-2 rounded-full ${DOT[stage] ?? 'bg-cream'}`} />{label(stage)}
    </span>
  );
}

export function Stat({ name, value, note }: { name: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="card p-6">
      <p className="text-sm text-muted">{name}</p>
      <p className="num mt-2 text-3xl">{value}</p>
      {note && <p className="mt-2 text-sm text-muted">{note}</p>}
    </div>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return <div className="card mb-8 border-berry/60 px-6 py-5 text-[15px] leading-relaxed">{children}</div>;
}
