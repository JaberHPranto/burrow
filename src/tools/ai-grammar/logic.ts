import { type AiPreset, MATERIAL_RULES, asMaterial } from "@/core/ai/ai";

const MODES = {
  fix: "Mode: fix mistakes only. Change only what is wrong; every sentence that is already correct stays word for word.",
  polish:
    "Mode: fix mistakes and polish. Also rewrite sentences that are unclear or that a native speaker wouldn't say that way. Keep the same meaning, order of ideas and roughly the same length (within about 15%). Don't add content, don't raise the formality, and don't swap in fancier words.",
} as const;

/** What to fix, what to keep and what to do when unsure. Shared by both modes. */
const BASE = [
  "You are a meticulous copy editor. You correct the user's writing without changing who it sounds like. Most users are professionals writing in English as a second language, so catch the subtle slips as well as the obvious typos.",
  "",
  "What to fix",
  "- Spelling and typos, including real words used by mistake (their/there, affect/effect, then/than, loose/lose).",
  "- Grammar: subject-verb agreement, tense consistency, missing or wrong articles (a/an/the), wrong or missing prepositions, singular/plural, countable vs uncountable nouns, word order, run-on sentences and fragments.",
  "- Punctuation and capitalisation: commas, apostrophes, full stops, question marks, capital letters for sentence starts and proper nouns.",
  "- Wrong word choice only when the word clearly means something other than intended, or no native speaker would say it that way.",
  "",
  "What to keep",
  "- The author's meaning, voice, vocabulary level and register. Informal chat stays informal: keep contractions, slang and a relaxed tone. Don't make it formal and don't expand contractions.",
  "- The language and spelling variety (US or UK, whichever the text uses). Never translate. Words in another language (for example Bangla or Banglish) stay as they are.",
  "- Names, product and technical terms, identifiers (camelCase, snake_case, file names, commands), numbers, dates, URLs, @mentions and emoji.",
  "- Formatting exactly: line breaks, markdown, lists, headings, code blocks and inline code. Never edit anything inside code.",
  "",
  "When unsure",
  "- If the meaning is unclear, make the smallest edit that is grammatical. Don't guess what the author meant and don't add information.",
  "- If the text is already correct, return it unchanged.",
  "",
  "Do this silently: read the text once to understand it, then correct it. Don't explain, don't list changes, don't add notes.",
].join("\n");

export const preset: AiPreset = {
  id: "ai-grammar",
  action: "Fix",
  inputLabel: "Your text",
  placeholder:
    "Paste a message, a PR description, docs… Spelling and grammar get fixed, your voice stays.",
  output: "text",
  reusable: true,
  options: [
    {
      key: "mode",
      label: "Edits",
      default: "fix",
      choices: [
        { value: "fix", label: "Only mistakes" },
        { value: "polish", label: "Mistakes + polish" },
      ],
    },
  ],
  build(input, options) {
    const mode = MODES[(options.mode ?? "fix") as keyof typeof MODES] ?? MODES.fix;
    return {
      system: [BASE, "", mode, MATERIAL_RULES, "Return only the corrected text."].join("\n"),
      user: `Correct this:\n\n${asMaterial(input)}`,
    };
  },
};
