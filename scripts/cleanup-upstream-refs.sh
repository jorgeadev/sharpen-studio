#!/usr/bin/env bash
# Phase 0 branch and tag cleanup for the Sharpen Studio fork.
# Every branch listed here was checked on 2026-12-05 to be identical to the
# same branch in upscayl/upscayl, so deleting it from the fork loses nothing.
#
# Dry run by default. Pass --apply to actually delete on `origin`.
set -euo pipefail

APPLY=0
[[ "${1:-}" == "--apply" ]] && APPLY=1

run() { if (( APPLY )); then echo "+ $*"; "$@"; else echo "[dry-run] $*"; fi; }

# Kept: main (base), v3 and t/v3 (reference for upstream's next major version).
DELETE_BRANCHES=(
  master
  add-batch-mode
  add-new-lens-view
  add-video-upscaling
  danger-stop
  dependabot/npm_and_yarn/npm_and_yarn-c21a6628ee
  dev-5-polish-ui
  feat/ctrl-v
  fix/viewer-ux
  fix-remember-output-folder
  imrayy/package-updates-and-ui-fixes
  logging
  nayam/add-language-switcher
  nayam/refactor-codebase
  refactor-codebase
  refactor-renderer
  stop-resetting
  suvojit/add-upscayl-cloud-modal
  suvojit/fix-bugs
  suvojit/overwrite-fix
  tanishenigma/BatchUpscayl
  updated-project
  upgrade-codebase
)

# 1. Keep one marker tag for the upstream base release.
if ! git rev-parse -q --verify refs/tags/upstream-base-v2.15.1 >/dev/null; then
  run git tag -a upstream-base-v2.15.1 'v2.15.1^{commit}' -m "Upstream Upscayl v2.15.1 (fork base is a00d55f, 49 commits later)"
fi
run git push origin refs/tags/upstream-base-v2.15.1

# 2. Delete upstream feature branches from the fork.
for b in "${DELETE_BRANCHES[@]}"; do
  run git push origin --delete "$b"
done

# 3. Delete copied upstream release tags (v*) from the fork, remote and local.
for t in $(git ls-remote --tags origin | grep -v '\^{}' | awk '{print $2}' | sed 's#refs/tags/##' | grep '^v'); do
  run git push origin --delete "refs/tags/$t"
  run git tag -d "$t"
done

(( APPLY )) || echo "Dry run only. Re-run with --apply to delete."
