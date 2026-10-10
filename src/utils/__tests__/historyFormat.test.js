import {
  formatHistoryTime,
  groupHistoryByDay,
  historyToolLabel,
  summarizeHistoryInput,
} from "../historyFormat";

// Fixed local "now" so day boundaries are deterministic regardless of timezone.
const NOW = new Date(2026, 5, 15, 12, 0, 0);
const iso = (date) => date.toISOString();
const minutesAgo = (minutes) => iso(new Date(NOW.getTime() - minutes * 60_000));
const hoursAgo = (hours) => minutesAgo(hours * 60);

describe("historyToolLabel", () => {
  it("maps feature keys to their display labels", () => {
    expect(historyToolLabel("paraphrase")).toBe("Paraphraser");
    expect(historyToolLabel("summarize")).toBe("Summarizer");
    expect(historyToolLabel("grammar")).toBe("Grammar");
    expect(historyToolLabel("translator")).toBe("Translator");
  });

  it("falls back for unknown tools", () => {
    expect(historyToolLabel("mystery")).toBe("Result");
    expect(historyToolLabel(undefined)).toBe("Result");
  });
});

describe("summarizeHistoryInput", () => {
  it("collapses whitespace", () => {
    expect(summarizeHistoryInput("  hello \n\n  world \t")).toBe("hello world");
  });

  it("truncates long text with an ellipsis", () => {
    const result = summarizeHistoryInput("a".repeat(100), 10);
    expect(result.length).toBeLessThanOrEqual(10);
    expect(result.endsWith("…")).toBe(true);
  });

  it("handles non-strings", () => {
    expect(summarizeHistoryInput(null)).toBe("");
  });
});

describe("formatHistoryTime", () => {
  it("labels very recent entries as Just now", () => {
    expect(formatHistoryTime(minutesAgo(0.2), NOW)).toBe("Just now");
  });

  it("formats minutes, hours and days", () => {
    expect(formatHistoryTime(minutesAgo(5), NOW)).toBe("5m ago");
    expect(formatHistoryTime(hoursAgo(3), NOW)).toBe("3h ago");
    expect(formatHistoryTime(new Date(2026, 5, 14, 9, 0, 0), NOW)).toBe(
      "Yesterday",
    );
    expect(formatHistoryTime(new Date(2026, 5, 12, 12, 0, 0), NOW)).toBe(
      "3d ago",
    );
  });

  it("returns a short date for older entries", () => {
    expect(formatHistoryTime(new Date(2026, 0, 5, 12, 0, 0), NOW)).not.toBe("");
  });

  it("returns an empty string for invalid input", () => {
    expect(formatHistoryTime(undefined, NOW)).toBe("");
    expect(formatHistoryTime("not-a-date", NOW)).toBe("");
  });
});

describe("groupHistoryByDay", () => {
  const entry = (createdAt) => ({ id: createdAt, createdAt });

  it("buckets entries into day sections and drops empty ones", () => {
    const groups = groupHistoryByDay(
      [
        entry(iso(new Date(NOW.getTime() - 60 * 60_000))), // today
        entry(iso(new Date(2026, 5, 14, 12, 0, 0))), // yesterday
        entry(iso(new Date(2026, 5, 11, 12, 0, 0))), // 4 days -> previous 7
        entry(iso(new Date(2026, 4, 1, 12, 0, 0))), // older
      ],
      NOW,
    );

    expect(groups.map((group) => group.title)).toEqual([
      "Today",
      "Yesterday",
      "Previous 7 days",
      "Older",
    ]);
    expect(groups[0].data).toHaveLength(1);
    expect(groups[3].data).toHaveLength(1);
  });

  it("returns no sections for an empty list", () => {
    expect(groupHistoryByDay([], NOW)).toEqual([]);
    expect(groupHistoryByDay(undefined, NOW)).toEqual([]);
  });
});
