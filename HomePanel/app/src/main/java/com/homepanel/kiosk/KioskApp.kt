package com.homepanel.kiosk

import android.app.Application

class KioskApp : Application() {
    private var server: ApiServer? = null

    override fun onCreate() {
        super.onCreate()
        restartServer()
    }

    /** Called at start and whenever settings close, so port/token changes apply. */
    fun restartServer() {
        server?.stop()
        server = null
        val p = Prefs(this)
        if (p.apiEnabled) server = ApiServer(this, p.apiPort, p.apiToken).also { it.start() }
    }
}
