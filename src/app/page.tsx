import { CreatorsHome } from '@/components/creators-home';
import { Marketing } from '@/components/marketing';
import { Teaser } from '@/components/teaser/teaser';
import { isCreatorsFirst, isTeaser } from '@/lib/launch';

export default function Home() {
  return isTeaser ? <Teaser /> : isCreatorsFirst ? <CreatorsHome /> : <Marketing />;
}
