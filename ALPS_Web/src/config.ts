// Wording and settings that are not part of the item bank.
import type { Gender } from "@/contracts";

export const TEST_NAME = "ALPS";
export const TEST_FULL_NAME = "AI Literacy for Students";
export const ESTIMATED_MINUTES = "25–35";

export const GENDER_OPTIONS: { value: Gender; label: string }[] = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
  { value: "non-binary", label: "Non-binary" },
  { value: "prefer-not-to-say", label: "Prefer not to say" },
];

// 5-point AI use frequency (stored as 1-5).
export const FREQUENCY_OPTIONS = [
  { value: 1, label: "Never" },
  { value: 2, label: "Less than once a month" },
  { value: 3, label: "Monthly" },
  { value: 4, label: "Weekly" },
  { value: 5, label: "Daily" },
];

// Part A response scale (Hou et al., 2025): 5-point frequency, labelled at the ends.
export const PART_A_SCALE = { min: 1, max: 5, minLabel: "Almost never", maxLabel: "Almost always" };

// Shown on the results page only (construct names are NOT shown during the test).
export const CONSTRUCT_DESCRIPTIONS: Record<string, string> = {
  GA: "What AI is, what it can and cannot do.",
  ML: "How AI systems learn from data, including the models behind generative AI.",
  GI: "Using generative AI tools well and understanding how they behave.",
  CE: "Judging the quality, accuracy and bias of data and AI outputs.",
  ET: "The effects of AI on people and society, and the rules for its use.",
};
