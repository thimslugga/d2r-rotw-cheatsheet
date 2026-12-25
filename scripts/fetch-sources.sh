#!/usr/bin/env bash
# Download the pinned sources that the build and the tests read. Existing folders are left alone.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."
mkdir -p sources/web/d2lc sources/web/maxroll

fetch() {
  local dir="sources/${1}" repo="${2}" commit="$3" only="${4:-}"
  if [[ -e "${dir}" ]]; then
    echo "${dir} exists, skipped"
    return
  fi
  git init -q "${dir}"
  git -C "${dir}" remote add origin "https://github.com/${repo}"
  if [[ -n "${only}" ]]; then
    git -C "${dir}" sparse-checkout set --no-cone "/${only}/*.json" "/${only}/base/runes.json"
  fi
  git -C "${dir}" fetch -q --depth 1 --filter=blob:none origin "${commit}"
  git -C "${dir}" checkout -q FETCH_HEAD
  echo "${dir} at ${commit}"
}

# Needed by the build. Only the tables in json/ are used; the full checkout is 1.4 GB.
fetch d2data blizzhackers/d2data 51e7826e67515f4a84583ebaa882339aeeb99758 json
fetch original Michaelangel007/d2_cheat_sheet 91144f428e03bddf3868d79b91f1a5f352502042

# Reference and test oracle only.
fetch ias-warren Warren1001/IAS_Calculator dbe56ef1057fa5f8a7b46f6db295368a85ec68a0
fetch speedrun minimapletinytools/d2r-speedrun-cheatsheet aee19d2d0b78bf4516dd34715f35b22709c9309f
fetch zh fcpowerup/d2r-cheat-sheet-zh 3085849a6f01d405a83bb903ded77e8341f780ac

page() {
  if [[ ! -e "${2}" ]]; then
    curl -fsS --retry 2 "${1}" -o "${2}" || echo "could not download ${1} (reference only, the build does not need it)" >&2
  fi
}
page https://d2.lc/IAS/ sources/web/d2lc/index.html
page https://maxroll.gg/d2/resources/attack-speed sources/web/maxroll/attack-speed.html
