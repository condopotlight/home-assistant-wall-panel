package com.homepanel.kiosk

import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import android.provider.Settings
import android.text.InputType
import androidx.appcompat.app.AppCompatActivity
import androidx.preference.EditTextPreference
import androidx.preference.Preference
import androidx.preference.PreferenceFragmentCompat
import androidx.preference.SwitchPreferenceCompat

class SettingsActivity : AppCompatActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (savedInstanceState == null) {
            supportFragmentManager.beginTransaction()
                .replace(android.R.id.content, SettingsFragment())
                .commit()
        }
        supportActionBar?.setDisplayHomeAsUpEnabled(true)
    }

    override fun onSupportNavigateUp(): Boolean {
        finish()
        return true
    }

    override fun onStop() {
        super.onStop()
        (application as KioskApp).restartServer()
    }

    class SettingsFragment : PreferenceFragmentCompat() {

        override fun onCreatePreferences(savedInstanceState: Bundle?, rootKey: String?) {
            setPreferencesFromResource(R.xml.preferences, rootKey)

            findPreference<EditTextPreference>("url")?.setOnBindEditTextListener {
                it.inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI
            }
            findPreference<EditTextPreference>("api_port")?.setOnBindEditTextListener {
                it.inputType = InputType.TYPE_CLASS_NUMBER
            }
            findPreference<EditTextPreference>("pin")?.apply {
                setOnBindEditTextListener {
                    it.inputType = InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_VARIATION_PASSWORD
                }
                summaryProvider = Preference.SummaryProvider<EditTextPreference> {
                    if (it.text.isNullOrBlank()) "Not set: anyone can open settings" else "Set"
                }
            }
            findPreference<EditTextPreference>("api_token")?.summaryProvider =
                Preference.SummaryProvider<EditTextPreference> {
                    if (it.text.isNullOrBlank()) "Not set: anyone on your Wi-Fi can control this panel" else "Set"
                }

            findPreference<Preference>("reload")?.setOnPreferenceClickListener {
                KioskState.controller?.reload()
                requireActivity().finish()
                true
            }

            findPreference<SwitchPreferenceCompat>("home_mode")?.setOnPreferenceChangeListener { _, value ->
                val ctx = requireContext()
                ctx.packageManager.setComponentEnabledSetting(
                    ComponentName(ctx, "com.homepanel.kiosk.HomeAlias"),
                    if (value == true) PackageManager.COMPONENT_ENABLED_STATE_ENABLED
                    else PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                    PackageManager.DONT_KILL_APP
                )
                // Let the person pick Home Panel (or their old launcher) as the default home app.
                startActivity(Intent(Settings.ACTION_HOME_SETTINGS))
                true
            }

            findPreference<Preference>("exit")?.setOnPreferenceClickListener {
                try { requireActivity().stopLockTask() } catch (_: Exception) {}
                startActivity(Intent(Settings.ACTION_SETTINGS))
                true
            }
        }

        override fun onResume() {
            super.onResume()
            val ctx = requireContext()
            val p = Prefs(ctx)
            val ip = ApiServer.localIp(ctx)
            findPreference<Preference>("api_info")?.summary = when {
                !p.apiEnabled -> "API is off"
                ip == null -> "Not connected to a network"
                else -> "http://$ip:${p.apiPort}/api/status"
            }
        }
    }
}
