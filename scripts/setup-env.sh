#!/usr/bin/env bash
# Creates or completes the git-ignored .env file with the local development secrets: a random JWT signing key
# and a random owner password. It only ADDS keys that are missing or empty and never changes a value you already
# have, so it is safe to run again. Used by `make setup`.
#
#   bash scripts/setup-env.sh [path-to-env-file]      (default: .env in the current folder)

set -euo pipefail

ENV_FILE="${1:-.env}"
touch "$ENV_FILE"

# If the file does not end with a newline, add one, or the first new key would be glued to the last line.
if [ -s "$ENV_FILE" ] && [ -n "$(tail -c1 "$ENV_FILE")" ]; then
  echo >> "$ENV_FILE"
fi

added=""
owner_password=""

add_if_missing() {
  local key="$1" value="$2"
  # "KEY=" followed by at least one character: an empty value counts as missing.
  if ! grep -qE "^${key}=." "$ENV_FILE"; then
    echo "${key}=${value}" >> "$ENV_FILE"
    added="${added} ${key}"
    return 0
  fi
  return 1
}

add_if_missing JWT_SECRET "$(openssl rand -hex 32)" || true
add_if_missing OWNER_EMAIL "owner@hale.local" || true
# Local development publishes the API description (http://localhost:8080/swagger-ui.html). A deployed site leaves this unset.
add_if_missing OPENAPI_ENABLED "true" || true
# Letters and digits only: .env values are read as plain KEY=VALUE, so no quotes or symbols to trip over.
password="$(openssl rand -base64 24 | tr -d '/+=\n' | cut -c1-20)"
if add_if_missing OWNER_PASSWORD "$password"; then
  owner_password="$password"
fi

if [ -z "$added" ]; then
  echo "$ENV_FILE already has JWT_SECRET, OWNER_EMAIL, OWNER_PASSWORD and OPENAPI_ENABLED. Nothing changed."
else
  echo "Added to $ENV_FILE:${added}"
fi

if [ -n "$owner_password" ]; then
  owner_email="$(grep -E '^OWNER_EMAIL=' "$ENV_FILE" | tail -1 | cut -d= -f2-)"
  echo
  echo "Dashboard login for local development (also kept in $ENV_FILE):"
  echo "  email:    ${owner_email}"
  echo "  password: ${owner_password}"
  echo "The owner account is created when the backend first starts. Changing these later does not change it."
fi
