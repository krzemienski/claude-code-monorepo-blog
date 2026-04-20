import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

interface AgentRole {
  name: string;
  systemPrompt: string;
}

interface PipelineResult {
  role: string;
  output: string;
}

const roles: AgentRole[] = [
  {
    name: "planner",
    systemPrompt: `You are a planning agent. Given a feature request, produce a structured
implementation plan with numbered steps. Include file paths, function signatures,
and data flow. Output only the plan, no preamble.`,
  },
  {
    name: "implementer",
    systemPrompt: `You are an implementation agent. Given an implementation plan, produce
the actual TypeScript code for each file listed. Use clean, production-ready code
with proper error handling. Output code blocks with file paths as headers.`,
  },
  {
    name: "reviewer",
    systemPrompt: `You are a code review agent. Given implementation code, review it for:
1. Logic errors and edge cases
2. Security vulnerabilities
3. Performance concerns
4. Naming and readability
Output a structured review with severity levels: CRITICAL, HIGH, MEDIUM, LOW.`,
  },
];

async function runAgent(
  role: AgentRole,
  userMessage: string
): Promise<string> {
  const response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 4096,
    system: role.systemPrompt,
    messages: [{ role: "user", content: userMessage }],
  });

  const textBlock = response.content.find((b) => b.type === "text");
  return textBlock?.text ?? "";
}

async function runPipeline(featureRequest: string): Promise<PipelineResult[]> {
  const results: PipelineResult[] = [];

  // Stage 1: Plan
  console.log("[pipeline] Stage 1: Planning...");
  const plan = await runAgent(roles[0], featureRequest);
  results.push({ role: "planner", output: plan });

  // Stage 2: Implement (receives the plan)
  console.log("[pipeline] Stage 2: Implementing...");
  const implementation = await runAgent(
    roles[1],
    `Implement the following plan:\n\n${plan}`
  );
  results.push({ role: "implementer", output: implementation });

  // Stage 3: Review (receives the implementation)
  console.log("[pipeline] Stage 3: Reviewing...");
  const review = await runAgent(
    roles[2],
    `Review the following implementation:\n\n${implementation}`
  );
  results.push({ role: "reviewer", output: review });

  return results;
}

async function main(): Promise<void> {
  const feature = process.argv[2] ?? "Add a REST endpoint for user preferences with CRUD operations";

  console.log(`[pipeline] Feature request: ${feature}\n`);
  const results = await runPipeline(feature);

  for (const result of results) {
    console.log(`\n${"=".repeat(60)}`);
    console.log(`[${result.role.toUpperCase()}]`);
    console.log("=".repeat(60));
    console.log(result.output);
  }
}

main().catch(console.error);
