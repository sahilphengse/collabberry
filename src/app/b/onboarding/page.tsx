import { redirect } from 'next/navigation';
import { saveBrand } from '@/app/actions/onboarding';
import { ActionForm } from '@/components/ui/action-form';
import { PageHead } from '@/components/ui/bits';
import { CheckGroup, Field, Select, TextArea } from '@/components/ui/fields';
import { getMyBrand, getProfile, requireUser } from '@/lib/auth';
import { AGE_BANDS, CATEGORIES, label } from '@/lib/constants';

export const metadata = { title: 'Your brand' };

export default async function BrandOnboarding() {
  await requireUser('/b/onboarding');
  if ((await getProfile())?.role !== 'brand') redirect('/onboarding');
  const brand = await getMyBrand();
  const target = (brand?.target_audience ?? {}) as { ages?: string[]; gender?: string; note?: string };
  return (
    <div className="mx-auto max-w-2xl">
      <PageHead title={brand ? 'Your brand' : 'About your brand'}>Creators see your company name and website when you book them.</PageHead>
      <ActionForm action={saveBrand} submit={brand ? 'Save' : 'Continue to the menu'} className="space-y-7">
        <Field label="Company name" name="name" required maxLength={120} defaultValue={brand?.name} autoComplete="organization" />
        <Field label="Website" name="website" type="url" required placeholder="https://" defaultValue={brand?.website ?? ''} />
        <CheckGroup legend="Categories (up to four)" name="categories" options={CATEGORIES.map((c) => [c, label(c)] as const)} selected={brand?.categories} />
        <CheckGroup legend="Who do you want to reach? (ages)" name="ages" options={AGE_BANDS.map((a) => [a, a] as const)} selected={target.ages} />
        <Select label="Audience" name="gender" defaultValue={target.gender ?? 'any'} options={[['any', 'Everyone'], ['women', 'Mostly women'], ['men', 'Mostly men']]} />
        <TextArea label="Anything else about them? (optional)" name="audience_note" maxLength={500} defaultValue={target.note ?? ''} />
      </ActionForm>
    </div>
  );
}
