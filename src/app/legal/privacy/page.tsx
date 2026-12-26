import type { Metadata } from 'next';
import { Legal } from '@/components/legal';

export const metadata: Metadata = { title: 'Privacy' };

// First draft written with the product. Have a US lawyer review it before switching to live mode (see DEPLOY.md).
const SECTIONS = [
  ['What we collect', ['Account details: your email, and what you enter about your company or creator profile.', 'Booking details: briefs, scripts, drafts, reviews and messages in disputes.', 'Waitlist: your email and whether you are a brand or a creator.']],
  ['When someone clicks a tracked link', ['We record the time, the type of device, the approximate location and which link was used. We turn the IP address and browser into a scrambled code that changes every day, so we can count visitors. We do not store the IP address.']],
  ['Orders', ['Brands send us order numbers, amounts and dates so we can work out which creator drove a sale. We do not store shoppers’ names, emails or addresses.']],
  ['Payments', ['Stripe handles card numbers, bank details and identity checks. We only keep Stripe’s reference numbers.']],
  ['Who we share it with', ['Brands and creators on the same booking see what they need to work together. Creator profiles, results and reviews are public.', 'Our suppliers process data for us: Supabase (database and files), Stripe (payments), Resend (email) and Netlify (hosting). We do not sell personal information.']],
  ['Cookies', ['We use cookies that keep you signed in. If you open an invite link, one more cookie remembers who invited you for up to 30 days.', 'We tell creators how many people joined through their link, not who.']],
  ['Your choices', ['Email hello@collabberry.com to see, correct or delete your data. We keep payment records for as long as the law requires.']],
] as const;

export default function Privacy() {
  return <Legal title="Privacy" updated="December 26, 2026" sections={SECTIONS} />;
}
