// Runs before everything else, so an error while the page is still loading is not lost.
window.__errs = [];
addEventListener("error", function (e) { if (window.__errs.length < 8) window.__errs.push([String(e.message || "load failed: " + ((e.target && (e.target.src || e.target.href)) || "")).slice(0, 120), e.lineno || 0]); }, true);
addEventListener("unhandledrejection", function (e) { if (window.__errs.length < 8) window.__errs.push([String((e.reason && e.reason.message) || e.reason || "").slice(0, 120), 0]); });
