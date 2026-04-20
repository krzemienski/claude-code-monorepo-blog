import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

interface FileReadResult {
  path: string;
  content: string;
}

const tools: Anthropic.Tool[] = [
  {
    name: "read_file",
    description: "Read the contents of a file at the given path",
    input_schema: {
      type: "object" as const,
      properties: {
        path: { type: "string", description: "Absolute file path to read" },
      },
      required: ["path"],
    },
  },
];

function handleToolCall(name: string, input: Record<string, string>): string {
  if (name === "read_file") {
    // In production, this reads from the filesystem
    return JSON.stringify({
      path: input.path,
      content: `// Contents of ${input.path}`,
    } satisfies FileReadResult);
  }
  return JSON.stringify({ error: `Unknown tool: ${name}` });
}

async function runAgent(prompt: string): Promise<string> {
  const messages: Anthropic.MessageParam[] = [
    { role: "user", content: prompt },
  ];

  while (true) {
    const response = await client.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 4096,
      tools,
      messages,
    });

    if (response.stop_reason === "end_turn") {
      const textBlock = response.content.find((b) => b.type === "text");
      return textBlock ? textBlock.text : "";
    }

    const toolUses = response.content.filter((b) => b.type === "tool_use");
    if (toolUses.length === 0) {
      const textBlock = response.content.find((b) => b.type === "text");
      return textBlock ? textBlock.text : "";
    }

    messages.push({ role: "assistant", content: response.content });

    const toolResults: Anthropic.ToolResultBlockParam[] = toolUses.map(
      (toolUse) => ({
        type: "tool_result" as const,
        tool_use_id: toolUse.id,
        content: handleToolCall(
          toolUse.name,
          toolUse.input as Record<string, string>
        ),
      })
    );

    messages.push({ role: "user", content: toolResults });
  }
}

async function main(): Promise<void> {
  const result = await runAgent("Read the file at /src/index.ts and summarize what it does.");
  console.log("Agent result:", result);
}

main().catch(console.error);
