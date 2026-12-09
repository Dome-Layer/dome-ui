import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Every text colour against every surface it can sit on, in both themes, measured against the
 * token values actually shipped (WCAG 2.1 AA: 4.5:1 for normal text). The tools set the status
 * colours as text on white, the subtle greys and their own tint, so those are checked too.
 * `--color-accent` is a fill (white text on it), never text: text in the accent uses
 * `--color-text-accent`, which is why it is not in this list.
 */
const css = readFileSync(join(__dirname, "..", "src", "tokens.css"), "utf8");

function block(selector: string): string {
  const start = css.indexOf(`${selector} {\n  --color-bg-base`);
  if (start < 0) throw new Error(`${selector} theme block not found`);
  return css.slice(start, css.indexOf("\n}", start));
}

function token(source: string, name: string): string {
  const match = source.match(new RegExp(`${name}:\\s*(#[0-9A-Fa-f]{6})`));
  if (!match) throw new Error(`${name} not found`);
  return match[1];
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const PAGE = ["--color-bg-base", "--color-bg-subtle", "--color-bg-muted"];

const PAIRS: Array<[string, string[]]> = [
  ["--color-text-primary", PAGE],
  ["--color-text-secondary", PAGE],
  ["--color-text-tertiary", PAGE],
  ["--color-text-accent", [...PAGE, "--color-bg-accent"]],
  ["--color-success", [...PAGE, "--color-success-subtle"]],
  ["--color-warning", [...PAGE, "--color-warning-subtle"]],
  ["--color-error", [...PAGE, "--color-error-subtle"]],
];

describe.each([
  ["light", ":root"],
  ["dark", '[data-theme="dark"]'],
])("text contrast, %s theme", (_name, selector) => {
  const theme = block(selector);
  for (const [fg, surfaces] of PAIRS) {
    for (const bg of surfaces) {
      it(`${fg} on ${bg}`, () => {
        expect(contrast(token(theme, fg), token(theme, bg))).toBeGreaterThanOrEqual(4.5);
      });
    }
  }

  it("white passes on the filled accent", () => {
    expect(
      contrast(token(theme, "--color-text-on-accent"), token(theme, "--color-accent")),
    ).toBeGreaterThanOrEqual(4.5);
  });
});

describe("filled status buttons", () => {
  it.each(["--color-success-solid", "--color-error-solid"])("white passes on %s", (name) => {
    expect(contrast(token(css, "--color-text-on-accent"), token(css, name))).toBeGreaterThanOrEqual(4.5);
    expect(css.match(new RegExp(`${name}:`, "g"))).toHaveLength(1);
  });
});
