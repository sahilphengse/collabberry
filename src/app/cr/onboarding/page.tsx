import { redirect } from 'next/navigation';
import { saveCreator } from '@/app/actions/onboarding';
import { ActionForm } from '@/components/ui/action-form';
import { PageHead } from '@/components/ui/bits';
import { CheckGroup, Field, TextArea } from '@/components/ui/fields';
import { Upload } from '@/components/ui/upload';
import { getMyCreator, getProfile, requireUser } from '@/lib/auth';
import { AGE_BANDS, CATEGORIES, label, PLATFORMS } from '@/lib/constants';
import { serviceClient } from '@/lib/supabase/server';

export const metadata = { title: 'Your profile' };

export default async function CreatorOnboarding() {
  await requireUser('/cr/onboarding');
  if ((await getProfile())?.role !== 'creator') redirect('/onboarding');
  const c = await getMyCreator();
  const { data: accounts } = c ? await serviceClient().from('creator_accounts').select('platform, handle').eq('creator_id', c.id) : { data: [] };
  const audience = (c?.audience ?? {}) as { age?: Record<string, number>; female_pct?: number };
  return (
    <div className="mx-auto max-w-2xl">
      <PageHead title={c ? 'Your profile' : 'Tell brands about you'}>{c ? 'Brands see this on your page.' : 'Then add your packages. We review every new creator before they appear on the menu.'}</PageHead>
      {c && <div className="card mb-8 p-7"><Upload target="avatar" label="Photo" accept="image/jpeg,image/png,image/webp" hint={c.avatar_path ? 'Choose a file to replace your photo.' : 'Square works best. Up to 5 MB.'} /></div>}
      <ActionForm action={saveCreator} submit={c ? 'Save' : 'Continue to packages'} className="space-y-7">
        <Field label="Name" name="display_name" required maxLength={80} defaultValue={c?.display_name} />
        <Field label="CollabBerry handle" name="handle" required maxLength={31} defaultValue={c?.handle} autoCapitalize="none" hint="Your page will be collabberry.com/c/yourhandle." />
        <TextArea label="About you (optional)" name="bio" maxLength={600} defaultValue={c?.bio ?? ''} />
        <Field label="City (optional)" name="city" maxLength={80} defaultValue={c?.city ?? ''} />
        <CheckGroup legend="Categories (up to four)" name="categories" options={CATEGORIES.map((x) => [x, label(x)] as const)} selected={c?.categories} />
        <fieldset>
          <legend className="display mb-4 text-3xl">Social accounts</legend>
          <p className="mb-5 text-sm text-muted">Add at least one.</p>
          <div className="grid gap-5 sm:grid-cols-2">
            {PLATFORMS.map((p) => <Field key={p} label={label(p)} name={`social_${p}`} placeholder="@handle" maxLength={60} autoCapitalize="none" defaultValue={accounts?.find((a) => a.platform === p)?.handle ?? ''} />)}
          </div>
        </fieldset>
        <fieldset>
          <legend className="display mb-4 text-3xl">Audience</legend>
          <p className="mb-5 text-sm text-muted">Copy these from your main account’s insights. We check them. If you change them later, we check them again.</p>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Followers, all accounts" name="followers" type="number" min={0} required inputMode="numeric" defaultValue={c?.followers} />
            <Field label="Average views per post" name="avg_views" type="number" min={0} required inputMode="numeric" defaultValue={c?.avg_views ?? undefined} />
            {AGE_BANDS.map((a) => <Field key={a} label={`Age ${a} (%)`} name={`age_${a}`} type="number" min={0} max={100} step="any" defaultValue={audience.age?.[a] ?? 0} />)}
            <Field label="Women (%)" name="female_pct" type="number" min={0} max={100} step="any" defaultValue={audience.female_pct ?? 0} />
          </div>
        </fieldset>
      </ActionForm>
    </div>
  );
}
