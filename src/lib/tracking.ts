const BOTS = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|headless|curl|wget|python|monitor/i;
export const isBot = (ua: string) => !ua || BOTS.test(ua);

export const deviceOf = (ua: string) => (/ipad|tablet/i.test(ua) ? 'tablet' : /mobi|iphone|android/i.test(ua) ? 'mobile' : 'desktop');

/** Adds the booking code to the store URL without disturbing what is already there. */
export function destinationUrl(url: string, code: string): string {
  const u = new URL(url);
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('Not a web address');
  u.searchParams.set('cb', code);
  if (!u.searchParams.has('utm_source')) {
    u.searchParams.set('utm_source', 'collabberry');
    u.searchParams.set('utm_medium', 'creator');
    u.searchParams.set('utm_campaign', code);
  }
  return u.toString();
}
