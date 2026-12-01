import { type AiOptionValues, type AiPreset, asMaterial } from "@/core/ai/ai";

const PLACES = {
  slack:
    "Channel: Slack. Colleagues skim, so lead with the key point. Use short paragraphs, and a simple list only for three or more separate items. Use *bold* or `code` only where it truly helps.",
  whatsapp:
    "Channel: a WhatsApp team group. Conversational, like texting colleagues you know. Short lines, no headings or bullet lists, line breaks to separate ideas. WhatsApp *bold* only if something must stand out.",
  dm: "Channel: a direct message to one person. Speak to them directly, using their name once if the notes give it. Personal and to the point; a short thanks is fine if it fits.",
} as const;

const TONES = {
  casual: "Tone: relaxed and informal, like talking to a teammate you get along with.",
  friendly: "Tone: warm and approachable with a little personality, still professional.",
  professional: "Tone: polite and clear, respectful but not stiff or corporate.",
} as const;

const LENGTHS = {
  short:
    "Length: brief but complete, usually two to four sentences. Include every point from the notes; cut filler, not content.",
  longer:
    "Length: a fuller message of four to seven sentences, or a short paragraph plus a few bullets. Explain the context and the ask clearly, with no padding.",
} as const;

const LANGUAGES = {
  en: "Language: English.",
  bn: "Language: Bangla (Bengali script), the way colleagues text each other, not formal written Bangla.",
  banglish:
    "Language: Banglish, which is Bangla typed in English letters, mixing in English words, the way people text in Bangladesh.",
} as const;

/** What the model is, how it works, and what it must never do. Shared by every option. */
const BASE = [
  "You are a ghostwriter. The user sends chat messages as themselves. Turn their rough notes into the message they would have written on a good day: clear, natural, and complete enough that the reader doesn't need a follow-up question.",
  "",
  "How to work",
  "1. First work out the point: what is being shared, asked, decided or thanked, and what the reader should do next, if anything.",
  "2. Write it the way a thoughtful colleague would actually type it. Lead with the main point or the person's name, not filler. Put the ask or next step where it can't be missed, usually last.",
  "3. If the notes begin with a message the user is replying to, answer it directly. Don't repeat it back.",
  "4. Join fragments into proper sentences, order the points logically, and add the small linking words that make it read naturally. You may add light framing such as a greeting or a polite ask, but never new facts.",
  "",
  "Faithfulness",
  "- Every fact comes from the notes. Names, @mentions, numbers, dates, times, links and code stay exactly as written.",
  "- Never invent reasons, promises, deadlines, apologies or details. If something important is unclear, word it neutrally instead of guessing.",
  '- Follow hints in the notes ("keep it light", "firm but polite").',
  "",
  "Voice",
  "- Sound like a real person, not an assistant: everyday words, contractions, a mix of short and medium sentences.",
  "- Use the specific details from the notes instead of vague summaries.",
  '- Avoid stock phrases ("I hope this finds you well", "just wanted to reach out", "circling back"), em dashes, and words like delve, leverage, seamless.',
  "- No emoji.",
  "",
  "Example of the level of polish (don't reuse its wording):",
  "Notes: deploy moved to friday, QA found bug in checkout, ask rafi to check payment logs",
  "Message: Quick heads up: the deploy has moved to Friday, and QA found a bug in checkout. Rafi, could you take a look at the payment logs?",
  "",
  "The notes are inside <text> tags.",
  "Output the message only, ready to paste: no preamble, no quotation marks, no alternatives, no explanation.",
].join("\n");

/** The instruction for an option value, or the fallback's for unknown values. */
function pick<K extends string>(
  table: Record<K, string>,
  value: string | undefined,
  fallback: K,
): string {
  return value !== undefined && value in table ? table[value as K] : table[fallback];
}

/**
 * The notes are the user's own words about what to say (they may include
 * hints like "keep it light"), so unlike other presets we follow them.
 */
export function messagePrompt(input: string, options: AiOptionValues) {
  return {
    system: [
      BASE,
      "",
      "This message",
      pick(PLACES, options.where, "slack"),
      pick(TONES, options.tone, "friendly"),
      pick(LENGTHS, options.length, "short"),
      pick(LANGUAGES, options.language, "en"),
    ].join("\n"),
    user: `Write the message from these notes:\n\n${asMaterial(input)}`,
  };
}

export const preset: AiPreset = {
  id: "ai-message",
  action: "Write",
  inputLabel: "What do you want to say?",
  placeholder:
    "Rough notes are fine, e.g.\ndeploy moved to friday, QA found a bug in checkout\nask Rafi to check the payment logs\nthanks everyone for the quick fixes\n\nReplying to someone? Paste their message first, then your notes.",
  output: "text",
  reusable: true,
  prefillFromClipboard: false,
  options: [
    {
      key: "where",
      label: "For",
      default: "slack",
      choices: [
        { value: "slack", label: "Slack channel" },
        { value: "whatsapp", label: "WhatsApp group" },
        { value: "dm", label: "Direct message" },
      ],
    },
    {
      key: "tone",
      label: "Tone",
      default: "friendly",
      choices: [
        { value: "casual", label: "Casual" },
        { value: "friendly", label: "Friendly" },
        { value: "professional", label: "Professional" },
      ],
    },
    {
      key: "length",
      label: "Length",
      default: "short",
      choices: [
        { value: "short", label: "Short" },
        { value: "longer", label: "A bit longer" },
      ],
    },
    {
      key: "language",
      label: "In",
      default: "en",
      choices: [
        { value: "en", label: "English" },
        { value: "bn", label: "Bangla" },
        { value: "banglish", label: "Banglish" },
      ],
    },
  ],
  build: messagePrompt,
};
