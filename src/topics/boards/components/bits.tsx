import { useState } from 'react';
import { Button } from '@/core/ui/primitives';
import type { Board, Card } from '../logic/board';
import type { Me, Put } from '../logic/live';

export const BOX = 'min-w-0 rounded-xl border border-line bg-surface px-3 text-base outline-none placeholder:text-muted/60 focus:border-accent/60';
export type Of<K extends Card['kind']> = { card: Extract<Card, { kind: K }>; board: Board; put: Put; me: Me };
export function AddLine({ label, onAdd, most = 200 }: { label: string; onAdd: (t: string) => void; most?: number }) {
  const [v, setV] = useState('');
  return <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (v.trim()) onAdd(v.trim()); setV(''); }}><input aria-label={label} placeholder={label} maxLength={most} value={v} onChange={(e) => setV(e.target.value)} className={`${BOX} h-11 flex-1`} /><Button type="submit" className="h-11!" disabled={!v.trim()}>Add</Button></form>;
}
