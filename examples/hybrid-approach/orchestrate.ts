/**
 * Hybrid approach: SDK orchestrates CLI sessions.
 *
 * The best of both worlds:
 * - SDK handles the pipeline logic (ordering, error handling, structured output)
 * - CLI sessions do the actual work (with full Claude Code features)
 *
 * Pattern: SDK spawns `claude --print` subprocesses, collects output,
 * and makes routing decisions based on results.
 */

import { execSync, spawn } from "child_process";

// --- Types ---

interface TaskResult {
  task: string;
  worktree: string;
  exitCode: number;
  stdout: string;
  stderr: string;
  durationMs: number;
}

interface OrchestratorConfig {
  projectRoot: string;
  maxParallel: number;
  timeoutMs: number;
}

// --- Orchestrator ---

class HybridOrchestrator {
  private config: OrchestratorConfig;

  constructor(config: OrchestratorConfig) {
    this.config = config;
  }

  /**
   * Run a single task in a CLI session.
   * Uses `claude --print` for non-interactive mode.
   */
  async runTask(task: string, workDir?: string): Promise<TaskResult> {
    const cwd = workDir || this.config.projectRoot;
    const start = Date.now();

    return new Promise((resolve) => {
      const proc = spawn("claude", ["--print", task], {
        cwd,
        timeout: this.config.timeoutMs,
        stdio: ["ignore", "pipe", "pipe"],
      });

      let stdout = "";
      let stderr = "";

      proc.stdout.on("data", (data: Buffer) => {
        stdout += data.toString();
      });
      proc.stderr.on("data", (data: Buffer) => {
        stderr += data.toString();
      });

      proc.on("close", (code) => {
        resolve({
          task,
          worktree: cwd,
          exitCode: code ?? 1,
          stdout: stdout.slice(0, 10000), // Truncate large output
          stderr: stderr.slice(0, 5000),
          durationMs: Date.now() - start,
        });
      });

      proc.on("error", (err) => {
        resolve({
          task,
          worktree: cwd,
          exitCode: 1,
          stdout: "",
          stderr: err.message,
          durationMs: Date.now() - start,
        });
      });
    });
  }

  /**
   * Run multiple tasks in parallel using git worktrees.
   * SDK handles the orchestration; CLI does the work.
   */
  async runParallel(
    tasks: Array<{ name: string; prompt: string }>
  ): Promise<TaskResult[]> {
    // Create worktrees
    const worktrees: Array<{ name: string; path: string; prompt: string }> = [];
    for (const task of tasks) {
      const path = `${this.config.projectRoot}/.claude/worktrees/${task.name}`;
      try {
        execSync(
          `git worktree add -b hybrid-${task.name} "${path}" HEAD`,
          { cwd: this.config.projectRoot, stdio: "ignore" }
        );
      } catch {
        // Worktree may already exist
      }
      worktrees.push({ name: task.name, path, prompt: task.prompt });
    }

    // Run tasks in bounded parallel
    const results: TaskResult[] = [];
    for (let i = 0; i < worktrees.length; i += this.config.maxParallel) {
      const batch = worktrees.slice(i, i + this.config.maxParallel);
      const batchResults = await Promise.all(
        batch.map((wt) => this.runTask(wt.prompt, wt.path))
      );
      results.push(...batchResults);
    }

    return results;
  }

  /**
   * Sequential pipeline: each stage feeds into the next.
   * SDK makes the routing decisions; CLI executes.
   */
  async runPipeline(
    stages: Array<{
      name: string;
      prompt: (previousOutput: string) => string;
      continueOnFailure?: boolean;
    }>
  ): Promise<TaskResult[]> {
    const results: TaskResult[] = [];
    let previousOutput = "";

    for (const stage of stages) {
      const prompt = stage.prompt(previousOutput);
      console.log(`[pipeline] Stage: ${stage.name}`);

      const result = await this.runTask(prompt);
      results.push(result);

      if (result.exitCode !== 0 && !stage.continueOnFailure) {
        console.error(`[pipeline] Stage '${stage.name}' failed. Stopping.`);
        break;
      }

      previousOutput = result.stdout;
      console.log(`[pipeline] ${stage.name}: ${result.durationMs}ms`);
    }

    return results;
  }
}

// --- Example Usage ---

async function main(): Promise<void> {
  const orchestrator = new HybridOrchestrator({
    projectRoot: process.cwd(),
    maxParallel: 3,
    timeoutMs: 5 * 60 * 1000, // 5 minutes
  });

  // Example 1: Sequential pipeline
  console.log("=== Sequential Pipeline ===\n");
  const pipelineResults = await orchestrator.runPipeline([
    {
      name: "explore",
      prompt: () => "Explore the src/ directory and list all exported functions",
    },
    {
      name: "plan",
      prompt: (prev) =>
        `Based on these findings:\n${prev}\n\nCreate a plan to add error handling to all exported functions.`,
    },
    {
      name: "implement",
      prompt: (prev) =>
        `Implement this plan:\n${prev}\n\nAdd try/catch with proper error types to each function.`,
    },
  ]);

  console.log(`\nPipeline: ${pipelineResults.length} stages completed`);

  // Example 2: Parallel tasks
  console.log("\n=== Parallel Tasks ===\n");
  const parallelResults = await orchestrator.runParallel([
    { name: "auth", prompt: "Add input validation to the auth module" },
    { name: "api", prompt: "Add rate limiting to all API endpoints" },
    { name: "ui", prompt: "Add loading states to all async UI components" },
  ]);

  console.log(`Parallel: ${parallelResults.length} tasks completed`);
  for (const r of parallelResults) {
    const status = r.exitCode === 0 ? "PASS" : "FAIL";
    console.log(`  [${status}] ${r.task.slice(0, 50)}... (${r.durationMs}ms)`);
  }
}

main().catch(console.error);
