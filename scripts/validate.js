/* 檢查題庫與解析:node scripts/validate.js */
const fs = require("fs"), path = require("path"), root = path.join(__dirname, "../notes");
global.window = global;
for (const [, f] of fs.readFileSync(root + "/index.html", "utf8").matchAll(/src="\.\/(data\/[^"]+)"/g)) eval(fs.readFileSync(path.join(root, f), "utf8"));
let bad = 0; const err = (...a) => { bad++; console.log("✗", ...a); };
for (const [id, n] of Object.entries(AIAP_NOTES)) {
  const q = AIAP_BANK[id]; if (!q) { err(id, "題庫沒有這題"); continue; }
  const [title, , clues, , wrong, , concepts, x = {}] = n;
  if (Object.keys(wrong).sort().join("") !== "ABCD".replace(q.answer, "")) err(id, "錯誤選項不符,官方答案", q.answer);
  clues.forEach(([s]) => q.stem.includes(s) || err(id, "線索不在題幹:", s));
  if (!concepts.length || !title) err(id, "缺標題或觀念");
  if (x.figure && !fs.existsSync(`${root}/img/${id}.png`)) err(id, "缺附圖");
}
// 每題都要有會議三句話,而且不能重複
const said = new Set();
for (const id of Object.keys(AIAP_BANK)) {
  const t = AIAP_MEETING[id];
  if (!t || t.length !== 3 || !t.every(Boolean)) { err(id, "會議用語不齊"); continue; }
  if (!/[?？]/.test(t[2])) err(id, "疑問不是問句");
  t.forEach(s => { if (said.has(s)) err(id, "會議用語重複:", s); said.add(s); });
}
for (const id of Object.keys(AIAP_MEETING)) AIAP_BANK[id] || err(id, "會議用語對不到題目");
for (const g of Object.values(AIAP_CHARTS)) for (const c of g.charts) {
  if (![c.name, c.axes, c.look, c.trap, c.say].every(Boolean) || !c.questions.length) err(c.name, "圖表欄位不齊");
  c.questions.forEach(q => AIAP_BANK[q] || err(c.name, "考題不存在", q));
  c.cases.forEach(k => { if (k.length !== 5 || !["good", "warn", "bad"].includes(k[0]) || /NaN [\d-]|undefined|[ML]NaN/.test(k[2])) err(c.name, "圖例有誤", k[1]); });
}
// 每題都要有功用標籤;分類與對照欄位要齊
for (const id of Object.keys(AIAP_BANK)) if (!AIAP_USE_TAGS[id]?.length) err(id, "沒有功用標籤");
for (const [id, tags] of Object.entries(AIAP_USE_TAGS)) {
  AIAP_BANK[id] || err(id, "功用標籤對不到題目");
  if (new Set(tags).size !== tags.length) err(id, "功用標籤重複");
  tags.forEach(t => AIAP_USES[t] || err(id, "功用分類不存在", t));
}
for (const [k, u] of Object.entries(AIAP_USES)) {
  if (![u.group, u.title, u.short, u.goal].every(Boolean) || !u.words.length || !u.rows.length || !u.rows.every(r => r.length === 3 && r.every(Boolean))) err(k, "功用分類欄位不齊");
  if (!Object.values(AIAP_USE_TAGS).some(t => t[0] === k)) err(k, "這個功用沒有主要題目");
}
for (const a of AIAP_ALIKE) {
  if (!a.name || !a.key || a.items.length < 2 || !a.items.every(i => i.length === 4 && i.every(Boolean)) || /NaN|undefined/.test(JSON.stringify(a))) err(a.name, "易混對照有誤");
  a.uses.forEach(k => AIAP_USES[k] || err(a.name, "功用分類不存在", k));
}
// 程式關鍵字:欄位齊全、題號存在;寫了程式的題目都要收進來
const keyIds = new Set();
for (const g of Object.values(AIAP_KEYS)) for (const i of g.items) {
  if (![g.title, g.goal, i.n, i.say, i.trap].every(Boolean) || !i.see.length || !i.ways.length || !i.ways.every(w => w[0] && w[1]) || i.flow.length < 3 || !i.q.length || new Set(i.q).size !== i.q.length) err(i.n, "程式關鍵字欄位不齊");
  i.q.forEach(q => { keyIds.add(q); AIAP_BANK[q] || err(i.n, "考題不存在", q); });
}
for (const id of Object.keys(AIAP_BANK)) if ((AIAP_BANK[id].code || AIAP_QUESTIONS[id]?.code) && !keyIds.has(id)) err(id, "有程式,但沒收進程式關鍵字");
// 簡稱:講解裡用到的都要在對照表裡(下面這些不是需要展開的簡稱)
const abbrs = Object.values(AIAP_ABBR).flat(), known = new Set(abbrs.map(a => a[0]));
const NOT_ABBR = new Set("ID GB MB II III IV XX QK WQ GD LM DP SNE CAM SKILL GET POST PUT HTTP HTML URL XML USB SDK IT ISO CIFAR PyTorch LeNet MLflow KFold ToTensor KNeighborsClassifier SHapley F1 L1 L2 GBM PPV BLEU VGG16 RMSProp".split(" "));
if (known.size !== abbrs.length) err("簡稱", "對照表有重複");
for (const a of abbrs) a.slice(0, 4).every(Boolean) && a.length >= 4 || err(a[0], "簡稱欄位不齊");
const ourText = JSON.stringify([AIAP_BASICS, AIAP_NOTES, AIAP_QUESTIONS, AIAP_MAPS, AIAP_TERMS, AIAP_TERM_PLAIN, AIAP_TERM_FLOWS, AIAP_SMALL_TERMS, AIAP_CHARTS, AIAP_USES, AIAP_ALIKE, AIAP_EVOLVE, AIAP_MEETING, Object.values(AIAP_KEYS).map(g => g.items.map(i => [i.say, i.flow, i.trap]))]).replace(/<svg[\s\S]*?<\/svg>/g, " ").replace(/<[^>]+>/g, " ");
for (const m of new Set(ourText.match(/(?<![A-Za-z0-9_-])(?:[A-Z][a-z]?[A-Z][A-Za-z]*|[A-Z]{2,}\d*|[a-z]+[A-Z]{2,}[a-z]*)(?![A-Za-z0-9_-])/g))) known.has(m) || NOT_ABBR.has(m) || err(m, "簡稱沒有收進對照表");

// 演進路線:欄位齊全、題號與名詞存在
const termNames = new Set(Object.values(AIAP_TERMS).flatMap(g => g.items.map(i => i[0])));
for (const [k, l] of Object.entries(AIAP_EVOLVE)) {
  if (![l.title, l.goal, l.sum].every(Boolean) || l.stops.length < 2) err(k, "演進路線欄位不齊");
  for (const s of l.stops) {
    if (![s.n, s.y, s.pain, s.fix, s.left, s.now, s.art].every(Boolean) || s.flow.length !== 4 || /NaN|undefined/.test(s.art)) err(s.n, "演進站點欄位不齊");
    if (s.demo && (!s.demo[0] || !s.demo[2] || !s.demo[1].every(r => r.length === 2 && r.every(Boolean)))) err(s.n, "小例子欄位不齊");
    if (s.term && !termNames.has(s.term)) err(s.n, "名詞小抄沒有", s.term);
    if (new Set(s.q).size !== s.q.length) err(s.n, "題號重複");
    s.q.forEach(q => AIAP_BANK[q] || err(s.n, "考題不存在", q));
  }
}
// 每題至少要連到一篇基礎觀念
const linked = new Set(Object.values(AIAP_BASICS).flatMap(b => b.questions));
for (const id of Object.keys(AIAP_BANK)) linked.has(id) || (AIAP_QUESTIONS[id]?.basics || AIAP_NOTES[id]?.[7]?.basics || []).length || err(id, "沒有連到基礎觀念");
for (const id of linked) AIAP_BANK[id] || err(id, "基礎觀念列了不存在的題目");
// 名詞小抄:欄位齊全、名稱不重複,而且真的有考題用到
const names = new Set();
for (const g of Object.values(AIAP_TERMS)) for (const [name, pattern, what, use, mix] of g.items) {
  if (![name, pattern, what, use, mix].every(Boolean)) err(name, "名詞欄位不齊");
  if (names.has(name)) err(name, "名詞重複"); names.add(name);
  const re = new RegExp(`(?<![A-Za-z0-9_])(?:${pattern})(?![A-Za-z0-9_])`);
  if (!AIAP_TERM_IDS[name] && !Object.values(AIAP_BANK).some(q => re.test([q.context, q.stem, q.code, ...Object.values(q.options)].join("\n")))) err(name, "沒有考題用到這個名詞");
}
for (const n of names) (AIAP_TERM_FLOWS[n] || []).length >= 3 || err(n, "缺基本流程");
for (const n of names) AIAP_TERM_PLAIN[n]?.every(Boolean) || err(n, "缺白話說明");
const termRes = Object.values(AIAP_TERMS).flatMap(g => g.items.map(i => new RegExp(`(?<![A-Za-z0-9_])(?:${i[1]})(?![A-Za-z0-9_])`)));
for (const [id, q] of Object.entries(AIAP_BANK)) termRes.some(re => re.test([q.context, q.stem, q.code, ...Object.values(q.options)].join("\n"))) || Object.values(AIAP_TERM_IDS).flat().includes(id) || err(id, "沒有任何名詞說明");
for (const m of [AIAP_TERM_FLOWS, AIAP_TERM_ART, AIAP_TERM_CODE, AIAP_TERM_PLAIN]) for (const n of Object.keys(m)) names.has(n) || err(n, "terms.js 沒有這個名詞");
for (const n of Object.keys(AIAP_TERM_IDS)) names.has(n) || err(n, "AIAP_TERM_IDS 名稱不存在");
for (const [n, p, t] of AIAP_SMALL_TERMS) if (!t || !Object.values(AIAP_BANK).some(q => new RegExp(`(?<![A-Za-z0-9_])(?:${p})`).test([q.context, q.stem, q.code, ...Object.values(q.options)].join("\n")))) err(n, "小詞沒有考題用到");
console.log(`小詞 ${AIAP_SMALL_TERMS.length} 個,名詞 ${names.size} 個`);
console.log(`解析 ${new Set([...Object.keys(AIAP_NOTES), ...Object.keys(AIAP_QUESTIONS)]).size}/${Object.keys(AIAP_BANK).length},錯誤 ${bad}`);
process.exitCode = bad ? 1 : 0;
