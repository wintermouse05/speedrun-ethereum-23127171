#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p evidence/tests
for project in challenge-*; do
  echo "Testing $project"
  (cd "$project" && yarn test) 2>&1 | tee "evidence/tests/$project.log"
done
