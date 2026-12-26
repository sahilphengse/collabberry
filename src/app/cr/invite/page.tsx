import { CreatorStatus } from '@/components/creator-status';
import { ShareCard } from '@/components/share-card';
import { PageHead, Stat } from '@/components/ui/bits';
import { requireCreator } from '@/lib/auth';
import { env } from '@/lib/env';
import { creatorTitle, formatNumber } from '@/lib/founding';
import { serviceClient } from '@/lib/supabase/server';

export const metadata = { title: 'Invite' };

export default async function Invite() {
  const { creator } = await requireCreator('/cr/invite');
  if (creator.approval_status === 'rejected') return <><PageHead title="Invite" /><CreatorStatus creator={creator} /></>;
  const { data, error } = await serviceClient().from('creators').select('approval_status').eq('invited_by', creator.id);
  if (error) throw error;
  return (
    <>
      <PageHead title={`${creatorTitle(creator.number)} ${formatNumber(creator.number)}`}>Share your card. Creators who join through your link are counted here.</PageHead>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,22rem)_1fr]">
        {/* A plain image, so it can be saved with a long press inside Instagram. The version refreshes it when the name changes. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/cr/card.png?v=${encodeURIComponent(creator.updated_at)}`} width={1080} height={1920} alt={`Your card: ${creatorTitle(creator.number)} ${formatNumber(creator.number)}, ${creator.display_name}`} className="h-auto w-full rounded-card border border-line" />
        <div className="space-y-8">
          <ShareCard link={`${env.siteUrl}/join/${creator.number}`} file={`collabberry-${creator.number}.png`} />
          <div className="grid gap-5 sm:grid-cols-2">
            <Stat name="Joined through you" value={String(data.length)} note="Creators who made a profile" />
            <Stat name="Approved" value={String(data.filter((c) => c.approval_status === 'approved').length)} note="Creators we have reviewed" />
          </div>
        </div>
      </div>
    </>
  );
}
