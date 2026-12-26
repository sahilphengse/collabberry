export const FOUNDING_SPOTS = 1000;
export const INVITE_COOKIE = 'cb_invite';
export const INVITE_PATH = /^\/join\/([1-9]\d{0,7})$/;

export const formatNumber = (n: number) => `No. ${n.toLocaleString('en-US')}`;
export const creatorTitle = (n: number) => (n <= FOUNDING_SPOTS ? 'Founding Creator' : 'Creator');
export const parseNumber = (v: string | undefined) => (v && /^[1-9]\d{0,7}$/.test(v) ? Number(v) : null);
