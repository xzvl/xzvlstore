// Legacy class-name constants, kept so existing forms keep working. They now
// resolve to the design system in components/admin/ui — prefer <Input>,
// <Select>, <Textarea>, <FormField> and <Card> in new code.
import { inputClass } from "./ui/Field";

export const INPUT = inputClass;
export const LABEL = "ui-label mb-1.5 block";
export const CARD = "rounded-lg border border-line/30 bg-panel p-4 sm:p-5 space-y-4 shadow-sm";
export const CARD_TITLE = "ui-card-title";
