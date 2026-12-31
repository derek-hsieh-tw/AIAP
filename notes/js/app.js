/* 路由、側欄資料夾、分頁與三種內容的渲染。
 * 網址:#basic/<id>(基礎觀念) #2-3-43(考題) #map/<id>(圖解) #code/<id>(程式碼) #terms(名詞速查表) #term/<分類>(名詞小抄) #tag/<觀念>(同觀念考題) #practice(刷題)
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
  const BASICS = AIAP_BASICS, Q = AIAP_QUESTIONS, MAPS = AIAP_MAPS, CODES = AIAP_CODES, TERMS = AIAP_TERMS;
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
  const setAnswer = (id, v) => { answers[id] = v; fresh.delete(id); store(answers); saveRun(); };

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
  const EN_SKIP = "q, svg, table, button, a, h1, .question-title, .context, .qtags, .exp-label, .wt-label, .source, .run-bar, .prereq";
  /* 每個詞在同一頁(名詞小抄是同一張卡)只補第一次;考題原文、程式碼、已經有英文的地方不補 */
  function addEnglish() {
    const walker = document.createTreeWalker($("content"), NodeFilter.SHOW_TEXT), nodes = [], seen = new Map();
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      const box = node.parentElement, text = node.data;
      if (box.closest(EN_SKIP) || (box.closest("pre") && !box.closest(".note-content"))) return;
      const scope = box.closest(".term") || $("content");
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
  const termBody = t => `<p class="term-what"><b>遇到的問題</b>${esc(t.problem)}</p><p class="term-what"><b>它怎麼做</b>${esc(t.what)}</p><div class="diagram">${t.art}<div class="dg-row">${t.flow.map((s, i) => `<span>${i + 1}. ${esc(s)}</span>`).join("<i>→</i>")}</div></div><p class="term-key">記住:${esc(t.remember)}</p>` +
    `<details class="think"><summary>什麼時候用、別搞混${t.code ? "、程式碼" : ""}</summary><dl class="points"><dt>什麼時候用</dt><dd>${esc(t.use)}</dd><dt>別搞混</dt><dd>${esc(t.mix)}</dd></dl>` +
    (t.code ? `<div class="wt-label">最短用法</div>${plainCode(t.code)}` : "") + `</details>`;
  const termRow = t => `<details class="think term" data-term="${esc((t.name + t.problem + t.remember + t.what + t.use).toLowerCase())}"><summary>${esc(t.name)}<small>${esc(t.remember)}</small></summary>${termBody(t)}`;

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
  function renderTerms(group) {
    const g = TERMS[group], list = termList.filter(t => t.group === group);
    $("content").innerHTML = `<div class="lesson-header"><h1>${esc(g.title)}</h1><div class="lesson-goal">${esc(g.goal)}</div></div>` +
      list.map(t => `<div class="question-card term"><h2>${esc(t.name)}</h2>${termBody(t)}` +
        `<details class="think"><summary>出現在 ${t.questions.length} 題,做過 ${t.questions.filter(i => answers[i]).length} 題</summary>${qTags(t.questions)}</details></div>`).join("");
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
    const terms = termList.filter(t => t.questions.includes(id));
    const text = qText.find(([k]) => k === id)[1], small = smallTerms.filter(t => t.re.test(text));
    if (terms.length || small.length) h += section("這題出現的名詞", terms.map(t => `${termRow(t)}<a href="#term/${t.group}">看同類名詞:${esc(TERMS[t.group].title)}</a></details>`).join("") +
      (small.length ? `<dl class="points small-terms">${small.map(t => `<div><dt>${esc(t.name)}</dt><dd>${esc(t.text)}</dd></div>`).join("")}</dl>` : ""));
    h += section("觀念", `<div class="qtags">${q.concepts.map(c => `<a class="qtag concept" href="#tag/${encodeURIComponent(c)}">#${esc(c)}</a>`).join("")}</div>`);
    const places = (q.maps || []).map(m => `<a class="qtag" href="#map/${m}">圖解:${esc(MAPS[m].title)}</a>`)
      .concat((q.codes || []).map(c => `<a class="qtag" href="#code/${c}">程式碼:${esc(CODES[c].title)}</a>`));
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

  function renderTag(tag) {
    const ids = Object.keys(Q).filter(id => Q[id].concepts.includes(tag));
    $("content").innerHTML = `<div class="lesson-header"><h1>#${esc(tag)}</h1><div class="lesson-goal">考過這個觀念的題目,共 ${ids.length} 題</div></div>` +
      `<div class="question-card">${qTags(ids)}</div>` +
      (ids.length ? `<div class="lesson-footer"><button class="btn" id="run-tag">刷這 ${ids.length} 題</button></div>` : "");
    if (ids.length) $("run-tag").onclick = () => startRun("#" + tag, ids);
  }

  /* ---------- 刷題 ---------- */
  function renderPractice() {
    const all = AIAP_PAPERS.flatMap(idsOf);
    const shuffled = () => {
      const a = [...all];
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    };
    const modes = [
      ["隨機", "全部題目打散順序", all.length, shuffled],
      ["錯過或直接看答案的", "上次答錯,或是按了直接看解析", all.filter(i => answers[i] && answers[i] !== Q[i].answer)],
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
      (once.length ? `<details class="think"><summary>只考過一次的觀念(${once.length})</summary>${chips(once)}</details>` : "") + `</div>`;
    document.querySelectorAll("[data-mode]").forEach(b => { b.onclick = () => { const m = modes[b.dataset.mode]; startRun(m.name, m.make()); }; });
    document.querySelectorAll("[data-concept]").forEach(b => { b.onclick = () => startRun("#" + b.dataset.concept, count[b.dataset.concept]); });
    if (run) $("run-end").onclick = () => { endRun(); renderPractice(); };
  }

  function renderWelcome() {
    const card = (href, name, text) => `<a class="start" href="${href}"><b>${name}</b><span>${text}</span></a>`;
    $("content").innerHTML = `<div class="welcome"><h1>AI 應用規劃師中級</h1><p>左邊的資料夾就是五種讀法,點檔案切換。</p><div class="starts">` +
      card("#practice", "刷題", "隨機、只做錯過的、還沒做的,或挑一個觀念") +
      card("#basic/" + Object.keys(BASICS)[0], "基礎觀念/", "一篇一個觀念,看不懂考題時先從這裡開始") +
      card("#terms", "名詞小抄/", "KNN、GNN、fit_transform……是什麼、何時用、別跟誰搞混") +
      card("#2-3-43", "考題檢討/", "先作答,再看線索與每個選項的解析") +
      card("#map/model-diagnosis", "情境圖解/", "從遇到的問題一路走到做法和考題") +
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

  function renderSidebar(active) {
    const exams = AIAP_PAPERS.map(p => {
      const ids = idsOf(p);
      return folder(p.key, p.folder, 1, `${ids.filter(i => answers[i]).length}/${ids.length}`, ids.map(id => {
        return file(id, "md", `Q${numOf(id)} ${Q[id].title}`, 1, active, tick(answers[id], Q[id].answer), fullName(id));
      }).join(""), paperName(p));
    }).join("");
    $("lesson-tree").innerHTML =
      file("practice", "run", "刷題", 0, active) +
      folder("basic", "基礎觀念", 0, Object.keys(BASICS).length, Object.keys(BASICS).map((k, i) => file("basic/" + k, "md", `${i + 1} ${BASICS[k].title}`, 0, active, tick(answers["basic/" + k], BASICS[k].check.answer))).join("")) +
      folder("term", "名詞小抄", 0, termList.length, file("terms", "md", "速查表(可搜尋)", 0, active) + Object.keys(TERMS).map(k => file("term/" + k, "md", TERMS[k].title, 0, active)).join("")) +
      folder("exam", "考題檢討", 0, Object.keys(Q).length, exams) +
      folder("map", "情境圖解", 0, Object.keys(MAPS).length, Object.keys(MAPS).map(k => file("map/" + k, "flow", MAPS[k].title, 0, active)).join("")) +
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

  function route() {
    document.body.classList.remove("sidebar-open");
    const hash = location.hash.slice(1);
    const [kind, rest] = hash.split("/");
    let view = null;
    if (hash === "practice") view = { ext: "run", name: "刷題", path: ["刷題"], draw: renderPractice };
    else if (Object.hasOwn(Q, hash)) view = { ext: "md", name: `${hash}.md`, path: ["考題檢討", paperOf(hash).folder, `Q${numOf(hash)} ${Q[hash].title}`], draw: () => renderQuestion(hash) };
    else if (kind === "basic" && Object.hasOwn(BASICS, rest)) view = { ext: "md", name: `${rest}.md`, path: ["基礎觀念", BASICS[rest].title], draw: () => renderBasic(rest) };
    else if (hash === "terms") view = { ext: "md", name: "速查表.md", path: ["名詞小抄", "速查表"], draw: renderTermIndex };
    else if (kind === "term" && Object.hasOwn(TERMS, rest)) view = { ext: "md", name: `${rest}.md`, path: ["名詞小抄", TERMS[rest].title], draw: () => renderTerms(rest) };
    else if (kind === "map" && Object.hasOwn(MAPS, rest)) view = { ext: "flow", name: `${rest}.flow`, path: ["情境圖解", MAPS[rest].title], draw: () => renderMap(rest) };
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
    window.addEventListener("hashchange", route);
    route();
  });
})();
