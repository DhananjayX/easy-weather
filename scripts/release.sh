#!/usr/bin/env bash
# Publish the Android APK for the version already merged in version.properties:  scripts/release.sh
# Builds and checks the APK first; nothing is tagged or uploaded if that fails.
set -euo pipefail
cd "$(dirname "$0")/.."
source scripts/env.sh
die() { echo "Error: $*" >&2; exit 1; }

[[ $# -eq 0 ]] || die "this takes no version. Change version.properties in a pull request, merge it, then run this"
VERSION=$(sed -n 's/^version=//p' version.properties)
REPO=$(sed -n 's/^repo=//p' version.properties)
[[ "$VERSION" =~ ^[0-9]+\.[0-9]{1,2}\.[0-9]{1,2}$ ]] || die "version.properties needs a version like 1.1.0"
[[ -n "$REPO" ]] || die "version.properties needs repo=owner/name"
[[ -f "$HOME/.config/easy-weather/signing.properties" ]] || die "signing key missing from ~/.config/easy-weather"
[[ "$(git branch --show-current)" == main ]] || die "switch to main first"
[[ -z "$(git status --porcelain)" ]] || die "there are uncommitted changes"
git fetch -q --tags origin
[[ "$(git rev-parse HEAD)" == "$(git rev-parse origin/main)" ]] || die "main differs from GitHub: run 'git pull'"
! git rev-parse -q --verify "refs/tags/v$VERSION" >/dev/null || die "v$VERSION is already released"
gh auth status >/dev/null 2>&1 || die "not logged in to GitHub: run 'gh auth login'"

./gradlew --console=plain -q :app:assembleRelease
mkdir -p build
APK="build/easy-weather-$VERSION.apk"
cp app/build/outputs/apk/release/app-release.apk "$APK"
"$ANDROID_HOME"/build-tools/36.0.0/apksigner verify "$APK"

git tag "v$VERSION"
git push -q origin "v$VERSION"
gh release create "v$VERSION" "$APK" --repo "$REPO" --title "Easy Weather $VERSION" --notes "Tap the .apk file below to install."
echo "Published. Install link: https://github.com/$REPO/releases/latest"
