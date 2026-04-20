export interface SdkCostInput {
  avgInputTokens: number;
  avgOutputTokens: number;
  callCount: number;
  modelTier: "haiku" | "sonnet" | "opus";
}

export interface CliCostInput {
  estimatedSessionMinutes: number;
  avgTokensPerMinute: number;
  modelTier: "haiku" | "sonnet" | "opus";
}

export interface CostEstimate {
  approach: "sdk" | "cli";
  totalInputTokens: number;
  totalOutputTokens: number;
  estimatedCostUsd: number;
}

// Prices per million tokens (input / output) as of early 2026
const PRICING: Record<string, { input: number; output: number }> = {
  haiku:  { input: 0.80, output: 4.00 },
  sonnet: { input: 3.00, output: 15.00 },
  opus:   { input: 15.00, output: 75.00 },
};

export function estimateSdkCost(input: SdkCostInput): CostEstimate {
  const price = PRICING[input.modelTier];
  const totalInput = input.avgInputTokens * input.callCount;
  const totalOutput = input.avgOutputTokens * input.callCount;
  const cost = (totalInput / 1_000_000) * price.input + (totalOutput / 1_000_000) * price.output;

  return { approach: "sdk", totalInputTokens: totalInput, totalOutputTokens: totalOutput, estimatedCostUsd: Math.round(cost * 100) / 100 };
}

export function estimateCliCost(input: CliCostInput): CostEstimate {
  const price = PRICING[input.modelTier];
  const totalTokens = input.avgTokensPerMinute * input.estimatedSessionMinutes;
  // CLI sessions: ~60% input (context re-reads), ~40% output
  const totalInput = Math.round(totalTokens * 0.6);
  const totalOutput = Math.round(totalTokens * 0.4);
  const cost = (totalInput / 1_000_000) * price.input + (totalOutput / 1_000_000) * price.output;

  return { approach: "cli", totalInputTokens: totalInput, totalOutputTokens: totalOutput, estimatedCostUsd: Math.round(cost * 100) / 100 };
}

export function compareCosts(sdk: SdkCostInput, cli: CliCostInput): { sdkCost: CostEstimate; cliCost: CostEstimate; cheaper: "sdk" | "cli" | "equal"; savingsPercent: number } {
  const sdkCost = estimateSdkCost(sdk);
  const cliCost = estimateCliCost(cli);
  const diff = Math.abs(sdkCost.estimatedCostUsd - cliCost.estimatedCostUsd);
  const max = Math.max(sdkCost.estimatedCostUsd, cliCost.estimatedCostUsd);
  const savingsPercent = max > 0 ? Math.round((diff / max) * 100) : 0;
  const cheaper = sdkCost.estimatedCostUsd < cliCost.estimatedCostUsd ? "sdk" : sdkCost.estimatedCostUsd > cliCost.estimatedCostUsd ? "cli" : "equal";

  return { sdkCost, cliCost, cheaper, savingsPercent };
}
