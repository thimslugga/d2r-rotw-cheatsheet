#!/usr/bin/env bash
# Download the pinned sources that the build and the tests read.
#
# Usage: fetch-sources.sh [-h]
#
# Folders and files that already exist are left alone. To update one, move it
# away and run this again. A failed download leaves nothing behind.
set -euo pipefail

readonly PROG="${0##*/}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
readonly ROOT
readonly SOURCES="${ROOT}/sources"

# Downloads land here first and move into place when they are complete.
STAGING=""

# Print the help text to stdout. Takes no arguments.
usage() {
  cat <<USAGE
Usage: ${PROG} [-h]

Download the pinned sources into sources/. Existing ones are left alone.

  -h  show this help
USAGE
}

# Print a message to stderr and exit with status 1.
#   $@: the message
die() {
  printf '%s: %s\n' "${PROG}" "$*" >&2
  exit 1
}

# Remove the unfinished downloads. Runs on exit and takes no arguments.
cleanup() {
  if [[ -n "${STAGING}" && -d "${STAGING}" ]]; then
    rm -rf -- "${STAGING}"
  fi
}

# Check out one commit of a GitHub repository.
#   $1: folder below sources/   $2: owner/name   $3: commit
#   rest (optional): only these paths, as sparse-checkout patterns
# Prints what it did. A failed git command ends the script.
fetch_repo() {
  local name=$1 repo=$2 commit=$3
  shift 3
  local target="${SOURCES}/${name}" work="${STAGING}/${name}"
  if [[ -e "${target}" ]]; then
    printf 'sources/%s exists, skipped\n' "${name}"
    return
  fi
  git init -q -- "${work}"
  git -C "${work}" remote add origin "https://github.com/${repo}"
  if [[ $# -gt 0 ]]; then
    git -C "${work}" sparse-checkout set --no-cone "$@"
  fi
  git -C "${work}" fetch -q --depth 1 --filter=blob:none origin "${commit}"
  git -C "${work}" checkout -q FETCH_HEAD
  mv -- "${work}" "${target}"
  printf 'sources/%s at %s\n' "${name}" "${commit}"
}

# Save one web page. The build does not need these, so a failure only warns.
#   $1: URL   $2: file below sources/web/
# Prints what it did, or a warning to stderr. Always returns 0, unless the file cannot be stored.
fetch_page() {
  local url=$1 file=$2
  local target="${SOURCES}/web/${file}" work="${STAGING}/page"
  if [[ -e "${target}" ]]; then
    printf 'sources/web/%s exists, skipped\n' "${file}"
    return
  fi
  if ! curl -fsSL --retry 2 --max-time 60 -o "${work}" -- "${url}"; then
    printf '%s: could not download %s (reference only)\n' "${PROG}" "${url}" >&2
    return
  fi
  mkdir -p -- "${target%/*}"
  mv -- "${work}" "${target}"
  printf 'sources/web/%s\n' "${file}"
}

# Read the options, check the tools and fetch everything that is missing.
#   $@: the command line. Exits with 2 when it is wrong.
main() {
  local opt tool
  while getopts ':h' opt; do
    case "${opt}" in
    h)
      usage
      exit 0
      ;;
    *)
      usage >&2
      exit 2
      ;;
    esac
  done
  shift $((OPTIND - 1))
  if [[ $# -ne 0 ]]; then
    usage >&2
    exit 2
  fi
  for tool in curl git; do
    command -v "${tool}" >/dev/null || die "${tool} is not installed"
  done

  mkdir -p -- "${SOURCES}"
  trap cleanup EXIT
  STAGING="$(mktemp -d -- "${SOURCES}/.fetch.XXXXXX")"

  # Needed by the build. Only the tables are used; the full checkout is 1.4 GB.
  fetch_repo d2data blizzhackers/d2data \
    51e7826e67515f4a84583ebaa882339aeeb99758 \
    '/json/*.json' '/json/base/runes.json' '/json/base/treasureclassex.json' \
    '/pop/d2r-rotw_population.json'
  fetch_repo original Michaelangel007/d2_cheat_sheet \
    91144f428e03bddf3868d79b91f1a5f352502042

  # Reference and test oracle only.
  fetch_repo ias-warren Warren1001/IAS_Calculator \
    dbe56ef1057fa5f8a7b46f6db295368a85ec68a0
  fetch_repo speedrun minimapletinytools/d2r-speedrun-cheatsheet \
    aee19d2d0b78bf4516dd34715f35b22709c9309f
  fetch_repo zh fcpowerup/d2r-cheat-sheet-zh \
    3085849a6f01d405a83bb903ded77e8341f780ac
  fetch_page https://d2.lc/IAS/ d2lc/index.html
  fetch_page https://maxroll.gg/d2/resources/attack-speed \
    maxroll/attack-speed.html
}

main "$@"
