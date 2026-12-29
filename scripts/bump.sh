#!/usr/bin/env bash
# Raise the version in version.properties:  scripts/bump.sh major|minor|small
#   major  2.0.0  a big change to how the app looks or works
#   minor  1.3.0  something new
#   small  1.2.1  a fix or a little polish
set -euo pipefail
cd "$(dirname "$0")/.."
die() { echo "Error: $*" >&2; exit 1; }

OLD=$(sed -n 's/^version=//p' version.properties)
[[ "$OLD" =~ ^([0-9]+)\.([0-9]{1,2})\.([0-9]{1,2})$ ]] || die "version.properties needs a version like 1.2.0"
MAJOR=$((10#${BASH_REMATCH[1]})) MINOR=$((10#${BASH_REMATCH[2]})) SMALL=$((10#${BASH_REMATCH[3]}))
case "${1:-}" in
  major) MAJOR=$((MAJOR + 1)) MINOR=0 SMALL=0 ;;
  minor) MINOR=$((MINOR + 1)) SMALL=0 ;;
  small) SMALL=$((SMALL + 1)) ;;
  *) die "say which part to raise: scripts/bump.sh major|minor|small" ;;
esac
# Android's own version number has room for two digits each.
(( MINOR < 100 && SMALL < 100 )) || die "minor and small stop at 99: raise the part before it instead"
sed -i "s/^version=.*/version=$MAJOR.$MINOR.$SMALL/" version.properties
echo "$OLD -> $MAJOR.$MINOR.$SMALL"
