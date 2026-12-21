/* لوحة التحكم على GitHub Pages: الكتابة تتم بإنشاء commits في المستودع عبر GitHub API.
   رمز الوصول (Token) يبقى في متصفحك فقط. */
(function () {
  var S = window.__S;
  var $ = function (s) { return document.querySelector(s); };
  var API = "https://api.github.com";
  var KEY = "gh-admin-v1";
  var MAX_UPLOAD = 10 * 1024 * 1024;
  var cfg = null; // {repo, token, branch}
  var queue = Promise.resolve();

  /* ---------- GitHub API ---------- */
  function gh(method, path, body, raw) {
    return fetch(API + path, {
      method: method,
      headers: Object.assign({
        "Authorization": "Bearer " + cfg.token,
        "Accept": raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28"
      }, body ? { "Content-Type": "application/json" } : {}),
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store"
    }).then(function (r) {
      if (r.status == 204) return {};
      return (raw && r.ok ? r.text() : r.json().catch(function () { return {}; })).then(function (j) {
        if (!r.ok) throw Object.assign(new Error((j && j.message) || "err"), { status: r.status });
        return j;
      });
    });
  }

  function utf8b64(str) {
    var u = new TextEncoder().encode(str), s = "";
    for (var i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
    return btoa(s);
  }
  function bufb64(buf) {
    var u = new Uint8Array(buf), s = "";
    for (var i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
    return btoa(s);
  }

  var EMPTY = function () { return { profile: {}, posts: [], works: [], files: [] }; };

  /** آخر نسخة من الملف في المستودع (وليس من Pages، لأنها قد تتأخر) + sha */
  async function readRemote() {
    var ref = "?ref=" + encodeURIComponent(cfg.branch);
    var dir;
    try { dir = await gh("GET", "/repos/" + cfg.repo + "/contents/data" + ref); }
    catch (e) { if (e.status == 404) return { data: EMPTY(), sha: null }; throw e; }
    var ent = dir.filter(function (x) { return x.name == "site.json"; })[0];
    if (!ent) return { data: EMPTY(), sha: null };
    var txt = await gh("GET", "/repos/" + cfg.repo + "/contents/data/site.json" + ref, null, true);
    var data = Object.assign(EMPTY(), JSON.parse(txt));
    var indexFile = await gh("GET", "/repos/" + cfg.repo + "/contents/index.html" + ref);
    var indexBytes = Uint8Array.from(atob((indexFile.content || "").replace(/\s/g, "")), function (c) { return c.charCodeAt(0); });
    var indexHtml = new TextDecoder("utf-8").decode(indexBytes);
    var configMatch = /<script\b[^>]*id="site-config"[^>]*>([\s\S]*?)<\/script>/i.exec(indexHtml);
    if (configMatch) data.profile = JSON.parse(configMatch[1] || "{}");
    return { data: data, sha: ent.sha };
  }

  async function readHtml(path) {
    var file = await gh("GET", "/repos/" + cfg.repo + "/contents/" + path + "?ref=" + encodeURIComponent(cfg.branch));
    var bytes = Uint8Array.from(atob((file.content || "").replace(/\s/g, "")), function (c) { return c.charCodeAt(0); });
    return { file: file, html: new TextDecoder("utf-8").decode(bytes) };
  }
  async function writeHtmlProfile(path, d) {
    var r = await readHtml(path), html = r.html;
    var json = JSON.stringify(d).replace(/</g, "\\u003c");
    var tag = '<script type="application/json" id="site-config">' + json + '</script>';
    var pattern = /<script\b[^>]*id="site-config"[^>]*>[\s\S]*?<\/script>/i;
    if (pattern.test(html)) html = html.replace(pattern, function () { return tag; });
    else html = html.replace(/<title>[\s\S]*?<\/title>/i, function (m) { return m + "\n" + tag; });
    var title = String(d.title || "موقعي").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    html = html.replace(/(<title>)[\s\S]*?(<\/title>)/i, function (_, a, b) { return a + title + b; });
    html = html.replace(/(<a\b[^>]*\bid="st"[^>]*>)[\s\S]*?(<\/a>)/i, function (_, a, b) { return a + title + b; });
    await gh("PUT", "/repos/" + cfg.repo + "/contents/" + path, {
      message: "مزامنة إعدادات الموقع في " + path,
      content: utf8b64(html), sha: r.file.sha, branch: cfg.branch
    });
  }
  async function writeJsonProfile(d) {
    var r = await readRemote(), next = Object.assign({}, r.data, { profile: d });
    var body = { message: "مزامنة الملف الشخصي مع صفحات الموقع", content: utf8b64(JSON.stringify(next, null, 1)), branch: cfg.branch };
    if (r.sha) body.sha = r.sha;
    await gh("PUT", "/repos/" + cfg.repo + "/contents/data/site.json", body);
    S.S.profile = d;
  }

  /** كل الكتابات تمر في طابور واحد، لأن GitHub يرفض commits متزامنة على نفس الفرع */
  function enqueue(task) {
    var p = queue.then(task, task);
    queue = p.catch(function () {});
    return p;
  }

  function commit(fn, cols, msg) {
    return enqueue(async function () {
      for (var i = 0; i < 4; i++) {
        var r = await readRemote();
        var next = fn(r.data);
        var body = { message: msg, content: utf8b64(JSON.stringify(next, null, 1)), branch: cfg.branch };
        if (r.sha) body.sha = r.sha;
        try {
          await gh("PUT", "/repos/" + cfg.repo + "/contents/data/site.json", body);
        } catch (e) {
          if ((e.status == 409 || e.status == 422) && i < 3) continue; // تعارض: نعيد القراءة
          throw e;
        }
        cols.forEach(function (c) { S.S[c] = next[c]; S.emit(c); });
        return;
      }
    });
  }

  function upsert(a, d) {
    var i = a.findIndex(function (x) { return x.id == d.id; });
    if (i < 0) return [d].concat(a);
    var c = a.slice(); c[i] = d; return c;
  }

  S.P.W = {
    set: function (n, id, d) {
      return commit(function (x) { x[n] = upsert(x[n] || [], d); return x; }, [n], "تحديث " + n + "/" + id);
    },
    del: function (n, id) {
      return commit(function (x) { x[n] = (x[n] || []).filter(function (z) { return z.id != id; }); return x; }, [n], "حذف " + n + "/" + id);
    },
    profile: function (d) {
      return enqueue(async function () {
        await writeHtmlProfile("index.html", d);
        await writeHtmlProfile("404.html", d);
        await writeJsonProfile(d);
        S.S.profile = d;
        S.emit("profile");
        window.__INDEX_PROFILE = d;
      });
    },
    bulk: function (o) {
      return enqueue(async function () {
        if (o.profile) {
          await writeHtmlProfile("index.html", o.profile);
          await writeHtmlProfile("404.html", o.profile);
        }
        for (var i = 0; i < 4; i++) {
          var r = await readRemote(), next = r.data;
          if (o.profile) next.profile = o.profile;
          (o.posts || []).forEach(function (p) { next.posts = upsert(next.posts || [], p); });
          (o.works || []).forEach(function (w) { next.works = upsert(next.works || [], w); });
          var body = { message: "استعادة نسخة احتياطية", content: utf8b64(JSON.stringify(next, null, 1)), branch: cfg.branch };
          if (r.sha) body.sha = r.sha;
          try {
            await gh("PUT", "/repos/" + cfg.repo + "/contents/data/site.json", body);
            ["profile", "posts", "works"].forEach(function (k) {
              S.S[k] = next[k] || (k === "profile" ? {} : []);
              S.emit(k);
            });
            if (o.profile) window.__INDEX_PROFILE = o.profile;
            return;
          } catch (e) {
            if ((e.status === 409 || e.status === 422) && i < 3) continue;
            throw e;
          }
        }
      });
    }
  };



  /* ---------- الملفات المرفوعة ---------- */
  function pathOf(id) {
    var f = S.S.files.filter(function (x) { return x.id == id; })[0];
    if (!f) S.S.works.forEach(function (w) { (w.att || []).forEach(function (a) { if (a.id == id) f = a; }); });
    return f && /^uploads\//.test(f.url || "") ? f.url : null;
  }

  S.P.assets = {
    upload: function (file) {
      if (file.size > MAX_UPLOAD) return Promise.reject(new Error("الحجم أكبر من 10MB"));
      return enqueue(async function () {
        var id = Array.from(crypto.getRandomValues(new Uint8Array(6))).map(function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
        var ext = (file.name.split(".").pop() || "bin").replace(/[^A-Za-z0-9]/g, "").slice(0, 8) || "bin";
        var base = file.name.replace(/\.[^.]*$/, "").replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
        var path = "uploads/" + id + (base ? "-" + base : "") + "." + ext;
        var buf = await file.arrayBuffer();
        await gh("PUT", "/repos/" + cfg.repo + "/contents/" + path, { message: "رفع " + path, content: bufb64(buf), branch: cfg.branch });
        return { id: id, url: path };
      });
    },
    delete: function (id) {
      var path = pathOf(id);
      if (!path) return Promise.resolve({ ok: true });
      return enqueue(async function () {
        var info = await gh("GET", "/repos/" + cfg.repo + "/contents/" + path + "?ref=" + encodeURIComponent(cfg.branch));
        await gh("DELETE", "/repos/" + cfg.repo + "/contents/" + path, { message: "حذف " + path, sha: info.sha, branch: cfg.branch });
        return { ok: true };
      });
    }
  };

  /* ---------- الدخول ---------- */
  function guessRepo() {
    var h = location.hostname, p = location.pathname.split("/").filter(Boolean);
    if (/\.github\.io$/.test(h)) {
      var owner = h.split(".")[0];
      var first = p[0] && !/\.html?$/.test(p[0]) ? p[0] : owner + ".github.io";
      return owner + "/" + first;
    }
    return "";
  }

  async function verify(repo, token) {
    cfg = { repo: repo, token: token, branch: "main" };
    var r = await gh("GET", "/repos/" + repo);
    if (!r.permissions || !r.permissions.push) throw Object.assign(new Error("noperm"), { status: 403 });
    cfg.branch = r.default_branch || "main";
  }

  function saved() {
    try { return JSON.parse(localStorage.getItem(KEY) || sessionStorage.getItem(KEY) || "null"); } catch (e) { return null; }
  }
  function store(repo, token, remember) {
    try {
      localStorage.removeItem(KEY); sessionStorage.removeItem(KEY);
      (remember ? localStorage : sessionStorage).setItem(KEY, JSON.stringify({ repo: repo, token: token }));
    } catch (e) {}
  }
  function forget() { try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); } catch (e) {} }

  function loginUI(first) {
    return new Promise(function (res) {
      var o = $("#lgn"), r = $("#lgr"), t = $("#lgp"), e = $("#lge"), b = $("#lgb");
      o.style.display = "flex";
      r.value = r.value || (first && first.repo) || guessRepo();
      (r.value ? t : r).focus();
      t.onkeydown = r.onkeydown = function (ev) { if (ev.key == "Enter") b.click(); };
      b.onclick = async function () {
        var repo = r.value.trim().replace(/^https?:\/\/github\.com\//, "").replace(/\.git$/, "").replace(/\/$/, ""), token = t.value.trim();
        if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) { e.textContent = "اكتب المستودع بالشكل: username/repo"; return; }
        if (!token) { e.textContent = "الصق رمز الوصول (Token)"; return; }
        b.disabled = true; e.textContent = "⏳";
        try {
          await verify(repo, token);
          store(repo, token, $("#lgm").checked);
          o.style.display = "none"; t.value = ""; e.textContent = ""; res();
        } catch (x) {
          e.textContent = x.status == 401 ? "الرمز غير صحيح أو منتهي"
            : x.status == 403 && x.message == "noperm" ? "الرمز ما عنده صلاحية الكتابة (Contents: Read and write) على هذا المستودع"
            : x.status == 404 ? "المستودع غير موجود، أو الرمز ما يشمله"
            : "تعذّر الاتصال بـ GitHub";
        }
        b.disabled = false;
      };
    });
  }

  window.__ready = (async function () {
    var sv = saved();
    var ok = false;
    if (sv) { try { await verify(sv.repo, sv.token); ok = true; } catch (e) { forget(); } }
    if (!ok) await loginUI(sv);
    var r = await readRemote();
    S.apply(r.data);
    var ip = $("#myip");
    if (ip) ip.textContent = "المستودع: " + cfg.repo + " · الفرع: " + cfg.branch;
    var lo = $("#lgo");
    if (lo) lo.onclick = function () { forget(); location.reload(); };
  })();
})();
