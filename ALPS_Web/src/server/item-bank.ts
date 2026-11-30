// The item bank: the questions, and the answer key. Server only.
// content/item-bank.json is generated from the spreadsheets by `npm run items`.
import "server-only";
import raw from "../../content/item-bank.json";
import { ItemBank, type OptionKey, type PublicItemBank } from "@/contracts";

export const itemBank = ItemBank.parse(raw);

export const partAIds = itemBank.partA.items.map((i) => i.id);
export const partBIds = itemBank.partB.items.map((i) => i.id);
export const constructs = itemBank.partB.constructs;

export const answerKey: Record<string, { answer: OptionKey; construct: string }> = Object.fromEntries(
  itemBank.partB.items.map((i) => [i.id, { answer: i.answer, construct: i.construct }])
);

/** The item bank with the answers removed. This is the only form that may reach the browser. */
export function publicItemBank(): PublicItemBank {
  return {
    version: itemBank.version,
    partA: itemBank.partA,
    partB: {
      constructs,
      items: itemBank.partB.items.map(({ id, construct, stem, options }) => ({ id, construct, stem, options })),
    },
  };
}
