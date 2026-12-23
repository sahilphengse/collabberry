export const RELEASE_AFTER_HOURS = 72;

type ReleaseState = {
  stage: string;
  live_at: string | null;
  released_at: string | null;
  refund_started_at: string | null;
  release_approved_at: string | null;
};

export const autoReleaseAt = (liveAt: string) => new Date(new Date(liveAt).getTime() + RELEASE_AFTER_HOURS * 3_600_000);

/** Mirrors private.is_releasable in SQL, which has the final say. Used to explain the hold to people. */
export function isReleaseDue(b: ReleaseState, hasOpenDispute: boolean, now = new Date()): boolean {
  if (b.stage !== 'live' || !b.live_at || b.released_at || b.refund_started_at || hasOpenDispute) return false;
  return b.release_approved_at !== null || now >= autoReleaseAt(b.live_at);
}

/** Brands can cancel for a full refund until a draft has been delivered. */
export const isSelfRefundable = (b: { stage: string; refund_started_at: string | null }) =>
  (b.stage === 'booked' || b.stage === 'script') && !b.refund_started_at;
