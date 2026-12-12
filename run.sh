#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
command -v java >/dev/null || { echo "Java 17+ is required"; exit 1; }
command -v mvn >/dev/null || { echo "Maven 3.8+ is required"; exit 1; }
java -version 2>&1 | grep -Eq 'version "(17|18|19|2[0-9])' || { echo "Java 17+ is required"; exit 1; }
if [[ -z "${GEMINI_API_KEY:-}" ]]; then
  read -rsp "Paste Gemini API key (required for core AI workflows): " GEMINI_API_KEY
  echo
  export GEMINI_API_KEY
fi
[[ -n "$GEMINI_API_KEY" ]] || { echo "A Gemini API key is required."; exit 1; }
mvn -q test
exec mvn spring-boot:run
