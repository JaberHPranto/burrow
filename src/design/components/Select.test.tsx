import { describe, expect, it } from "vitest";
import { readChoices } from "./Select";

describe("readChoices", () => {
  it("reads values, labels and disabled options like a native select", () => {
    const choices = readChoices([
      <option key="a" value="slack">
        Slack channel
      </option>,
      <option key="b">GET</option>,
      <option key="c" value={50}>
        {50} items
      </option>,
      <option key="d" value="x" disabled>
        {"op"}
        {" — summary"}
      </option>,
    ]);
    expect(choices).toEqual([
      { value: "slack", label: "Slack channel", disabled: false },
      { value: "GET", label: "GET", disabled: false },
      { value: "50", label: "50 items", disabled: false },
      { value: "x", label: "op — summary", disabled: true },
    ]);
  });

  it("skips conditionals that render nothing", () => {
    expect(readChoices([false, null, <option key="a">a</option>])).toHaveLength(1);
  });
});
