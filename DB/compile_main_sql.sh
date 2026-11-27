#!/usr/bin/env bash
set -euo pipefail

# Base directory: directory of this script plus sql_init
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BASE_DIR="$SCRIPT_DIR/sql_init"

# Allow overriding input/output via arguments; defaults match previous behavior
INPUT_FILE="main.sql"
OUTPUT_FILE="main_compiled._sql_"

# Track already processed files to prevent infinite recursion on circular includes
declare -A SEEN

expand_ir() {
  local file="$1"
  local path="$BASE_DIR/$file"
  path="${path%$'\r'}"
  path="${path%$'\n'}"

  if [[ ! -f "$path" ]]; then
    echo "File not found: #${path}#" > /dev/stderr
    exit 2;
  fi

  if [[ -n "${SEEN[$path]:-}" ]]; then
    echo "Error - file already included (cycle prevention): $file" > /dev/stderr
    exit 1;
  fi
  SEEN[$path]=1

  # Read file line by line
  while IFS= read -r line || [[ -n "$line" ]]; do
    # Match lines starting with \ir followed by a relative path
    if [[ "$line" =~ ^\\ir[[:space:]]+(.+)$ ]]; then
      local rel="${BASH_REMATCH[1]}"
      # Recursively expand included file
      expand_ir "$rel"
      printf "\n\n"
    else
      # Pass-through normal line
      echo "$line"
    fi
  done < "$path"
}



#########################################
# NEW SECTION: Verify all \ir inclusions #
#########################################
echo "Looking for missing inclusions in $INPUT_FILE from $BASE_DIR ..."

main_path="$BASE_DIR/$INPUT_FILE"

# Iterate over every file under BASE_DIR (except OUTPUT_FILE)
while IFS= read -r file; do
  rel_path="${file#"$BASE_DIR"/}"

  # Skip the main.sql and output file itself
  if [[ "$rel_path" == "$INPUT_FILE" || "$rel_path" == "$OUTPUT_FILE" ]]; then
    continue
  fi
  echo "Verifying inclusion of: '$rel_path'"

  # Safely escape regex metacharacters in the relative path
  safe_rel_path="$(printf '%s\n' "$rel_path" | sed 's/[][\.^$*+?{}|()\/]/\\&/g')"

  if ! grep -Eq "^\\\ir[[:space:]]+$safe_rel_path([[:space:]]*$|$)" "$main_path"; then
    echo "Missing inclusion: \\ir $rel_path"
    exit 3
  fi
done < <(find "$BASE_DIR" -type f -name '*.sql')

echo "All files under $BASE_DIR are included in $INPUT_FILE"


# Generate output
expand_ir "$INPUT_FILE" > "$BASE_DIR/$OUTPUT_FILE"

echo "Generated $OUTPUT_FILE"