export interface ProcessOptions {
  cwd?: string;
  env?: Record<string, string | undefined>;
  timeoutMs?: number;
}

export interface ProcessResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  signalCode: Bun.Subprocess["signalCode"];
}

/**
 * Runs `command` with piped output and resolves once it exits and both streams
 * are read. With `timeoutMs` the child is killed with SIGKILL when it runs
 * past it, which shows as `signalCode === "SIGKILL"`.
 */
export async function runProcess(command: string[], options: ProcessOptions = {}): Promise<ProcessResult> {
  const { timeoutMs, ...spawnOptions } = options;
  const child = Bun.spawn(command, {
    ...spawnOptions,
    stdout: "pipe",
    stderr: "pipe",
    ...(timeoutMs === undefined ? {} : { timeout: timeoutMs, killSignal: "SIGKILL" as const }),
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  return { stdout, stderr, exitCode, signalCode: child.signalCode };
}
