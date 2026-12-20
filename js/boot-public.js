/* مصدر إعدادات الموقع الوحيد هو site-config داخل index.html.
   صفحات المدونة والأعمال تظل معتمدة على بياناتها في data/site.json. */
window.__ready = window.__S.load("data/site.json?v=" + Date.now()).then(async function () {
  var route = location.pathname;
  if (route.length > 1 && route.charAt(route.length - 1) === "/") route = route.slice(0, -1);
  var isPostOrWorkDetail = route.indexOf("/post-") === 0 || route.indexOf("/work-") === 0;
  var isExcluded = route === "/blog" || route === "/works" || isPostOrWorkDetail;
  if (isExcluded) return;

  try {
    var response = await fetch("/index.html?v=" + Date.now(), {
      credentials: "same-origin",
      cache: "no-store"
    });
    if (!response.ok) throw new Error("تعذّر تحميل إعدادات index.html");
    var html = await response.text();
    var doc = new DOMParser().parseFromString(html, "text/html");
    var node = doc.getElementById("site-config");
    if (!node) throw new Error("لم يتم العثور على site-config داخل index.html");
    var profile = JSON.parse(node.textContent || "{}");
    window.__INDEX_PROFILE = profile;
    window.__S.S.profile = profile;
    window.__S.emit("profile");
  } catch (e) {
    console.error("تعذّر تحميل إعدادات الموقع من index.html", e);
  }
}).catch(function (e) {
  console.error("تعذّر تحميل بيانات الموقع", e);
});
