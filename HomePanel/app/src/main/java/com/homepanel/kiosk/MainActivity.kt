package com.homepanel.kiosk

import android.Manifest
import android.annotation.SuppressLint
import android.app.ActivityManager
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.text.InputType
import android.util.Log
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.TextClock
import android.widget.TextView
import androidx.activity.addCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import kotlin.concurrent.thread
import kotlin.random.Random

class MainActivity : AppCompatActivity(), KioskState.Controller {

    private lateinit var prefs: Prefs
    private lateinit var web: WebView
    private lateinit var saver: FrameLayout
    private lateinit var clock: TextClock
    private lateinit var errorView: TextView
    private val handler = Handler(Looper.getMainLooper())

    private var lastInteraction = SystemClock.elapsedRealtime()
    private var asleep = false
    private var swallowGesture = false
    private var loadedUrl: String? = null
    private var loadFailed = false
    private var retryDelayMs = RETRY_MIN_MS

    private var tapCount = 0
    private var firstTapMs = 0L

    private var cameraProvider: ProcessCameraProvider? = null
    private var cameraExecutor: ExecutorService? = null
    private var motion: MotionDetector? = null
    private var motionSensitivity = -1
    private var askedCamera = false
    private var lastWebhookMs = 0L
    private var ticks = 0

    /** True while the full HA interface is showing after a two-finger swipe down. */
    private var fullUi = false
    private var swipeStartY = -1f
    private var swipeFired = false

    private val cameraPermission =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            if (granted && prefs.motionEnabled) startMotion()
        }

    // ---------------------------------------------------------------- lifecycle

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        prefs = Prefs(this)
        setContentView(R.layout.activity_main)
        web = findViewById(R.id.web)
        saver = findViewById(R.id.saver)
        clock = findViewById(R.id.clock)
        errorView = findViewById(R.id.error)

        // Show over the lock screen and turn the display on when woken.
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        } else {
            @Suppress("DEPRECATION")
            window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
        }
        if (Build.VERSION.SDK_INT >= 28) {
            window.attributes = window.attributes.apply {
                layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        setupWebView()
        onBackPressedDispatcher.addCallback(this) { if (web.canGoBack()) web.goBack() }
        KioskState.controller = this
    }

    override fun onResume() {
        super.onResume()
        applyPrefs()
        hideSystemUi()
        startLockTaskIfWanted()
        // Someone pressed the power button while the screen was off: show the dashboard.
        if (asleep && prefs.saverMode == "off") wake()
        lastInteraction = SystemClock.elapsedRealtime()
        handler.removeCallbacks(tick)
        handler.post(tick)
    }

    override fun onPause() {
        super.onPause()
        handler.removeCallbacks(tick)
        CookieManager.getInstance().flush()
    }

    override fun onDestroy() {
        if (KioskState.controller === this) KioskState.controller = null
        handler.removeCallbacksAndMessages(null)
        stopMotion()
        (web.parent as? ViewGroup)?.removeView(web)
        web.destroy()
        super.onDestroy()
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) hideSystemUi()
    }

    private fun applyPrefs() {
        requestedOrientation = when (prefs.orientation) {
            "portrait" -> ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT
            "landscape" -> ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
            else -> ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        }
        clock.visibility = if (prefs.saverClock) View.VISIBLE else View.GONE
        if (loadedUrl != prefs.url) load(prefs.url)
        applyBrightness()
        if (prefs.motionEnabled) ensureMotion() else stopMotion()
    }

    private fun hideSystemUi() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        WindowInsetsControllerCompat(window, window.decorView).apply {
            hide(WindowInsetsCompat.Type.systemBars())
            systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        }
    }

    private fun startLockTaskIfWanted() {
        val am = getSystemService(ActivityManager::class.java)
        val locked = am.lockTaskModeState != ActivityManager.LOCK_TASK_MODE_NONE
        try {
            if (prefs.lockTask && !locked) startLockTask()
        } catch (e: Exception) {
            Log.w(TAG, "lock task unavailable", e)
        }
    }

    // ---------------------------------------------------------------- web view

    @SuppressLint("SetJavaScriptEnabled")
    private fun setupWebView() {
        web.setBackgroundColor(Color.BLACK)
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            cacheMode = WebSettings.LOAD_DEFAULT
            useWideViewPort = true
            loadWithOverviewMode = true
            setSupportZoom(false)
            builtInZoomControls = false
        }
        CookieManager.getInstance().apply {
            setAcceptCookie(true)
            setAcceptThirdPartyCookies(web, true)
        }
        web.webChromeClient = WebChromeClient()
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = false

            override fun onPageStarted(view: WebView, url: String, favicon: android.graphics.Bitmap?) {
                KioskState.currentUrl = url
            }

            override fun onPageFinished(view: WebView, url: String) {
                applyKiosk()
                if (!loadFailed) {
                    errorView.visibility = View.GONE
                    retryDelayMs = RETRY_MIN_MS
                }
                CookieManager.getInstance().flush()
            }

            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                if (request.isForMainFrame) showError(error.description.toString())
            }

            override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, response: WebResourceResponse) {
                if (request.isForMainFrame && response.statusCode >= 500) showError("HTTP ${response.statusCode}")
            }

            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                // The page crashed or Android reclaimed its memory: start fresh instead of crashing the app.
                Log.w(TAG, "web renderer gone, recreating")
                (view.parent as? ViewGroup)?.removeView(view)
                view.destroy()
                recreate()
                return true
            }
        }
    }

    private fun load(url: String) {
        loadedUrl = url
        loadFailed = false
        handler.removeCallbacks(retry)
        web.loadUrl(url)
    }

    private val retry = Runnable { load(prefs.url) }

    private fun showError(message: String) {
        loadFailed = true
        val seconds = retryDelayMs / 1000
        errorView.text = "Can't reach Home Assistant\n$message\n\nRetrying in ${seconds}s…\n\n" +
            "Tap the top-left corner 5 times for settings."
        errorView.visibility = View.VISIBLE
        handler.removeCallbacks(retry)
        handler.postDelayed(retry, retryDelayMs)
        retryDelayMs = (retryDelayMs * 2).coerceAtMost(RETRY_MAX_MS)
    }

    // ---------------------------------------------------------------- touch, idle, screensaver

    override fun dispatchTouchEvent(ev: MotionEvent): Boolean {
        if (ev.actionMasked == MotionEvent.ACTION_DOWN) {
            lastInteraction = SystemClock.elapsedRealtime()
            if (asleep) {
                // The touch that wakes the screen must not press a button underneath.
                swallowGesture = true
                wake()
            } else {
                swallowGesture = false
                countSecretTap(ev)
            }
        }
        if (swallowGesture) {
            if (ev.actionMasked == MotionEvent.ACTION_UP || ev.actionMasked == MotionEvent.ACTION_CANCEL) swallowGesture = false
            return true
        }
        trackTwoFingerSwipe(ev)
        return super.dispatchTouchEvent(ev)
    }

    /** Two fingers dragged down about 2 cm shows the full HA interface. */
    private fun trackTwoFingerSwipe(ev: MotionEvent) {
        when (ev.actionMasked) {
            MotionEvent.ACTION_POINTER_DOWN -> if (ev.pointerCount == 2) {
                swipeStartY = (ev.getY(0) + ev.getY(1)) / 2f
                swipeFired = false
            }
            MotionEvent.ACTION_MOVE -> if (ev.pointerCount == 2 && swipeStartY >= 0 && !swipeFired) {
                val dy = (ev.getY(0) + ev.getY(1)) / 2f - swipeStartY
                if (dy > 120 * resources.displayMetrics.density) {
                    swipeFired = true
                    showFullUi()
                }
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> swipeStartY = -1f
        }
    }

    private fun applyKiosk() {
        if (prefs.hideHaMenus) web.evaluateJavascript(KioskScript.apply(!fullUi), null)
    }

    private fun showFullUi() {
        if (!prefs.hideHaMenus || fullUi) return
        fullUi = true
        applyKiosk()
        val mins = prefs.fullUiTimeoutSec / 60
        android.widget.Toast.makeText(this,
            "Full Home Assistant. Back to your dashboard after $mins min idle.", android.widget.Toast.LENGTH_LONG).show()
    }

    private fun returnToDashboard() {
        fullUi = false
        if (web.url?.trimEnd('/') != prefs.url.trimEnd('/')) load(prefs.url)
        applyKiosk()
    }

    private fun countSecretTap(ev: MotionEvent) {
        val corner = 80 * resources.displayMetrics.density
        if (ev.x > corner || ev.y > corner) { tapCount = 0; return }
        val now = SystemClock.elapsedRealtime()
        if (tapCount == 0 || now - firstTapMs > 3000) { tapCount = 0; firstTapMs = now }
        if (++tapCount >= 5) {
            tapCount = 0
            openSettings()
        }
    }

    private val tick = object : Runnable {
        override fun run() {
            val idleMs = SystemClock.elapsedRealtime() - lastInteraction
            if (fullUi && idleMs > prefs.fullUiTimeoutSec * 1000L) returnToDashboard()
            // HA re-renders as it navigates, so keep its menus hidden.
            else if (!fullUi && !loadFailed) applyKiosk()
            val timeout = prefs.idleTimeoutSec
            if (!asleep && timeout > 0 && idleMs > timeout * 1000L) sleep()
            // Nudge the clock every minute so nothing burns into OLED screens.
            if (asleep && ++ticks % 60 == 0) moveClock()
            handler.postDelayed(this, 1000)
        }
    }

    private fun moveClock() {
        val maxX = ((saver.width - clock.width) / 2f).coerceAtLeast(0f)
        val maxY = ((saver.height - clock.height) / 2f).coerceAtLeast(0f)
        clock.translationX = if (maxX > 0) Random.nextFloat() * 2 * maxX - maxX else 0f
        clock.translationY = if (maxY > 0) Random.nextFloat() * 2 * maxY - maxY else 0f
    }

    private fun applyBrightness() {
        val lp = window.attributes
        lp.screenBrightness = when {
            asleep -> (prefs.saverBrightness / 100f).coerceAtLeast(0.004f)
            KioskState.brightnessOverride >= 0 -> (KioskState.brightnessOverride / 100f).coerceAtLeast(0.004f)
            prefs.useSystemBrightness -> WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE
            else -> prefs.activeBrightness / 100f
        }
        window.attributes = lp
    }

    // ---------------------------------------------------------------- controller (also used by the API)

    override fun sleep() {
        if (asleep) return
        if (fullUi) returnToDashboard()
        asleep = true
        ticks = 0
        KioskState.screen = "off"
        saver.visibility = View.VISIBLE
        moveClock()
        applyBrightness()
        // "off" lets Android's own screen timeout switch the display off.
        if (prefs.saverMode == "off") window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        motion?.suppressUntilMs = SystemClock.elapsedRealtime() + 1500
    }

    override fun wake() {
        lastInteraction = SystemClock.elapsedRealtime()
        val pm = getSystemService(PowerManager::class.java)
        if (!pm.isInteractive) {
            @Suppress("DEPRECATION")
            pm.newWakeLock(
                PowerManager.SCREEN_BRIGHT_WAKE_LOCK or PowerManager.ACQUIRE_CAUSES_WAKEUP,
                "HomePanel:wake"
            ).acquire(3000)
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        if (!asleep) return
        asleep = false
        KioskState.screen = "on"
        saver.visibility = View.GONE
        applyBrightness()
        motion?.suppressUntilMs = SystemClock.elapsedRealtime() + 2000
    }

    override fun showDashboard() = returnToDashboard()

    override fun reload() {
        if (loadFailed || web.url == null) load(prefs.url) else web.reload()
    }

    override fun navigate(target: String) {
        val url = if (target.startsWith("/")) {
            val base = Uri.parse(prefs.url)
            "${base.scheme}://${base.encodedAuthority}$target"
        } else target
        load(url)
        wake()
    }

    override fun setBrightness(percent: Int) {
        KioskState.brightnessOverride = percent
        applyBrightness()
    }

    // ---------------------------------------------------------------- motion

    private fun ensureMotion() {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            if (!askedCamera) {
                askedCamera = true
                cameraPermission.launch(Manifest.permission.CAMERA)
            }
            return
        }
        startMotion()
    }

    private fun startMotion() {
        val sensitivity = prefs.motionSensitivity
        if (motion != null && motionSensitivity == sensitivity) return
        stopMotion()
        val executor = Executors.newSingleThreadExecutor().also { cameraExecutor = it }
        val detector = MotionDetector(sensitivity) { handler.post { onMotion() } }
        motion = detector
        motionSensitivity = sensitivity

        val future = ProcessCameraProvider.getInstance(this)
        future.addListener({
            if (motion !== detector) return@addListener
            try {
                val provider = future.get()
                cameraProvider = provider
                val selector = if (provider.hasCamera(CameraSelector.DEFAULT_FRONT_CAMERA))
                    CameraSelector.DEFAULT_FRONT_CAMERA else CameraSelector.DEFAULT_BACK_CAMERA
                val analysis = ImageAnalysis.Builder()
                    .setResolutionSelector(
                        ResolutionSelector.Builder().setResolutionStrategy(
                            ResolutionStrategy(
                                android.util.Size(320, 240),
                                ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER
                            )
                        ).build()
                    )
                    .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                    .build()
                    .also { it.setAnalyzer(executor, detector) }
                provider.unbindAll()
                // Bound to this screen's lifecycle: the camera stops whenever the display is off.
                provider.bindToLifecycle(this, selector, analysis)
            } catch (e: Exception) {
                Log.w(TAG, "camera unavailable, motion wake disabled", e)
            }
        }, ContextCompat.getMainExecutor(this))
    }

    private fun stopMotion() {
        cameraProvider?.unbindAll()
        cameraExecutor?.shutdown()
        cameraExecutor = null
        motion = null
        motionSensitivity = -1
    }

    private fun onMotion() {
        KioskState.lastMotionMs = System.currentTimeMillis()
        lastInteraction = SystemClock.elapsedRealtime()
        if (asleep) wake()
        sendMotionWebhook()
    }

    private fun sendMotionWebhook() {
        val url = prefs.webhookUrl
        if (url.isEmpty()) return
        val now = SystemClock.elapsedRealtime()
        if (now - lastWebhookMs < WEBHOOK_INTERVAL_MS) return
        lastWebhookMs = now
        val body = JSONObject().put("device", prefs.deviceName).put("event", "motion").toString()
        thread(isDaemon = true) {
            try {
                (URL(url).openConnection() as HttpURLConnection).run {
                    requestMethod = "POST"
                    connectTimeout = 4000
                    readTimeout = 4000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                    outputStream.use { it.write(body.toByteArray()) }
                    responseCode
                    disconnect()
                }
            } catch (e: Exception) {
                Log.w(TAG, "motion webhook failed", e)
            }
        }
    }

    // ---------------------------------------------------------------- settings

    private fun openSettings() {
        val pin = prefs.pin
        if (pin.isEmpty()) {
            startActivity(Intent(this, SettingsActivity::class.java))
            return
        }
        val input = EditText(this).apply {
            inputType = InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_VARIATION_PASSWORD
            hint = "PIN"
        }
        AlertDialog.Builder(this)
            .setTitle("Enter settings PIN")
            .setView(input)
            .setPositiveButton("Open") { _, _ ->
                if (input.text.toString() == pin) startActivity(Intent(this, SettingsActivity::class.java))
            }
            .setNegativeButton("Cancel", null)
            .setOnDismissListener { hideSystemUi() }
            .show()
    }

    private companion object {
        const val TAG = "HomePanel"
        const val RETRY_MIN_MS = 5_000L
        const val RETRY_MAX_MS = 60_000L
        const val WEBHOOK_INTERVAL_MS = 15_000L
    }
}
