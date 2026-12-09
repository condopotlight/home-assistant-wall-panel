package com.homepanel.kiosk

import android.content.Context
import android.os.Build
import androidx.preference.PreferenceManager

/** Typed access to the settings screen's values. Reads are in-memory, so call freely. */
class Prefs(context: Context) {
    private val sp = PreferenceManager.getDefaultSharedPreferences(context)

    private fun str(key: String, def: String) = sp.getString(key, def)?.trim().orEmpty().ifEmpty { def }

    val url get() = str("url", DEFAULT_URL)
    val deviceName get() = str("device_name", Build.MODEL)
    val orientation get() = str("orientation", "auto")
    val hideHaMenus get() = sp.getBoolean("hide_ha_menus", true)
    val fullUiTimeoutSec get() = str("full_ui_timeout", "120").toIntOrNull() ?: 120

    val idleTimeoutSec get() = str("idle_timeout", "120").toIntOrNull() ?: 120
    val saverMode get() = str("saver_mode", "dim")
    val saverClock get() = sp.getBoolean("saver_clock", true)
    val saverBrightness get() = sp.getInt("saver_brightness", 1)
    val useSystemBrightness get() = sp.getBoolean("use_system_brightness", true)
    val activeBrightness get() = sp.getInt("active_brightness", 80)

    val motionEnabled get() = sp.getBoolean("motion_enabled", true)
    val motionSensitivity get() = sp.getInt("motion_sensitivity", 50)
    val webhookUrl get() = sp.getString("webhook_url", "")?.trim().orEmpty()

    val apiEnabled get() = sp.getBoolean("api_enabled", true)
    val apiPort get() = str("api_port", "2323").toIntOrNull()?.takeIf { it in 1024..65535 } ?: 2323
    val apiToken get() = sp.getString("api_token", "")?.trim().orEmpty()

    val pin get() = sp.getString("pin", "")?.trim().orEmpty()
    val lockTask get() = sp.getBoolean("lock_task", false)

    companion object {
        const val DEFAULT_URL = "http://10.0.0.101/wall-panel/home"
    }
}
