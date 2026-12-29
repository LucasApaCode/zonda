import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

const layoutSource = readFileSync(
  join(process.cwd(), "app/layout.tsx"),
  "utf8",
);

const scriptMatch = layoutSource.match(/__html:\s*`([\s\S]*?)`/);
if (!scriptMatch) {
  throw new Error("Pre-paint theme script not found in app/layout.tsx");
}
const prePaintScript = scriptMatch[1];

interface SandboxOptions {
  storedTheme: string | null;
  storageThrows?: boolean;
  prefersDark: boolean;
}

function runPrePaint(options: SandboxOptions): string | null {
  let applied: string | null = null;
  const localStorage = {
    getItem: (key: string) => {
      if (options.storageThrows) throw new Error("storage blocked");
      return key === "zonda-theme" ? options.storedTheme : null;
    },
  };
  const window = {
    matchMedia: () => ({ matches: options.prefersDark }),
  };
  const document = {
    documentElement: {
      setAttribute: (name: string, value: string) => {
        if (name === "data-theme") applied = value;
      },
    },
  };

  runInNewContext(prePaintScript, { localStorage, window, document });
  return applied;
}

describe("pre-paint theme script", () => {
  it("uses the system preference when storage access throws (R3-001)", () => {
    expect(
      runPrePaint({ storedTheme: null, storageThrows: true, prefersDark: true }),
    ).toBe("dark");
    expect(
      runPrePaint({
        storedTheme: null,
        storageThrows: true,
        prefersDark: false,
      }),
    ).toBe("light");
  });

  it("honours stored light and dark values", () => {
    expect(
      runPrePaint({ storedTheme: "dark", prefersDark: false }),
    ).toBe("dark");
    expect(
      runPrePaint({ storedTheme: "light", prefersDark: true }),
    ).toBe("light");
  });

  it("resolves system from prefers-color-scheme and invalid values fall back to system", () => {
    expect(
      runPrePaint({ storedTheme: "system", prefersDark: true }),
    ).toBe("dark");
    expect(
      runPrePaint({ storedTheme: "bogus", prefersDark: false }),
    ).toBe("light");
  });
});
