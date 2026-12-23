import type { Config } from '@netlify/functions';

/** Every hour: release payments 72 hours after a post went live. All rules live in the app and the database. */
export default async () => {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return; // teaser without a database: nothing to release
  const response = await fetch(`${process.env.URL}/api/jobs/release`, {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`Release job failed: ${response.status} ${body.slice(0, 200)}`);
  console.log('Release job:', body);
};

export const config: Config = { schedule: '@hourly' };
