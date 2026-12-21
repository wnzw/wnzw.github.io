/* طبقة البيانات (للقراءة): تحاكي واجهة قاعدة البيانات اللي يتوقعها الموقع.
   الزائر: قراءة فقط. لوحة التحكم تضيف الكتابة بملف خاص بها */
(function () {
  var S = { profile: {}, posts: [], works: [], files: [], comments: [], inbox: [] };
  var CFG = {};
  var L = {};
  var P = { W: null, assets: null };

  function snap(n) {
    if (n == "profile") return { exists: true, data: function () { return S.profile; } };
    return { docs: (S[n] || []).map(function (x) { return { id: x.id, data: function () { return x; } }; }) };
  }
  function emit(n) {
    (L[n] || []).slice().forEach(function (f) { try { f(snap(n)); } catch (e) { console.error(e); } });
  }
  function on(n, cb) { (L[n] = L[n] || []).push(cb); cb(snap(n)); }
  function ro() { return Promise.reject(new Error("ro")); }

  var db = {
    doc: function () {
      return {
        onSnapshot: function (cb) { on("profile", cb); },
        get: function () { return Promise.resolve(snap("profile")); },
        set: function (d) { return P.W ? P.W.profile(d) : ro(); }
      };
    },
    collection: function (n) {
      return {
        onSnapshot: function (cb) { on(n, cb); },
        doc: function (id) {
          return {
            set: function (d) { return P.W ? P.W.set(n, id, d) : ro(); },
            delete: function () { return P.W ? P.W.del(n, id) : ro(); }
          };
        }
      };
    }
  };

  var dl = {
    save: async function (o) {
      var a = document.createElement("a");
      a.href = URL.createObjectURL(o.data);
      a.download = o.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  };

  window.claude = {
    use: async function (n) {
      return n == "db" ? db : n == "downloads" ? dl : n == "assets" ? P.assets : null;
    }
  };

  function apply(j) {
    ["profile", "posts", "works", "files", "comments", "inbox"].forEach(function (k) {
      if (j && j[k] !== undefined) {
        S[k] = j[k];
        emit(k);
      }
    });
    if (j && j.config) Object.assign(CFG, j.config);
  }

  window.__S = {
    S: S, CFG: CFG, P: P, emit: emit, apply: apply,
    load: function (url) {
      return fetch(url, { credentials: "same-origin", cache: "no-store" })
        .then(function (r) {
          if (!r.ok) throw new Error("تعذّر تحميل البيانات: HTTP " + r.status);
          return r.json();
        })
        .then(function (j) {
          apply(j);
          return j;
        });
    }
  };
})();
