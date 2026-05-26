#!/usr/bin/env bash

set -euo pipefail

WEB_URL="${WEB_URL:-http://localhost:3000}"
TMP_DIR="$(mktemp -d)"
COOKIE_JAR="$TMP_DIR/cookies.txt"
UPLOAD_FILE="$TMP_DIR/smoke.txt"

cleanup() {
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

timestamp="$(date +%s)"
email="smoke-${timestamp}@example.com"
password="SmokePass123"
name="Smoke User"

echo "Running smoke flow against ${WEB_URL}"

register_response="$(
  curl -sS -c "$COOKIE_JAR" -X POST "${WEB_URL}/api/auth/register" \
    -H 'Content-Type: application/json' \
    --data "{\"name\":\"${name}\",\"email\":\"${email}\",\"password\":\"${password}\"}"
)"

if [[ "$register_response" != *"success"* ]]; then
  echo "Registration failed: $register_response"
  exit 1
fi

kb_response="$(
  curl -sS -b "$COOKIE_JAR" -X POST "${WEB_URL}/api/proxy/knowledge-bases" \
    -H 'Content-Type: application/json' \
    --data "{\"name\":\"Smoke KB ${timestamp}\"}"
)"

knowledge_base_id="$(python3 -c 'import json,sys; print(json.loads(sys.argv[1])["id"])' "$kb_response")"
echo "Created knowledge base: ${knowledge_base_id}"

cat > "$UPLOAD_FILE" <<EOF
The board approved the 2026 operating plan.
Revenue guidance is 14.2 million dollars with hiring focused on platform engineering.
EOF

upload_response="$(
  curl -sS -b "$COOKIE_JAR" -X POST "${WEB_URL}/api/proxy/documents/upload" \
    -F "knowledge_base_id=${knowledge_base_id}" \
    -F "file=@${UPLOAD_FILE};type=text/plain"
)"

document_id="$(python3 -c 'import json,sys; print(json.loads(sys.argv[1])["document"]["id"])' "$upload_response")"
echo "Uploaded document: ${document_id}"

status=""
for _ in $(seq 1 30); do
  docs_response="$(curl -sS -b "$COOKIE_JAR" "${WEB_URL}/api/proxy/documents?knowledge_base_id=${knowledge_base_id}")"
  status="$(python3 -c 'import json,sys; print(json.loads(sys.argv[1])[0]["status"])' "$docs_response")"
  echo "Document status: ${status}"
  if [[ "$status" == "completed" ]]; then
    break
  fi
  if [[ "$status" == "failed" ]]; then
    echo "Document processing failed: $docs_response"
    exit 1
  fi
  sleep 2
done

if [[ "$status" != "completed" ]]; then
  echo "Document did not complete processing in time"
  exit 1
fi

chat_response="$(
  curl -sS -b "$COOKIE_JAR" -X POST "${WEB_URL}/api/proxy/conversations/chat" \
    -H 'Content-Type: application/json' \
    --data "{\"knowledge_base_id\":\"${knowledge_base_id}\",\"message\":\"What revenue guidance is in this knowledge base?\"}"
)"

assistant_message="$(python3 -c 'import json,sys; print(json.loads(sys.argv[1])["assistant_message"]["content"])' "$chat_response")"
echo "Assistant reply:"
echo "$assistant_message"

echo "Smoke flow completed successfully."
