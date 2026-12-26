import { LogoMark } from '@/components/logo';
import s from './teaser.module.css';
import { TeaserForm } from './teaser-form';

export function Teaser() {
  return (
    <div className={s.root}>
      <div className={s.glow} aria-hidden="true" />
      <div className={s.grain} aria-hidden="true" />
      <main className={s.stage}>
        <div className={s.top}>
          <span className={s.mark}>
            <LogoMark size={28} />
            <span>collab<b>berry</b></span>
          </span>
        </div>
        <div className={s.mid}>
          <p className={s.eyebrow}>By invitation only</p>
          <h1>Something is<br /><em>ripening.</em></h1>
          <p className={s.lead}>For brands who want sales, not reach. For creators who deliver them. The rest, soon.</p>
          <p className={s.founding}><span>Founding Creators</span> The first 1,000 get priority placement and stay free forever.</p>
          <TeaserForm />
        </div>
        <div className={s.bot}>
          <a href="https://instagram.com/collabberry">@collabberry</a>
          <a href="mailto:hello@collabberry.com">hello@collabberry.com</a>
          <span>United States · 2027</span>
        </div>
      </main>
    </div>
  );
}
