import Link from 'next/link';
import { savePackage, setPackageActive } from '@/app/actions/catalogue';
import { CreatorStatus } from '@/components/creator-status';
import { ActionForm } from '@/components/ui/action-form';
import { PageHead } from '@/components/ui/bits';
import { Field, Select, TextArea } from '@/components/ui/fields';
import { requireCreator } from '@/lib/auth';
import { label, PLATFORMS } from '@/lib/constants';
import { usd } from '@/lib/money';
import { serviceClient } from '@/lib/supabase/server';

export const metadata = { title: 'Packages' };

type Package = { id: string; name: string; platform: string | null; deliverables: string | null; usage_rights: string | null; price: number; delivery_days: number };

function PackageForm({ p }: { p?: Package }) {
  return (
    <ActionForm action={savePackage} submit={p ? 'Save' : 'Add package'} resetOnSuccess={!p} hidden={p ? { id: p.id } : undefined} className="grid gap-5 sm:grid-cols-2 [&>button]:justify-self-start">
      <Field label="Name" name="name" required maxLength={80} placeholder="1 TikTok video" defaultValue={p?.name} />
      <Select label="Platform" name="platform" defaultValue={p?.platform ?? 'tiktok'} options={PLATFORMS.map((x) => [x, label(x)] as const)} />
      <Field label="Price (USD)" name="price" type="number" min={5} max={100000} step="0.01" required inputMode="decimal" defaultValue={p?.price} hint="You receive all of it." />
      <Field label="Delivery (days)" name="delivery_days" type="number" min={1} max={90} required inputMode="numeric" defaultValue={p?.delivery_days ?? 7} />
      <div className="sm:col-span-2"><TextArea label="What you deliver" name="deliverables" required maxLength={1000} defaultValue={p?.deliverables ?? ''} /></div>
      <div className="sm:col-span-2"><Field label="Usage rights (optional)" name="usage_rights" maxLength={200} placeholder="Paid ads for 30 days" defaultValue={p?.usage_rights ?? ''} /></div>
    </ActionForm>
  );
}

export default async function Packages() {
  const { creator } = await requireCreator('/cr/packages');
  const { data, error } = await serviceClient().from('creator_packages').select('*').eq('creator_id', creator.id).order('active', { ascending: false }).order('sort_order').order('created_at');
  if (error) throw error;
  return (
    <>
      <PageHead title="Packages" action={creator.approval_status === 'approved' && <Link href={`/c/${creator.handle}`} className="btn-ghost">See your page</Link>}>Changes apply to new bookings. Paid bookings keep the terms they were bought with.</PageHead>
      <CreatorStatus creator={creator} hasPackages={data.some((p) => p.active)} />
      <ul className="mb-10 space-y-5">
        {data.map((p) => (
          <li key={p.id} className="card p-7">
            <div className="flex flex-wrap items-baseline justify-between gap-4"><h2 className={`display text-3xl ${p.active ? '' : 'text-muted'}`}>{p.name}{!p.active && ' (hidden)'}</h2><span className="num text-xl">{usd(p.price)}</span></div>
            <div className="mt-3 flex flex-wrap items-start gap-x-6">
              <details className="grow"><summary className="inline-flex min-h-11 items-center text-[15px]">Edit</summary><div className="mt-4"><PackageForm p={p} /></div></details>
              <ActionForm action={setPackageActive} submit={p.active ? 'Hide' : 'Show again'} variant="btn-quiet" hidden={{ id: p.id, active: String(!p.active) }} className="" />
            </div>
          </li>
        ))}
      </ul>
      <section className="card p-7"><h2 className="display mb-6 text-3xl">Add a package</h2><PackageForm /></section>
    </>
  );
}
