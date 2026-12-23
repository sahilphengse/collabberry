import type { Metadata } from 'next';
import { Legal } from '@/components/legal';

export const metadata: Metadata = { title: 'Terms' };

// First draft written with the product. Have a US lawyer review it before switching to live mode (see DEPLOY.md).
const SECTIONS = [
  ['What CollabBerry does', ['CollabBerry is a marketplace where brands buy fixed-price content packages from creators. The agreement for the content is between the brand and the creator. We provide the platform, hold payments and settle disputes about bookings.', 'You must be at least 18 and in the United States to use CollabBerry.']],
  ['Booking and paying', ['Brands pay the package price plus a 15% platform fee when they check out. Stripe processes the payment. We hold it until it is released to the creator or refunded.', 'The creator receives the full package price 72 hours after the content goes live, or earlier if the brand approves it, unless a dispute is open. The creator must finish Stripe’s payout setup before money can be sent.']],
  ['Cancelling and refunds', ['A brand can cancel for a full refund, platform fee included, until the creator has delivered a draft. After that, either side can open a dispute until the payment has been released.', 'We review what was agreed and what was delivered, then either release the payment or refund the brand.']],
  ['Content', ['The creator owns the content unless the package says otherwise. The brand may use it as the package’s usage rights describe.', 'Creators must clearly disclose paid posts as the FTC Endorsement Guides require. Brands must give accurate information about their products.']],
  ['Results', ['Sales figures and ROAS are based on tracked links, discount codes and order reports from brands. They can miss some orders. Past results do not promise future sales.']],
  ['Fair use', ['Do not take payments for CollabBerry bookings elsewhere, fake sales or engagement, or upload content you have no right to use. We may suspend accounts that do.']],
  ['Taxes', ['Creators are independent and responsible for their own taxes. We may need a W-9 before we can pay you.']],
  ['Contact', ['Questions about these terms: hello@collabberry.com.']],
] as const;

export default function Terms() {
  return <Legal title="Terms" updated="December 23, 2026" sections={SECTIONS} />;
}
