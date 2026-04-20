#!/usr/bin/env bash
# hat-rotation.sh — Execute a feature through 4 hat-based phases using Claude Code CLI.
# Each phase uses a different system prompt (hat) to enforce role separation.
# Usage: ./hat-rotation.sh "feature description"

set -euo pipefail

FEATURE="${1:?Usage: $0 \"feature description\"}"
OUTPUT_DIR=".claude/hats"
mkdir -p "$OUTPUT_DIR"

echo "========================================="
echo "Hat Rotation: ${FEATURE}"
echo "========================================="

# Phase 1: Planner Hat
echo ""
echo "[hat:planner] Analyzing and planning..."
PLAN=$(claude -p "
You are wearing the PLANNER hat. Your only job is to plan, not implement.

Feature request: ${FEATURE}

Produce a numbered implementation plan with:
1. Files to create or modify (full paths)
2. Functions/types to add
3. Dependencies between steps
4. Estimated complexity per step (low/medium/high)

Output ONLY the plan. Do not write any code.
")
echo "$PLAN" > "${OUTPUT_DIR}/01-plan.md"
echo "[hat:planner] Plan saved to ${OUTPUT_DIR}/01-plan.md"

# Phase 2: Builder Hat
echo ""
echo "[hat:builder] Implementing plan..."
BUILD_OUTPUT=$(claude -p "
You are wearing the BUILDER hat. Your only job is to implement, not plan or review.

Implementation plan:
${PLAN}

Implement each step in the plan. Write production-ready code with proper error handling.
Follow existing patterns in the codebase. Do not skip steps.
")
echo "$BUILD_OUTPUT" > "${OUTPUT_DIR}/02-build.md"
echo "[hat:builder] Implementation saved to ${OUTPUT_DIR}/02-build.md"

# Phase 3: Reviewer Hat
echo ""
echo "[hat:reviewer] Reviewing implementation..."
REVIEW=$(claude -p "
You are wearing the REVIEWER hat. Your only job is to find problems, not fix them.

Original plan:
${PLAN}

Implementation output:
${BUILD_OUTPUT}

Review for:
- Logic errors and missed edge cases
- Security vulnerabilities
- Deviations from the plan
- Missing error handling

Rate each finding: CRITICAL / HIGH / MEDIUM / LOW
Output ONLY the review findings.
")
echo "$REVIEW" > "${OUTPUT_DIR}/03-review.md"
echo "[hat:reviewer] Review saved to ${OUTPUT_DIR}/03-review.md"

# Phase 4: Fixer Hat (only if review found issues)
if echo "$REVIEW" | grep -qi "CRITICAL\|HIGH"; then
  echo ""
  echo "[hat:fixer] Fixing critical/high issues..."
  FIX_OUTPUT=$(claude -p "
You are wearing the FIXER hat. Your only job is to fix the issues found in review.

Review findings:
${REVIEW}

Fix ONLY the CRITICAL and HIGH severity issues. Do not refactor, do not add features.
Make minimal, targeted changes. Explain each fix briefly.
")
  echo "$FIX_OUTPUT" > "${OUTPUT_DIR}/04-fixes.md"
  echo "[hat:fixer] Fixes saved to ${OUTPUT_DIR}/04-fixes.md"
else
  echo ""
  echo "[hat:fixer] No critical/high issues found. Skipping fix phase."
fi

echo ""
echo "========================================="
echo "Hat rotation complete. Artifacts in ${OUTPUT_DIR}/"
echo "========================================="
ls -la "${OUTPUT_DIR}/"
