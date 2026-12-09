package com.homepanel.kiosk

/** Shared between the panel screen and the API server thread. */
object KioskState {
    interface Controller {
        fun wake()
        fun sleep()
        fun reload()
        fun navigate(target: String)
        fun showDashboard()
        fun setBrightness(percent: Int)
    }

    @Volatile var controller: Controller? = null
    @Volatile var screen: String = "on"
    @Volatile var currentUrl: String = ""
    @Volatile var lastMotionMs: Long = 0
    /** -1 = follow settings; 0..100 = set by Home Assistant until reset. */
    @Volatile var brightnessOverride: Int = -1
}
