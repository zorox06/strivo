'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Avatar from './Avatar';
import { removePhoto, uploadPhoto } from '@/app/actions/profile';

const SIZE = 512;
const VIEW = 264;

interface Draft { url: string; width: number; height: number }

/** Choose a photo, move and zoom it into the circle, then save a small square copy. */
export default function PhotoPicker({ player }: { player: { name: string; avatar_url: string | null } }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [zoom, setZoom] = useState(1);
  const [at, setAt] = useState({ x: 0, y: 0 });
  const [error, setError] = useState('');
  const [busy, start] = useTransition();

  const scale = draft ? (VIEW / Math.min(draft.width, draft.height)) * zoom : 1;
  const hold = (next: { x: number; y: number }, withScale = scale) => {
    if (!draft) return next;
    const room = (side: number) => Math.max(0, (side * withScale - VIEW) / 2);
    const limit = (v: number, r: number) => Math.min(r, Math.max(-r, v));
    return { x: limit(next.x, room(draft.width)), y: limit(next.y, room(draft.height)) };
  };

  const close = () => {
    if (draft) URL.revokeObjectURL(draft.url);
    setDraft(null);
    if (input.current) input.current.value = '';
  };

  const choose = (file: File | undefined) => {
    setError('');
    if (!file) return;
    const url = URL.createObjectURL(file);
    const probe = new Image();
    probe.onload = () => { setZoom(1); setAt({ x: 0, y: 0 }); setDraft({ url, width: probe.naturalWidth, height: probe.naturalHeight }); };
    probe.onerror = () => { URL.revokeObjectURL(url); setError('That file isn’t a photo this browser can open. Try a JPG or PNG.'); };
    probe.src = url;
  };

  const save = async () => {
    if (!draft || !image.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    const context = canvas.getContext('2d')!;
    const side = VIEW / scale;
    context.drawImage(image.current, draft.width / 2 - at.x / scale - side / 2, draft.height / 2 - at.y / scale - side / 2, side, side, 0, 0, SIZE, SIZE);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.88));
    if (!blob) { setError('That photo couldn’t be prepared. Try another.'); return; }
    const data = new FormData();
    data.set('photo', new File([blob], 'photo.jpg', { type: 'image/jpeg' }));
    start(async () => {
      const result = await uploadPhoto(data);
      if (!result.ok) { setError(result.error); return; }
      close();
      router.refresh();
    });
  };

  const nudge = (event: React.KeyboardEvent) => {
    const step = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[event.key];
    if (!step) return;
    event.preventDefault();
    setAt((p) => hold({ x: p.x + step[0], y: p.y + step[1] }));
  };

  return (
    <div>
      <input ref={input} type="file" accept="image/*" aria-label="Choose a profile photo" className="sr-only" onChange={(e) => choose(e.target.files?.[0])} />
      {draft ? (
        <div className="panel w-fit max-w-full p-6">
          <div
            role="application" aria-label="Move your photo with the arrow keys or by dragging" tabIndex={0} onKeyDown={nudge}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX - at.x, y: e.clientY - at.y }; }}
            onPointerMove={(e) => { if (drag.current) setAt(hold({ x: e.clientX - drag.current.x, y: e.clientY - drag.current.y })); }}
            onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
            style={{ width: VIEW, height: VIEW }} className="relative mx-auto cursor-grab touch-none overflow-hidden rounded-full bg-well active:cursor-grabbing"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- a local preview, not a hosted image */}
            <img ref={image} src={draft.url} alt="Your photo" draggable={false} className="absolute left-1/2 top-1/2 max-w-none select-none" style={{ width: draft.width * scale, height: draft.height * scale, transform: `translate(calc(-50% + ${at.x}px), calc(-50% + ${at.y}px))` }} />
          </div>
          <label className="field mt-5">Zoom
            <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => { const z = Number(e.target.value); setZoom(z); setAt((p) => hold(p, (scale / zoom) * z)); }} className="!min-h-11 !border-0 !p-0 accent-court" />
          </label>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={save} disabled={busy} className="btn btn-main btn-small flex-1">{busy ? 'Saving…' : 'Use this photo'}</button>
            <button type="button" onClick={close} disabled={busy} className="btn btn-quiet btn-small">Cancel</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-5">
          <Avatar player={player} size={96} className={player.avatar_url ? '' : '!bg-night text-feather'} />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => input.current?.click()} disabled={busy} className="btn btn-main btn-small">{player.avatar_url ? 'Change photo' : 'Add a photo'}</button>
            {player.avatar_url && (
              <button type="button" disabled={busy} className="btn btn-quiet btn-small" onClick={() => start(async () => { const r = await removePhoto(); if (!r.ok) setError(r.error); else router.refresh(); })}>Remove</button>
            )}
          </div>
        </div>
      )}
      {error && <p role="alert" className="problem mt-3">{error}</p>}
    </div>
  );
}
