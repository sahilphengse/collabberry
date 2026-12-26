'use client';

import { useState } from 'react';

export function ShareCard({ link, file }: { link: string; file: string }) {
  const [note, setNote] = useState('');

  async function share() {
    setNote('Getting your card ready…');
    try {
      const response = await fetch('/cr/card.png');
      if (!response.ok) throw new Error(String(response.status));
      const image = new File([await response.blob()], file, { type: 'image/png' });
      if (navigator.canShare?.({ files: [image] })) {
        await navigator.share({ files: [image] });
        return setNote('');
      }
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(image), download: file });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
      setNote('Saved. If you cannot find it, press and hold the card to save it.');
    } catch (e) {
      setNote(e instanceof DOMException && e.name === 'AbortError' ? '' : 'Press and hold the card to save it.');
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setNote('Link copied. Add it to your story with a link sticker.');
    } catch {
      setNote('Press and hold the link to copy it.');
    }
  }

  return (
    <div className="card p-7">
      <h2 className="display text-3xl">Share it</h2>
      <ol className="mt-4 list-decimal space-y-2 pl-5 text-muted">
        <li>Save the card and post it to your story.</li>
        <li>Add a link sticker with your invite link.</li>
      </ol>
      <p className="mt-5 select-all break-all">{link}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" className="btn-primary" onClick={share}>Share card</button>
        <button type="button" className="btn-ghost" onClick={copy}>Copy link</button>
      </div>
      <p aria-live="polite" className="mt-3 text-sm empty:hidden">{note}</p>
    </div>
  );
}
