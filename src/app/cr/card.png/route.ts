import { requireCreator } from '@/lib/auth';
import { storyCard } from '@/lib/card';
import { env } from '@/lib/env';

/** Only the creator can open their own card, so a name never appears on it in public before we have approved it. */
export async function GET() {
  const { creator } = await requireCreator('/cr/invite');
  if (creator.approval_status === 'rejected') return new Response('Not found', { status: 404 });
  return storyCard({ number: creator.number, name: creator.display_name, link: `${new URL(env.siteUrl).host}/join/${creator.number}` });
}
