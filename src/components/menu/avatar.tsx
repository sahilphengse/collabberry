import Image from 'next/image';
import { avatarUrl } from '@/lib/menu';

export function Avatar({ name, path, size = 56 }: { name: string; path: string | null; size?: number }) {
  const src = avatarUrl(path);
  if (src) return <Image src={src} alt="" width={size} height={size} unoptimized className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  return (
    <span aria-hidden className="grid shrink-0 place-items-center rounded-full bg-plum font-serif text-cream" style={{ width: size, height: size, fontSize: size * 0.5 }}>
      {name.replace(/^Sample /, '').charAt(0)}
    </span>
  );
}
