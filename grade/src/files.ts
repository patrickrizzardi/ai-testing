import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { fail, ok, type Result, type SourceFile } from "./types.ts";

const SOURCE_EXTENSION = /\.(ts|tsx|mts|cts)$/;
const TEST_SUFFIXES = ["test", "spec"] as const;
const TEST_FILE = new RegExp(`\\.(${TEST_SUFFIXES.join("|")})\\.(ts|tsx|mts|cts)$`);
const TEST_DIRECTORIES = new Set(["test", "tests", "__tests__"]);
export const IGNORED_DIRECTORIES = new Set(["node_modules", "dist", "build", "coverage", ".git"]);

export function isTestPath(path: string): boolean {
  const segments = path.split("/");
  return TEST_FILE.test(path) || segments.slice(0, -1).some((segment) => TEST_DIRECTORIES.has(segment));
}

export function testIgnoreGlobs(rootDirectory: string): string[] {
  const directoryGlobs = [...TEST_DIRECTORIES].map((name) => `${rootDirectory}/**/${name}/**`);
  const fileGlobs = TEST_SUFFIXES.map((suffix) => `${rootDirectory}/**/*.${suffix}.*`);
  return [...directoryGlobs, ...fileGlobs];
}

/** Runs `work` with a fresh temporary directory named from `prefix`, removed afterwards even if `work` throws. */
export async function withTempDir<Value>(prefix: string, work: (directory: string) => Value | Promise<Value>): Promise<Value> {
  const directory = mkdtempSync(join(tmpdir(), prefix));
  try {
    return await work(directory);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** The parsed JSON in `path`, or the read or parse error's message. */
export function readJsonFile(path: string): Result<unknown> {
  try {
    return ok(JSON.parse(readFileSync(path, "utf8")) as unknown);
  } catch (error) {
    return fail(errorMessage(error));
  }
}

interface WalkOptions {
  keep: (relativePath: string) => boolean;
  ignoredDirectories?: ReadonlySet<string>;
}

/**
 * Paths of the files under `rootDirectory` that `keep` accepts, relative to it
 * with `/` separators and sorted by code unit, so scans are deterministic.
 * Directories named in `ignoredDirectories` are not entered.
 * O(f log f) time for f files.
 */
export function walkFiles(rootDirectory: string, options: WalkOptions): string[] {
  const found: string[] = [];
  const visit = (directory: string): void => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const fullPath = join(directory, entry.name);
      if (entry.isDirectory()) {
        if (!options.ignoredDirectories?.has(entry.name)) visit(fullPath);
      } else if (entry.isFile()) {
        const path = relative(rootDirectory, fullPath).split("\\").join("/");
        if (options.keep(path)) found.push(path);
      }
    }
  };
  visit(rootDirectory);
  return found.sort();
}

/**
 * Every TypeScript file under the solution directory, ignoring dependency and
 * build folders, sorted by path so scans are deterministic.
 * O(f log f) time for f files.
 */
export function collectSourceFiles(solutionDir: string): SourceFile[] {
  const paths = walkFiles(solutionDir, {
    keep: (path) => SOURCE_EXTENSION.test(path),
    ignoredDirectories: IGNORED_DIRECTORIES,
  });
  return paths.map((path) => ({ path, text: readFileSync(join(solutionDir, path), "utf8") }));
}
