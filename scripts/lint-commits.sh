#!/usr/bin/env bash
# Check the message of every commit after a base with `just lint-commit`.
#
# Usage: lint-commits.sh [-h] BASE
#
# The commit-msg hook protects only the clones that installed it. CI runs this
# for the commits of a pull request or a push. Merge commits are left out.
set -euo pipefail

readonly PROG="${0##*/}"
# Dependabot writes long bodies that nobody can edit, so only its subject counts.
readonly DEPENDABOT="49699333+dependabot[bot]@users.noreply.github.com"

MESSAGE=""

# Print the help text to stdout. Takes no arguments.
usage() {
  cat <<USAGE
Usage: ${PROG} [-h] BASE

Check the message of every commit after BASE, up to HEAD. When the repository
does not have BASE, as after a forced push, only HEAD is checked.

  -h  show this help
USAGE
}

# Remove the message file. Runs on exit and takes no arguments.
# shellcheck disable=SC2329 # the trap in main calls it
cleanup() {
  [[ -z "${MESSAGE}" ]] || rm -f -- "${MESSAGE}"
}

# Print the hashes of the commits to check to stdout, oldest first.
#   $1: the base
commits_after() {
  local base="$1"
  if git cat-file -e "${base}^{commit}" 2>/dev/null; then
    git rev-list --reverse --no-merges "${base}..HEAD"
  else
    printf '%s: no commit %s here, checking HEAD only\n' "${PROG}" "${base}" >&2
    git rev-list --no-merges --max-count=1 HEAD
  fi
}

# Check one message. Returns 1 when it breaks a rule or cannot be read.
#   $1: the hash of the commit
check_commit() {
  local sha="$1" author format="%B"
  author="$(git log -1 --format=%ae "${sha}")" || return 1
  if [[ "${author}" == "${DEPENDABOT}" ]]; then
    format="%s"
  fi
  git log -1 --format="${format}" "${sha}" >"${MESSAGE}" || return 1
  git log -1 --format='%h %s' "${sha}"
  just lint-commit "${MESSAGE}"
}

main() {
  if [[ "${1:-}" == "-h" ]]; then
    usage
    exit 0
  fi
  if [[ $# -ne 1 || -z "$1" ]]; then
    usage >&2
    exit 2
  fi

  local commits sha status=0
  commits="$(commits_after "$1")"
  MESSAGE="$(mktemp)"
  trap cleanup EXIT
  while read -r sha; do
    [[ -n "${sha}" ]] || continue
    # Every step of check_commit handles its own failure.
    # shellcheck disable=SC2310
    check_commit "${sha}" || status=1
  done <<<"${commits}"
  exit "${status}"
}

main "$@"
