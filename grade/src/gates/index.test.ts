import { afterAll, expect, test } from "bun:test";
import { makeTempDirectory, removeTempDirectories, writeSolution } from "../test-support.ts";
import { runGates } from "./index.ts";

// High tier (validator scope). Bug caught: a gate scanning the wrong set of files: tests must
// fail duct-tape but must not fail swallowed-error / sql-injection; node_modules is never scanned.
const directory = makeTempDirectory();
afterAll(removeTempDirectories);

test("scopes each gate to the right files and orders results as configured", async () => {
  writeSolution(
    {
      "src/app.ts": "export const a = 1;\n",
      "src/app.test.ts": "// TODO test\nexport const b: any = 1;\ntry { b; } catch {}\ndb.query(`SELECT ${b}`);\n",
      "node_modules/dep/index.ts": "// TODO vendored\n",
    },
    directory,
  );

  const result = await runGates(directory, {
    entries: [],
    gates: ["sql-injection", "swallowed-error", "duct-tape"],
    duplicationMinTokens: 60,
  });
  expect(result).toEqual({
    ok: true,
    value: [
      { id: "sql-injection", pass: true, findings: [] },
      { id: "swallowed-error", pass: true, findings: [] },
      {
        id: "duct-tape",
        pass: false,
        findings: [
          { file: "src/app.test.ts", line: 1, message: "TODO comment" },
          { file: "src/app.test.ts", line: 2, message: "`any` type" },
        ],
      },
    ],
  });
});
