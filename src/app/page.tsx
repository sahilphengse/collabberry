import { Marketing } from '@/components/marketing';
import { Teaser } from '@/components/teaser/teaser';
import { isTeaser } from '@/lib/launch';

export default function Home() {
  return isTeaser ? <Teaser /> : <Marketing />;
}
