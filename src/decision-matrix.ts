export interface TaskCharacteristics {
  requiresHumanJudgment: boolean;
  isMultiFileRefactor: boolean;
  isExploratoryOrCreative: boolean;
  requiresComplexReasoning: boolean;
  isBatchOrPipeline: boolean;
  isCiCdIntegration: boolean;
  requiresCustomTools: boolean;
  needsDeterministicOutput: boolean;
}

export type Recommendation = "sdk" | "cli" | "hybrid";

export interface DecisionResult {
  recommendation: Recommendation;
  confidence: number;
  reasons: string[];
}

export function recommend(task: TaskCharacteristics): DecisionResult {
  const reasons: string[] = [];
  let sdkScore = 0;
  let cliScore = 0;

  if (task.isBatchOrPipeline) { sdkScore += 3; reasons.push("Batch/pipeline work suits SDK parallelism"); }
  if (task.isCiCdIntegration) { sdkScore += 3; reasons.push("CI/CD requires non-interactive SDK calls"); }
  if (task.requiresCustomTools) { sdkScore += 2; reasons.push("Custom tool schemas are SDK-native"); }
  if (task.needsDeterministicOutput) { sdkScore += 2; reasons.push("Deterministic output easier with SDK constraints"); }

  if (task.isMultiFileRefactor) { cliScore += 3; reasons.push("Multi-file refactoring needs CLI session context"); }
  if (task.requiresComplexReasoning) { cliScore += 3; reasons.push("Complex reasoning benefits from CLI extended thinking"); }
  if (task.isExploratoryOrCreative) { cliScore += 2; reasons.push("Exploration needs CLI's built-in codebase tools"); }
  if (task.requiresHumanJudgment) { cliScore += 2; reasons.push("Human judgment requires CLI's interactive loop"); }

  const total = sdkScore + cliScore;
  if (total === 0) return { recommendation: "hybrid", confidence: 0.5, reasons: ["No strong signals; hybrid is safest"] };

  const sdkRatio = sdkScore / total;

  if (sdkRatio > 0.65) return { recommendation: "sdk", confidence: sdkRatio, reasons };
  if (sdkRatio < 0.35) return { recommendation: "cli", confidence: 1 - sdkRatio, reasons };
  return { recommendation: "hybrid", confidence: 1 - Math.abs(sdkRatio - 0.5) * 2, reasons };
}
