package com.homepanel.kiosk

import android.os.SystemClock
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import kotlin.math.abs

/**
 * Compares a coarse grid of brightness samples between camera frames, about
 * four times a second. Frames are never stored or sent anywhere.
 */
class MotionDetector(sensitivity: Int, private val onMotion: () -> Unit) : ImageAnalysis.Analyzer {
    // Sensitivity 1 needs 20% of the grid to change; 100 needs 1%.
    private val threshold = 0.20f - (sensitivity.coerceIn(1, 100) - 1) * (0.19f / 99f)
    private var previous: IntArray? = null
    private var lastFrameMs = 0L

    /** Ignore frames until this time, e.g. while the screen's own light changes after waking. */
    @Volatile var suppressUntilMs = 0L

    override fun analyze(image: ImageProxy) {
        try {
            val now = SystemClock.elapsedRealtime()
            if (now - lastFrameMs < 250) return
            lastFrameMs = now

            val plane = image.planes[0]
            val buf = plane.buffer
            val rowStride = plane.rowStride
            val pixelStride = plane.pixelStride
            val w = image.width
            val h = image.height
            val current = IntArray(GRID_W * GRID_H)
            for (gy in 0 until GRID_H) {
                val y = gy * h / GRID_H + h / (2 * GRID_H)
                for (gx in 0 until GRID_W) {
                    val x = gx * w / GRID_W + w / (2 * GRID_W)
                    current[gy * GRID_W + gx] = buf.get(y * rowStride + x * pixelStride).toInt() and 0xFF
                }
            }

            val prev = previous
            previous = current
            if (prev == null || now < suppressUntilMs) return

            // Remove an overall brightness shift (auto-exposure, a lamp dimming) before comparing.
            val shift = current.average() - prev.average()
            var changed = 0
            for (i in current.indices) {
                if (abs(current[i] - prev[i] - shift) > PIXEL_DELTA) changed++
            }
            if (changed.toFloat() / current.size >= threshold) onMotion()
        } finally {
            image.close()
        }
    }

    private companion object {
        const val GRID_W = 32
        const val GRID_H = 24
        const val PIXEL_DELTA = 30
    }
}
