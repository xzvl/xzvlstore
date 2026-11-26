"use client";

import type { ReactNode } from "react";
import { Button, IconButton } from "@/components/admin/ui";

// Editable, reorderable list of items (nav links, social links…). Each row gets
// move up/down + remove buttons; `renderItem` draws the item's own fields.
export default function ListEditor<T>({
  items,
  onChange,
  newItem,
  renderItem,
  itemLabel,
  minItems = 0,
}: {
  items: T[];
  onChange: (items: T[]) => void;
  newItem: () => T;
  renderItem: (item: T, update: (patch: Partial<T>) => void) => ReactNode;
  itemLabel: string;
  minItems?: number;
}) {
  const add = () => onChange([...items, newItem()]);
  const remove = (i: number) => onChange(items.filter((_, idx) => idx !== i));
  const update = (i: number, patch: Partial<T>) =>
    onChange(items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <div key={i} className="rounded-lg border border-line/30 bg-canvas p-3 sm:p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-[13px] font-semibold text-fg">
              {itemLabel} {i + 1}
            </h3>
            <div className="flex items-center gap-1">
              <IconButton icon="arrow_upward" label={`Move ${itemLabel} ${i + 1} up`} variant="outline" onClick={() => move(i, -1)} disabled={i === 0} />
              <IconButton
                icon="arrow_downward"
                label={`Move ${itemLabel} ${i + 1} down`}
                variant="outline"
                onClick={() => move(i, 1)}
                disabled={i === items.length - 1}
              />
              {items.length > minItems && (
                <IconButton icon="delete" label={`Remove ${itemLabel} ${i + 1}`} variant="outline" className="hover:!text-danger" onClick={() => remove(i)} />
              )}
            </div>
          </div>
          {renderItem(item, (patch) => update(i, patch))}
        </div>
      ))}
      <Button variant="outline" icon="add" block onClick={add} className="border-dashed">
        Add {itemLabel}
      </Button>
    </div>
  );
}
