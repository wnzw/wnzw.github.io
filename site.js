const view = document.querySelector("#v");
let data;
function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}
function link(text, href, cls) {
  const a = el("a", cls, text);
  a.href = href;
  return a;
}
function image(src, cls) {
  const img = el("img", cls);
  img.src = src;
  img.alt = "";
  return img;
}
function markdown(text, parent) {
  let list = null;
  for (const line of (text || "").split("\n")) {
    let match;
    if ((match = /^#{1,2} (.*)/.exec(line))) {
      list = null; parent.append(el("h2", "", match[1]));
    } else if ((match = /^[-•] (.*)/.exec(line))) {
      if (!list) { list = el("ul"); parent.append(list); }
      list.append(el("li", "", match[1]));
    } else if ((match = /^!\[[^\]]*\]\((\.\/assets\/[^)]+)\)$/.exec(line))) {
      list = null; parent.append(image(match[1], "pi"));
    } else if (line.startsWith("> ")) {
      list = null; parent.append(el("blockquote", "", line.slice(2)));
    } else if (line.trim()) {
      list = null; parent.append(el("p", "", line.replaceAll("**", "")));
    } else list = null;
  }
}
function date(t) {
  return new Date(t).toLocaleDateString("ar-SA", {year:"numeric",month:"long",day:"numeric"});
}
function card(item, type) {
  const a = link("", "#" + type + "-" + item.id, "cd");
  if (item.cover || item.img) a.append(image(item.cover || item.img));
  const body = el("div", "bd");
  body.append(el("h2", "", item.title), el("p", "", (item.desc || item.body || "").slice(0, 140)));
  a.append(body);
  return a;
}
function cards(items, type, parent) {
  const grid = el("div", "gr");
  items.forEach(item => grid.append(card(item, type)));
  parent.append(grid);
}
function heading(title) { view.append(el("h1", "pt", title)); }
function render() {
  if (!data) return;
  const p = data.profile, route = location.hash.slice(1);
  view.replaceChildren();
  view.className = "one";
  if (!route) {
    view.className = "wide";
    const hero = el("section", "hero"), text = el("div", "ht");
    text.append(el("div", "ct", p.job), el("h1", "hh", p.tag || p.title),
      el("p", "", (p.about || "").replace(/[#*>]/g, "").slice(0,220)),
      link("تعرّف علي", "#about", "b"), link("تواصل معي", "#contact", "b s"));
    hero.append(text);
    if (p.photo) hero.append(image(p.photo, "pic"));
    view.append(hero);
    const section = el("section", "sec");
    section.append(el("h2", "", "آخر الكتابات"));
    cards(data.posts.slice(0,3), "post", section);
    section.append(link("كل الكتابات ←", "#blog"));
    view.append(section);
  } else if (route === "about") {
    heading("من أنا");
    const art = el("div", "art");
    art.append(el("h2", "", p.title), el("p", "", [p.job,p.city].filter(Boolean).join(" · ")));
    markdown(p.about, art);
    if (p.cvf) art.append(link("تحميل السيرة الذاتية", p.cvf, "b"));
    if (p.cv) {
      art.append(el("h2", "", "المسيرة"));
      p.cv.split("\n").forEach(line => art.append(el("p", "", line.split("|").join(" · "))));
    }
    view.append(art);
  } else if (route === "blog" || route === "works") {
    const blog = route === "blog";
    view.className = "wide"; heading(blog ? "المدونة" : "أعمالي");
    const items = blog ? data.posts : data.works;
    if (blog) {
      const search = el("input"); search.type = "search"; search.placeholder = "ابحث في المدونة";
      const results = el("div"); cards(items, "post", results);
      search.addEventListener("input", () => {
        results.replaceChildren();
        cards(items.filter(x => [x.title,x.cat,x.body].join(" ").toLowerCase().includes(search.value.toLowerCase())), "post", results);
      });
      view.append(search, results);
    } else cards(items, "work", view);
  } else if (route === "contact") {
    heading("تواصل معي");
    const box = el("div", "art");
    if (p.email) box.append(link("البريد الإلكتروني · " + p.email, "mailto:" + p.email, "cb"));
    if (p.phone) box.append(link("اتصال · " + p.phone, "tel:" + p.phone, "cb"));
    if (p.wa) box.append(link("واتساب", "https://wa.me/" + p.wa, "cb"));
    if (p.x) box.append(link("X · @" + p.x, "https://x.com/" + p.x, "cb"));
    if (p.email) {
      const form = el("form", "sec");
      form.append(el("h2", "", "أرسل رسالة"));
      const subject = el("input"); subject.placeholder = "موضوع الرسالة"; subject.required = true;
      const message = el("textarea"); message.placeholder = "نص الرسالة"; message.required = true;
      const submit = el("button", "b", "فتح تطبيق البريد"); submit.type = "submit";
      form.append(subject, message, submit);
      form.onsubmit = event => {
        event.preventDefault();
        const url = "mailto:" + encodeURIComponent(p.email).replace("%40","@") + "?subject=" + encodeURIComponent(subject.value) + "&body=" + encodeURIComponent(message.value);
        window.location.href = url;
      };
      box.append(form);
    }
    view.append(box);
  } else {
    const post = route.startsWith("post-");
    const item = (post ? data.posts : data.works).find(x => x.id === route.slice(post ? 5 : 5));
    if (!item) { heading("الصفحة غير موجودة"); return; }
    view.append(link("→ العودة", post ? "#blog" : "#works", "bk"));
    heading(item.title);
    if (post) view.append(el("p", "mut", date(item.t) + " · " + (item.cat || "")));
    if (item.cover || item.img) view.append(image(item.cover || item.img, "cv"));
    const art = el("div", "art"); markdown(item.body || item.desc, art); view.append(art);
    if (item.url) view.append(link("فتح المشروع ↗", item.url, "b"));
    if (item.rw) view.append(link("عرض العمل المرتبط", "#work-" + item.rw, "b"));
    if (post) comments(item.id);
  }
}
document.querySelector("#theme").onclick = () => {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  localStorage.setItem("theme", root.dataset.theme);
};
if (localStorage.getItem("theme")) document.documentElement.dataset.theme = localStorage.getItem("theme");
window.addEventListener("hashchange", () => { render(); window.scrollTo(0,0); });
fetch("./data.json").then(r => {
  if (!r.ok) throw new Error("load");
  return r.json();
}).then(json => {
  data = json;
  document.title = data.profile.title;
  document.querySelector("#brand").textContent = data.profile.title;
  document.querySelector("#footer").textContent = "© " + new Date().getFullYear() + " " + data.profile.title;
  render();
}).catch(() => { view.textContent = "تعذّر تحميل محتوى الموقع."; });


function comments(id) {
  const g = data.giscus;
  if (!g || !g.repo || !g.repoId || !g.categoryId || !g.category) return;
  const area = el("section", "sec");
  area.append(el("h2", "", "التعليقات"));
  const script = document.createElement("script");
  script.src = "https://giscus.app/client.js";
  script.async = true;
  script.crossOrigin = "anonymous";
  const attrs = {
    repo:g.repo, "repo-id":g.repoId, category:g.category, "category-id":g.categoryId,
    mapping:"specific", term:"post-" + id, strict:"1", "reactions-enabled":"1",
    "emit-metadata":"0", "input-position":"bottom", theme:"preferred_color_scheme", lang:"ar"
  };
  Object.entries(attrs).forEach(([k,v]) => script.setAttribute("data-" + k,v));
  view.append(area);
  area.append(script);
}
