// Calm Panel loader. Add THIS file as the Lovelace resource (/local/calm-panel-loader.js),
// not calm-panel.js. It loads the newest calm-panel.js every time the dashboard opens,
// so an update shows up without touching Resources or adding ?v=2.
import(`/local/calm-panel.js?v=${Date.now()}`);
