/** Anything other than an explicit "live" is treated as teaser, so a missing variable never exposes the app. */
export const isTeaser = process.env.NEXT_PUBLIC_LAUNCH_MODE !== 'live';
