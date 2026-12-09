package com.homepanel.kiosk

/**
 * JavaScript injected into the Home Assistant page to hide HA's sidebar and
 * header, so the tablet shows only the dashboard. Safe to run repeatedly:
 * HA re-renders when it navigates, so the app re-applies it every second.
 */
object KioskScript {
    private const val DEFINE = """
window.__panelKiosk = window.__panelKiosk || function (on) {
  var put = function (root, css) {
    if (!root) return;
    var s = root.querySelector('#hp-kiosk');
    if (on) {
      if (!s) { s = document.createElement('style'); s.id = 'hp-kiosk'; root.appendChild(s); }
      if (s.textContent !== css) s.textContent = css;
    } else if (s) { s.remove(); }
  };
  var ha = document.querySelector('home-assistant');
  var main = ha && ha.shadowRoot && ha.shadowRoot.querySelector('home-assistant-main');
  var drawer = main && main.shadowRoot && main.shadowRoot.querySelector('ha-drawer');
  if (!drawer) return false;
  put(drawer.shadowRoot, '.sidebar-shell{display:none!important;width:0!important}' +
    '.app-content{margin:0!important;padding:0!important;width:100%!important;max-width:100%!important;left:0!important}');
  var sb = drawer.querySelector('ha-sidebar');
  if (sb) sb.style.display = on ? 'none' : '';
  var resolver = drawer.querySelector('partial-panel-resolver');
  var panel = resolver && resolver.firstElementChild;
  var root = panel && panel.shadowRoot && panel.shadowRoot.querySelector('hui-root');
  if (root) {
    put(root.shadowRoot, '.header{display:none!important}' +
      '#view,hui-view-container{padding-top:0!important;min-height:100vh!important;padding-left:0!important}');
    root.style.setProperty('--header-height', on ? '0px' : '');
  }
  return true;
};
"""

    fun apply(on: Boolean) = DEFINE + "window.__panelKiosk($on);"
}
