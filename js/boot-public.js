/* الصفحات الرئيسية ومن أنا وتواصل معي تعتمد على index.html فقط.
   بقية الصفحات (المدونة والأعمال ولوحة الإدارة) تحتفظ ببياناتها في data/site.json. */
(function () {
  var base = new URL(document.querySelector("base") ? document.querySelector("base").href : "./", location.href).pathname;
  if (!base.endsWith("/")) base += "/";
  var basePath = base.replace(/\/$/, "");
  var currentPath = location.pathname.replace(/\/$/, "") || "/";
  var path = currentPath === basePath || (basePath === "" && currentPath === "/")
    ? "/"
    : (basePath && currentPath.indexOf(basePath + "/") === 0
      ? currentPath.slice(basePath.length) || "/"
      : currentPath);
  var standalone = path === "/" || path === "/index.html" || path === "/about" || path === "/contact";

  function readIndexProfile() {
    return fetch(base + "index.html?v=" + Date.now(), {
      credentials: "same-origin",
      cache: "no-store"
    }).then(function (response) {
      if (!response.ok) throw new Error("تعذّر تحميل index.html: " + response.status);
      return response.text();
    }).then(function (html) {
      var doc = new DOMParser().parseFromString(html, "text/html");
      var node = doc.getElementById("site-config");
      if (!node) throw new Error("لم يتم العثور على site-config داخل index.html");
      return JSON.parse(node.textContent || "{}");
    });
  }

  if (!standalone) {
    window.__ready = window.__S.load(base + "data/site.json?v=" + Date.now()).catch(function (e) {
      console.error("تعذّر تحميل بيانات الموقع", e);
    });
    return;
  }

  var lastProfile = "";
  function applyProfile(profile) {
    var serialized = JSON.stringify(profile || {});
    if (serialized === lastProfile) return;
    lastProfile = serialized;
    window.__INDEX_PROFILE = profile || {};
    window.__S.S.profile = window.__INDEX_PROFILE;
    window.__S.emit("profile");
  }

  window.__ready = readIndexProfile().then(function (profile) {
    applyProfile(profile);

    // مزامنة تلقائية مع آخر نسخة منشورة من index.html كل دقيقة.
    window.setInterval(function () {
      readIndexProfile().then(applyProfile).catch(function (e) {
        console.error("تعذّرت مزامنة إعدادات index.html", e);
      });
    }, 60000);
  }).catch(function (e) {
    console.error("تعذّر تحميل إعدادات الموقع من index.html", e);
  });
})();
