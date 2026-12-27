import java.util.Properties

plugins { id("com.android.application") }

fun load(f: File) = Properties().apply { if (f.exists()) f.inputStream().use { load(it) } }

val info = load(rootProject.file("version.properties"))
val appVersion: String = info.getProperty("version")
val (major, minor, patch) = appVersion.split(".").map { it.toInt() }

// The signing key lives outside the repo. See README.
val keyDir = File(System.getProperty("user.home"), ".config/easy-weather")
val signing = load(File(keyDir, "signing.properties"))

android {
    namespace = "app.easyweather"
    compileSdk = 36
    defaultConfig {
        applicationId = "app.easyweather"
        minSdk = 26
        targetSdk = 36
        versionName = appVersion
        versionCode = major * 10000 + minor * 100 + patch
        buildConfigField("String", "UPDATE_REPO", "\"${info.getProperty("repo", "")}\"")
    }
    buildFeatures { buildConfig = true }
    if (!signing.isEmpty) {
        signingConfigs.create("release") {
            storeFile = File(keyDir, "release.jks")
            storePassword = signing.getProperty("password")
            keyAlias = "easyweather"
            keyPassword = signing.getProperty("password")
        }
        buildTypes.getByName("release").signingConfig = signingConfigs.getByName("release")
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("androidx.webkit:webkit:1.14.0")
    implementation("androidx.core:core:1.16.0")
}
