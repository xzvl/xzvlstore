"use client";

import { Switch } from "@/components/admin/ui";

/**
 * Per-item "Taxable" switch for an order line. `value` is the item's own
 * override, or null to follow the product's setting (`productDefault`).
 * Turning it to whatever the product already is clears the override.
 */
export default function TaxableToggle({
  value,
  productDefault,
  onChange,
  className = "",
  compact = false,
}: {
  value: boolean | null;
  productDefault: boolean;
  onChange: (next: boolean | null) => void;
  className?: string;
  /** Hide the helper line so the switch fits on one row. */
  compact?: boolean;
}) {
  const on = value ?? productDefault;
  return (
    <Switch
      className={className}
      checked={on}
      label="Taxable"
      description={compact ? undefined : value === null ? "Follows the product setting" : "Overridden for this item"}
      onChange={(next) => onChange(next === productDefault ? null : next)}
    />
  );
}
