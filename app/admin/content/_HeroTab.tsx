"use client";

import { useState } from "react";
import {
  THEME_MODES,
  isHexColor,
  type HeroContent,
  type HeroSlide,
  type HeroSlideColors,
  type ThemeMode,
} from "@/lib/site-content";
import { useSectionEditor } from "@/components/admin/useSectionEditor";
import { Card, CardHeader, FormGrid, Input, Textarea, cx } from "@/components/admin/ui";
import ImageUploader from "@/components/admin/ImageUploader";
import SaveBar from "@/components/admin/SaveBar";
import { ColorField } from "./_ColorsTab";

const MODE_META: Record<ThemeMode, { title: string; icon: string }> = {
  dark: { title: "Dark mode", icon: "dark_mode" },
  light: { title: "Light mode", icon: "light_mode" },
};

export default function HeroTab({
  initial,
  onSaved,
}: {
  initial: HeroContent;
  onSaved: (v: HeroContent) => void;
}) {
  const { value, setValue, saving, message, error, save } = useSectionEditor("hero", initial, onSaved);
  const [active, setActive] = useState(0);

  const slide = value.slides[active];
  const update = (patch: Partial<HeroSlide>) =>
    setValue((v) => ({ ...v, slides: v.slides.map((s, i) => (i === active ? { ...s, ...patch } : s)) }));
  const updateColor = (mode: ThemeMode, patch: Partial<HeroSlideColors>) =>
    update({ colors: { ...slide.colors, [mode]: { ...slide.colors[mode], ...patch } } });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Hero slider"
          description="The slides at the top of the homepage. Pick a slide, edit it, then save. All slides are saved together."
        />
        <div role="group" aria-label="Slide to edit" className="flex flex-wrap gap-2">
          {value.slides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={active === i}
              onClick={() => setActive(i)}
              className={cx(
                "ui-focus h-11 rounded-md border px-4 text-[14px] font-medium transition-colors",
                active === i
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-line/60 text-accent/80 hover:border-accent/50 hover:text-fg"
              )}
            >
              Slide {i + 1}
            </button>
          ))}
        </div>
      </Card>

      <Card>
        <CardHeader title={`Text: slide ${active + 1}`} description="The headline, description and button shown on this slide." />
        <div className="space-y-4">
          <Input label="Tag" helper="Small line above the title." value={slide.tag} onChange={(e) => update({ tag: e.target.value })} />
          <FormGrid>
            <Input label="Title, main text" value={slide.titleWhite} onChange={(e) => update({ titleWhite: e.target.value })} />
            <Input
              label="Title, highlighted text"
              helper="Shown in the primary color."
              value={slide.titleRed}
              onChange={(e) => update({ titleRed: e.target.value })}
            />
          </FormGrid>
          <Textarea
            label="Short description"
            value={slide.description}
            onChange={(e) => update({ description: e.target.value })}
            rows={3}
          />
          <FormGrid>
            <Input
              label="Button label"
              helper="Leave empty to hide the button."
              value={slide.buttonLabel}
              onChange={(e) => update({ buttonLabel: e.target.value })}
            />
            <Input
              label="Button link"
              value={slide.buttonLink}
              onChange={(e) => update({ buttonLink: e.target.value })}
              placeholder="/collection/all"
            />
          </FormGrid>
        </div>
      </Card>

      <Card>
        <CardHeader
          title={`Images and colors: slide ${active + 1}`}
          description="Background color fills the slide and fades the images into it. Text color is used for the main title line, the description and the slide controls. The highlighted title line and button always use the primary color from the Colors tab."
        />
        <div className="space-y-6">
          <FormGrid>
            <ImageUploader
              label="Image"
              hint="Product / feature image shown on the right side (desktop)."
              value={slide.image}
              onChange={(image) => update({ image })}
            />
            <ImageUploader
              label="Background"
              hint="Optional full-width image behind the slide."
              value={slide.background}
              onChange={(background) => update({ background })}
            />
          </FormGrid>
          <FormGrid>
            {THEME_MODES.map((mode) => {
              const c = slide.colors[mode];
              return (
                <div key={mode} className="min-w-0 space-y-4">
                  <h3 className="flex items-center gap-2 text-[14px] font-semibold text-fg">
                    <span className="material-symbols-outlined text-[18px]" aria-hidden>{MODE_META[mode].icon}</span>
                    {MODE_META[mode].title}
                  </h3>
                  <ColorField
                    label="Background color"
                    hint="Fills the slide."
                    value={c.background}
                    fallback="#0e0e0e"
                    pickerLabel={`${MODE_META[mode].title} background color picker`}
                    onChange={(background) => updateColor(mode, { background })}
                  />
                  <ColorField
                    label="Text color"
                    hint="Title, description and controls."
                    value={c.text}
                    fallback="#ffffff"
                    pickerLabel={`${MODE_META[mode].title} text color picker`}
                    onChange={(text) => updateColor(mode, { text })}
                  />
                  <div
                    aria-hidden
                    className="rounded-md border border-line/40 px-4 py-3"
                    style={{ backgroundColor: isHexColor(c.background) ? c.background : undefined }}
                  >
                    <p className="text-[16px] font-semibold leading-tight" style={{ color: isHexColor(c.text) ? c.text : undefined }}>
                      {slide.titleWhite || "Title"}
                    </p>
                    <p className="text-[16px] font-semibold leading-tight text-primary">{slide.titleRed}</p>
                    <p
                      className="mt-1 line-clamp-2 text-[12px]"
                      style={{ color: isHexColor(c.text) ? c.text : undefined, opacity: 0.65 }}
                    >
                      {slide.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </FormGrid>
        </div>
      </Card>

      <SaveBar saving={saving} message={message} error={error} onSave={save} label="Save hero" />
    </div>
  );
}
