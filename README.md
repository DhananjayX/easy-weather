# Easy Weather

A small, ad-free weather app for Android and iPhone: hour by hour for 16 days, then daily estimates up to 30 days.
Forecasts come from [Open-Meteo](https://open-meteo.com/) (free for non-commercial use, no key).

## Try it on this computer
    scripts/dev.sh
Open http://localhost:8080 in Chrome. Edit the files in `app/src/main/assets/www` and reload.

## Publish an update
`main` only accepts pull requests, and merging one publishes the app in a minute or two.
Each phone picks it up the next time the app is opened with a connection.

    git switch -c my-change
    git add -A && git commit -m "What changed"
    git push -u origin my-change
    gh pr create --fill
    gh pr merge --squash --delete-branch

### Version numbers
Versions are `major.minor.small`, kept in `version.properties` and shown in the footer. Raise it in the same pull request as the change:

    scripts/bump.sh small   # 1.2.0 -> 1.2.1  a fix or a little polish
    scripts/bump.sh minor   # 1.2.0 -> 1.3.0  something new
    scripts/bump.sh major   # 1.2.0 -> 2.0.0  a big change to how the app looks or works

## Put it on a phone
Open the app's link, `https://<github-name>.github.io/easy-weather/`, then:

- **Android (Chrome):** tap **Install** on the bar at the bottom, or menu (three dots) > Add to Home screen > Install.
- **iPhone (Safari):** Share > Add to Home Screen.

Allow location when asked, or search for a city.

## Optional: Android APK
The same screens can also be built as an Android app file. The web app above doesn't need any of this.

### Try it on a phone over USB
Turn on USB debugging on the phone, plug it in, then:

    source scripts/env.sh
    ./gradlew :app:assembleRelease
    $ANDROID_HOME/platform-tools/adb install -r app/build/outputs/apk/release/app-release.apk

### Publish a new version
Raise the version with `scripts/bump.sh` through a pull request. After it is merged:

    git switch main && git pull
    scripts/release.sh

Phones with the APK show an "Update" banner the next time the app is opened. The GitHub repo must be public for this.

### First install on a family phone
Open the repo's `/releases/latest` page in the phone's browser, tap the `.apk` file, and allow installs from the browser when asked.

### Signing key: back this up
`~/.config/easy-weather/` holds the key that proves updates come from you. It is not in this repo.
Without it, phones refuse updates and everyone has to uninstall and reinstall.

### Setup on a new computer
JDK 17 in `~/Android/jdk-17`, the Android SDK (platform 36, build-tools 36.0.0, platform-tools) in `~/Android/Sdk`, `gh` logged in, and the signing key folder restored.

## License
Copyright © 2026 DhananjayX. Licensed under the [GNU GPL v3](LICENSE): free to use, share and change,
and shared versions must stay under the same license. Weather data is by Open-Meteo.com (CC BY 4.0).
