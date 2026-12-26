/** The teaser can run before Supabase exists: signups then go to Netlify Forms, and sign-in and admin stay closed. Read at build time. */
export const hasDatabase = !!process.env.NEXT_PUBLIC_SUPABASE_URL;

export const isLive = process.env.NEXT_PUBLIC_LAUNCH_MODE === 'live';
/** Creators sign up, build a profile and set prices. Brands join the waitlist. Nothing can be booked or paid. */
export const isCreatorsFirst = process.env.NEXT_PUBLIC_LAUNCH_MODE === 'creators' && hasDatabase;
/** Anything else is treated as teaser, so a missing variable never exposes the app. */
export const isTeaser = !isLive && !isCreatorsFirst;
