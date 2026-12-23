import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Finding, SourceFile } from "./types.ts";

const temporaryDirectories: string[] = [];

export function removeTempDirectories(): void {
  for (const directory of temporaryDirectories.splice(0)) rmSync(directory, { recursive: true, force: true });
}

export function makeTempDirectory(): string {
  const directory = mkdtempSync(join(tmpdir(), "grade-test-"));
  temporaryDirectories.push(directory);
  return directory;
}

export function writeSolution(files: Record<string, string>, directory: string = makeTempDirectory()): string {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(directory, path, ".."), { recursive: true });
    writeFileSync(join(directory, path), text);
  }
  return directory;
}

type Scanner = (files: SourceFile[]) => Finding[];

interface GateCases {
  positives: [name: string, code: string, messagePart?: string][];
  negatives: [name: string, code: string][];
  lineCase: { code: string; line: number; message?: string };
}

export function describeGate(name: string, scanner: Scanner, cases: GateCases): void {
  const scan = (text: string): Finding[] => scanner([{ path: "src/a.ts", text }]);
  describe(name, () => {
    test.each(cases.positives)("flags %s", (_name, code, ...messageParts) => {
      const findings = scan(code);
      const [messagePart] = messageParts;
      if (typeof messagePart !== "string") {
        expect(findings.length).toBe(1);
        return;
      }
      expect(findings.length).toBeGreaterThanOrEqual(1);
      expect(findings.some((finding) => finding.message.includes(messagePart))).toBe(true);
    });

    test.each(cases.negatives)("passes %s", (_name, code) => {
      expect(scan(code)).toEqual([]);
    });

    test("names file and 1-based line", () => {
      const findings = scan(cases.lineCase.code);
      if (cases.lineCase.message === undefined) {
        expect(findings).toHaveLength(1);
        expect(findings[0]).toMatchObject({ file: "src/a.ts", line: cases.lineCase.line });
        return;
      }
      expect(findings).toEqual([{ file: "src/a.ts", line: cases.lineCase.line, message: cases.lineCase.message }]);
    });
  });
}
