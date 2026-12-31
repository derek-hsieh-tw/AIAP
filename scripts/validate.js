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
console.log(`解析 ${new Set([...Object.keys(AIAP_NOTES), ...Object.keys(AIAP_QUESTIONS)]).size}/200,錯誤 ${bad}`);
process.exitCode = bad ? 1 : 0;
