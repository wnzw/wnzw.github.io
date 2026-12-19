let model = null;
const byId = id => document.getElementById(id);
const section = byId("section"), item = byId("item"), fields = byId("fields");
const schemas = {
  giscus: ["repo","repoId","category","categoryId"],
  profile: ["title","tag","job","city","about","cv","cvf","photo","email","phone","wa","x"],
  posts: ["title","cat","body","cover","t","rw"],
  works: ["title","desc","img","url","t"]
};
const labels = {repo:"المستودع owner/repo",repoId:"معرف المستودع",category:"اسم القسم","categoryId":"معرف القسم",title:"العنوان أو الاسم",tag:"العنوان الرئيسي",job:"المسمى",city:"المدينة",about:"نبذة",cv:"المسيرة",cvf:"رابط السيرة",photo:"الصورة",email:"البريد",phone:"الهاتف",wa:"واتساب",x:"حساب X",cat:"التصنيفات",body:"النص",cover:"الغلاف",t:"التاريخ بالمللي ثانية",rw:"معرف العمل المرتبط",desc:"الوصف",img:"الصورة",url:"الرابط"};
function status(message) { byId("status").textContent = message; }
function valid(obj) {
  return obj && typeof obj.profile === "object" && Array.isArray(obj.posts) && Array.isArray(obj.works);
}
function load(obj) {
  if (!valid(obj)) throw new Error("صيغة الملف غير صحيحة");
  model = obj; refresh();
}
function refresh() {
  const key = section.value;
  byId("items").hidden = ["profile","giscus"].includes(key);
  item.replaceChildren();
  if (model && !["profile","giscus"].includes(key)) model[key].forEach((x,i) => {
    const o = document.createElement("option"); o.value = i; o.textContent = x.title || x.id; item.append(o);
  });
  show();
}
function show() {
  fields.replaceChildren();
  if (!model) return;
  const key = section.value, obj = ["profile","giscus"].includes(key) ? (model[key] ||= {}) : model[key][Number(item.value)];
  if (!obj) return;
  schemas[key].forEach(k => {
    const label = document.createElement("label"); label.textContent = labels[k] || k;
    const input = document.createElement(["about","cv","body","desc"].includes(k) ? "textarea" : "input");
    input.name = k; input.value = obj[k] ?? ""; label.append(input); fields.append(label);
  });
}
byId("apply").onclick = () => {
  if (!model) return;
  const key = section.value, obj = ["profile","giscus"].includes(key) ? (model[key] ||= {}) : model[key][Number(item.value)];
  if (!obj) return;
  for (const input of fields.querySelectorAll("[name]")) obj[input.name] = input.name === "t" ? Number(input.value) || Date.now() : input.value;
  status("طُبّق التعديل. نزّل الملف لحفظه.");
};
byId("add").onclick = () => {
  if (!model || ["profile","giscus"].includes(section.value)) return;
  const list = model[section.value];
  list.push({id: (section.value === "posts" ? "p" : "w") + crypto.randomUUID().replaceAll("-",""), title:"عنصر جديد", t:Date.now()});
  refresh(); item.value = String(list.length - 1); show();
};
byId("remove").onclick = () => {
  if (!model || ["profile","giscus"].includes(section.value) || !model[section.value].length) return;
  if (!confirm("حذف العنصر المحدد؟")) return;
  model[section.value].splice(Number(item.value),1); refresh();
};
byId("save").onclick = () => {
  if (!model) return;
  const url = URL.createObjectURL(new Blob([JSON.stringify(model,null,2)],{type:"application/json"}));
  const a = document.createElement("a"); a.href = url; a.download = "data.json"; a.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
};
byId("file").onchange = async e => {
  try { load(JSON.parse(await e.target.files[0].text())); status("تم فتح الملف."); }
  catch (err) { status(err.message); }
};
async function reload() {
  try { const r = await fetch("./data.json",{cache:"no-store"}); if (!r.ok) throw new Error("تعذّر تحميل الملف"); load(await r.json()); status("تم تحميل البيانات."); }
  catch (err) { status(err.message); }
}
byId("reset").onclick = reload;
section.onchange = refresh; item.onchange = show;
fields.onsubmit = e => e.preventDefault();
reload();
