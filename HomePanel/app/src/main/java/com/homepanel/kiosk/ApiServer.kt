package com.homepanel.kiosk

import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.ConnectivityManager
import android.net.Uri
import android.os.BatteryManager
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.util.Log
import org.json.JSONObject
import java.net.Inet4Address
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import java.util.concurrent.Executors
import kotlin.concurrent.thread

/**
 * Tiny HTTP server so Home Assistant can control the panel.
 *
 *   GET  /api/status                    battery, screen state, current page, last motion
 *   POST /api/screen/on | /api/screen/off
 *   POST /api/reload
 *   POST /api/navigate?url=/dashboard-cams/0   (a path is joined to the dashboard's host)
 *   POST /api/brightness?value=0..100         (-1 returns to the settings value)
 *
 * GET works for every endpoint too, so you can test from a browser.
 * When a token is set, send "Authorization: Bearer <token>" or ?token=<token>.
 */
class ApiServer(private val context: Context, private val port: Int, private val token: String) {
    private val main = Handler(Looper.getMainLooper())
    private val pool = Executors.newFixedThreadPool(4)
    @Volatile private var socket: ServerSocket? = null
    @Volatile private var running = false

    fun start() {
        running = true
        thread(name = "panel-api", isDaemon = true) {
            try {
                val s = ServerSocket().apply { reuseAddress = true; bind(InetSocketAddress(port)) }
                socket = s
                Log.i(TAG, "API listening on port $port")
                while (running) {
                    val client = s.accept()
                    pool.execute { handle(client) }
                }
            } catch (e: Exception) {
                if (running) Log.e(TAG, "API server stopped", e)
            }
        }
    }

    fun stop() {
        running = false
        try { socket?.close() } catch (_: Exception) {}
        pool.shutdownNow()
    }

    private fun handle(client: Socket) {
        try {
            client.use { s ->
                s.soTimeout = 5000
                val reader = s.getInputStream().bufferedReader()
                val parts = (reader.readLine() ?: return).split(" ")
                if (parts.size < 2) return
                var auth: String? = null
                while (true) {
                    val line = reader.readLine() ?: break
                    if (line.isEmpty()) break
                    val i = line.indexOf(':')
                    if (i > 0 && line.substring(0, i).trim().equals("Authorization", ignoreCase = true)) {
                        auth = line.substring(i + 1).trim()
                    }
                }
                val (code, body) = route(Uri.parse("http://panel" + parts[1]), auth)
                val bytes = body.toByteArray()
                val out = s.getOutputStream()
                out.write(
                    ("HTTP/1.1 $code ${reason(code)}\r\n" +
                        "Content-Type: application/json\r\n" +
                        "Content-Length: ${bytes.size}\r\n" +
                        "Connection: close\r\n\r\n").toByteArray()
                )
                out.write(bytes)
                out.flush()
            }
        } catch (e: Exception) {
            Log.w(TAG, "request failed", e)
        }
    }

    private fun route(uri: Uri, auth: String?): Pair<Int, String> {
        if (token.isNotEmpty()) {
            val given = auth?.removePrefix("Bearer")?.trim() ?: uri.getQueryParameter("token")
            if (given != token) return 401 to """{"error":"unauthorized"}"""
        }
        val c = KioskState.controller
        fun command(block: (KioskState.Controller) -> Unit): Pair<Int, String> {
            if (c == null) return 503 to """{"error":"panel not running"}"""
            main.post { block(c) }
            return 200 to """{"ok":true}"""
        }
        return when (uri.path?.trimEnd('/')) {
            "/api/status" -> 200 to status()
            "/api/screen/on", "/api/wake" -> command { it.wake() }
            "/api/screen/off", "/api/sleep" -> command { it.sleep() }
            "/api/reload" -> command { it.reload() }
            "/api/dashboard" -> command { it.showDashboard() }
            "/api/navigate" -> {
                val target = uri.getQueryParameter("url") ?: return 400 to """{"error":"missing url"}"""
                command { it.navigate(target) }
            }
            "/api/brightness" -> {
                val v = uri.getQueryParameter("value")?.toIntOrNull()
                    ?: return 400 to """{"error":"missing value"}"""
                command { it.setBrightness(v.coerceIn(-1, 100)) }
            }
            else -> 404 to """{"error":"not found"}"""
        }
    }

    private fun status(): String {
        val battery = context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val level = battery?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
        val scale = battery?.getIntExtra(BatteryManager.EXTRA_SCALE, 100) ?: 100
        val st = battery?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
        val plugged = (battery?.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) ?: 0) != 0
        val temp = (battery?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) ?: 0) / 10.0
        val pm = context.getSystemService(PowerManager::class.java)
        val prefs = Prefs(context)
        return JSONObject()
            .put("device", prefs.deviceName)
            .put("screen", KioskState.screen)
            .put("display_on", pm.isInteractive)
            .put("battery", if (level >= 0) level * 100 / scale else JSONObject.NULL)
            .put("charging", st == BatteryManager.BATTERY_STATUS_CHARGING || st == BatteryManager.BATTERY_STATUS_FULL)
            .put("plugged", plugged)
            .put("battery_temp_c", temp)
            .put("url", KioskState.currentUrl)
            .put("last_motion", if (KioskState.lastMotionMs > 0) KioskState.lastMotionMs / 1000 else JSONObject.NULL)
            .put("brightness_override", KioskState.brightnessOverride)
            .put("version", BuildConfigCompat.versionName(context))
            .toString()
    }

    private fun reason(code: Int) = when (code) {
        200 -> "OK"; 400 -> "Bad Request"; 401 -> "Unauthorized"; 404 -> "Not Found"
        else -> "Service Unavailable"
    }

    companion object {
        private const val TAG = "PanelApi"

        fun localIp(context: Context): String? {
            val cm = context.getSystemService(ConnectivityManager::class.java)
            val lp = cm.getLinkProperties(cm.activeNetwork) ?: return null
            return lp.linkAddresses.map { it.address }
                .firstOrNull { it is Inet4Address && !it.isLoopbackAddress }?.hostAddress
        }
    }
}

object BuildConfigCompat {
    fun versionName(context: Context): String =
        try { context.packageManager.getPackageInfo(context.packageName, 0).versionName ?: "" } catch (_: Exception) { "" }
}
