import { normaliseOptions } from "@/core/ai/ai";
import { describe, expect, it } from "vitest";
import { messagePrompt, preset } from "./logic";

const defaults = normaliseOptions(preset, undefined);

describe("message preset", () => {
  it("defaults to a short, friendly Slack message in English", () => {
    expect(defaults).toEqual({
      where: "slack",
      tone: "friendly",
      length: "short",
      language: "en",
    });
    const { system } = messagePrompt("deploy moved to friday", defaults);
    expect(system).toContain("Channel: Slack");
    expect(system).toContain("warm and approachable");
    expect(system).toContain("two to four sentences");
    expect(system).toContain("Include every point from the notes");
    expect(system).toContain("No emoji");
    expect(system).toContain("Language: English");
  });

  it("adapts to WhatsApp, DMs and the chosen language", () => {
    expect(messagePrompt("x", { ...defaults, where: "whatsapp" }).system).toContain(
      "a WhatsApp team group",
    );
    expect(messagePrompt("x", { ...defaults, where: "dm" }).system).toContain(
      "a direct message to one person",
    );
    expect(messagePrompt("x", { ...defaults, language: "banglish" }).system).toContain(
      "Bangla typed in English letters",
    );
    expect(messagePrompt("x", { ...defaults, language: "bn" }).system).toContain("Bengali script");
  });

  it("keeps it human and faithful to the notes", () => {
    const { system, user } = messagePrompt("ask @rafi to check logs", defaults);
    expect(system).toContain("em dashes");
    expect(system).toContain("Never invent reasons, promises, deadlines");
    expect(system).toContain("answer it directly");
    expect(system).toContain("Output the message only");
    expect(user).toContain("<text>\nask @rafi to check logs\n</text>");
  });

  it("falls back to defaults for unknown option values", () => {
    const { system } = messagePrompt("x", {
      where: "teams",
      tone: "?",
      length: "?",
      language: "?",
    });
    expect(system).toContain("Channel: Slack");
    expect(system).toContain("Language: English");
  });

  it("offers a fuller length", () => {
    expect(messagePrompt("x", { ...defaults, length: "longer" }).system).toContain(
      "four to seven sentences",
    );
  });

  it("starts from your notes, not the clipboard", () => {
    expect(preset.prefillFromClipboard).toBe(false);
    expect(preset.output).toBe("text");
  });
});
