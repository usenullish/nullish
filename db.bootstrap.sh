#!/usr/bin/env bash
set -euo pipefail
shopt -s nullglob

PRE_DIR="./packages/db/bootstrap/pre"
POST_DIR="./packages/db/bootstrap/post"
OUT_DIR="./packages/db/migrations"

LAST_KEPT_MIGRATION="20261220133257_trigger_check_employments_added_or_deleted_salary_certificate_issued"

SCHEMA_NAME="${1:-schema_init}"

function generate_custom_sql() {
    local dir="$1"

    for filepath in "$dir"/*.sql; do
      filename=$(basename "$filepath" .sql)
      # strip a leading numeric prefix like "0001_"
      name="${filename#*_}"

      echo "Generating migration for: $name"

      sleep 1

      bun --bun drizzle-kit generate --custom --name="$name"

      generated_dir=$(ls -td "$OUT_DIR"/*_"$name" | head -n 1)

      if [ -z "$generated_dir" ]; then
        echo "Could not find generated migration folder for $name" >&2
        exit 1
      fi

      generated_file="$generated_dir/migration.sql"
      cp "$filepath" "$generated_file"

      echo "Wrote content into: $generated_file"

    done
}

# Remove the migrations generated after the last one to keep
for migration_dir in "$OUT_DIR"/*/; do
  if [[ "$(basename "$migration_dir")" > "$LAST_KEPT_MIGRATION" ]]; then
    rm -rf "$migration_dir"
  fi
done

# Custom policies, functions etc. that need to exist
# before the schema migrations with Drizzle finds place.
generate_custom_sql "$PRE_DIR"

sleep 1

# Generate SQL from code
bun --bun drizzle-kit generate --name "$SCHEMA_NAME"

sleep 1

# Additional custom SQL scripts (triggers, seed data, etc.)
generate_custom_sql "$POST_DIR"

bun fmt