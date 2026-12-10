"use strict";

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtInt = (n) => Number(n || 0).toLocaleString("en-US");
const fmtUsd = (n) => "$" + Number(n || 0).toFixed(n >= 100 ? 0 : n >= 1 ? 2 : 4);
let SETTINGS = null;

function toast(msg, ms = 2600) {
  const t = $("#toast");
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), ms);
}

/* ───────────── 後端（GAS）與密碼 ───────────── */
const LS_TOKEN = "doccheck_token";
const LS_URL = "doccheck_gas_url";
const gasUrl = () => (window.APP_CONFIG && window.APP_CONFIG.GAS_URL) || localStorage.getItem(LS_URL) || "";

/** 呼叫 GAS 後端（Code.gs doPost）的動作。Content-Type 用 text/plain 避免 CORS 預檢 */
async function gs(action, args) {
  const url = gasUrl();
  if (!url) { showLogin(); throw new Error("尚未設定後端網址"); }
  let res;
  try {
    res = await fetch(url, {
      method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action, token: localStorage.getItem(LS_TOKEN) || "", args: args ?? null }),
    });
  } catch {
    throw new Error("無法連線到後端，請確認網路，以及 GAS 部署的存取權是「所有人」");
  }
  if (!res.ok) throw new Error(`後端回應 HTTP ${res.status}`);
  let data;
  try { data = await res.json(); } catch { throw new Error("後端回應格式錯誤，請確認 GAS 網址正確、部署存取權為「所有人」"); }
  if (!data.ok) {
    if (data.auth) { localStorage.removeItem(LS_TOKEN); showLogin(data.error); }
    throw new Error(data.error || "後端發生錯誤");
  }
  return data.data;
}

function showLogin(msg) {
  $("#loginUrlRow").hidden = !!(window.APP_CONFIG && window.APP_CONFIG.GAS_URL);
  $("#loginUrl").value = localStorage.getItem(LS_URL) || "";
  $("#loginMsg").textContent = msg && msg !== "請輸入密碼（密碼可能已變更）" ? msg : "";
  $("#login").hidden = false;
  setTimeout(() => ($("#loginUrlRow").hidden || $("#loginUrl").value ? $("#loginPassword") : $("#loginUrl")).focus(), 0);
}

$("#loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!$("#loginUrlRow").hidden) {
    const u = $("#loginUrl").value.trim();
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(u)) {
      $("#loginMsg").textContent = "後端網址格式應為 https://script.google.com/macros/s/…/exec";
      return;
    }
    localStorage.setItem(LS_URL, u);
  }
  $("#loginBtn").disabled = true; $("#loginMsg").textContent = "驗證中…";
  try {
    const r = await gs("login", { password: $("#loginPassword").value });
    localStorage.setItem(LS_TOKEN, r.token);   // 瀏覽器只記住憑證，不存密碼
    $("#loginPassword").value = ""; $("#loginMsg").textContent = "";
    $("#login").hidden = true;
    startApp();
  } catch (err) {
    $("#loginMsg").textContent = err.message;
  } finally {
    $("#loginBtn").disabled = false;
  }
});

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1]);
    r.onerror = () => reject(new Error("讀取檔案失敗：" + file.name));
    r.readAsDataURL(file);
  });
}

/* ───────────── 分頁 ───────────── */
document.querySelectorAll(".tab").forEach((btn) =>
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("active", b === btn));
    document.querySelectorAll(".panel").forEach((p) => p.classList.toggle("active", p.id === "tab-" + btn.dataset.tab));
    if (btn.dataset.tab === "settings") loadUsage();
    if (btn.dataset.tab === "chat") $("#chatInput").focus();
  })
);

/* ═════════════ 文件核對 ═════════════ */
let pdfFiles = [];
let excelFile = null;
let excelRows = [];     // [{表頭: 值}]
let running = false;

// Excel 欄位名稱（和 Prompts.gs 的 FIELD_HEADERS 對應）
const COL = {
  code: ["產品編號"], isin: ["ISIN", "ISIN CODE"], type: ["商品細項"], strike: ["STRIKE", "履約價"], ki: ["KI", "下限價"],
  kiType: ["KI觀察頻率"], ko: ["KO", "提前出場價"], tradeDate: ["申購交易日"],
  u: ["標的1", "標的2", "標的3", "標的4", "標的5"],
};
const norm = (s) => String(s).replace(/\s/g, "").toUpperCase();
function col(row, names) {
  const wanted = names.map(norm);
  for (const k of Object.keys(row)) if (wanted.includes(norm(k))) return String(row[k] ?? "").trim();
  return "";
}
const underlyingsOf = (row) => COL.u.map((h) => col(row, [h])).filter(Boolean);

function pdfKind(name) {
  const s = SETTINGS || { notice_keywords: ["投資人須知"], prospectus_keywords: ["產品說明書"] };
  if (s.notice_keywords.some((k) => name.includes(k))) return "notice";
  if (s.prospectus_keywords.some((k) => name.includes(k))) return "prospectus";
  return null;
}

/* ── 已核對正確的紀錄（存在這個瀏覽器）──
 * 條件（Excel 該列內容＋prompt 版本）和 PDF（檔名＋大小）都沒變，就不用再送一次。 */
const LS_PASSED = "doccheck_passed";
let PASSED = (() => { try { return JSON.parse(localStorage.getItem(LS_PASSED) || "{}"); } catch { return {}; } })();
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
const rowSig = (row) => hashStr((SETTINGS?.prompt_version || "") + "|" +
  JSON.stringify(Object.keys(row).sort().map((k) => [norm(k), String(row[k]).trim()])));
const fileSig = (files) => hashStr([...files.prospectus, ...files.notice].map((f) => `${f.name}:${f.size}`).join("|"));
function savePassed() { localStorage.setItem(LS_PASSED, JSON.stringify(PASSED)); }

/* ── 每個商品最近一次核對的資訊：ISIN、TDCC、實際送出的 prompt ── */
const LS_INFO = "doccheck_info";
let INFO = (() => { try { return JSON.parse(localStorage.getItem(LS_INFO) || "{}"); } catch { return {}; } })();
function saveInfo() {
  const codes = Object.keys(INFO).sort((a, b) => String(INFO[b].date).localeCompare(String(INFO[a].date)));
  for (const c of codes.slice(300)) delete INFO[c];   // 最多留 300 個商品
  try { localStorage.setItem(LS_INFO, JSON.stringify(INFO)); }
  catch { for (const c of codes.slice(100)) delete INFO[c]; localStorage.setItem(LS_INFO, JSON.stringify(INFO)); }
}

/* ── ISIN（XS + 10 位數字）／TDCC 商品代號（12 位數字）檢查 ── */
const ID_RULE = {
  isin: { label: "ISIN", re: /^XS\d{10}$/, fmt: "XS 開頭接 10 個數字" },
  tdcc: { label: "TDCC商品代號", re: /^\d{12}$/, fmt: "12 位數字" },
};
const shortDoc = (d) => (d === "產品說明書" ? "說明書" : "須知");

/** 整理 Claude 找到的每一處 → { value, ok, problems[], where } */
function analyzeId(kind, found, excelValue) {
  const rule = ID_RULE[kind];
  const clean = (v) => String(v || "").replace(/[\s\-]/g, "").toUpperCase();
  const list = found.map((f) => ({ ...f, v: clean(f.value) })).filter((f) => f.v);
  const values = [...new Set(list.map((f) => f.v))];
  const problems = [];
  const where = list.map((f) => `${shortDoc(f.document)} p.${String(f.page).replace(/^p\.?\s*/i, "")}：${f.value}`).join("\n");
  // 兩份文件其中一份有寫就好
  if (!list.length) problems.push({ level: "error", msg: "兩份文件都找不到" + rule.label });
  if (values.length > 1) problems.push({ level: "error", msg: `文件中出現不同的${rule.label}：${values.join("、")}` });
  for (const v of values) if (!rule.re.test(v)) problems.push({ level: "error", msg: `${v} 格式不符（應為${rule.fmt}）` });
  const ex = clean(excelValue);
  if (ex && values.length && !values.includes(ex)) problems.push({ level: "error", msg: `與 Excel 的 ${ex} 不同` });
  // 以出現最多次的值為代表
  const count = (v) => list.filter((f) => f.v === v).length;
  const value = values.sort((a, b) => count(b) - count(a))[0] || "";
  return { kind, value, values, ok: !problems.some((p) => p.level === "error"), problems, where, excel: ex };
}

function idIssues(a) {
  if (!a) return [];
  return a.problems.map((p) => ({
    level: p.level, field: ID_RULE[a.kind].label, expected: a.excel || ID_RULE[a.kind].fmt,
    document: "無", page: "", found: a.where.replace(/\n/g, "；"), explanation: p.msg,
  }));
}

function idCell(a) {
  if (!a) return '<span class="muted small">—</span>';
  const bad = a.problems.filter((p) => p.level === "error");
  const tip = esc(a.where || "未找到") + (a.problems.length ? "\n\n" + esc(a.problems.map((p) => p.msg).join("\n")) : "");
  if (!a.value) return `<span class="chip fail" title="${tip}">未找到</span>`;
  return `<code class="id-val ${bad.length ? "err-text" : ""}" title="${tip}">${esc(a.value)}</code>` +
    (bad.length ? `<div class="small err-text">${esc(bad[0].msg)}</div>` : a.problems.length ? `<div class="small muted">${esc(a.problems[0].msg)}</div>` : "");
}

/** 依 Excel 每一列配對 PDF，產生核對清單 */
function buildPlan() {
  const types = (SETTINGS?.check_types || ["FCN"]).map((t) => t.toUpperCase());
  const used = new Set();
  const items = excelRows.map((row, i) => {
    const code = col(row, COL.code);
    const type = col(row, COL.type);
    const files = { prospectus: [], notice: [] };
    if (code) for (const f of pdfFiles) {
      if (!f.name.toUpperCase().includes(code.toUpperCase())) continue;
      const kind = pdfKind(f.name);
      if (kind) { files[kind].push(f); used.add(f.name); }
    }
    let state = "pending", reason = "";
    const rec = code && PASSED[code];
    const filesGiven = files.prospectus.length || files.notice.length;
    if (!code) { state = "fail"; reason = `Excel 第 ${i + 2} 列沒有產品編號`; }
    else if (!types.includes(type.toUpperCase())) { state = "skip"; reason = `商品細項為「${type || "空白"}」，本次未檢核`; }
    // 之前核對正確、Excel 條件沒變、PDF 沒換（或這次沒附 PDF）→ 不再送出
    else if (rec && rec.row === rowSig(row) && (!filesGiven || rec.files === fileSig(files))) {
      state = "passed"; reason = `${rec.date} 已核對正確`;
    }
    else if (!files.prospectus.length || !files.notice.length) {
      state = "fail"; reason = "缺少" + [!files.prospectus.length && "中文產品說明書", !files.notice.length && "中文投資人須知"].filter(Boolean).join("與");
    } else if (files.prospectus.length > 1 || files.notice.length > 1) {
      state = "fail"; reason = "同一類文件有多份，請只保留一份：" + [...files.prospectus, ...files.notice].map((f) => f.name).join("、");
    }
    return { row, code, type, files, state, reason, issues: [], underlyings: [], tasksDone: 0, isinFound: [], tdccFound: [], prompts: [] };
  });
  const unmatched = pdfFiles.filter((f) => !used.has(f.name)).map((f) => f.name);
  return { items, unmatched };
}

function addPdfs(files) {
  const map = new Map(pdfFiles.map((f) => [f.name, f]));
  for (const f of files) if (/\.pdf$/i.test(f.name)) map.set(f.name, f);
  pdfFiles = [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  renderUploadState();
}

async function setExcel(file) {
  if (!file || !/\.xls[xm]?$/i.test(file.name)) return;
  try {
    const wb = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
    const ws = wb.Sheets[wb.SheetNames[0]];
    excelRows = XLSX.utils.sheet_to_json(ws, { raw: false, defval: "", dateNF: "yyyy/mm/dd" })
      .filter((r) => Object.values(r).some((v) => String(v).trim() !== ""));
    excelFile = file;
    PICK.clear();
    if (!excelRows.length) toast("Excel 第一個工作表沒有資料列", 5000);
    else if (!Object.keys(excelRows[0]).some((k) => norm(k) === norm("產品編號"))) toast("Excel 找不到「產品編號」欄位", 6000);
  } catch (err) {
    toast("讀取 Excel 失敗：" + err.message, 6000);
  }
  renderUploadState();
}

const STATE_LABEL = { pending: "待核對", running: "核對中", ok: "正確", passed: "正確", error: "有錯誤", fail: "無法核對", skip: "未檢核" };

/* ── 勾選要核對的商品：待核對預設全勾；已正確的預設不勾，勾了會重新核對 ── */
const PICK = new Map();   // code → true/false（使用者改過的才記）
const canPick = (it) => it.code && (it.state === "pending" ||
  (it.state === "passed" && it.files.prospectus.length === 1 && it.files.notice.length === 1));
const isPicked = (it) => canPick(it) && (PICK.has(it.code) ? PICK.get(it.code) : it.state === "pending");

const fmtSecs = (s) => s == null ? "" : s < 60 ? `${Math.round(s)} 秒` : `${Math.floor(s / 60)} 分 ${String(Math.round(s % 60)).padStart(2, "0")} 秒`;
const elapsedOf = (it) => it.t0 ? ((it.t1 || Date.now()) - it.t0) / 1000 : null;

function renderUploadState() {
  $("#pdfCount").textContent = pdfFiles.length ? `已選 ${pdfFiles.length} 個 PDF` : "尚未選擇";
  $("#pdfCount").classList.toggle("has", pdfFiles.length > 0);
  $("#excelName").textContent = excelFile ? `${excelFile.name}（${excelRows.length} 個商品）` : "尚未選擇";
  $("#excelName").classList.toggle("has", !!excelFile);

  if (!excelRows.length) {
    $("#pairing").hidden = true;
    $("#startCheck").disabled = true;
    return;
  }
  const { items, unmatched } = buildPlan();
  const fileCell = (arr) => !arr.length ? '<span class="chip fail">缺少</span>'
    : arr.map((f) => `<div class="muted small">${esc(f.name)}</div>`).join("");
  // 核對進行中：狀態欄顯示即時進度
  const live = running && JOB ? new Map(JOB.items.filter((i) => i.planned).map((i) => [i.code, i])) : new Map();
  const pickable = items.filter(canPick), picked = items.filter(isPicked);
  const allOn = pickable.length > 0 && picked.length === pickable.length;
  let html = `<tr><th class="pick"><input type="checkbox" id="pickAll" title="全選／全不選" ${allOn ? "checked" : ""} ${running || !pickable.length ? "disabled" : ""}></th>` +
    "<th>產品編號</th><th>細項</th><th>中文產品說明書</th><th>中文投資人須知</th><th>狀態</th><th>ISIN</th><th>TDCC</th><th>Prompt</th></tr>";
  const LAST = { error: "上次核對有錯誤", fail: "上次核對失敗", ok: "上次核對正確" };
  for (const it of items) {
    const info = it.code ? INFO[it.code] : null;
    const canPrompt = it.code && it.state !== "skip";
    const lv = live.get(it.code);
    let status;
    if (lv) {
      const label = lv.state === "running" ? `核對中 ${lv.tasksDone}/${lv.tasksTotal || "?"}` : lv.state === "checked" ? "等待價格比對" : "排隊中";
      status = `<span class="chip running">${label}</span>` + (lv.t0 ? `<div class="small muted">已 ${fmtSecs(elapsedOf(lv))}</div>` : "");
    } else {
      const secs = info && info.secs != null ? `，${fmtSecs(info.secs)}` : "";
      status = `<span class="chip ${it.state === "passed" ? "ok" : it.state}">${STATE_LABEL[it.state]}</span>` +
        (it.reason && it.state === "fail" ? `<div class="small err-text">${esc(it.reason)}</div>` : "") +
        (it.state === "passed" ? `<div class="small muted">${esc(it.reason)}${secs}，${isPicked(it) ? "將重新核對" : "不再送出"}</div>` : "") +
        (it.state === "pending" && info && LAST[info.state] ? `<div class="small muted">${LAST[info.state]}（${esc(info.date)}${secs}）</div>` : "");
    }
    const box = canPick(it) ? `<input type="checkbox" data-pick="${esc(it.code)}" ${isPicked(it) ? "checked" : ""} ${running ? "disabled" : ""}>` : "";
    html += `<tr class="${canPick(it) && !isPicked(it) ? "unpicked" : ""}"><td class="pick">${box}</td><td><b>${esc(it.code || "（空白）")}</b></td><td>${esc(it.type)}</td>` +
      (it.state === "skip" || (it.state === "passed" && !it.files.prospectus.length && !it.files.notice.length)
        ? '<td colspan="2" class="muted small">—</td>' : `<td>${fileCell(it.files.prospectus)}</td><td>${fileCell(it.files.notice)}</td>`) +
      `<td>${status}</td>` +
      `<td>${idCell(info && info.isin)}</td><td>${idCell(info && info.tdcc)}</td>` +
      `<td>${canPrompt ? `<button class="btn ghost small-btn" data-prompt="${esc(it.code)}">${info && info.prompts && info.prompts.length ? "查看" : "預覽"}</button>` : ""}</td></tr>`;
  }
  for (const n of unmatched) html += `<tr><td></td><td colspan="8"><span class="chip warn">沒有對應的 Excel 列</span> ${esc(n)}</td></tr>`;
  $("#pairingTable").innerHTML = html;
  const allBox = $("#pickAll");
  if (allBox) allBox.indeterminate = picked.length > 0 && !allOn;
  const ready = items.filter((i) => i.state === "pending").length;
  const skip = items.filter((i) => i.state === "skip").length;
  const passed = items.filter((i) => i.state === "passed").length;
  $("#pairingNote").textContent = `待核對 ${ready} 個` + (passed ? `，已正確 ${passed} 個` : "") + (skip ? `，未檢核 ${skip} 個` : "") +
    (unmatched.length ? `，${unmatched.length} 個 PDF 沒有對應` : "") + `；已勾選 ${picked.length} 個`;
  $("#recheckAll").hidden = !passed;
  $("#pairing").hidden = false;
  $("#startCheck").disabled = running || picked.length === 0;
  $("#startCheck").textContent = running ? "核對中…" : `開始核對（${picked.length} 個）`;
}

function wireDrop(zone, onFiles) {
  zone.addEventListener("dragover", (e) => { e.preventDefault(); zone.classList.add("drag"); });
  zone.addEventListener("dragleave", () => zone.classList.remove("drag"));
  zone.addEventListener("drop", async (e) => {
    e.preventDefault(); zone.classList.remove("drag");
    onFiles(await filesFromDrop(e.dataTransfer));
  });
}

// 支援拖曳整個資料夾
async function filesFromDrop(dt) {
  const entries = [...dt.items].map((i) => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean);
  if (!entries.length) return [...dt.files];
  const out = [];
  const walk = (entry) => new Promise((resolve) => {
    if (entry.isFile) entry.file((f) => { out.push(f); resolve(); }, resolve);
    else if (entry.isDirectory) {
      const reader = entry.createReader();
      const readAll = () => reader.readEntries(async (ents) => {
        if (!ents.length) return resolve();
        await Promise.all(ents.map(walk)); readAll();
      }, resolve);
      readAll();
    } else resolve();
  });
  await Promise.all(entries.map(walk));
  return out;
}

wireDrop($("#pdfDrop"), (files) => {
  const xl = files.find((f) => /\.xls[xm]?$/i.test(f.name));
  if (xl && !excelFile) setExcel(xl);
  addPdfs(files);
});
wireDrop($("#excelDrop"), (files) => setExcel(files.find((f) => /\.xls[xm]?$/i.test(f.name))));
$("#pdfInput").addEventListener("change", (e) => { addPdfs(e.target.files); e.target.value = ""; });
$("#pdfFolderInput").addEventListener("change", (e) => { addPdfs(e.target.files); e.target.value = ""; });
$("#excelInput").addEventListener("change", (e) => { setExcel(e.target.files[0]); e.target.value = ""; });

/* ── 核對流程 ── */
let JOB = null;

$("#startCheck").addEventListener("click", startCheck);

/* ── 查看送出的 prompt ── */
$("#pairingTable").addEventListener("click", (e) => {
  const code = e.target.dataset && e.target.dataset.prompt;
  if (code) openPrompt(code);
});
$("#pairingTable").addEventListener("change", (e) => {
  const t = e.target;
  if (t.id === "pickAll") {
    for (const it of buildPlan().items) if (canPick(it)) PICK.set(it.code, t.checked);
  } else if (t.dataset && t.dataset.pick) {
    PICK.set(t.dataset.pick, t.checked);
  } else return;
  renderUploadState();
});
$("#promptClose").addEventListener("click", () => ($("#promptModal").hidden = true));
$("#promptModal").addEventListener("click", (e) => { if (e.target.id === "promptModal") $("#promptModal").hidden = true; });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") $("#promptModal").hidden = true; });

function promptBlocks(p, tasks) {
  const meta = `模型 ${esc(p.model)} · effort ${esc(p.effort)} · prompt 版本 ${esc(p.version || "")}`;
  return `<div class="muted small">${meta}</div>` +
    `<details class="prompt-sys"><summary>系統提示（每次呼叫都相同）</summary><pre>${esc(p.system)}</pre></details>` +
    tasks.map((t, i) => `<h3>第 ${i + 1} 次呼叫：${esc(t.name)}</h3>` +
      `<div class="muted small">附件：${(t.attachments || p.attachments || []).map(esc).join("、") || "產品說明書 PDF、投資人須知 PDF"}（PDF 放在文字前面）</div>` +
      `<pre>${esc(t.instruction)}</pre>`).join("") +
    '<p class="muted small">每次呼叫另外附上回傳格式（JSON schema），讓 Claude 依固定欄位回覆。</p>';
}

async function openPrompt(code) {
  const info = INFO[code];
  $("#promptTitle").textContent = `Prompt：${code}`;
  $("#promptModal").hidden = false;
  const body = $("#promptBody");
  const plan = buildPlan().items.find((i) => i.code === code);
  const attachments = plan ? [...plan.files.prospectus, ...plan.files.notice].map((f) => f.name) : [];
  let html = "";
  if (info && info.prompts && info.prompts.length) {
    const p = info.prompts[0];
    html += `<div class="prompt-head"><span class="chip ok">已送出</span> ${esc(info.date)} 實際送出的內容</div>` + promptBlocks(p, info.prompts);
    html += `<div class="btn-row"><button class="btn ghost" id="promptPreviewBtn">預覽依目前 Excel 與規則會送出的 prompt</button></div><div id="promptPreview"></div>`;
    body.innerHTML = html;
    $("#promptPreviewBtn").addEventListener("click", () => loadPreview(code, plan, attachments, $("#promptPreview")));
  } else {
    body.innerHTML = '<div id="promptPreview"></div>';
    loadPreview(code, plan, attachments, $("#promptPreview"));
  }
}

async function loadPreview(code, plan, attachments, box) {
  if (!plan) { box.innerHTML = '<p class="err-text">目前上傳的 Excel 裡沒有這個產品編號。</p>'; return; }
  box.innerHTML = '<p class="muted">產生中…（不會呼叫 Claude，不花費用）</p>';
  try {
    const p = await gs("previewPrompts", { code, row: plan.row });
    p.attachments = attachments;
    box.innerHTML = `<div class="prompt-head"><span class="chip pending">預覽</span> 尚未送出，依目前的 Excel 與核對規則產生</div>` + promptBlocks(p, p.tasks);
  } catch (err) {
    box.innerHTML = `<p class="err-text">${esc(err.message.includes("未知的動作") ? "GAS 後端還是舊版，請更新 Code.gs、Prompts.gs 並部署新版本。" : err.message)}</p>`;
  }
}
$("#recheckAll").addEventListener("click", () => {
  if (!confirm("清除這個瀏覽器的「已核對正確」紀錄，所有商品都會重新送出核對（會再花費 API 費用），確定？")) return;
  PASSED = {}; savePassed(); renderUploadState();
});

async function startCheck() {
  const { items, unmatched } = buildPlan();
  const todo = items.filter(isPicked);
  if (!todo.length) return;
  todo.forEach((it) => { it.planned = true; it.state = "pending"; });
  JOB = { items, unmatched, done: false, model: SETTINGS.check_model, cost: 0, prices: {}, priceError: "", t0: Date.now() };
  running = true; renderUploadState();
  renderJob();
  // 每秒更新經過時間
  const ticker = setInterval(() => { renderJob(); renderUploadState(); }, 1000);

  // 1) 先整批抓 Yahoo 收盤價（和 Claude 核對同時進行）
  const priceReq = [];
  for (const it of todo) for (const t of underlyingsOf(it.row)) priceReq.push({ ticker: t, date: col(it.row, COL.tradeDate) });
  const pricePromise = gs("fetchClosePrices", priceReq)
    .then((p) => { JOB.prices = p; })
    .catch((e) => { JOB.priceError = e.message; });

  // 2) 每個商品依序跑 CHECK_TASKS，多個商品同時進行
  const tasks = SETTINGS.check_tasks;
  const b64 = new Map();
  const getB64 = async (f) => { if (!b64.has(f.name)) b64.set(f.name, await fileToBase64(f)); return b64.get(f.name); };
  const queue = [...todo];
  const worker = async () => {
    for (let it = queue.shift(); it; it = queue.shift()) {
      it.state = "running"; it.t0 = Date.now(); renderJob();
      try {
        const prospectus = { name: it.files.prospectus[0].name, data: await getB64(it.files.prospectus[0]) };
        const notice = { name: it.files.notice[0].name, data: await getB64(it.files.notice[0]) };
        it.tasksTotal = tasks.length;
        for (const task of tasks) {
          const res = await gs("runCheckTask", { code: it.code, taskId: task.id, row: it.row, prospectus, notice });
          JOB.cost += res.cost || 0;
          for (const r of res.results) {
            if (r.status === "一致") continue;
            it.issues.push({
              level: "error", field: r.field, expected: r.expected, document: r.document, page: r.page,
              found: [r.prospectus_text && `說明書：${r.prospectus_text}`, r.notice_text && `須知：${r.notice_text}`].filter(Boolean).join("；"),
              explanation: r.explanation || r.status,
            });
          }
          it.underlyings.push(...(res.underlyings || []));
          if (res.isin_found) { it.idsReturned = true; it.isinFound.push(...res.isin_found); it.tdccFound.push(...(res.tdcc_found || [])); }
          if (res.prompt) it.prompts.push({ name: res.taskName, ...res.prompt });
          it.tasksDone++; renderJob();
        }
        it.claudeDone = true;
      } catch (err) {
        it.issues.push({ level: "error", field: "（系統）", expected: "", document: "無", page: "", found: "", explanation: "核對失敗：" + err.message });
        it.failed = true;
      }
      it.t1 = Date.now();   // 經過時間＝這個商品送 Claude 核對的時間
      it.state = "checked"; renderJob();
    }
  };
  const n = Math.max(1, Math.min(10, SETTINGS.check_concurrency || 3));
  await Promise.all(Array.from({ length: Math.min(n, todo.length) }, worker));
  await pricePromise;

  // 3) 期初價格與價格算術（程式比對）
  for (const it of todo) {
    if (it.claudeDone) {
      it.issues.push(...priceIssues(it));
      if (it.idsReturned) {
        it.isin = analyzeId("isin", it.isinFound, col(it.row, COL.isin));
        it.tdcc = analyzeId("tdcc", it.tdccFound, "");
        it.issues.push(...idIssues(it.isin), ...idIssues(it.tdcc));
      }
    }
    it.state = it.failed ? "fail" : it.issues.some((x) => x.level === "error") ? "error" : "ok";
  }
  // 每個商品最近一次的結果（ISIN、TDCC、送出的 prompt）記在瀏覽器
  const now = new Date().toLocaleString("sv-SE").slice(0, 16).replace(/-/g, "/");
  for (const it of todo) {
    if (it.failed && !it.prompts.length) continue;
    INFO[it.code] = { date: now, state: it.state, secs: Math.round(elapsedOf(it)), isin: it.isin || null, tdcc: it.tdcc || null, prompts: it.prompts };
  }
  saveInfo();
  // 完全沒有問題（連提醒都沒有）的商品記下來，下次不再送出
  const today = new Date().toLocaleDateString("sv-SE").replace(/-/g, "/");
  for (const it of todo) {
    if (it.state === "ok" && !it.issues.length) PASSED[it.code] = { row: rowSig(it.row), files: fileSig(it.files), date: today };
    else delete PASSED[it.code];
    PICK.delete(it.code);   // 核對過的商品回到預設勾選
  }
  savePassed();
  clearInterval(ticker);
  JOB.t1 = Date.now(); JOB.done = true; running = false;
  renderJob(); renderUploadState();
  toast("核對完成"); refreshBudget();
}

/* ── 期初價格／價格算術檢查 ── */

// 彭博代碼正規化：DELL UN / DELL UW / DELL US 視為同一檔；7011 JT = 7011 JP；港股去掉前導 0
function tickerKey(code) {
  const m = String(code || "").trim().toUpperCase().match(/^(\S+)\s+(\S+)/);
  if (!m) return String(code || "").trim().toUpperCase();
  let [, root, mkt] = m;
  if (/^U[NWQPARVS]$/.test(mkt)) mkt = "US";
  if (mkt === "JT") mkt = "JP";
  if (mkt === "HK") root = root.replace(/^0+/, "");
  return root + " " + mkt;
}

const parseNum = (s) => { const v = parseFloat(String(s ?? "").replace(/[^\d.\-]/g, "")); return isNaN(v) ? null : v; };
const decimals = (s) => { const m = String(s ?? "").replace(/[^\d.]/g, "").match(/\.(\d+)/); return m ? m[1].length : 0; };

function priceIssues(it) {
  const out = [];
  const row = it.row;
  const date = col(row, COL.tradeDate);
  const levels = [
    ["ko_price", "自動提前出場價", parseNum(col(row, COL.ko))],
    ["strike_price", "執行價", parseNum(col(row, COL.strike))],
  ];
  const kiPct = parseNum(col(row, COL.ki));
  if (kiPct != null && col(row, COL.kiType).toUpperCase() !== "NA") levels.push(["ki_price", "下限價", kiPct]);

  for (const ticker of underlyingsOf(row)) {
    const key = tickerKey(ticker);
    const docs = it.underlyings.filter((u) => tickerKey(u.code) === key);
    const yahoo = JOB.prices[`${ticker}|${date}`] || {};
    const pageOf = (u) => u.page ? `p.${String(u.page).replace(/^p\.?\s*/i, "")}` : "";

    if (!docs.length) continue; // 標的不在文件中：Claude 的「連結標的」欄位已會列出

    // 只看有寫期初價格的文件；兩份文件其中一份有寫就好
    const priced = docs.filter((u) => parseNum(u.initial_price) != null);
    if (!priced.length) {
      out.push({ level: "error", field: `期初價格 ${ticker}`, expected: yahoo.close != null ? `Yahoo ${yahoo.date} 收盤 ${yahoo.close}` : "",
        document: "兩份文件", page: "", found: "", explanation: `兩份文件都找不到 ${ticker} 的期初價格` });
      continue;
    }

    // (a) 期初價格 vs Yahoo 收盤價
    if (yahoo.close == null) {
      out.push({ level: "warn", field: `期初價格 ${ticker}`, expected: "", document: "無", page: "",
        found: priced.map((u) => `${u.document}：${u.initial_price}`).join("；"),
        explanation: `無法取得 Yahoo ${date} 收盤價（${JOB.priceError || yahoo.error || "未知原因"}），請人工確認` });
    } else {
      for (const u of priced) {
        const p = parseNum(u.initial_price);
        if (Math.abs(p - yahoo.close) <= 0.005 + 1e-9) continue;
        const prevHint = yahoo.prevClose != null && Math.abs(p - yahoo.prevClose) <= 0.005 + 1e-9
          ? `（文件價格等於前一交易日 ${yahoo.prevDate} 的收盤價）` : "";
        out.push({ level: "error", field: `期初價格 ${ticker}`, expected: `Yahoo ${yahoo.date} 收盤 ${yahoo.close}`,
          document: u.document, page: pageOf(u), found: `${u.document}：${u.initial_price}`,
          explanation: `文件期初價格 ${u.initial_price}，與 Yahoo ${yahoo.date} 收盤價 ${yahoo.close} 不同${prevHint}` });
      }
    }

    // (b) 兩份文件都有寫時，期初價格要相同
    const ps = priced.find((u) => u.document === "產品說明書"), nt = priced.find((u) => u.document === "投資人須知");
    if (ps && nt && parseNum(ps.initial_price) !== parseNum(nt.initial_price)) {
      out.push({ level: "error", field: `期初價格 ${ticker}`, expected: "兩份文件應相同", document: "兩份文件", page: "",
        found: `說明書：${ps.initial_price}；須知：${nt.initial_price}`, explanation: "產品說明書與投資人須知的期初價格不同" });
    }

    // (c) KO / 執行價 / 下限價 = 期初價格 × 百分比
    for (const u of docs) {
      const init = parseNum(u.initial_price);
      if (init == null) continue;
      for (const [k, label, pct] of levels) {
        if (pct == null || !u[k]) continue;
        const got = parseNum(u[k]);
        const want = init * pct / 100;
        const tol = Math.pow(10, -decimals(u[k])) + 1e-9;
        if (got != null && Math.abs(got - want) <= tol) continue;
        out.push({ level: "error", field: `${label} ${ticker}`, expected: `${init} × ${pct}% = ${+want.toFixed(4)}`,
          document: u.document, page: pageOf(u), found: `${u.document}：${u[k]}`,
          explanation: `${label}金額 ${u[k]} 與期初價格 × ${pct}% 不符` });
      }
    }
  }
  return out;
}

/* ── 畫面 ── */

function renderJob() {
  const job = JOB;
  $("#jobBox").hidden = false;
  const active = job.items.filter((i) => i.planned);
  const total = active.length;
  const finished = active.filter((i) => ["checked", "ok", "error", "fail"].includes(i.state)).length;
  $("#progressBar").style.width = (total ? (finished / total) * 100 : 0) + "%";
  $("#jobTitle").textContent = job.done ? "核對結果" : `核對中…（${finished}/${total}）`;
  const cnt = (s) => job.items.filter((i) => i.state === s).length;
  $("#jobStats").innerHTML = job.done
    ? `<span>核對 <b>${total}</b> 個</span><span class="ok-text">正確 <b>${cnt("ok")}</b></span>` +
      `<span class="err-text">有錯誤 <b>${cnt("error")}</b></span><span class="err-text">無法核對 <b>${cnt("fail")}</b></span>` +
      `<span>未檢核 <b>${cnt("skip")}</b></span>` + (cnt("passed") ? `<span class="ok-text">先前已正確 <b>${cnt("passed")}</b>（未送出）</span>` : "") + `<span>模型 ${esc(job.model)}</span><span>本次約 ${fmtUsd(job.cost)}</span><span>共 ${fmtSecs((job.t1 - job.t0) / 1000)}</span>`
    : `<span>模型 ${esc(job.model)}</span><span>目前約 ${fmtUsd(job.cost)}</span><span>已 ${fmtSecs((Date.now() - job.t0) / 1000)}</span>`;
  $("#jobItems").innerHTML = active.map((it) => {
    const label = it.state === "running" ? `核對中 ${it.tasksDone}/${it.tasksTotal || "?"}` : it.state === "checked" ? "等待價格比對" : STATE_LABEL[it.state];
    const cls = it.state === "checked" ? "running" : it.state;
    const secs = it.t0 ? `<span class="muted small">${fmtSecs(elapsedOf(it))}</span>` : "";
    return `<div class="item"><span class="code">${esc(it.code)}</span><span class="chip ${cls}">${label}</span>${secs}</div>`;
  }).join("");

  $("#downloadErrors").hidden = !job.done;
  $("#errorSummary").hidden = !job.done;
  if (!job.done) return;

  const rows = errorRows();
  if (!rows.length) {
    $("#errorTable").innerHTML = '<tr><td class="ok-text">全部商品核對正確，沒有發現錯誤。</td></tr>';
  } else {
    let html = "<tr><th>產品編號</th><th>欄位</th><th>Excel／應為</th><th>文件</th><th>哪裡錯</th></tr>";
    let last = null;
    for (const r of rows) {
      const first = r.code !== last; last = r.code;
      const pg = String(r.page || "").trim();
      const where = [r.document !== "無" ? r.document : "", /^\d+(-\d+)?$/.test(pg) ? `p.${pg}` : pg].filter(Boolean).join(" ");
      html += `<tr class="${first ? "group-start" : ""} ${r.level === "warn" ? "warn-row" : ""}"><td class="code">${first ? esc(r.code) : ""}</td>` +
        `<td>${r.level === "warn" ? '<span class="chip warn-level">提醒</span> ' : ""}${esc(r.field)}</td><td>${esc(r.expected)}</td><td class="small">${esc(where)}</td>` +
        `<td>${esc(r.explanation)}${r.found ? `<div class="muted small">文件寫：${esc(r.found)}</div>` : ""}</td></tr>`;
    }
    $("#errorTable").innerHTML = html;
  }
  const skipped = job.items.filter((i) => i.state === "skip");
  $("#skippedBox").innerHTML = skipped.length
    ? `<div class="skipped"><h3>未檢核的商品（${skipped.length}）</h3><div class="table-wrap"><table><tr><th>產品編號</th><th>商品細項</th></tr>` +
      skipped.map((i) => `<tr><td class="code">${esc(i.code)}</td><td>${esc(i.type)}</td></tr>`).join("") + "</table></div></div>"
    : "";
}

/** 錯誤總表：每個問題一列（含缺檔、無法核對） */
function errorRows() {
  const rows = [];
  for (const it of JOB.items) {
    if (it.state === "skip" || it.state === "passed") continue;
    if (it.state === "fail" && !it.planned) {
      rows.push({ code: it.code || "（無編號）", level: "error", field: "（檔案）", expected: "", document: "無", page: "", found: "", explanation: it.reason });
    }
    for (const x of it.issues) rows.push({ code: it.code, ...x });
  }
  return rows;
}

$("#downloadErrors").addEventListener("click", () => {
  const rows = errorRows().map((r) => ({
    "產品編號": r.code, "類型": r.level === "warn" ? "提醒" : "錯誤", "欄位": r.field, "Excel／應為": r.expected,
    "文件": r.document, "頁碼": r.page, "文件原文": r.found, "錯誤說明": r.explanation,
  }));
  for (const it of JOB.items.filter((i) => i.state === "skip")) {
    rows.push({ "產品編號": it.code, "類型": "未檢核", "欄位": "商品細項", "Excel／應為": it.type, "文件": "", "頁碼": "", "文件原文": "", "錯誤說明": it.reason });
  }
  if (!rows.length) rows.push({ "產品編號": "", "類型": "", "欄位": "", "Excel／應為": "", "文件": "", "頁碼": "", "文件原文": "", "錯誤說明": "全部正確" });
  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = [16, 8, 18, 22, 12, 12, 40, 50].map((w) => ({ wch: w }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "錯誤清單");
  const d = new Date();
  XLSX.writeFile(wb, `核對錯誤清單_${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}.xlsx`);
});

/* ═════════════ AI 助理 ═════════════ */
let chatHistory = [];       // 送給 API 的完整 messages
let pendingFiles = [];      // [{name, block}]
let chatBusy = false;

marked.setOptions({ breaks: true, gfm: true });
const md = (text) => DOMPurify.sanitize(marked.parse(text || ""));

function chatScroll() { const log = $("#chatLog"); log.scrollTop = log.scrollHeight; }

function addBubble(role, html, extraClass = "") {
  $("#chatEmpty")?.remove();
  const div = document.createElement("div");
  div.className = `msg ${role} ${extraClass}`;
  div.innerHTML = html;
  $("#chatLog").appendChild(div);
  chatScroll();
  return div;
}

function renderAttachments() {
  $("#attachments").innerHTML = pendingFiles.map((f, i) =>
    `<span class="att">📎 ${esc(f.name)}<button data-i="${i}" title="移除">×</button></span>`).join("");
}
$("#attachments").addEventListener("click", (e) => {
  if (e.target.dataset.i !== undefined) { pendingFiles.splice(+e.target.dataset.i, 1); renderAttachments(); }
});

const IMAGE_TYPES = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp" };
const TEXT_EXT = ["txt", "md", "csv", "tsv", "json", "xml", "html", "htm", "log", "yaml", "yml", "js", "ts", "py", "sql", "gs", "css", "ini"];

async function readText(file) {
  const buf = await file.arrayBuffer();
  for (const enc of ["utf-8", "big5", "utf-16le"]) {
    try { return new TextDecoder(enc, { fatal: true }).decode(buf).replace(/^﻿/, ""); } catch {}
  }
  return new TextDecoder("utf-8").decode(buf);
}
const textDoc = (name, text) => ({ type: "document", title: name, source: { type: "text", media_type: "text/plain", data: text || "（空白）" } });

/** 檔案 → Claude content block（全部在瀏覽器轉好） */
async function fileToBlock(file) {
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  if (IMAGE_TYPES[ext]) {
    if (file.size > 5 * 1024 * 1024) throw new Error(`${file.name}：圖片超過 5MB`);
    return { type: "image", source: { type: "base64", media_type: IMAGE_TYPES[ext], data: await fileToBase64(file) } };
  }
  if (ext === "pdf") {
    if (file.size > 20 * 1024 * 1024) throw new Error(`${file.name}：PDF 超過 20MB`);
    return { type: "document", title: file.name, source: { type: "base64", media_type: "application/pdf", data: await fileToBase64(file) } };
  }
  if (["xlsx", "xlsm", "xls"].includes(ext)) {
    const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
    const text = wb.SheetNames.map((n) => `## 工作表：${n}\n` + XLSX.utils.sheet_to_csv(wb.Sheets[n], { FS: "\t", blankrows: false })).join("\n\n");
    return textDoc(file.name, text);
  }
  if (ext === "docx") {
    const r = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    return textDoc(file.name, r.value);
  }
  if (TEXT_EXT.includes(ext)) return textDoc(file.name, await readText(file));
  throw new Error(`${file.name}：不支援的檔案類型（可用圖片、PDF、Word .docx、Excel、文字檔）`);
}

async function attachFiles(files) {
  for (const f of [...files]) {
    try { pendingFiles.push({ name: f.name, block: await fileToBlock(f) }); }
    catch (err) { toast(err.message, 5000); }
  }
  renderAttachments();
}
$("#chatFiles").addEventListener("change", (e) => { attachFiles(e.target.files); e.target.value = ""; });
const composer = $("#composer");
["dragover", "dragenter"].forEach((ev) => $("#tab-chat").addEventListener(ev, (e) => { e.preventDefault(); composer.classList.add("drag"); }));
$("#tab-chat").addEventListener("dragleave", (e) => { if (!e.relatedTarget || !$("#tab-chat").contains(e.relatedTarget)) composer.classList.remove("drag"); });
$("#tab-chat").addEventListener("drop", async (e) => { e.preventDefault(); composer.classList.remove("drag"); attachFiles(await filesFromDrop(e.dataTransfer)); });
$("#chatInput").addEventListener("paste", (e) => {
  const imgs = [...e.clipboardData.files].filter((f) => f.type.startsWith("image/"));
  if (imgs.length) { e.preventDefault(); attachFiles(imgs.map((f, i) => new File([f], f.name || `貼上圖片${i + 1}.png`, { type: f.type }))); }
});

const input = $("#chatInput");
input.addEventListener("input", () => { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 200) + "px"; });
input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendChat(); }
});
$("#sendChat").addEventListener("click", sendChat);
$("#newChat").addEventListener("click", () => {
  if (chatBusy) return;
  chatHistory = []; pendingFiles = []; renderAttachments();
  $("#chatLog").innerHTML = '<div class="chat-empty" id="chatEmpty">可以直接提問，或附上圖片、PDF、Word、Excel、文字檔。</div>';
});

async function sendChat() {
  const text = input.value.trim();
  if (chatBusy || (!text && !pendingFiles.length)) return;
  const content = pendingFiles.map((f) => f.block);
  content.push({ type: "text", text: text || "請看附件。" });
  const fileChips = pendingFiles.length ? `<div class="files">${pendingFiles.map((f) => `<span class="att">📎 ${esc(f.name)}</span>`).join("")}</div>` : "";
  const userBubble = addBubble("user", fileChips + esc(text));
  const sentFiles = pendingFiles;
  chatHistory.push({ role: "user", content });
  input.value = ""; input.style.height = "auto";
  pendingFiles = []; renderAttachments();

  chatBusy = true; $("#sendChat").disabled = true;
  const bubble = addBubble("assistant", '<span class="muted">思考中…</span>', "typing");
  try {
    const res = await gs("chat", chatHistory);
    bubble.classList.remove("typing");
    bubble.innerHTML = md(res.text);
    chatHistory.push({ role: "assistant", content: res.content });
    const u = res.usage;
    bubble.insertAdjacentHTML("beforeend",
      `<div class="meta">${esc(res.model)} · 輸入 ${fmtInt(u.input_tokens + u.cache_read_tokens + u.cache_write_tokens)} / 輸出 ${fmtInt(u.output_tokens)} tokens · ≈ ${fmtUsd(res.cost)}${res.notice ? " · " + esc(res.notice) : ""}</div>`);
    chatScroll();
    refreshBudget();
  } catch (err) {
    // 這一輪失敗：從歷史拿掉，文字和附件放回輸入框，讓使用者可直接重送
    bubble.remove(); userBubble.remove();
    chatHistory.pop();
    addBubble("error", esc(err.message));
    input.value = text;
    pendingFiles = sentFiles; renderAttachments();
  } finally {
    chatBusy = false; $("#sendChat").disabled = false; input.focus();
  }
}

/* ═════════════ 設定 ═════════════ */
const fillSelect = (sel, options, value) => {
  sel.innerHTML = options.map((o) => `<option ${o === value ? "selected" : ""}>${esc(o)}</option>`).join("");
};

function applySettings(s) {
  SETTINGS = s;
  fillSelect($("#checkModel"), s.model_choices, s.check_model);
  fillSelect($("#chatModel"), s.model_choices, s.chat_model);
  fillSelect($("#checkEffort"), s.effort_choices, s.check_effort);
  fillSelect($("#chatEffort"), s.effort_choices, s.chat_effort);
  $("#checkConcurrency").value = s.check_concurrency;
  $("#budget").value = s.monthly_budget_usd;
  $("#prospectusKeywords").value = s.prospectus_keywords.join(", ");
  $("#noticeKeywords").value = s.notice_keywords.join(", ");
  $("#checkTypes").value = s.check_types.join(", ");
  $("#promptVersion").textContent = s.prompt_version;
  $("#chatSystem").value = s.chat_system_prompt;
  $("#apiKeyStatus").innerHTML = s.api_key_set
    ? '<span class="ok-text">✓ 已設定 API key</span>'
    : '<span class="err-text">尚未設定 API key</span>：請到 Apps Script「專案設定 → 指令碼屬性」新增 <code>ANTHROPIC_API_KEY</code>。';
  let html = '<tr><th>模型</th><th class="num">輸入</th><th class="num">輸出</th><th class="num">快取寫入</th><th class="num">快取讀取</th></tr>';
  for (const [m, p] of Object.entries(s.pricing)) {
    html += `<tr><td>${esc(m)}</td>` + ["input", "output", "cache_write", "cache_read"].map((k) =>
      `<td class="num"><input type="number" step="0.01" min="0" data-model="${esc(m)}" data-k="${k}" value="${p[k]}"></td>`).join("") + "</tr>";
  }
  $("#pricingTable").innerHTML = html;
  $("#checkModelNote").textContent = `使用 ${s.check_model}（effort: ${s.check_effort}），同時處理 ${s.check_concurrency} 個商品` +
    (s.api_key_set ? "" : " · 尚未設定 API key");
  $("#chatModelNote").textContent = s.chat_model;
  if (s.usage_pill) updateBudgetPill({ this_month: { cost_usd: s.usage_pill.this_month }, monthly_budget_usd: s.usage_pill.budget });
  renderUploadState();
}

const splitList = (v) => v.split(/[,，、]/).map((x) => x.trim()).filter(Boolean);

$("#saveSettings").addEventListener("click", async () => {
  const pricing = {};
  document.querySelectorAll("#pricingTable input").forEach((i) => {
    (pricing[i.dataset.model] ||= {})[i.dataset.k] = parseFloat(i.value) || 0;
  });
  try {
    const s = await gs("saveSettings", {
      check_model: $("#checkModel").value, check_effort: $("#checkEffort").value,
      check_concurrency: $("#checkConcurrency").value, chat_model: $("#chatModel").value,
      chat_effort: $("#chatEffort").value, monthly_budget_usd: $("#budget").value,
      prospectus_keywords: splitList($("#prospectusKeywords").value), notice_keywords: splitList($("#noticeKeywords").value),
      check_types: splitList($("#checkTypes").value), chat_system_prompt: $("#chatSystem").value, pricing,
    });
    applySettings(s);
    toast("設定已儲存");
  } catch (err) { toast(err.message, 5000); }
});

$("#testKey").addEventListener("click", async () => {
  $("#testResult").textContent = "測試中…";
  try {
    const r = await gs("testConnection");
    $("#testResult").innerHTML = `<span class="${r.ok ? "ok-text" : "err-text"}">${esc(r.message)}</span>`;
  } catch (err) { $("#testResult").innerHTML = `<span class="err-text">${esc(err.message)}</span>`; }
});

/* 用量 */
const FEATURE_LABEL = { check: "文件核對", chat: "AI 助理" };

async function loadUsage() {
  let u;
  try { u = await gs("getUsage"); } catch (err) { $("#usageKpis").innerHTML = `<div class="err-text">${esc(err.message)}</div>`; return; }
  const kpi = (label, d) => `<div class="kpi"><div class="label">${label}</div><div class="value">${fmtUsd(d.cost_usd)}</div>` +
    `<div class="sub">${fmtInt(d.calls)} 次 · 輸入 ${fmtInt(d.input_tokens + d.cache_read_tokens + d.cache_write_tokens)} · 輸出 ${fmtInt(d.output_tokens)} tokens</div></div>`;
  const budget = u.monthly_budget_usd > 0 ? `（預算 ${fmtUsd(u.monthly_budget_usd)}，已用 ${Math.round((u.this_month.cost_usd / u.monthly_budget_usd) * 100)}%）` : "";
  $("#usageKpis").innerHTML = kpi("今天", u.today) + kpi("本月" + budget, u.this_month) + kpi("全部", u.all_time);
  if (u.sheet_url) { $("#usageSheetLink").href = u.sheet_url; $("#usageSheetLink").hidden = false; }

  // 近 30 天長條圖
  const days = [];
  const byDay = Object.fromEntries(u.by_day.map((d) => [d.day, d]));
  for (let i = 29; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const key = d.toLocaleDateString("sv-SE");
    days.push({ key, label: `${d.getMonth() + 1}/${d.getDate()}`, ...(byDay[key] || { cost_usd: 0, calls: 0 }) });
  }
  const max = Math.max(...days.map((d) => d.cost_usd));
  $("#usageChart").innerHTML = max === 0 ? '<div class="chart-empty">近 30 天沒有用量</div>' :
    days.map((d, i) => `<div class="bar" style="height:${(d.cost_usd / max) * 100}%" title="${d.key}：${fmtUsd(d.cost_usd)}，${d.calls} 次">` +
      `${i % 5 === 4 || i === 29 ? `<span>${d.label}</span>` : ""}</div>`).join("");

  const sumTable = (rows, key, label) => {
    if (!rows.length) return '<tr><td class="muted">尚無資料</td></tr>';
    return `<tr><th>${label}</th><th class="num">次數</th><th class="num">輸入</th><th class="num">輸出</th><th class="num">費用</th></tr>` +
      rows.map((r) => `<tr><td>${esc(FEATURE_LABEL[r[key]] || r[key])}</td><td class="num">${fmtInt(r.calls)}</td>` +
        `<td class="num">${fmtInt(r.input_tokens + r.cache_read_tokens + r.cache_write_tokens)}</td><td class="num">${fmtInt(r.output_tokens)}</td>` +
        `<td class="num">${fmtUsd(r.cost_usd)}</td></tr>`).join("");
  };
  $("#usageByFeature").innerHTML = sumTable(u.by_feature, "feature", "功能");
  $("#usageByModel").innerHTML = sumTable(u.by_model, "model", "模型");

  $("#usageRecent").innerHTML = !u.recent.length ? '<tr><td class="muted">尚無資料</td></tr>' :
    '<tr><th>時間</th><th>功能</th><th>模型</th><th class="num">輸入</th><th class="num">快取讀</th><th class="num">輸出</th><th class="num">費用</th><th>備註</th></tr>' +
    u.recent.map((r) => `<tr><td class="small">${esc(r.ts)}</td><td>${esc(FEATURE_LABEL[r.feature] || r.feature)}</td>` +
      `<td class="small">${esc(r.model)}</td><td class="num">${fmtInt(r.input_tokens + r.cache_write_tokens)}</td><td class="num">${fmtInt(r.cache_read_tokens)}</td>` +
      `<td class="num">${fmtInt(r.output_tokens)}</td><td class="num">${fmtUsd(r.cost_usd)}</td>` +
      `<td class="small ${r.ok ? "" : "err-text"}">${esc(r.note)}</td></tr>`).join("");
  updateBudgetPill(u);
}

function updateBudgetPill(u) {
  const pill = $("#budgetPill");
  pill.hidden = false;
  const b = u.monthly_budget_usd;
  pill.textContent = `本月 ${fmtUsd(u.this_month.cost_usd)}` + (b > 0 ? ` / ${fmtUsd(b)}` : "");
  pill.classList.toggle("over", b > 0 && u.this_month.cost_usd >= b);
}
async function refreshBudget() { try { updateBudgetPill(await gs("getUsage")); } catch {} }

$("#refreshUsage").addEventListener("click", loadUsage);
$("#clearUsage").addEventListener("click", async () => {
  if (!confirm("確定清除所有用量紀錄？此動作無法復原。")) return;
  await gs("clearUsage");
  loadUsage(); toast("已清除用量紀錄");
});

$("#logout").addEventListener("click", () => {
  if (!confirm("登出後這個瀏覽器需要重新輸入密碼，確定？")) return;
  localStorage.removeItem(LS_TOKEN);
  location.reload();
});

function startApp() {
  $("#backendUrl").textContent = gasUrl();
  gs("bootstrap").then(applySettings).catch((e) => { if ($("#login").hidden) toast("讀取設定失敗：" + e.message, 6000); });
}

if (localStorage.getItem(LS_TOKEN) && gasUrl()) startApp();
else showLogin();
