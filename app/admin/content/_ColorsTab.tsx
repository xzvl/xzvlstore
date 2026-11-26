"use client";

import {
  DEFAULT_COLORS,
  PALETTE_KEYS,
  THEME_MODES,
  isHexColor,
  type ColorsContent,
  type Palette,
  type PaletteKey,
  type ThemeMode,
} from "@/lib/site-content";
import { useSectionEditor } from "@/components/admin/useSectionEditor";
import { Button, Card, CardHeader, FormField, FormGrid, inputClass, cx } from "@/components/admin/ui";
import SaveBar from "@/components/admin/SaveBar";

const FIELDS: Record<PaletteKey, { label: string; hint: string }> = {
  primary: { label: "Primary", hint: "Buttons, links, highlights, badges" },
  accent: { label: "Accent", hint: "Secondary text, labels, captions" },
  text: { label: "Text", hint: "Main body text and headings" },
  background: { label: "Background", hint: "Page background" },
  surface: { label: "Surface", hint: "Cards, panels, inputs" },
  surfaceDeep: { label: "Surface (deep)", hint: "Contrasting page sections" },
  border: { label: "Border", hint: "Lines, dividers, outlines" },
  header: { label: "Header", hint: "Top bar background" },
  headerText: { label: "Header text", hint: "Logo text, menu links and icons" },
};

const MODE_META: Record<ThemeMode, { title: string; icon: string }> = {
  dark: { title: "Dark mode", icon: "dark_mode" },
  light: { title: "Light mode", icon: "light_mode" },
};

// Mini storefront mock-up so a palette can be judged before saving. Uses the
// raw values with fallbacks, since half-typed hex values are invalid CSS.
function Preview({ palette, fallback }: { palette: Palette; fallback: Palette }) {
  const c = (k: PaletteKey) => (isHexColor(palette[k]) ? palette[k] : fallback[k]);
  return (
    <div aria-hidden className="border overflow-hidden" style={{ backgroundColor: c("background"), borderColor: c("border") }}>
      <div
        className="flex items-center justify-between px-3 h-9 border-b"
        style={{ backgroundColor: c("header"), borderColor: c("border"), color: c("headerText") }}
      >
        <span className="font-semibold text-[12px] font-medium">
          xzvl<span style={{ color: c("primary") }}>.</span>store
        </span>
        <span className="flex gap-2 opacity-60">
          {["light_mode", "person", "search", "shopping_cart"].map((i) => (
            <span key={i} className="material-symbols-outlined text-[14px]">{i}</span>
          ))}
        </span>
      </div>
      <div className="p-3 space-y-2">
        <p className="tabular-nums text-[10px] uppercase tracking-wider font-medium" style={{ color: c("primary") }}>
          // New Arrivals
        </p>
        <div className="grid grid-cols-2 gap-2">
          {[0, 1].map((i) => (
            <div key={i} className="border p-2 space-y-1" style={{ backgroundColor: c("surface"), borderColor: c("border") }}>
              <p className="font-bold text-[11px]" style={{ color: c("text") }}>
                Product {i + 1}
              </p>
              <p className="tabular-nums text-[10px]" style={{ color: c("accent") }}>Takara Tomy</p>
              <span className="inline-block tabular-nums text-[10px] px-1.5 py-0.5 text-white uppercase tracking-wider font-medium" style={{ backgroundColor: c("primary") }}>
                Add to cart
              </span>
            </div>
          ))}
        </div>
        <div className="p-2 tabular-nums text-[10px]" style={{ backgroundColor: c("surfaceDeep"), color: c("accent") }}>
          Deep section
        </div>
      </div>
    </div>
  );
}

/** Native color picker (44px touch target) + hex text input, with validation message. */
export function ColorField({
  label,
  hint,
  value,
  fallback,
  pickerLabel,
  onChange,
}: {
  label: string;
  hint: string;
  value: string;
  fallback: string;
  pickerLabel: string;
  onChange: (v: string) => void;
}) {
  const valid = isHexColor(value);
  return (
    <FormField label={label} helper={hint} error={valid ? undefined : "Use a hex color like #1a2b3c."}>
      {(a) => (
        <div className="flex gap-2">
          <input
            type="color"
            value={valid ? value : fallback}
            onChange={(e) => onChange(e.target.value)}
            className="ui-focus h-11 w-11 flex-shrink-0 cursor-pointer rounded-md border border-line/60 bg-fg/[0.04] p-1 sm:h-9 sm:w-9"
            aria-label={pickerLabel}
          />
          <input
            {...a}
            value={value}
            onChange={(e) => onChange(e.target.value.trim())}
            placeholder={fallback}
            maxLength={7}
            spellCheck={false}
            className={cx(inputClass, "font-mono")}
          />
        </div>
      )}
    </FormField>
  );
}


export default function ColorsTab({
  initial,
  onSaved,
}: {
  initial: ColorsContent;
  onSaved: (v: ColorsContent) => void;
}) {
  const { value, set, saving, message, error, save } = useSectionEditor("colors", initial, onSaved);

  const setColor = (mode: ThemeMode, key: PaletteKey, v: string) => set(mode, { ...value[mode], [key]: v });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Default mode"
          description="What visitors see first. They can switch with the sun/moon icon in the header, and their choice is remembered on that device."
        />
        <div role="radiogroup" aria-label="Default mode" className="flex flex-wrap gap-2">
          {THEME_MODES.map((mode) => {
            const on = value.defaultMode === mode;
            return (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => set("defaultMode", mode)}
                className={cx(
                  "ui-focus flex h-11 items-center gap-2 rounded-md border px-4 text-[14px] font-medium transition-colors",
                  on ? "border-primary bg-primary/10 text-primary" : "border-line/60 text-accent/80 hover:text-fg"
                )}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden>{on ? "radio_button_checked" : "radio_button_unchecked"}</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden>{MODE_META[mode].icon}</span>
                {MODE_META[mode].title}
              </button>
            );
          })}
        </div>
      </Card>

      {THEME_MODES.map((mode) => (
        <Card key={mode}>
          <CardHeader
            title={MODE_META[mode].title}
            description="Hex colors for the storefront in this mode. The preview updates as you edit."
            actions={
              <Button variant="ghost" size="sm" icon="restart_alt" onClick={() => set(mode, DEFAULT_COLORS[mode])}>
                Reset to defaults
              </Button>
            }
          />

          <div className="grid items-start gap-6 xl:grid-cols-[1fr_260px]">
            <FormGrid>
              {PALETTE_KEYS.map((key) => (
                <ColorField
                  key={key}
                  label={FIELDS[key].label}
                  hint={FIELDS[key].hint}
                  value={value[mode][key]}
                  fallback={DEFAULT_COLORS[mode][key]}
                  pickerLabel={`${MODE_META[mode].title} ${FIELDS[key].label} picker`}
                  onChange={(v) => setColor(mode, key, v)}
                />
              ))}
            </FormGrid>
            <div className="xl:sticky xl:top-4">
              <p className="ui-label mb-1.5">Preview</p>
              <Preview palette={value[mode]} fallback={DEFAULT_COLORS[mode]} />
            </div>
          </div>
        </Card>
      ))}

      <SaveBar saving={saving} message={message} error={error} onSave={save} label="Save colors" />
    </div>
  );
}
