'use client';

import { useId, useState } from 'react';
import { createUpload, saveAvatar } from '@/app/actions/bookings';

/** Sends the file straight to private storage, then puts its path in the surrounding form (or saves it as the profile photo). */
export function Upload({ target, label, accept, hint, name }: { target: { bookingId: string } | 'avatar'; label: string; accept: string; hint: string; name?: string }) {
  const id = useId();
  const [path, setPath] = useState('');
  const [status, setStatus] = useState('');
  const [progress, setProgress] = useState<number | null>(null);

  async function send(file: File | undefined) {
    setPath('');
    setStatus('');
    if (!file) return;
    setProgress(0);
    try {
      const grant = await createUpload(target, file.type, file.size);
      if (!grant.ok) return setStatus(grant.message);
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('PUT', grant.url);
        xhr.setRequestHeader('content-type', file.type);
        xhr.upload.onprogress = (e) => e.lengthComputable && setProgress(Math.round((e.loaded / e.total) * 100));
        xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`Upload failed with ${xhr.status}`)));
        xhr.onerror = () => reject(new Error('Network error'));
        xhr.send(file);
      });
      if (target === 'avatar') setStatus((await saveAvatar(grant.path))?.message ?? '');
      else {
        setPath(grant.path);
        setStatus(`${file.name} is ready to send.`);
      }
    } catch {
      setStatus('The upload failed. Check your connection and choose the file again.');
    } finally {
      setProgress(null);
    }
  }

  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <input id={id} type="file" accept={accept} className="input file:mr-4 file:rounded-full file:border-0 file:bg-cream file:px-4 file:py-1.5 file:text-sm file:text-ink" onChange={(e) => send(e.target.files?.[0])} />
      {name && <input type="hidden" name={name} value={path} />}
      <p className="hint" aria-live="polite">{progress !== null ? `Uploading, ${progress}%` : status || hint}</p>
    </div>
  );
}
