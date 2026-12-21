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
    if (pattern.test(html)) html = html.replace(pattern, tag);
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
            ["profile", "posts", "works"].forEach(function (k) { S.S[k] = next[k] || (k === "profile" ? {} : []); S.emit(k); });
            if (o.profile) window.__INDEX_PROFILE = o.profile;
            return;
          } catch (e) {
            if ((e.status === 409 || e.status === 422) && i < 3) continue;
            throw e;
          }
        }
      });
    }حة التحكم على GitHub Pages: الكتابة تتم بإنشاء commits في المستودع عبر GitHub API.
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
    if (pattern.test(html)) html = html.replace(pattern, tag);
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
        await commit(function (x) {
          if (o.profile) x.profile = o.profile;
          (o.posts || []).forEach(function (p) { x.posts = upsert(x.posts, p); });
          (o.works || []).forEach(function (w) { x.works = upsert(x.works, w); });
          return x;
        }, ["profile", "posts", "works"], "استعادة نسخة احتياطية");
        if (o.profile) window.__INDEX_PROFILE = o.profile;
      });
    }
