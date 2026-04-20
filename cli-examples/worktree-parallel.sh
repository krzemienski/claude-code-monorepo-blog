#!/usr/bin/env bash
# worktree-parallel.sh — Spawn parallel Claude Code CLI sessions across git worktrees.
# Usage: ./worktree-parallel.sh <base-branch> <task1> <task2> [task3...]

set -euo pipefail

BASE_BRANCH="${1:?Usage: $0 <base-branch> <task1> <task2> ...}"
shift
TASKS=("$@")

if [ ${#TASKS[@]} -eq 0 ]; then
  echo "Error: provide at least one task" >&2
  exit 1
fi

WORKTREE_DIR=".claude/worktrees"
PIDS=()
RESULTS=()

cleanup() {
  echo "[parallel] Cleaning up worktrees..."
  for wt in "${WORKTREE_DIR}"/task-*; do
    [ -d "$wt" ] && git worktree remove --force "$wt" 2>/dev/null || true
  done
}
trap cleanup EXIT

mkdir -p "$WORKTREE_DIR"

for i in "${!TASKS[@]}"; do
  task="${TASKS[$i]}"
  branch="task-${i}-$(echo "$task" | tr ' ' '-' | tr '[:upper:]' '[:lower:]' | head -c 30)"
  wt_path="${WORKTREE_DIR}/${branch}"
  result_file="/tmp/claude-result-${i}.txt"

  echo "[parallel] Creating worktree: ${branch}"
  git worktree add -b "$branch" "$wt_path" "$BASE_BRANCH" 2>/dev/null

  (
    cd "$wt_path"
    claude -p "You are working in a git worktree. Complete this task: ${task}" \
      > "$result_file" 2>&1
  ) &

  PIDS+=($!)
  RESULTS+=("$result_file")
done

echo "[parallel] Waiting for ${#PIDS[@]} sessions..."
FAILED=0

for i in "${!PIDS[@]}"; do
  if wait "${PIDS[$i]}"; then
    echo "[parallel] Task $i completed successfully"
  else
    echo "[parallel] Task $i failed" >&2
    FAILED=$((FAILED + 1))
  fi
done

echo ""
echo "========================================="
echo "[parallel] Results Summary"
echo "========================================="
for i in "${!RESULTS[@]}"; do
  echo ""
  echo "--- Task $i: ${TASKS[$i]} ---"
  if [ -f "${RESULTS[$i]}" ]; then
    head -20 "${RESULTS[$i]}"
  else
    echo "(no output)"
  fi
done

exit "$FAILED"
