/* 路由、側欄資料夾、分頁與三種內容的渲染。
 * 網址:#basic/<id>(基礎觀念) #2-3-43(考題) #map/<id>(圖解) #code/<id>(程式碼) #keys(程式關鍵字) #key/<分類> #terms(名詞速查表) #abbr(簡稱對照表) #term/<分類>(名詞小抄) #chart/<分類>(看圖判讀) #uses(依功用找) #use/<功用> #alike(長得很像但不同) #evolves(演進路線) #evolve/<路線> #tag/<觀念>(同觀念考題) #practice(刷題)
 * 程式碼區塊的渲染沿用 RustLesson 樣板 quiz.js 的做法。 */
const App = (() => {
  /* 題庫 bank.js + 解析 notes-*.js 合併成題目;questions.js 的 5 題完整版優先 */
  Object.entries(window.AIAP_NOTES || {}).forEach(([id, [title, plain, clues, right, wrong, remember, concepts, extra]]) => {
    if (AIAP_QUESTIONS[id] || !AIAP_BANK[id]) return;
    AIAP_QUESTIONS[id] = { ...AIAP_BANK[id], title, plain, clues: clues.map(([quote, why]) => ({ quote, why })), right, wrong, remember, concepts, related: [], ...extra };
  });
  // 觀念、圖解、程式碼各自列出的考題,自動加上反向連結
  const mapQuestions = n => n.ask ? n.branches.flatMap(b => mapQuestions(b.node)) : n.questions;
  const linkBack = (field, pages, idsOf) => Object.entries(pages).forEach(([k, page]) => idsOf(page).forEach(id => {
    const q = AIAP_QUESTIONS[id];
    if (q && !(q[field] || []).includes(k)) q[field] = [...(q[field] || []), k];
  }));
  linkBack("basics", AIAP_BASICS, b => b.questions);
  linkBack("maps", AIAP_MAPS, m => mapQuestions(m.root));
  linkBack("codes", AIAP_CODES, c => c.questions);
  const BASICS = AIAP_BASICS, Q = AIAP_QUESTIONS, MAPS = AIAP_MAPS, CODES = AIAP_CODES, TERMS = AIAP_TERMS, CHARTS = AIAP_CHARTS, USES = AIAP_USES, EVOLVE = AIAP_EVOLVE, KEYS = AIAP_KEYS;
  // 名詞小抄:掃過題幹、選項、程式碼,自動找出每個詞出現在哪些考題
  const qText = Object.entries(Q).map(([id, q]) => [id, [q.context, q.stem, q.code, ...Object.values(q.options)].filter(Boolean).join("\n")]);
  const termList = Object.entries(TERMS).flatMap(([group, g]) => g.items.map(([name, pattern, what, use, mix, code]) => {
    const re = new RegExp(`(?<![A-Za-z0-9_])(?:${pattern})(?![A-Za-z0-9_])`);
    return { group, name, what, use, mix, code: code || AIAP_TERM_CODE[name], art: AIAP_TERM_ART[name] || "", flow: AIAP_TERM_FLOWS[name], problem: AIAP_TERM_PLAIN[name][0], remember: AIAP_TERM_PLAIN[name][1], questions: qText.filter(([id, t]) => re.test(t) || (AIAP_TERM_IDS[name] || []).includes(id)).map(([id]) => id) };
  }));
  const smallTerms = AIAP_SMALL_TERMS.map(([name, pattern, text]) => ({ name, text, re: new RegExp(`(?<![A-Za-z0-9_])(?:${pattern})`) }));
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  /* ---------- 作答紀錄 ---------- */
  const KEY = "aiap.progress.v1";
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const store = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 無法存就只在本次有效 */ } };
  let answers = load(); // 題目 id -> "A".."D",或 "?" 代表直接看答案
  const setAnswer = (id, v) => {
    fresh.delete(id); saveRun();
    log[`${Math.max(Date.now(), clearedAt() + 1)}|${id}`] = v; storeLog(); rebuild(); // 時鐘較慢的裝置,也不能記在清除之前
    AIAP_SYNC.later();
  };

  /* 作答歷程:每次作答一筆,"時間|題目 id" -> 答案。同步時兩邊取聯集,每題以最後一次為準。
   * 有歷程之前的舊答案沒有時間,記成 0。
   * "時間|clear" 是清除記號:這個時間以前的紀錄全部作廢。記號會跟著同步,別台裝置的舊紀錄才不會又合併回來。 */
  const LOG_KEY = "aiap.log.v1";
  let log = {};
  const cutLog = k => { const i = k.indexOf("|"); return [Number(k.slice(0, i)), k.slice(i + 1)]; };
  const clearedAt = () => Math.max(0, ...Object.keys(log).map(cutLog).filter(([, id]) => id === "clear").map(([t]) => t));
  const prune = () => { const c = clearedAt(); if (c) log = Object.fromEntries(Object.entries(log).filter(([k]) => cutLog(k)[0] > c || k === `${c}|clear`)); };
  // 每題的答案 = 歷程裡最後一次
  const rebuild = () => {
    answers = {};
    Object.entries(log).map(([k, v]) => [...cutLog(k), v]).sort((a, b) => a[0] - b[0]).forEach(([, id, v]) => { if (id !== "clear") answers[id] = v; });
    store(answers);
  };
  // 先併入別的分頁剛寫的紀錄再存,才不會互相蓋掉
  const storeLog = () => { try { log = { ...cleanLog(JSON.parse(localStorage.getItem(LOG_KEY))), ...log }; } catch { /* 當作沒有 */ } prune(); try { localStorage.setItem(LOG_KEY, JSON.stringify(log)); } catch { /* 同上 */ } };
  // 只收格式正確、題目存在的紀錄
  const cleanLog = o => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => {
    const [t, id] = cutLog(k);
    return /^\d+\|/.test(k) && t < 1e14 && /^[A-E?]$/.test(v) && (id === "clear" || Object.hasOwn(Q, id) || (id.startsWith("basic/") && Object.hasOwn(BASICS, id.slice(6))));
  }));
  try { log = cleanLog(JSON.parse(localStorage.getItem(LOG_KEY))); } catch { /* 當作沒有 */ }
  {
    const known = new Set(Object.keys(log).map(k => cutLog(k)[1]));
    Object.keys(answers).forEach(id => { if (!known.has(id)) log["0|" + id] = answers[id]; });
    log = cleanLog(log); storeLog(); rebuild();
  }
  function mergeLog(cloud) {
    const before = JSON.stringify(answers);
    log = { ...log, ...cleanLog(cloud) };
    storeLog(); rebuild();
    if (JSON.stringify(answers) !== before) refresh();
    return log;
  }
  /* 清除所有作答紀錄:答案、歷程、進行中的刷題 */
  function clearAll() {
    const t = Math.max(Date.now(), ...Object.keys(log).map(k => cutLog(k)[0]));
    log = { [`${t}|clear`]: "?" }; storeLog(); rebuild();
    run = null; fresh = new Set(); saveRun();
    AIAP_SYNC.sync();
  }
  // 每題錯過幾次(直接看答案也算)
  function wrongCounts() {
    const n = {};
    Object.entries(log).forEach(([k, v]) => { const id = cutLog(k)[1]; if (Q[id] && v !== Q[id].answer) n[id] = (n[id] || 0) + 1; });
    return n;
  }

  /* 刷題:run 是這輪的題目順序;fresh 是「正在重做」的題目,畫面當作沒答過,
   * 但舊紀錄要等重新作答才會被蓋掉。 */
  const RUN_KEY = "aiap.practice.v1";
  let run = null, fresh = new Set();
  try {
    const s = JSON.parse(localStorage.getItem(RUN_KEY)) || {};
    fresh = new Set(s.fresh);
    if (s.run) run = { name: s.run.name, ids: s.run.ids.filter(id => Q[id]) };
    if (run && !run.ids.length) run = null;
  } catch { /* 紀錄壞掉就當作沒有 */ }
  function saveRun() {
    try { localStorage.setItem(RUN_KEY, JSON.stringify({ run, fresh: [...fresh] })); } catch { /* 同上 */ }
  }
  const shown = id => fresh.has(id) ? undefined : answers[id];
  const redo = id => { fresh.add(id); saveRun(); };
  function endRun() {
    if (run) run.ids.forEach(id => fresh.delete(id));
    run = null; saveRun();
  }
  function startRun(name, ids) {
    endRun();
    run = { name, ids }; fresh = new Set([...fresh, ...ids]); saveRun();
    location.hash = ids[0];
  }

  /* ---------- 題目編號 ---------- */
  const paperOf = id => AIAP_PAPERS.find(p => id.startsWith(p.key + "-"));
  const numOf = id => id.split("-")[2];
  const idsOf = p => Object.keys(Q).filter(id => id.startsWith(p.key + "-")).sort((a, b) => numOf(a) - numOf(b));
  const shortName = id => `${paperOf(id).folder} Q${numOf(id)}`; // 115_2-3 Q25
  const paperName = p => `${p.exam} · ${p.subject}`;
  const fullName = id => `${paperName(paperOf(id))} · 第 ${numOf(id)} 題` + (Q[id] ? `\n${Q[id].title}` : "\n(解析尚未整理)"); // hover 顯示

  /* 作答標記,側欄與考題 tag 共用:✓ 答對、✗ 答錯或直接看答案、沒做過不標 */
  const tick = (a, right) => !a ? "" : a === right ? `<span class="done-mark">✓</span>` : `<span class="done-mark ng">✗</span>`;

  /* 考題 tag,前面帶作答標記(沒做過是 ○);還沒做解析的題目顯示為灰色、不能點 */
  function qTag(id) {
    const a = answers[id];
    const state = !a ? "還沒做" : a === "?" ? "直接看了答案" : a === Q[id]?.answer ? "答對" : "答錯";
    return Q[id]
      ? `<a class="qtag" href="#${id}" title="${esc(fullName(id))}\n${state}">${tick(a, Q[id].answer) || `<span class="done-mark none">○</span>`} ${shortName(id)}</a>`
      : `<span class="qtag todo" title="${esc(fullName(id))}">${shortName(id)}</span>`;
  }
  const qTags = ids => `<div class="qtags">${ids.map(qTag).join("")}</div>`;

  /* ---------- 程式碼區塊 ---------- */
  function splitLines(html) {
    const lines = [], open = [];
    let cur = "";
    for (let i = 0; i < html.length;) {
      if (html[i] === "<") {
        const end = html.indexOf(">", i), tag = html.slice(i, end + 1);
        if (tag[1] === "/") open.pop(); else open.push(tag);
        cur += tag; i = end + 1;
      } else if (html[i] === "\n") {
        lines.push(cur + "</span>".repeat(open.length)); cur = open.join(""); i++;
      } else cur += html[i++];
    }
    lines.push(cur + "</span>".repeat(open.length));
    return lines;
  }

  function codeBlock(lines) {
    const raw = lines.map(l => l.code);
    const html = splitLines(hljs.highlight(raw.join("\n"), { language: "python" }).value);
    const w = String(raw.length).length;
    const rows = html.map((h, i) => {
      const lead = raw[i].trim() ? raw[i].match(/^ */)[0].length : 0;
      let guides = "";
      for (let c = 0; c + 4 <= lead; c += 4) guides += `<span class="ig" style="left:${c}ch"></span>`;
      const l = lines[i];
      const extra = (cls, txt) => txt
        ? `<span class="note-line"><span class="line-no" style="min-width:${w}ch"></span><span class="note-content ${cls}">${txt}</span></span>` : "";
      return `<span class="code-line"><span class="line-no" style="min-width:${w}ch">${i + 1}</span><span class="line-content">${guides}${h}</span></span>` +
        extra("", l.note && esc(l.note)) +
        extra("shape", l.shape && `形狀 ${esc(l.shape)}`) +
        extra("del", l.del && `<b>拿掉或改掉</b> ${esc(l.del)}`);
    });
    return `<pre class="code-block"><code class="hljs language-python">${rows.join("")}</code></pre>`;
  }
  const plainCode = code => codeBlock(code.split("\n").map(c => ({ code: c })));
  const walkthrough = wt => `<div class="walkthrough"><div class="wt-label">${esc(wt.label)}</div>${codeBlock(wt.lines)}</div>`;

  /* ---------- 選項按鈕(考題與觀念小測驗共用) ---------- */
  function optionButtons(options, answer, chosen) {
    return Object.entries(options).map(([k, t]) => {
      const cls = !chosen ? "" : k === answer ? "correct" : k === chosen ? "wrong" : "";
      return `<button class="option ${cls}" data-k="${k}" ${chosen ? "disabled" : ""}><span class="option-label">${k}.</span><span class="option-body"><span class="option-text">${esc(t)}</span></span></button>`;
    }).join("");
  }
  const verdict = (answer, chosen) => `<div class="answer-feedback ${chosen === answer ? "ok" : "ng"}" role="status">${chosen === answer ? "答對了" : chosen === "?" ? `答案是 ${answer}` : `答錯了,答案是 ${answer}`}</div>`;

  /* ---------- 常用詞補英文 ---------- */
  const EN = new Map(AIAP_ENGLISH.map(([zh, en, not]) => [zh, { en, not: not && new RegExp(not) }]));
  const enRe = new RegExp([...EN.keys()].sort((a, b) => b.length - a.length).join("|"), "g");
  const EN_SKIP = ".alike h2, .keys, .evo h2, .rail, q, svg, table, button, a, h1, .question-title, .context, .qtags, .exp-label, .wt-label, .source, .run-bar, .prereq";
  /* 每個詞在同一頁(名詞小抄是同一張卡)只補第一次;考題原文、程式碼、已經有英文的地方不補 */
  function addEnglish() {
    const walker = document.createTreeWalker($("content"), NodeFilter.SHOW_TEXT), nodes = [], seen = new Map();
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      const box = node.parentElement, text = node.data;
      if (box.closest(EN_SKIP) || (box.closest("pre") && !box.closest(".note-content"))) return;
      const scope = box.closest(".term, .chart-card") || $("content");
      if (!seen.has(scope)) seen.set(scope, new Set());
      const done = seen.get(scope), near = box.textContent.toLowerCase(), out = [];
      let from = 0;
      for (const m of text.matchAll(enRe)) {
        const { en, not } = EN.get(m[0]), end = m.index + m[0].length;
        if (done.has(en) || (not && not.test(text))) continue;
        done.add(en);
        if (near.includes(en.toLowerCase()) || /^\s*[(（]/.test(text.slice(end))) continue;
        const tag = document.createElement("span");
        tag.className = "en"; tag.textContent = `(${en})`;
        out.push(text.slice(from, end), tag); from = end;
      }
      if (out.length) node.replaceWith(...out, text.slice(from));
    });
    addFullNames();
  }

  /* 簡稱第一次出現時補全名,規則和 addEnglish 相同;標題和流程小格不補,免得太擠 */
  const ABBR = new Map(Object.values(AIAP_ABBR).flat().map(a => [a[0], a]));
  const abbrRe = new RegExp(`(?<![A-Za-z0-9_-])(?:${[...ABBR.keys()].sort((a, b) => b.length - a.length).join("|")})(?![A-Za-z0-9_-])`, "g");
  const fullIn = text => [...new Set(text.match(abbrRe) || [])].map(k => ABBR.get(k));
  const plain = s => s.toLowerCase().replace(/[\s–-]+/g, "");
  function addFullNames() {
    const walker = document.createTreeWalker($("content"), NodeFilter.SHOW_TEXT), nodes = [], seen = new Map();
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      const box = node.parentElement, text = node.data;
      if (box.closest(EN_SKIP + ", h2, summary, .dg-row, .full-names, .en, .no-full") || (box.closest("pre") && !box.closest(".note-content"))) return;
      const scope = box.closest(".term, .chart-card") || $("content");
      if (!seen.has(scope)) seen.set(scope, new Set(scope.matches(".term") ? [...scope.querySelectorAll(".full-names b")].map(b => b.textContent) : []));
      const done = seen.get(scope), near = plain(box.textContent), out = [];
      let from = 0;
      for (const m of text.matchAll(abbrRe)) {
        const [k, en, zh, , show] = ABBR.get(m[0]);
        if (show === false || done.has(k)) continue;
        done.add(k);
        if (near.includes(plain(en))) continue;
        const end = m.index + k.length + (/^ ?散度/.exec(text.slice(m.index + k.length)) || [""])[0].length;
        const tag = document.createElement("span");
        tag.className = "en"; tag.textContent = `(${en}${near.includes(plain(zh)) || zh.includes(k) ? "" : "," + zh})`;
        out.push(text.slice(from, end), tag); from = end;
      }
      if (out.length) node.replaceWith(...out, text.slice(from));
    });
  }

  /* ---------- 基礎觀念 ---------- */
  function renderBasic(id) {
    const b = BASICS[id], c = b.check, key = "basic/" + id, chosen = shown(key);
    const p = t => `<div class="exp-body">${esc(t)}</div>`;
    $("content").innerHTML = `<div class="lesson-header"><h1>${esc(b.title)}</h1></div>` +
      `<div class="question-card basic explanation show">${section("一句話", p(b.idea), "plain")}${section("打個比方", p(b.analogy))}` +
      `<div class="diagram">${b.diagram}</div>` +
      `<dl class="points">${b.points.map(([h, t]) => `<dt>${esc(h)}</dt><dd>${esc(t)}</dd>`).join("")}</dl>` +
      section("用你的房價專案來看", p(b.house)) + `</div>` +
      `<div class="question-card"><div class="question-title">小測驗:${esc(c.q)}</div>${optionButtons(c.options, c.answer, chosen)}` +
      (chosen ? verdict(c.answer, chosen) + `<div class="explanation show">${p(c.why)}</div><button class="btn" id="redo">再試一次</button>` : "") + `</div>` +
      `<div class="question-card">${section("考過的題目", qTags(b.questions))}</div>`;
    addEnglish();
    const draw = () => { renderBasic(id); renderSidebar(key); };
    const choose = v => { setAnswer(key, v); draw(); };
    document.querySelectorAll(".option:not([disabled])").forEach(x => { x.onclick = () => choose(x.dataset.k); });
    if (chosen) $("redo").onclick = () => { redo(key); draw(); };
  }

  /* ---------- 名詞小抄 ---------- */
  const fullNames = t => { const list = fullIn(t.name).filter(a => a[4] !== false && !plain(t.name).includes(plain(a[1]))); return list.length ? `<p class="full-names">${list.map(a => `<span><b>${esc(a[0])}</b> = ${esc(a[1])},${esc(a[2])}</span>`).join("")}</p>` : ""; };
  const termBody = t => fullNames(t) + `<p class="term-what"><b>遇到的問題</b>${esc(t.problem)}</p><p class="term-what"><b>它怎麼做</b>${esc(t.what)}</p><div class="diagram">${t.art}<div class="dg-row">${t.flow.map((s, i) => `<span>${i + 1}. ${esc(s)}</span>`).join("<i>→</i>")}</div></div><p class="term-key">記住:${esc(t.remember)}</p>` +
    `<details class="think"><summary>什麼時候用、別搞混${t.code ? "、程式碼" : ""}</summary><dl class="points"><dt>什麼時候用</dt><dd>${esc(t.use)}</dd><dt>別搞混</dt><dd>${esc(t.mix)}</dd></dl>` +
    (t.code ? `<div class="wt-label">最短用法</div>${plainCode(t.code)}` : "") + `</details>`;
  const termRow = t => `<details class="think term" data-term="${esc((t.name + fullIn(t.name).map(a => a[1] + a[2]).join("") + t.problem + t.remember + t.what + t.use).toLowerCase())}"><summary>${esc(t.name)}<small>${esc(t.remember)}</small></summary>${termBody(t)}`;

  /* 速查表:全部名詞一行一句,可搜尋 */
  function renderTermIndex() {
    $("content").innerHTML = `<div class="lesson-header"><h1>名詞速查表</h1><div class="lesson-goal">每個詞先看一句話,不懂再點開看圖。共 ${termList.length} 個。</div></div>` +
      `<input id="term-search" type="search" placeholder="輸入名詞,例如 SMOTE、過擬合" aria-label="搜尋名詞"><p id="term-none" hidden>找不到,換個寫法試試。</p>` +
      Object.entries(TERMS).map(([k, g]) => `<div class="question-card" data-group>${section(`<a href="#term/${k}">${esc(g.title)}</a>`, termList.filter(t => t.group === k).map(t => termRow(t) + "</details>").join(""))}</div>`).join("");
    addEnglish();
    $("term-search").oninput = e => {
      const key = e.target.value.trim().toLowerCase();
      document.querySelectorAll("[data-term]").forEach(d => { d.hidden = !d.dataset.term.includes(key); });
      document.querySelectorAll("[data-group]").forEach(g => { g.hidden = !g.querySelector("[data-term]:not([hidden])"); });
      $("term-none").hidden = !!document.querySelector("[data-term]:not([hidden])");
    };
  }
  /* 簡稱對照表:簡稱 ↔ 全名,可搜尋 */
  const abbrQs = a => { const re = new RegExp(`(?<![A-Za-z0-9_-])${a[0]}(?![A-Za-z0-9_-])`), en = plain(a[1]), zh = plain(a[2]); return qText.map(([id, t]) => [id, re.test(t), plain(t)]).filter(([, short, t]) => short || t.includes(en) || t.includes(zh)).map(([id, short]) => [id, short]); };
  function renderAbbr() {
    const row = a => { const qs = abbrQs(a); return `<div data-abbr="${esc((a.slice(0, 4).join(" ") + " " + plain(a[1])).toLowerCase())}"><dt>${esc(a[0])}</dt><dd><b>${esc(a[1])}</b><span>${esc(a[2])}</span><small>${esc(a[3])}</small>${qs.length ? `<details class="think"><summary>${qs.length} 題出現過${qs.every(q => !q[1]) ? "(只寫全名)" : qs.some(q => !q[1]) ? "(有些只寫全名)" : ""}</summary>${qTags(qs.map(q => q[0]))}</details>` : ""}</dd></div>`; };
    $("content").innerHTML = `<div class="lesson-header"><h1>簡稱對照表</h1><div class="lesson-goal">考題有時只寫全名,有時只寫簡稱,兩種都要認得。共 ${ABBR.size} 個。</div></div>` +
      `<input id="term-search" type="search" placeholder="輸入簡稱、英文或中文,例如 JS、Jensen、散度" aria-label="搜尋簡稱"><p id="term-none" hidden>找不到,換個寫法試試。</p>` +
      Object.entries(AIAP_ABBR).map(([g, list]) => `<div class="question-card" data-group>${section(esc(g), `<dl class="abbr">${list.map(row).join("")}</dl>`)}</div>`).join("") +
      `<div class="question-card" data-group>${section("同一件事,不同叫法", `<dl class="abbr">${AIAP_ALIAS.map(([a, b, tip]) => `<div data-abbr="${esc((a + b).toLowerCase())}"><dt>${esc(a)}</dt><dd><b>${esc(b)}</b><small>${esc(tip)}</small></dd></div>`).join("")}</dl>`)}</div>`;
    $("term-search").oninput = e => {
      const key = e.target.value.trim().toLowerCase();
      document.querySelectorAll("[data-abbr]").forEach(d => { d.hidden = !d.dataset.abbr.includes(key); });
      document.querySelectorAll("[data-group]").forEach(g => { g.hidden = !g.querySelector("[data-abbr]:not([hidden])"); });
      $("term-none").hidden = !!document.querySelector("[data-abbr]:not([hidden])");
    };
  }
  function renderTerms(group) {
    const g = TERMS[group], list = termList.filter(t => t.group === group);
    $("content").innerHTML = `<div class="lesson-header"><h1>${esc(g.title)}</h1><div class="lesson-goal">${esc(g.goal)}</div></div>` +
      list.map(t => `<div class="question-card term"><h2>${esc(t.name)}</h2>${termBody(t)}` +
        `<details class="think"><summary>出現在 ${t.questions.length} 題,做過 ${t.questions.filter(i => answers[i]).length} 題</summary>${qTags(t.questions)}</details></div>`).join("");
    addEnglish();
  }

  /* ---------- 看圖判讀 ---------- */
  const VERDICT = { good: "✓ 正常", warn: "! 留意", bad: "✗ 有問題" };
  function renderChart(group) {
    const g = CHARTS[group];
    $("content").innerHTML = `<div class="lesson-header"><h1>${esc(g.title)}</h1><div class="lesson-goal">${esc(g.goal)}(圖都是示意,不是真實資料)</div></div>` +
      (g.steps ? `<div class="question-card">${section("看任何圖,先問這五題", `<ol class="steps">${g.steps.map(([h, t]) => `<li><b>${esc(h)}</b>${esc(t)}</li>`).join("")}</ol>`)}</div>` : "") +
      g.charts.map(c => `<div class="question-card chart-card"><h2>${esc(c.name)}</h2><p><b>怎麼看</b>${esc(c.axes)}</p><p><b>先看哪裡</b>${esc(c.look)}</p>` +
        (c.legend ? `<div class="legend">${c.legend.map(([k, t]) => `<span><i class="${k}"></i>${esc(t)}</span>`).join("")}</div>` : "") +
        `<div class="cases">${c.cases.map(([v, t, art, mean, fix]) => `<div class="case ${v}"><div class="case-head"><span>${VERDICT[v]}</span><strong>${esc(t)}</strong></div>${art}<p>${esc(mean)}</p><p class="fix"><b>怎麼做</b>${esc(fix)}</p></div>`).join("")}</div>` +
        `<p><b>別被騙</b>${esc(c.trap)}</p><p class="term-key">會議上可以問:${esc(c.say)}</p>` +
        `<details class="think"><summary>相關考題 ${c.questions.length} 題,做過 ${c.questions.filter(i => answers[i]).length} 題</summary>${qTags(c.questions)}</details></div>`).join("");
    addEnglish();
  }

  /* ---------- 演進路線 ---------- */
  const evoQs = l => [...new Set(l.stops.flatMap(s => s.q))];
  const steps4 = list => `<div class="dg-row">${list.map(x => `<span>${esc(x)}</span>`).join("<i>→</i>")}</div>`;
  function renderEvolves() {
    const line = k => `<a class="start evo-line" href="#evolve/${k}"><b>${esc(EVOLVE[k].title)}</b><span>${esc(EVOLVE[k].sum)}</span><span class="chain">${EVOLVE[k].stops.map((s, i) => (i ? `<i>${s.branch ? "｜" : "→"}</i>` : "") + `<em>${esc(s.n)}</em>`).join("")}</span></a>`;
    const list = side => Object.keys(EVOLVE).filter(k => !!EVOLVE[k].side === side).map(line).join("");
    const nest = [["AI 人工智慧", "讓電腦做需要判斷的事"], ["機器學習", "不寫死規則,讓電腦從資料學。例:隨機森林、K-means"], ["深度學習", "用很多層的神經網路來學。例:CNN、LSTM"], ["大型語言模型 LLM", "用大量文字訓練的 Transformer。例:GPT"]];
    $("content").innerHTML = `<div class="lesson-header"><h1>演進路線</h1><div class="lesson-goal">每個新方法,都是為了解決前一個的問題。看懂「卡在哪」,就知道什麼時候該用它。</div></div>` +
      `<div class="question-card evo-top">${section("先看全貌:誰包含誰", `<div class="nest">${nest.reduceRight((inner, [n, t]) => `<div><b>${n}</b><span>${t}</span>${inner}</div>`, "")}</div>`)}` +
      section("再看手上有什麼資料", `<div class="picks">${[["表格(坪數、屋齡)", "tree"], ["圖片", "vision"], ["文字", "text"], ["想讓 LLM 做事", "llm"], ["沒有標準答案", "group"]].map(([a, k]) => `<div><span class="see">${a}</span><span class="pick"><b><a href="#evolve/${k}">${esc(EVOLVE[k].title)}</a></b></span></div>`).join("")}</div>`) + `</div>` +
      `<div class="question-card evo-top">${section("七條主線", `<div class="starts evo-lines">${list(false)}</div>`)}${section("支線", `<div class="starts evo-lines">${list(true)}</div>`)}</div>` +
      `<div class="source">→ 是接著改良,｜是從前面分出另一支。順序依「解決了什麼問題」排,不完全照年份,年份不用背。新的不一定取代舊的,請看每一站的「現在還用嗎」。</div>`;
  }
  function renderEvolve(k) {
    const l = EVOLVE[k], qs = evoQs(l);
    const card = (s, i) => {
      const t = termList.find(x => x.name === s.term);
      return `<div class="question-card chart-card evo" id="stop-${i}"><h2>${i + 1}. ${esc(s.n)}<small>${esc(s.y)}</small></h2>${s.branch ? `<p class="evo-branch">⑂ ${esc(s.branch)}</p>` : ""}` +
        `<div class="evo-main"><div class="evo-art">${s.art}</div><div><p><b>前面卡在哪</b>${esc(s.pain)}</p><p class="evo-fix"><b>怎麼解決</b>${esc(s.fix)}</p></div></div>` +
        section("基本流程", steps4(s.flow)) +
        (s.demo ? section("用小例子走一次", `<div class="exp-body">${esc(s.demo[0])}</div><div class="picks demo">${s.demo[1].map(([a, b]) => `<div><span class="see">${esc(a)}</span><span class="pick">${esc(b)}</span></div>`).join("")}</div><p class="evo-fix">所以:${esc(s.demo[2])}</p>`) : "") +
        `<div class="sec"><p><b>還剩什麼問題</b>${esc(s.left)}</p><p><b>現在還用嗎</b>${esc(s.now)}</p></div>` +
        `<div class="sec">${s.q.length ? qTags(s.q) : `<p>目前這 ${Object.keys(Q).length} 題沒有直接考它。</p>`}${t ? `<p class="evo-term"><a href="#term/${t.group}">名詞小抄:${esc(t.name)}</a></p>` : ""}</div></div>`;
    };
    $("content").innerHTML = `<div class="lesson-header"><h1>${esc(l.title)}</h1><div class="lesson-goal">${esc(l.goal)}</div></div>` +
      `<div class="question-card evo-top">${section("一句話看完", `<div class="exp-body">${esc(l.sum)}</div>`)}` +
      section("整條路線(點名稱可跳過去)", `<ol class="rail">${l.stops.map((s, i) => `<li class="${l.stops.slice(0, i + 1).some(x => x.branch) ? "branch" : ""}"><span class="pain">${s.branch ? "⑂" : i ? "↓" : ""} ${esc(s.pain)}</span><button data-stop="${i}">${esc(s.n)}</button></li>`).join("")}</ol>`) + `</div>` +
      l.stops.map(card).join("") + `<div class="lesson-footer use-run"><button class="btn" id="run-evo">刷這條線的 ${qs.length} 題</button></div>`;
    addEnglish();
    document.querySelectorAll("[data-stop]").forEach(b => { b.onclick = () => $("stop-" + b.dataset.stop).scrollIntoView({ block: "start" }); });
    $("run-evo").onclick = () => startRun(l.title, qs);
  }

  /* ---------- 依功用統整 ---------- */
  const useTag = k => `<a class="qtag" href="#use/${k}">${esc(USES[k].title)}</a>`;
  // 主要功用是它的題目,以及只是也有關的題目
  const useMain = k => AIAP_PAPERS.flatMap(idsOf).filter(id => AIAP_USE_TAGS[id][0] === k);
  const useAlso = k => AIAP_PAPERS.flatMap(idsOf).filter(id => AIAP_USE_TAGS[id].indexOf(k) > 0);
  const alikeCard = a => `<div class="question-card chart-card alike"><h2>${esc(a.name)}</h2><p class="term-key">${esc(a.key)}</p>` +
    `<div class="cases">${a.items.map(([name, art, what, how]) => `<div class="case"><div class="case-head"><strong>${esc(name)}</strong></div>${art}<p>${esc(what)}</p><p>${esc(how)}</p></div>`).join("")}</div>` +
    (a.table ? wrapTable(a.table) : "") +
    (a.notes ? `<ul>${a.notes.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : "") +
    `<div class="qtags">${a.uses.map(useTag).join("")}</div></div>`;
  function renderUses() {
    const groups = [...new Set(Object.values(USES).map(u => u.group))];
    $("content").innerHTML = `<div class="lesson-header"><h1>依功用找</h1><div class="lesson-goal">不用背名詞。先想「我要做什麼」,再看條件選工具。${Object.keys(Q).length} 題各有一個主要功用。</div></div>` +
      `<div class="starts"><a class="start" href="#alike"><b>長得很像,但不同</b><span>分群和分布、精確率和召回率……${AIAP_ALIKE.length} 組對照圖</span></a></div>` +
      groups.map(g => `<div class="question-card use-group">${section(esc(g), `<div class="starts">${Object.keys(USES).filter(k => USES[k].group === g).map(k => `<a class="start" href="#use/${k}"><b>${esc(USES[k].title)} · ${useMain(k).length} 題</b><span>${esc(USES[k].goal)}</span></a>`).join("")}</div>`)}</div>`).join("");
  }
  function renderUse(k) {
    const u = USES[k], main = useMain(k), also = useAlso(k), alike = AIAP_ALIKE.filter(a => a.uses.includes(k));
    $("content").innerHTML = `<div class="lesson-header"><h1>${esc(u.title)}</h1><div class="lesson-goal">${esc(u.goal)}</div></div>` +
      `<div class="question-card use-card">${section("題目常見的字眼", `<div class="exp-body">${u.words.map(esc).join("、")}</div>`)}` +
      section("看到什麼,選什麼", `<div class="picks">${u.rows.map(([see, pick, why]) => `<div><span class="see">${esc(see)}</span><span class="pick"><b>${esc(pick)}</b><small>${esc(why)}</small></span></div>`).join("")}</div>`) + `</div>` +
      `<div class="question-card use-card">${section(`主要在考這個 · ${main.length} 題`, qTags(main))}${also.length ? section(`也有關 · ${also.length} 題`, qTags(also)) : ""}</div>` +
      `<div class="lesson-footer use-run"><button class="btn" id="run-use">刷主要的 ${main.length} 題</button></div>` + alike.map(alikeCard).join("");
    addEnglish();
    $("run-use").onclick = () => startRun(u.title, main);
  }
  function renderAlike() {
    $("content").innerHTML = `<div class="lesson-header"><h1>長得很像,但不同</h1><div class="lesson-goal">先看綠線那句,再看圖。圖中的數字都是示意。</div></div>` + AIAP_ALIKE.map(alikeCard).join("");
    addEnglish();
  }

  /* ---------- 考題 ---------- */
  function markClues(q) {
    let html = esc(q.stem);
    q.clues.forEach((c, i) => { html = html.replace(esc(c.quote), m => `<mark>${m}<sup>${i + 1}</sup></mark>`); });
    return html;
  }

  function section(label, body, cls = "") {
    return `<div class="sec ${cls}"><div class="exp-label">${label}</div>${body}</div>`;
  }

  function explanation(id, q, chosen) {
    const p = t => `<div class="exp-body">${esc(t)}</div>`;
    let h = section("一句話白話", p(q.plain), "plain");
    h += section("關鍵線索", `<ol class="clues">${q.clues.map(c => `<li><q>${esc(c.quote)}</q><span>${esc(c.why)}</span></li>`).join("")}</ol>`);
    h += section(`為什麼是 ${q.answer}`, p(q.right));
    if (q.table) {
      h += `<div class="tbl"><table><caption>${esc(q.table.caption)}</caption><thead><tr>${q.table.head.map(x => `<th>${esc(x)}</th>`).join("")}</tr></thead>` +
        `<tbody>${q.table.rows.map(r => `<tr>${r.map(x => `<td>${esc(x)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
    }
    h += section("其他選項錯在哪", `<dl class="wrongs">${Object.entries(q.wrong).map(([k, t]) =>
      `<dt>${k}</dt><dd>${esc(t)}${k === chosen ? ` <em>← 你選的</em>` : ""}</dd>`).join("")}</dl>`);
    (q.walkthrough || []).forEach(w => { h += walkthrough(w); });
    if (q.doubt) h += section("這題有點疑義", p(q.doubt), "doubt");
    h += section("記住這句", p(q.remember), "remember");
    const talk = AIAP_MEETING[id];
    h += section("會議上怎麼說", `<dl class="talk">${["意見", "建議", "疑問"].map((k, i) => `<div><dt>${k}</dt><dd>${esc(talk[i])}</dd></div>`).join("")}</dl>`);
    const terms = termList.filter(t => t.questions.includes(id));
    const text = qText.find(([k]) => k === id)[1], small = smallTerms.filter(t => t.re.test(text));
    if (terms.length || small.length) h += section("這題出現的名詞", terms.map(t => `${termRow(t)}<a href="#term/${t.group}">看同類名詞:${esc(TERMS[t.group].title)}</a></details>`).join("") +
      (small.length ? `<dl class="points small-terms">${small.map(t => `<div><dt>${esc(t.name)}</dt><dd>${esc(t.text)}</dd></div>`).join("")}</dl>` : ""));
    h += section("這題想做什麼", `<div class="qtags">${AIAP_USE_TAGS[id].map(useTag).join("")}</div>`);
    h += section("觀念", `<div class="qtags">${q.concepts.map(c => `<a class="qtag concept" href="#tag/${encodeURIComponent(c)}">#${esc(c)}</a>`).join("")}</div>`);
    const places = (q.maps || []).map(m => `<a class="qtag" href="#map/${m}">圖解:${esc(MAPS[m].title)}</a>`)
      .concat((q.codes || []).map(c => `<a class="qtag" href="#code/${c}">程式碼:${esc(CODES[c].title)}</a>`));
    Object.entries(CHARTS).forEach(([k, g]) => g.charts.filter(c => c.questions.includes(id)).forEach(c => places.push(`<a class="qtag" href="#chart/${k}">看圖:${esc(c.name)}</a>`)));
    Object.entries(EVOLVE).forEach(([k, l]) => { const s = l.stops.filter(x => x.q.includes(id)); if (s.length) places.push(`<a class="qtag" href="#evolve/${k}">演進:${esc(s.map(x => x.n).join("、"))}</a>`); });
    Object.entries(KEYS).forEach(([k, g]) => { const s = g.items.filter(x => x.q.includes(id)); if (s.length) places.push(`<a class="qtag" href="#key/${k}">關鍵字:${esc(s.map(x => x.n).join("、"))}</a>`); });
    if (places.length) h += section("在整體的哪裡", `<div class="qtags">${places.join("")}</div>`);
    if (q.related.length) h += section("相關考題", qTags(q.related));
    return h + `<div class="source">答案依公告試題;解析為自行整理,非官方解析。</div>`;
  }

  function renderQuestion(id) {
    const q = Q[id], paper = paperOf(id), chosen = shown(id), done = !!chosen;
    // 線上版只發布 notes 資料夾,沒有 doc,所以 PDF 連結只在本機開啟時顯示
    const pdf = location.protocol !== "file:" ? "" :
      ` · <a href="../doc/${encodeURIComponent(paper.pdf)}#page=${q.page}" target="_blank" rel="noopener">看原始 PDF</a>`;
    const inRun = !!run && run.ids.includes(id), list = inRun ? run.ids : idsOf(paper), at = list.indexOf(id);
    const go = (to, cls, text) => to
      ? `<a class="btn ${cls}" data-go href="#${to}">${text}</a>` : `<span class="btn ${cls} off">${text}</span>`;
    $("content").innerHTML =
      `<div class="lesson-header"><h1>${esc(q.title)}</h1><div class="lesson-goal">${paper.exam} · ${paper.subject} · 第 ${numOf(id)} 題${pdf}</div></div>` +
      (inRun ? `<div class="run-bar"><span>刷題:${esc(run.name)} · 第 ${at + 1}/${list.length} 題</span><a href="#practice">換一種</a></div>` : "") +
      (q.basics ? `<div class="prereq">先懂這些 ${q.basics.map(k => `<a class="qtag" href="#basic/${k}">${esc(BASICS[k].link)}</a>`).join("")}</div>` : "") +
      `<div class="question-card ${done ? "answered" : ""}">` +
      (q.context ? `<div class="context">${esc(q.context)}</div>` : "") +
      `<div class="question-title">${done ? markClues(q) : esc(q.stem)}</div>` +
      (q.code ? plainCode(q.code) : "") +
      (q.figure ? `<img class="figure" src="./img/${id}.png" alt="第 ${numOf(id)} 題附圖">` : "") +
      optionButtons(q.options, q.answer, chosen) +
      (done
        ? `${verdict(q.answer, chosen)}<div class="explanation show">${explanation(id, q, chosen)}</div>`
        : "") +
      `</div><div class="lesson-footer">${go(list[at - 1], "prev", "← 上一題")}${done ? `<button class="btn" id="redo">重做這題</button>` : `<button class="btn" id="peek">不會,直接看解析</button>`}${inRun && at === list.length - 1 ? go("practice", "next", "看這輪結果 →") : go(list[at + 1], "next", "下一題 →")}</div>`;

    addEnglish();
    const draw = () => { renderQuestion(id); renderSidebar(id); };
    const choose = v => { setAnswer(id, v); draw(); };
    // 上一題/下一題沿用同一個分頁,不會刷 50 題就開 50 個分頁
    document.querySelectorAll("[data-go]").forEach(a => { a.onclick = () => { reuseTab = id; }; });
    document.querySelectorAll(".option:not([disabled])").forEach(b => { b.onclick = () => choose(b.dataset.k); });
    if (done) $("redo").onclick = () => { redo(id); draw(); $("content").scrollTop = 0; };
    else $("peek").onclick = () => choose("?");
    status();
  }

  /* ---------- 情境圖解 ---------- */
  function node(n) {
    if (n.ask) {
      return `<div class="n ask">${esc(n.ask)}</div><ul>${n.branches.map(b =>
        `<li><span class="edge">${esc(b.label)}</span>${node(b.node)}</li>`).join("")}</ul>`;
    }
    return `<div class="n result ${n.tone}"><strong>${esc(n.result)}</strong><p>${esc(n.why)}</p><p><b>怎麼辦</b> ${esc(n.fix)}</p>` +
      (n.questions.length ? qTags(n.questions) : `<div class="none">樣本中還沒有對應考題</div>`) + `</div>`;
  }

  function renderMap(id) {
    const m = MAPS[id];
    $("content").innerHTML = `<div class="lesson-header"><h1>${esc(m.title)}</h1><div class="lesson-goal">${esc(m.goal)}</div></div>` +
      `<div class="question-card flow">${node(m.root)}</div>`;
    addEnglish();
  }

  /* ---------- 程式碼拆解 ---------- */
  function renderCode(id) {
    const c = CODES[id];
    $("content").innerHTML = `<div class="lesson-header"><h1>${esc(c.title)}</h1><div class="lesson-goal">${esc(c.goal)}</div></div>` +
      c.blocks.map(b => `<div class="question-card">${walkthrough(b)}</div>`).join("") +
      `<div class="question-card"><details class="think"><summary>想一想:${esc(c.think.q)}</summary><p>${esc(c.think.a)}</p></details></div>` +
      `<div class="question-card">${section("考過的題目", qTags(c.questions))}</div>`;
    addEnglish();
  }

  /* ---------- 程式關鍵字 ---------- */
  const wrapTable = t => `<div class="tbl wrap"><table><thead><tr>${t.head.map(x => `<th>${esc(x)}</th>`).join("")}</tr></thead><tbody>${t.rows.map(r => `<tr>${r.map(x => `<td>${esc(x)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  const keyChips = see => `<div class="keys">${see.map(x => `<code>${esc(x)}</code>`).join("")}</div>`;
  const keyQs = Object.values(KEYS).flatMap(g => g.items.flatMap(i => i.q));
  function renderKeys() {
    const S = AIAP_KEYS_START;
    $("content").innerHTML = `<div class="lesson-header"><h1>程式關鍵字</h1><div class="lesson-goal">不用會寫程式。看到關鍵字,認得出它在做什麼就夠了。整理自題庫中和程式有關的 ${new Set(keyQs).size} 題,包含圖片裡的程式。</div></div>` +
      `<div class="question-card">${section("看到程式,照這四步讀", `<ol class="steps">${S.steps.map(([h, t]) => `<li><b>${esc(h)}</b>${esc(t)}</li>`).join("")}</ol>`)}</div>` +
      `<div class="question-card">${section("看開頭,認套件", wrapTable(S.libs))}</div>` +
      `<div class="question-card">${section("同一件事,兩家寫法", wrapTable(S.same))}</div>` +
      `<div class="question-card">${section("看到這個字 → 它在做什麼", Object.entries(KEYS).map(([k, g]) => `<h3 class="key-group"><a href="#key/${k}">${esc(g.title)}</a></h3>` + g.items.map(i => `<div class="key-row">${keyChips(i.see)}<span>${esc(i.n)}</span></div>`).join("")).join(""))}</div>` +
      `<div class="question-card">${section("練習:這段在做什麼?", S.quiz.map(([c, a]) => plainCode(c) + `<details class="think"><summary>看答案</summary><p>${esc(a)}</p></details>`).join(""))}</div>`;
    addEnglish();
  }
  function renderKey(id) {
    const g = KEYS[id];
    $("content").innerHTML = `<div class="lesson-header"><h1>${esc(g.title)}</h1><div class="lesson-goal">${esc(g.goal)}標「考過」的是題庫出現過的寫法,其他是同一件事的常見寫法。</div></div>` +
      g.items.map(i => `<div class="question-card chart-card"><h2>${esc(i.n)}</h2><p><b>看到這些字</b></p>${keyChips(i.see)}<p class="term-key">${esc(i.say)}</p>` +
        i.ways.map(([lib, code, seen]) => `<div class="way"><div class="wt-label">${esc(lib)}${seen ? `<span class="seen">考過</span>` : ""}</div>${plainCode(code)}</div>`).join("") +
        `<p><b>小例子</b></p>${steps4(i.flow)}<p><b>常考陷阱</b>${esc(i.trap)}</p>` +
        `<details class="think"><summary>相關考題 ${i.q.length} 題,做過 ${i.q.filter(q => answers[q]).length} 題</summary>${qTags(i.q)}</details></div>`).join("");
    addEnglish();
  }

  function renderTag(tag) {
    const ids = Object.keys(Q).filter(id => Q[id].concepts.includes(tag));
    $("content").innerHTML = `<div class="lesson-header"><h1>#${esc(tag)}</h1><div class="lesson-goal">考過這個觀念的題目,共 ${ids.length} 題</div></div>` +
      `<div class="question-card">${qTags(ids)}</div>` +
      (ids.length ? `<div class="lesson-footer"><button class="btn" id="run-tag">刷這 ${ids.length} 題</button></div>` : "");
    if (ids.length) $("run-tag").onclick = () => startRun("#" + tag, ids);
  }

  /* ---------- 刷題 ---------- */
  /* 清除作答紀錄:按兩次才會真的清 */
  let cleared = false;
  const clearCard = () => { const n = Object.keys(answers).length, msg = cleared ? "已清除。" : ""; cleared = false; return `<div class="question-card" id="clear-card">${section("清除作答紀錄", `<div class="exp-body" role="status">${n ? `目前有 ${n} 筆作答(含基礎觀念小測驗)。想從頭再練一次時使用。` : msg + "目前沒有作答紀錄。"}</div>`)}` +
    (n ? `<div class="run-actions"><button class="btn" id="clear-ask">清除所有作答紀錄</button></div><div id="clear-sure" hidden><div class="exp-body warn-text">確定要清除嗎?${n} 筆答案、錯題次數和進行中的刷題都會刪除,不能復原。${AIAP_SYNC.state.uid ? "雲端和其他登入的裝置也會一起清除。" : "如果之後登入同步,雲端和其他裝置的舊紀錄也會一起清除。"}</div><div class="run-actions"><button class="btn danger" id="clear-yes">確定清除</button><button class="btn" id="clear-no">取消</button></div></div>` : "") + `</div>`; };
  function bindClear() {
    if (!$("clear-ask")) return;
    const ask = on => { $("clear-sure").hidden = !on; $("clear-ask").hidden = on; (on ? $("clear-no") : $("clear-ask")).focus(); };
    $("clear-ask").onclick = () => ask(true);
    $("clear-no").onclick = () => ask(false);
    $("clear-yes").onclick = () => { clearAll(); cleared = true; route(); $("clear-card").scrollIntoView({ block: "center" }); };
  }
  function renderPractice() {
    const all = AIAP_PAPERS.flatMap(idsOf);
    const shuffled = () => {
      const a = [...all];
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    };
    const wrongs = wrongCounts();
    const modes = [
      ["隨機", "全部題目打散順序", all.length, shuffled],
      ["錯過或直接看答案的", "上次答錯,或是按了直接看解析", all.filter(i => answers[i] && answers[i] !== Q[i].answer)],
      ["一錯再錯的", "錯過或直接看答案兩次以上", all.filter(i => wrongs[i] > 1).sort((a, b) => wrongs[b] - wrongs[a])],
      ["還沒做的", "依考卷順序", all.filter(i => !answers[i])],
    ].map(([name, text, x, make]) => ({ name, text, n: make ? x : x.length, make: make || (() => x) }));

    const count = {};
    all.forEach(i => Q[i].concepts.forEach(c => { (count[c] = count[c] || []).push(i); }));
    const names = Object.keys(count).sort((a, b) => count[b].length - count[a].length);
    const chips = list => `<div class="qtags">${list.map(c => `<button class="qtag concept" data-concept="${esc(c)}">#${esc(c)} ${count[c].length}</button>`).join("")}</div>`;
    const many = names.filter(c => count[c].length > 1), once = names.filter(c => count[c].length === 1);

    let last = "";
    if (run) {
      const did = run.ids.filter(i => !fresh.has(i)), ok = did.filter(i => answers[i] === Q[i].answer).length;
      const next = run.ids.find(i => fresh.has(i));
      last = `<div class="question-card">${section(next ? "進行中" : "這輪做完了", `<div class="exp-body">${esc(run.name)}:做了 ${did.length}/${run.ids.length} 題,答對 ${ok} 題</div>`)}` +
        `<div class="run-actions">${next ? `<a class="btn" href="#${next}">繼續</a>` : ""}<button class="btn" id="run-end">結束這輪</button></div></div>`;
    }
    $("content").innerHTML = `<div class="lesson-header"><h1>刷題</h1><div class="lesson-goal">選一種開始,題目會當作沒做過;舊紀錄在你重新作答後才更新。</div></div>` + last +
      `<div class="starts">${modes.map((m, i) => `<button class="start" data-mode="${i}" ${m.n ? "" : "disabled"}><b>${m.name} · ${m.n} 題</b><span>${m.text}</span></button>`).join("")}</div>` +
      `<div class="question-card by-concept">${section("依觀念", many.length ? chips(many) : "")}` +
      (once.length ? `<details class="think"><summary>只考過一次的觀念(${once.length})</summary>${chips(once)}</details>` : "") + `</div>` + clearCard();
    bindClear();
    document.querySelectorAll("[data-mode]").forEach(b => { b.onclick = () => { const m = modes[b.dataset.mode]; startRun(m.name, m.make()); }; });
    document.querySelectorAll("[data-concept]").forEach(b => { b.onclick = () => startRun("#" + b.dataset.concept, count[b.dataset.concept]); });
    if (run) $("run-end").onclick = () => { endRun(); renderPractice(); };
  }

  function renderWelcome() {
    const card = (href, name, text) => `<a class="start" href="${href}"><b>${name}</b><span>${text}</span></a>`;
    $("content").innerHTML = `<div class="welcome"><h1>AI 應用規劃師中級</h1><p>左邊的資料夾就是不同讀法,點檔案切換。</p><div class="starts">` +
      card("#practice", "刷題", "隨機、只做錯過的、還沒做的,或挑一個觀念") +
      card("#uses", "依功用找/", "先想要做什麼,再看條件選工具;也有長得很像的對照圖") +
      card("#evolves", "演進路線/", "從決策樹到 XGBoost、從 CNN 到 ViT:每個方法解決了前一個的什麼問題") +
      card("#basic/" + Object.keys(BASICS)[0], "基礎觀念/", "一篇一個觀念,看不懂考題時先從這裡開始") +
      card("#terms", "名詞小抄/", "KNN、GNN、fit_transform……是什麼、何時用、別跟誰搞混") +
      card("#abbr", "簡稱對照表", "KL、JS、PSI……簡稱、英文全名、中文名稱一次對照") +
      card("#chart/start", "看圖判讀/", "各種圖表的正常、異常長相,代表什麼、怎麼調") +
      card("#2-3-43", "考題檢討/", "先作答,再看線索與每個選項的解析") +
      card("#map/model-diagnosis", "情境圖解/", "從遇到的問題一路走到做法和考題") +
      card("#keys", "程式關鍵字/", "看到 mean、std 就知道是標準化;NumPy、Keras、PyTorch 寫法對照") +
      card("#code/train-loop", "程式碼拆解/", "逐行看用途、形狀,以及拿掉會怎樣") + `</div></div>`;
  }

  /* ---------- 側欄:假資料夾 ---------- */
  const closed = new Set(AIAP_PAPERS.map(p => p.key)); // 考卷預設收起,開到哪一題才展開哪一份
  function folder(key, name, depth, count, inner, tip = name) {
    const shut = closed.has(key);
    return `<button class="tree-category" data-folder="${esc(key)}" title="${esc(tip)}" aria-expanded="${!shut}" style="padding-left:${12 + depth * 14}px"><span class="arrow">${shut ? "▸" : "▾"}</span><span>${esc(name)}</span><span class="cat-count">${count}</span></button>` +
      (shut ? "" : inner);
  }
  function file(hash, ext, title, depth, active, mark = "", tip = title) {
    return `<a class="tree-item ${hash === active ? "active" : ""}" href="#${hash}" title="${esc(tip)}" style="padding-left:${26 + depth * 14}px"><span class="file-icon ${ext}">●</span><span class="file-title">${esc(title)}</span>${mark}</a>`;
  }

  /* ---------- 作答同步 ---------- */
  const SYNC_TEXT = { off: "準備中…", loading: "正在載入登入功能…", out: "尚未登入", syncing: "同步中…", ok: "已同步", denied: "這個帳號沒有同步權限", error: "同步沒有成功" };
  function renderSync() {
    const s = AIAP_SYNC.state;
    if (s.status === "off") { AIAP_SYNC.load(); if (s.status !== "off") return; } // 狀態一變就會重畫
    const embedded = /\bLine\/|FBAN|FBAV|Instagram/i.test(navigator.userAgent);
    $("content").innerHTML = `<div class="lesson-header"><h1>作答同步</h1><div class="lesson-goal">登入後,手機和電腦共用同一份作答紀錄。目前僅限站長使用;不登入也能照常刷題。</div></div>` +
      `<div class="question-card">${section("狀態", `<div class="exp-body" role="status">${esc(SYNC_TEXT[s.status])}${s.status === "ok" ? `(${new Date(s.time).toLocaleTimeString("zh-TW")})` : ""}${s.message ? `<br>${esc(s.message)}` : ""}</div>`)}` +
      (embedded && !s.uid ? `<div class="exp-body">你正在 App 內建的瀏覽器裡,Google 可能會擋登入,請改用 Chrome 或 Safari 開啟。</div>` : "") +
      (s.status === "denied" ? `<div class="exp-body">作答紀錄仍留在這台裝置。站長第一次設定時,把下面的 UID 填進 Firestore 規則:<br><code>${esc(s.uid)}</code></div>` : "") +
      `<div class="run-actions">${s.uid ? `<button class="btn" id="sync-now">立即同步</button><button class="btn" id="sync-out">登出</button>`
        : s.status === "out" ? `<button class="btn" id="sync-in">用 Google 登入</button>`
        : s.status === "error" ? `<button class="btn" id="sync-retry">再試一次</button>` : ""}</div></div>` +
      `<div class="question-card">${section("會存什麼", `<div class="exp-body">雲端資料庫只存使用者代碼、題目編號、選的答案和作答時間。登入用的 Email 由 Firebase 登入系統保管,不會寫進資料庫。登出後,這台裝置上的紀錄會保留。</div>`)}</div>`;
    const on = (id, f) => { if ($(id)) $(id).onclick = f; };
    on("sync-in", AIAP_SYNC.login); on("sync-out", AIAP_SYNC.logout); on("sync-now", AIAP_SYNC.sync); on("sync-retry", AIAP_SYNC.load);
  }
  function syncChanged() {
    const s = AIAP_SYNC.state;
    $("status-lesson").textContent = s.uid ? SYNC_TEXT[s.status] : "";
    if (location.hash === "#sync") renderSync();
  }
  /* 別台裝置的紀錄進來時更新畫面。正在看題目就只更新側欄,免得把答案攤開 */
  function refresh() {
    const hash = location.hash.slice(1);
    if (Object.hasOwn(Q, hash) || hash.startsWith("basic/")) return renderSidebar(hash);
    const top = $("content").scrollTop;
    route(); $("content").scrollTop = top;
  }

  function renderSidebar(active) {
    const exams = AIAP_PAPERS.map(p => {
      const ids = idsOf(p);
      return folder(p.key, p.folder, 1, `${ids.filter(i => answers[i]).length}/${ids.length}`, ids.map(id => {
        return file(id, "md", `Q${numOf(id)} ${Q[id].title}`, 1, active, tick(answers[id], Q[id].answer), fullName(id));
      }).join(""), paperName(p));
    }).join("");
    $("lesson-tree").innerHTML =
      file("practice", "run", "刷題", 0, active) +
      file("sync", "run", "作答同步", 0, active) +
      folder("use", "依功用找", 0, Object.keys(USES).length, file("uses", "md", "總覽", 0, active) + file("alike", "flow", "長得很像,但不同", 0, active) + Object.keys(USES).map(k => file("use/" + k, "md", USES[k].title, 0, active)).join("")) +
      folder("evolve", "演進路線", 0, Object.keys(EVOLVE).length, file("evolves", "flow", "全貌", 0, active) + Object.keys(EVOLVE).map(k => file("evolve/" + k, "flow", EVOLVE[k].title, 0, active)).join("")) +
      folder("basic", "基礎觀念", 0, Object.keys(BASICS).length, Object.keys(BASICS).map((k, i) => file("basic/" + k, "md", `${i + 1} ${BASICS[k].title}`, 0, active, tick(answers["basic/" + k], BASICS[k].check.answer))).join("")) +
      folder("term", "名詞小抄", 0, termList.length, file("terms", "md", "速查表(可搜尋)", 0, active) + file("abbr", "md", "簡稱對照表", 0, active) + Object.keys(TERMS).map(k => file("term/" + k, "md", TERMS[k].title, 0, active)).join("")) +
      folder("chart", "看圖判讀", 0, Object.values(CHARTS).reduce((n, g) => n + g.charts.length, 0), Object.keys(CHARTS).map(k => file("chart/" + k, "flow", CHARTS[k].title, 0, active)).join("")) +
      folder("exam", "考題檢討", 0, Object.keys(Q).length, exams) +
      folder("map", "情境圖解", 0, Object.keys(MAPS).length, Object.keys(MAPS).map(k => file("map/" + k, "flow", MAPS[k].title, 0, active)).join("")) +
      folder("key", "程式關鍵字", 0, Object.values(KEYS).reduce((n, g) => n + g.items.length, 0), file("keys", "py", "總覽與對照", 0, active) + Object.keys(KEYS).map(k => file("key/" + k, "py", KEYS[k].title, 0, active)).join("")) +
      folder("code", "程式碼拆解", 0, Object.keys(CODES).length, Object.keys(CODES).map(k => file("code/" + k, "py", CODES[k].title, 0, active)).join(""));
    document.querySelectorAll("[data-folder]").forEach(b => {
      b.onclick = () => { const k = b.dataset.folder; closed.has(k) ? closed.delete(k) : closed.add(k); renderSidebar(active); };
    });
    status();
  }

  function status() {
    const ids = Object.keys(Q), did = ids.filter(i => answers[i]);
    $("status-progress").textContent = `已看 ${did.length}/${ids.length} 題 · 答對 ${did.filter(i => answers[i] === Q[i].answer).length}`;
  }

  /* ---------- 分頁:保留開過的檔案,方便在圖和考題之間來回 ---------- */
  let tabs = [], reuseTab = null;
  function renderTabs(active) {
    closeTabMenu();
    $("tab-more").hidden = !tabs.length;
    $("tabbar").innerHTML = tabs.map(t => `<div class="tab ${t.hash === active ? "on" : ""}"><a href="#${t.hash}"><span class="file-icon ${t.ext}">●</span> ${esc(t.name)}</a><button class="tab-close" data-close="${t.hash}" aria-label="關閉 ${esc(t.name)}">×</button></div>`).join("");
    document.querySelectorAll("[data-close]").forEach(b => {
      b.onclick = () => {
        const i = tabs.findIndex(t => t.hash === b.dataset.close);
        tabs.splice(i, 1);
        if (b.dataset.close !== active) return renderTabs(active);
        const next = tabs[Math.min(i, tabs.length - 1)];
        location.hash = next ? next.hash : "";
      };
    });
    const on = document.querySelector(".tab.on");
    if (on) on.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  // 只留 keep 這一個分頁;keep 是空字串就全部關掉,和關掉最後一個分頁一樣回到首頁
  function keepOnlyTab(keep) {
    tabs = tabs.filter(t => t.hash === keep);
    if (keep === location.hash.slice(1)) renderTabs(keep);
    else location.hash = keep;
  }
  let menuTab = "", menuFrom = null;   // 選單是針對哪個分頁、從哪裡打開的
  function closeTabMenu() {
    $("tab-menu").hidden = true;
    $("tab-more").setAttribute("aria-expanded", "false");
  }
  function openTabMenu(hash, x, y, from) {
    const menu = $("tab-menu");
    menuTab = hash; menuFrom = from;
    $("tab-close-others").disabled = tabs.length < 2 || !tabs.some(t => t.hash === hash);
    menu.hidden = false;
    if (from === $("tab-more")) x -= menu.offsetWidth;   // 從「⋯」打開時靠右對齊按鈕
    menu.style.left = Math.max(4, Math.min(x, innerWidth - menu.offsetWidth - 4)) + "px";
    menu.style.top = Math.max(4, Math.min(y, innerHeight - menu.offsetHeight - 4)) + "px";
    $("tab-more").setAttribute("aria-expanded", String(from === $("tab-more")));
    menu.querySelector("button:not(:disabled)").focus();
  }
  function startTabMenu() {
    const menu = $("tab-menu"), more = $("tab-more");
    more.onclick = () => {
      if (!menu.hidden) return closeTabMenu();
      const r = more.getBoundingClientRect();
      openTabMenu(location.hash.slice(1), r.right, r.bottom, more);
    };
    $("tabbar").oncontextmenu = e => {
      const tab = e.target.closest(".tab");
      if (!tab) return;
      e.preventDefault();
      openTabMenu(tab.querySelector("[data-close]").dataset.close, e.clientX, e.clientY, tab.querySelector("a"));
    };
    $("tab-close-others").onclick = () => { keepOnlyTab(menuTab); more.focus(); };
    $("tab-close-all").onclick = () => keepOnlyTab("");
    menu.onkeydown = e => {
      if (e.key === "Escape") { closeTabMenu(); menuFrom.focus(); }
      else if (e.key === "Tab") closeTabMenu();
      else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const items = [...menu.querySelectorAll("button:not(:disabled)")];
        items[(items.indexOf(document.activeElement) + 1) % items.length].focus();   // 只有兩項,上下都是換到另一項
      }
    };
    document.addEventListener("pointerdown", e => { if (!menu.contains(e.target) && !more.contains(e.target)) closeTabMenu(); });
    window.addEventListener("resize", closeTabMenu);
  }

  function route() {
    document.body.classList.remove("sidebar-open");
    const hash = location.hash.slice(1);
    const [kind, rest] = hash.split("/");
    let view = null;
    if (hash === "practice") view = { ext: "run", name: "刷題", path: ["刷題"], draw: renderPractice };
    else if (hash === "sync") view = { ext: "run", name: "作答同步", path: ["作答同步"], draw: renderSync };
    else if (Object.hasOwn(Q, hash)) view = { ext: "md", name: `${hash}.md`, path: ["考題檢討", paperOf(hash).folder, `Q${numOf(hash)} ${Q[hash].title}`], draw: () => renderQuestion(hash) };
    else if (kind === "basic" && Object.hasOwn(BASICS, rest)) view = { ext: "md", name: `${rest}.md`, path: ["基礎觀念", BASICS[rest].title], draw: () => renderBasic(rest) };
    else if (hash === "uses") view = { ext: "md", name: "依功用找.md", path: ["依功用找", "總覽"], draw: renderUses };
    else if (hash === "evolves") view = { ext: "flow", name: "演進路線.md", path: ["演進路線", "全貌"], draw: renderEvolves };
    else if (kind === "evolve" && Object.hasOwn(EVOLVE, rest)) view = { ext: "flow", name: `${rest}.evolve`, path: ["演進路線", EVOLVE[rest].title], draw: () => renderEvolve(rest) };
    else if (hash === "alike") view = { ext: "flow", name: "長得很像.md", path: ["依功用找", "長得很像,但不同"], draw: renderAlike };
    else if (kind === "use" && Object.hasOwn(USES, rest)) view = { ext: "md", name: `${USES[rest].short}.md`, path: ["依功用找", USES[rest].title], draw: () => renderUse(rest) };
    else if (hash === "abbr") view = { ext: "md", name: "簡稱對照表.md", path: ["名詞小抄", "簡稱對照表"], draw: renderAbbr };
    else if (hash === "terms") view = { ext: "md", name: "速查表.md", path: ["名詞小抄", "速查表"], draw: renderTermIndex };
    else if (kind === "term" && Object.hasOwn(TERMS, rest)) view = { ext: "md", name: `${rest}.md`, path: ["名詞小抄", TERMS[rest].title], draw: () => renderTerms(rest) };
    else if (kind === "chart" && Object.hasOwn(CHARTS, rest)) view = { ext: "flow", name: `${rest}.chart`, path: ["看圖判讀", CHARTS[rest].title], draw: () => renderChart(rest) };
    else if (kind === "map" && Object.hasOwn(MAPS, rest)) view = { ext: "flow", name: `${rest}.flow`, path: ["情境圖解", MAPS[rest].title], draw: () => renderMap(rest) };
    else if (hash === "keys") view = { ext: "py", name: "程式關鍵字.py", path: ["程式關鍵字", "總覽與對照"], draw: renderKeys };
    else if (kind === "key" && Object.hasOwn(KEYS, rest)) view = { ext: "py", name: `${KEYS[rest].title}.py`, path: ["程式關鍵字", KEYS[rest].title], draw: () => renderKey(rest) };
    else if (kind === "code" && Object.hasOwn(CODES, rest)) view = { ext: "py", name: `${rest}.py`, path: ["程式碼拆解", CODES[rest].title], draw: () => renderCode(rest) };
    else if (kind === "tag" && rest) { const t = decodeURIComponent(rest); view = { ext: "md", name: `#${t}`, path: ["觀念", t], draw: () => renderTag(t) }; }

    if (view) {
      const old = tabs.findIndex(t => t.hash === reuseTab);
      if (!tabs.some(t => t.hash === hash)) tabs.splice(old < 0 ? tabs.length : old, old < 0 ? 0 : 1, { hash, name: view.name, ext: view.ext });
      if (Object.hasOwn(Q, hash)) { closed.delete("exam"); closed.delete(paperOf(hash).key); }
      view.draw();
    } else if (hash) $("content").innerHTML = `<div class="notice">找不到「${esc(hash)}」,可能這題還沒整理。</div>`;
    else renderWelcome();

    $("breadcrumb").textContent = view ? view.path.join("  ›  ") : "";
    renderTabs(hash);
    renderSidebar(hash);
    reuseTab = null;
    $("content").scrollTop = 0;
    // 側欄捲到目前的檔案;不用 scrollIntoView,手機抽屜在畫面外時會把整頁帶歪
    const bar = $("sidebar"), item = bar.querySelector(".tree-item.active");
    if (item) {
      const r = item.getBoundingClientRect(), b = bar.getBoundingClientRect();
      if (r.top < b.top || r.bottom > b.bottom) bar.scrollTop += r.top - b.top - b.height / 3;
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    $("menu-toggle").onclick = () => document.body.classList.toggle("sidebar-open");
    $("backdrop").onclick = () => document.body.classList.remove("sidebar-open");
    startTabMenu();
    window.addEventListener("hashchange", route);
    AIAP_SYNC.start({ merge: mergeLog, clearedAt, onState: syncChanged });
    route();
  });
})();
