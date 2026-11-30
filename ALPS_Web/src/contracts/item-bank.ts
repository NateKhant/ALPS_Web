// Shape of the item bank (the question material in content/item-bank.json).
import { z } from "zod";

/** The three content options of a Part B item. */
export const OptionKey = z.enum(["A", "B", "C"]);
export type OptionKey = z.infer<typeof OptionKey>;

/** What a student can answer: a content option, or D = "I don't know". */
export const ResponseKey = z.enum(["A", "B", "C", "D"]);
export type ResponseKey = z.infer<typeof ResponseKey>;
export const IDK: ResponseKey = "D";

const Group = z.object({ code: z.string().min(1), name: z.string().min(1) });

const PartAItem = z.object({ id: z.string().min(1), subscale: z.string().min(1), text: z.string().min(1) });

const PartA = z.object({ stem: z.string().min(1), subscales: z.array(Group), items: z.array(PartAItem).min(1) });

export const PublicPartBItem = z.object({
  id: z.string().min(1),
  construct: z.string().min(1),
  stem: z.string().min(1),
  options: z.array(z.object({ key: OptionKey, text: z.string().min(1) })).length(3),
});
export type PublicPartBItem = z.infer<typeof PublicPartBItem>;

const PartBItem = PublicPartBItem.extend({ answer: OptionKey });

/** The full item bank, including the answer key. Server only. */
export const ItemBank = z.object({
  version: z.string().min(1),
  partA: PartA,
  partB: z.object({ constructs: z.array(Group), items: z.array(PartBItem).min(1) }),
});
export type ItemBank = z.infer<typeof ItemBank>;

/** The item bank as the browser sees it: no answers. */
export const PublicItemBank = z.object({
  version: z.string().min(1),
  partA: PartA,
  partB: z.object({ constructs: z.array(Group), items: z.array(PublicPartBItem).min(1) }),
});
export type PublicItemBank = z.infer<typeof PublicItemBank>;
