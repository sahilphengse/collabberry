import type { Database } from './database.types';

type Enums = Database['public']['Enums'];
export type Stage = Enums['booking_stage'];
export type Platform = Enums['social_platform'];
export type Channel = Enums['sales_channel'];

export const CATEGORIES = ['beauty', 'fashion', 'food', 'fitness', 'home', 'tech', 'parenting', 'pets', 'travel', 'wellness'] as const;
export const PLATFORMS = ['tiktok', 'instagram', 'youtube', 'snapchat', 'x', 'threads', 'podcast'] as const satisfies Platform[];
export const CHANNELS = ['amazon', 'shopify', 'tiktok_shop', 'walmart', 'target', 'brand_site'] as const satisfies Channel[];
export const AGE_BANDS = ['18-24', '25-34', '35-44', '45+'] as const;
export const BOARD_STAGES = ['booked', 'script', 'draft', 'approved', 'live', 'results'] as const satisfies Stage[];

const LABELS: Record<string, string> = {
  tiktok: 'TikTok', instagram: 'Instagram', youtube: 'YouTube', snapchat: 'Snapchat', x: 'X', threads: 'Threads', podcast: 'Podcast',
  amazon: 'Amazon', shopify: 'Shopify', tiktok_shop: 'TikTok Shop', walmart: 'Walmart', target: 'Target', brand_site: 'Brand site',
};
export const label = (key: string) => LABELS[key] ?? (key.charAt(0).toUpperCase() + key.slice(1)).replaceAll('_', ' ');

export const formatDate = (iso: string | Date) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
export const formatDateTime = (iso: string | Date) =>
  `${new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'UTC' })} UTC`;
export const compact = (n: number) => new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
