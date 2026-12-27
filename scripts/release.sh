#!/usr/bin/env bash
# Publish a new version:  scripts/release.sh 1.1.0
# Builds and checks the APK first; nothing is committed or uploaded if that fails.
set -euo pipefail
cd "$(dirname "$0")/.."
source scripts/env.sh
die() { echo "Error: $*" >&2; exit 1; }

NEW="${1:-}"
[[ "$NEW" =~ ^[0-9]+\.[0-9]{1,2}\.[0-9]{1,2}$ ]] || die "give a version like 1.1.0"
OLD=$(sed -n 's/^version=//p' version.properties)
[[ "$(printf '%s\n' "$OLD" "$NEW" | sort -V | tail -1)" == "$NEW" ]] || die "$NEW is older than $OLD"
[[ -f "$HOME/.config/easy-weather/signing.properties" ]] || die "signing key missing from ~/.config/easy-weather"
[[ -z "$(git status --porcelain)" ]] || die "commit your changes first"
gh auth status >/dev/null 2>&1 || die "not logged in to GitHub: run 'gh auth login'"
REPO=$(gh repo view --json nameWithOwner --jq .nameWithOwner) || die "this folder has no GitHub repo yet"
git fetch -q --tags origin
! git rev-parse -q --verify "refs/tags/v$NEW" >/dev/null || die "v$NEW is already released"

trap 'git checkout -q -- version.properties; echo "Release stopped; version left at $OLD." >&2' ERR
sed -i "s|^version=.*|version=$NEW|; s|^repo=.*|repo=$REPO|" version.properties
./gradlew --console=plain -q :app:assembleRelease
mkdir -p build
APK="build/easy-weather-$NEW.apk"
cp app/build/outputs/apk/release/app-release.apk "$APK"
"$ANDROID_HOME"/build-tools/36.0.0/apksigner verify "$APK"
trap - ERR

git diff --quiet || git commit -qam "Release $NEW"
git tag "v$NEW"
git push -q origin HEAD "v$NEW"
gh release create "v$NEW" "$APK" --title "Easy Weather $NEW" --notes "Tap the .apk file below to install."
echo "Published. Install link: https://github.com/$REPO/releases/latest"
