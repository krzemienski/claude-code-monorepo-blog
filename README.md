# SDK vs CLI: When to Use What

A decision guide and reference implementation comparing the Anthropic Agent SDK (programmatic) approach with the Claude Code CLI (interactive) approach for agentic development workflows.

## Decision Flowchart

```mermaid
flowchart TD
    A[New Task] --> B{Needs human<br/>judgment?}
    B -->|Yes| C{Multi-file<br/>refactoring?}
    B -->|No| D{Batch or<br/>pipeline?}

    C -->|Yes| CLI[Use CLI]
    C -->|No| E{Exploratory<br/>or creative?}
    E -->|Yes| CLI
    E -->|No| F{Complex<br/>reasoning?}
    F -->|Yes| CLI
    F -->|No| HYBRID[Hybrid: SDK orchestrates CLI]

    D -->|Yes| SDK[Use SDK]
    D -->|No| G{CI/CD<br/>integration?}
    G -->|Yes| SDK
    G -->|No| H{Custom tool<br/>integration?}
    H -->|Yes| SDK
    H -->|No| I{Deterministic<br/>output needed?}
    I -->|Yes| SDK
    I -->|No| HYBRID

    SDK --> J[Predictable, automatable,<br/>cost-controlled]
    CLI --> K[Flexible, context-rich,<br/>session-aware]
    HYBRID --> L[Best of both:<br/>automation + reasoning]
```

## Cost Comparison

| Factor | Agent SDK | Claude Code CLI |
|--------|-----------|-----------------|
| **Billing model** | Per API call (input + output tokens) | Session-based (continuous context) |
| **Context reuse** | Manual — you manage conversation state | Automatic — session holds full context |
| **Parallel work** | Easy — spawn multiple API calls | Possible — worktrees + background sessions |
| **Tool overhead** | You define and handle tool calls | Built-in tools (Read, Edit, Bash, etc.) |
| **Startup cost** | Minimal — single HTTP request | Higher — session initialization |
| **Long tasks** | Token costs compound with context | Session amortizes repeated context |

## When SDK Wins

**Programmatic pipelines** — SDK calls are just function calls. Chain them in any language, add retry logic, handle errors with try/catch, and integrate with existing systems.

**CI/CD integration** — Run as a step in GitHub Actions, Jenkins, or any pipeline. No interactive terminal needed. Deterministic inputs produce predictable outputs.

**Custom tool definitions** — Define exactly the tools the model can use. No more, no less. Full control over the tool schema and result handling.

**Batch processing** — Process 100 files with the same transformation. Fan out API calls in parallel, collect results, and aggregate. See `sdk-examples/batch-processor.ts`.

**Cost control** — Set max_tokens, count usage, enforce budgets per call. Every token is accounted for.

## When CLI Wins

**Interactive development** — Explore a codebase, ask follow-up questions, iterate on solutions. The CLI maintains context across a session, so each interaction builds on the last.

**Complex reasoning** — Multi-step debugging, architectural decisions, code review. The CLI's extended thinking and session context enable deeper analysis than isolated API calls.

**Multi-file refactoring** — The CLI reads, understands, and modifies multiple files in a single session. It tracks what it's changed and ensures consistency across edits.

**Exploration** — "What does this codebase do?" — the CLI can glob, grep, read, and build a mental model across many files without you pre-specifying which ones matter.

## Hybrid Approach

The most powerful pattern: **SDK orchestrates CLI sessions**.

```
SDK (control plane)          CLI (execution plane)
┌─────────────────┐         ┌──────────────────────┐
│ Spawn worktrees │────────>│ claude --print "..."  │
│ Assign tasks    │────────>│ claude -p "..."       │
│ Collect results │<────────│ Exit with output      │
│ Merge & verify  │         └──────────────────────┘
└─────────────────┘
```

Use the SDK to:
1. Partition work across git worktrees
2. Spawn CLI sessions with specific prompts
3. Monitor progress and collect outputs
4. Merge results and run final validation

See `cli-examples/worktree-parallel.sh` for a working implementation.

## Repository Structure

```
claude-code-monorepo/
├── sdk-examples/
│   ├── basic-agent.ts            # Simple tool_use pattern
│   ├── multi-agent-pipeline.ts   # 3-agent sequential pipeline
│   └── batch-processor.ts        # Parallel file processing
├── cli-examples/
│   ├── worktree-parallel.sh      # Parallel CLI in worktrees
│   └── hat-rotation.sh           # Hat-based execution phases
├── src/
│   ├── decision-matrix.ts        # SDK vs CLI recommender
│   └── cost-calculator.ts        # Cost comparison calculator
├── package.json
├── tsconfig.json
└── LICENSE
```

## Quick Start

```bash
npm install
npx tsc --noEmit  # Type-check all examples
```

## License

MIT
