import Link from 'next/link';
import { Notice } from './ui/bits';

export function CreatorStatus({ creator, hasPackages = true }: { creator: { approval_status: string; payouts_enabled: boolean }; hasPackages?: boolean }) {
  const link = 'underline underline-offset-4';
  if (creator.approval_status === 'rejected') return <Notice>Your profile was not approved. <Link className={link} href="/cr/onboarding">Update it</Link> to be reviewed again, or email hello@collabberry.com.</Notice>;
  if (!hasPackages) return <Notice>Add a package so brands have something to book.</Notice>;
  if (creator.approval_status === 'pending') return <Notice>We are reviewing your profile and will email you. {!creator.payouts_enabled && <>In the meantime, <Link className={link} href="/cr/earnings">set up payouts</Link>.</>}</Notice>;
  if (!creator.payouts_enabled) return <Notice><Link className={link} href="/cr/earnings">Set up payouts</Link> so we can pay you when a post goes live.</Notice>;
  return null;
}
