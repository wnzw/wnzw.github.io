/* إعدادات الموقع الأساسية مضمّنة في index.html لتظهر قبل تحميل التطبيق. */
window.__ready = window.__S.load("data/site.json?v="+Date.now()).then(function () {
  var node = document.getElementById("site-config");
  if (node) {
    try {
      window.__INDEX_PROFILE = JSON.parse(node.textContent || "{}");
      window.__S.S.profile = window.__INDEX_PROFILE;
      window.__S.emit("profile");
    } catch (e) { console.error("تعذّر قراءة إعدادات الموقع", e); }
  }
}).catch(function () {});
