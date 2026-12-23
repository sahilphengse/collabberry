'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export function AutoRefresh({ every = 2000, times = 30 }: { every?: number; times?: number }) {
  const router = useRouter();
  useEffect(() => {
    let left = times;
    const timer = setInterval(() => (left-- > 0 ? router.refresh() : clearInterval(timer)), every);
    return () => clearInterval(timer);
  }, [router, every, times]);
  return null;
}
