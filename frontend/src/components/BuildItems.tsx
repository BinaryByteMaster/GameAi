'use client';

import type { Build, BuildItem, BuildSlot, BuildTemplate } from '@/lib/api';
import { useGames } from '@/lib/queries';

export function formatQty(q: number | null, kind?: BuildSlot['quantity']) {
  if (q == null || !kind) return '';
  const n = Number.isInteger(q) ? q.toLocaleString() : q.toLocaleString(undefined, { maximumFractionDigits: 2 });
  return kind === 'per_min' ? `${n}/min` : `×${n}`;
}

// The game's build template, from the (cached) games list.
export function useTemplate(slug: string): BuildTemplate | null {
  const games = useGames();
  return games.data?.data.find((g) => g.slug === slug)?.build_template ?? null;
}

// Groups a build's items by the slots of its game's template, in template order.
export function groupItems(items: BuildItem[], t: BuildTemplate | null) {
  const groups: { slot: BuildSlot; items: BuildItem[] }[] = [];
  const known = new Set<string>();
  for (const slot of t?.slots || []) {
    known.add(slot.key);
    const its = items.filter((i) => i.slot === slot.key);
    if (its.length) groups.push({ slot, items: its });
  }
  const rest = items.filter((i) => !known.has(i.slot));
  if (rest.length) groups.push({ slot: { key: '', label: 'Items', max: rest.length, ordered: true, sections: null, categories: null }, items: rest });
  return groups;
}

// A build's items, grouped by slot. "compact" is the one-line style used on cards.
export default function BuildItems({ b, compact = false }: { b: Build; compact?: boolean }) {
  const t = useTemplate(b.game.slug);
  if (b.items.length === 0) return <small className="muted">No items yet</small>;
  const groups = groupItems(b.items, t);
  return (
    <div className={compact ? 'bitems compact' : 'bitems'}>
      {groups.map(({ slot, items }) => (
        <div key={slot.key || 'rest'} className="bitems-group">
          {(groups.length > 1 || !compact) && <small className="bitems-label">{slot.label}</small>}
          <div className="items-row">
            {items.map((it, i) => (
              <span key={it.position}>
                {slot.ordered && <b>{i + 1}</b>}
                {it.name}
                {it.quantity != null && <em className="qty"> {formatQty(it.quantity, slot.quantity)}</em>}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
