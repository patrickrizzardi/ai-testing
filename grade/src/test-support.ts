import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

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
