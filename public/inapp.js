// A link opened inside WhatsApp, Instagram or Facebook gets a browser that blocks the mic. On Android, jump to Chrome; else say how.
(function () {
  var ua = navigator.userAgent || "";
  var android = /Android/i.test(ua);
  var inApp = /Instagram|FBAN|FBAV|FB_IAB|WhatsApp|Snapchat|Line\/|; wv\)/i.test(ua);
  if (!inApp) return;
  window.__inapp = android ? "android" : "ios";
  var url = new URL(location.href);
  url.searchParams.set("inapp", "1");
  var chrome = "intent://" + url.host + url.pathname + url.search + "#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=" + encodeURIComponent(url.href) + ";end";
  var tried = new URLSearchParams(location.search).get("inapp") === "1";
  addEventListener("DOMContentLoaded", function () {
    var bar = document.createElement("div");
    bar.className = "inapp";
    bar.setAttribute("role", "alert");
    var p = document.createElement("p");
    p.textContent = android ? "यहाँ माइक नहीं चलता। Chrome में खोलिए।" : "यहाँ माइक नहीं चलता। ऊपर ⋯ दबाकर Safari में खोलिए।";
    bar.append(p);
    if (android) {
      var a = document.createElement("a");
      a.href = chrome;
      a.textContent = "Chrome में खोलें";
      bar.append(a);
    }
    document.body.prepend(bar);
    window.__inappBar = function () { return bar.cloneNode(true); }; // the first-minute story sits above the page, so it carries its own copy
    if (android && !tried) setTimeout(function () { location.href = chrome; }, 300);
  });
})();
