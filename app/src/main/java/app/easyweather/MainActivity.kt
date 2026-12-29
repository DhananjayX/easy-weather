package app.easyweather

import android.Manifest.permission.ACCESS_COARSE_LOCATION
import android.Manifest.permission.ACCESS_FINE_LOCATION
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager.PERMISSION_GRANTED
import android.net.Uri
import android.os.Bundle
import android.webkit.GeolocationPermissions
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader

/** Shows the bundled web screens. Everything the user sees is in assets/www. */
class MainActivity : Activity() {
    private lateinit var web: WebView
    private var pendingLocation: ((Boolean) -> Unit)? = null

    @SuppressLint("SetJavaScriptEnabled") // Only our own bundled pages load here.
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this)
        web.setBackgroundColor(getColor(R.color.background))
        val root = FrameLayout(this).apply {
            setBackgroundColor(getColor(R.color.background))
            addView(web)
        }
        // Keep content clear of the status bar, navigation bar, notch and keyboard.
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val i = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime()
            )
            view.setPadding(i.left, i.top, i.right, i.bottom)
            WindowInsetsCompat.CONSUMED
        }
        setContentView(root)

        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.addJavascriptInterface(ShareMenu(), "AndroidShare")

        // Serving the files from an https address (never sent to the network) is what makes GPS available.
        val assets = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest) =
                assets.shouldInterceptRequest(request.url)

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (request.url.host == HOST) return false
                try {
                    startActivity(Intent(Intent.ACTION_VIEW, request.url))
                } catch (_: ActivityNotFoundException) { /* No browser installed. */ }
                return true
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onGeolocationPermissionsShowPrompt(origin: String, callback: GeolocationPermissions.Callback) {
                withLocationPermission { granted -> callback.invoke(origin, granted, false) }
            }
        }

        web.loadUrl(
            Uri.Builder().scheme("https").authority(HOST).path("/assets/www/index.html")
                .appendQueryParameter("v", BuildConfig.VERSION_NAME)
                .appendQueryParameter("repo", BuildConfig.UPDATE_REPO)
                .build().toString()
        )
    }

    /** Opens the phone's share menu for the Share button in share.js. Web pages inside an app have none of their own. */
    private inner class ShareMenu {
        @JavascriptInterface
        fun share(title: String, text: String) = runOnUiThread {
            val message = Intent(Intent.ACTION_SEND).setType("text/plain")
                .putExtra(Intent.EXTRA_SUBJECT, title).putExtra(Intent.EXTRA_TEXT, text)
            startActivity(Intent.createChooser(message, null))
        }
    }

    private fun hasLocation() = checkSelfPermission(ACCESS_COARSE_LOCATION) == PERMISSION_GRANTED

    private fun withLocationPermission(then: (Boolean) -> Unit) {
        if (hasLocation()) return then(true)
        pendingLocation?.invoke(false)
        pendingLocation = then
        requestPermissions(arrayOf(ACCESS_COARSE_LOCATION, ACCESS_FINE_LOCATION), 1)
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        pendingLocation?.invoke(hasLocation())
        pendingLocation = null
    }

    @Deprecated("Simple and still supported while the manifest opts out of predictive back")
    override fun onBackPressed() {
        // The place picker adds a history entry, so Back closes it before leaving the app.
        if (web.canGoBack()) web.goBack() else @Suppress("DEPRECATION") super.onBackPressed()
    }

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }

    private companion object {
        const val HOST = WebViewAssetLoader.DEFAULT_DOMAIN
    }
}
