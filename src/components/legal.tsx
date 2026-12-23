import { Shell } from './shell';

export function Legal({ title, updated, sections }: { title: string; updated: string; sections: readonly (readonly [string, readonly string[]])[] }) {
  return (
    <Shell>
      <article className="mx-auto max-w-2xl">
        <h1 className="display text-6xl">{title}</h1>
        <p className="mt-4 text-muted">Last updated {updated}</p>
        {sections.map(([heading, paragraphs]) => (
          <section key={heading} className="mt-12">
            <h2 className="display text-3xl">{heading}</h2>
            {paragraphs.map((p) => <p key={p} className="mt-4 leading-relaxed">{p}</p>)}
          </section>
        ))}
      </article>
    </Shell>
  );
}
