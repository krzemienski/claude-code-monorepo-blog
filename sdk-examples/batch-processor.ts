import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

interface BatchItem {
  id: string;
  filePath: string;
  content: string;
}

interface BatchResult {
  id: string;
  filePath: string;
  output: string;
  tokensUsed: number;
}

async function processItem(
  item: BatchItem,
  instruction: string
): Promise<BatchResult> {
  const response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 2048,
    messages: [
      {
        role: "user",
        content: `${instruction}\n\nFile: ${item.filePath}\n\`\`\`\n${item.content}\n\`\`\``,
      },
    ],
  });

  const textBlock = response.content.find((b) => b.type === "text");
  return {
    id: item.id,
    filePath: item.filePath,
    output: textBlock?.text ?? "",
    tokensUsed: response.usage.input_tokens + response.usage.output_tokens,
  };
}

async function processBatch(
  items: BatchItem[],
  instruction: string,
  concurrency: number = 5
): Promise<BatchResult[]> {
  const results: BatchResult[] = [];
  const queue = [...items];

  async function worker(): Promise<void> {
    while (queue.length > 0) {
      const item = queue.shift();
      if (!item) break;
      console.log(`[batch] Processing ${item.filePath}...`);
      const result = await processItem(item, instruction);
      results.push(result);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => worker());
  await Promise.all(workers);

  return results;
}

async function main(): Promise<void> {
  const items: BatchItem[] = [
    { id: "1", filePath: "src/auth.ts", content: "export function login(user: string, pass: string) { /* ... */ }" },
    { id: "2", filePath: "src/db.ts", content: "export function query(sql: string) { return db.raw(sql); }" },
    { id: "3", filePath: "src/api.ts", content: "app.get('/users', (req, res) => { res.json(getAllUsers()); });" },
  ];

  const instruction = "Review this code for security vulnerabilities. List each issue with severity and fix.";

  const results = await processBatch(items, instruction, 3);
  const totalTokens = results.reduce((sum, r) => sum + r.tokensUsed, 0);

  console.log(`\n[batch] Processed ${results.length} files, ${totalTokens} total tokens`);
  for (const r of results) {
    console.log(`\n--- ${r.filePath} (${r.tokensUsed} tokens) ---`);
    console.log(r.output);
  }
}

main().catch(console.error);
