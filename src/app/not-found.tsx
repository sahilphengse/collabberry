import Link from 'next/link';
import { Logo } from '@/components/logo';

export default function NotFound() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-8 px-6 text-center">
      <Logo />
      <h1 className="display text-5xl sm:text-7xl">Nothing here.</h1>
      <Link href="/" className="btn-ghost">Go to the home page</Link>
    </main>
  );
}
