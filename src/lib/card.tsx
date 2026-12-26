import 'server-only';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { creatorTitle, formatNumber } from './founding';

const font = (file: string) => readFile(join(process.cwd(), 'src/assets/fonts', file));
const fonts = async () => [
  { name: 'Serif', data: await font('instrument-serif-latin-400-normal.woff'), style: 'normal' as const, weight: 400 as const },
  { name: 'Serif', data: await font('instrument-serif-latin-400-italic.woff'), style: 'italic' as const, weight: 400 as const },
  { name: 'Sans', data: await font('inter-latin-400-normal.woff'), style: 'normal' as const, weight: 400 as const },
  { name: 'Mark', data: await font('space-grotesk-latin-700-normal.woff'), style: 'normal' as const, weight: 700 as const },
];

const Berry = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="18 14 76 78">
    <path d="M56 34 C50 21 40 18 32 21 C40 25 48 29 56 34 Z" fill="#2E9E5B" fillOpacity=".85" />
    <path d="M56 34 C62 21 72 18 80 21 C72 25 64 29 56 34 Z" fill="#2E9E5B" />
    <circle cx="45" cy="66" r="23" fill="#E0245E" />
    <circle cx="67" cy="66" r="23" fill="#FF5A87" fillOpacity=".72" />
  </svg>
);
const Wordmark = ({ size }: { size: number }) => (
  <div style={{ display: 'flex', fontFamily: 'Mark', fontSize: size, letterSpacing: '-.04em' }}>collab<span style={{ color: '#FF5A87' }}>berry</span></div>
);
const base = { width: '100%', height: '100%', display: 'flex', background: '#0E0D0C', color: '#F4EFE8', fontFamily: 'Sans', position: 'relative' } as const;
const glow = (size: number, left: number, top: number) => ({
  position: 'absolute', left, top, width: size, height: size, background: 'radial-gradient(circle closest-side, rgba(224,36,94,.42), rgba(122,30,72,.18) 55%, rgba(14,13,12,0) 100%)',
} as const);
const short = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

/** 1080 x 1920, for Stories. The empty space at the bottom is for a link sticker. */
export async function storyCard({ number, name, link }: { number: number; name: string; link: string }) {
  const digits = number.toLocaleString('en-US');
  return new ImageResponse(
    <div style={{ ...base, flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
      <div style={glow(1500, -210, -40)} />
      <div style={{ display: 'flex', marginTop: 230 }}><Wordmark size={52} /></div>
      <div style={{ display: 'flex', marginTop: 70 }}><Berry size={360} /></div>
      <div style={{ display: 'flex', marginTop: 60, fontFamily: 'Serif', fontStyle: 'italic', fontSize: 104, letterSpacing: '-.02em', color: '#FF5A87' }}>{creatorTitle(number)}</div>
      <div style={{ display: 'flex', alignItems: 'flex-start', marginTop: 6, fontFamily: 'Mark', letterSpacing: '-.06em', lineHeight: 1, fontSize: digits.length > 5 ? 200 : 280 }}>{digits}</div>
      <div style={{ display: 'flex', marginTop: 44, fontFamily: 'Serif', fontSize: name.length > 22 ? 62 : 84, letterSpacing: '-.02em' }}>{short(name, 36)}</div>
      <div style={{ display: 'flex', marginTop: 26, fontSize: 38, color: '#CFC8BF' }}>Pay me for what I sell, not who follows me.</div>
      <div style={{ display: 'flex', marginTop: 56, padding: '22px 44px', borderRadius: 999, border: '2px solid rgba(255,90,135,.55)', fontSize: 36 }}>{link}</div>
    </div>,
    { width: 1080, height: 1920, fonts: await fonts(), headers: { 'cache-control': 'private, no-store' } },
  );
}

/** 1200 x 630, shown when an invite link is pasted into a message. */
export async function linkPreview({ number, name }: { number: number | null; name: string | null }) {
  return new ImageResponse(
    <div style={{ ...base, alignItems: 'center', justifyContent: 'space-between', padding: '0 80px' }}>
      <div style={glow(1100, 420, -235)} />
      <div style={{ display: 'flex', flexDirection: 'column', width: 660 }}>
        <Wordmark size={34} />
        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 44, fontFamily: 'Serif', fontSize: 104, lineHeight: 0.95, letterSpacing: '-.03em' }}>
          <span>Get booked for</span><span style={{ fontStyle: 'italic', color: '#FF5A87' }}>what you sell.</span>
        </div>
        <div style={{ display: 'flex', marginTop: 40, fontSize: 30, color: '#CFC8BF' }}>{number && name ? `Invited by ${short(name, 24)}, ${formatNumber(number)}` : 'You are invited. Free for creators.'}</div>
      </div>
      <Berry size={330} />
    </div>,
    { width: 1200, height: 630, fonts: await fonts() },
  );
}
