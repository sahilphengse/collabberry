import { linkPreview } from '@/lib/card';
import { parseNumber } from '@/lib/founding';
import { loadInviter } from '@/lib/invites';

export const alt = 'CollabBerry. Get booked for what you sell.';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function Preview({ params }: { params: Promise<{ number: string }> }) {
  const inviter = await loadInviter(parseNumber((await params).number));
  return linkPreview({ number: inviter?.number ?? null, name: inviter?.name ?? null });
}
