/** Anything other than an explicit "live" is treated as teaser, so a missing variable never exposes the app. */
export const isTeaser = process.env.NEXT_PUBLIC_LAUNCH_MODE !== 'live';

/** The teaser can run before Supabase exists: signups then go to Netlify Forms, and sign-in and admin stay closed. Read at build time. */
export const hasDatabase = !!process.env.NEXT_PUBLIC_SUPABASE_URL;
