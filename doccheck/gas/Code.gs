/**
 * 文件核對工作台：Google Apps Script 後端（API）
 *
 * 前端放在 GitHub Pages，透過 POST 呼叫這支程式。
 * 「專案設定 → 指令碼屬性」需設定：
 *   ANTHROPIC_API_KEY  Claude API key（只有伺服器端讀得到）
 *   APP_PASSWORD       進入網站的密碼
 *
 * 檔案分工：
 *   Code.gs     API 進入點、密碼驗證、設定、Claude 呼叫、Yahoo 收盤價、用量紀錄
 *   Prompts.gs  文件核對用的 prompt 與回傳格式（要調整核對規則改這裡）
 */

var API_URL = 'https://api.anthropic.com/v1/messages';
var API_VERSION = '2026-10-21';
// 支援伺服器端 fallback 的模型：被安全機制拒絕時，API 會自動換模型重跑
var FALLBACK_MODELS = ['claude-sonnet-5-5', 'claude-opus-5-5', 'claude-fable-5-2'];
var FALLBACK_BETA = 'server-side-fallback-2026-07-01';

// 每百萬 tokens 的美元價格（可在設定頁修改）
var DEFAULT_PRICING = {
  'claude-sonnet-5-5': { input: 2.0, output: 10.0, cache_write: 2.5, cache_read: 0.10 },
  'claude-opus-5-5': { input: 4.0, output: 20.0, cache_write: 5.0, cache_read: 0.20 },
  'claude-haiku-5-5': { input: 0.10, output: 0.50, cache_write: 0.125, cache_read: 0.01 },
  'claude-fable-5-2': { input: 8.0, output: 40.0, cache_write: 10.0, cache_read: 0.20 }
};

var DEFAULT_SETTINGS = {
  check_model: 'claude-sonnet-5-5',
  check_effort: 'medium',
  check_concurrency: 3,
  prospectus_keywords: ['中文產品說明書', '產品說明書'],
  notice_keywords: ['中文投資人須知', '投資人須知'],
  check_types: ['FCN'],
  chat_model: 'claude-sonnet-5-5',
  chat_effort: 'low',
  chat_system_prompt: '你是一位專業、精簡的助理，使用繁體中文回答。',
  monthly_budget_usd: 0,
  pricing: DEFAULT_PRICING
};

var EFFORT_CHOICES = ['low', 'medium', 'high', 'xhigh', 'max'];
var USAGE_HEADERS = ['時間', '功能', '模型', '輸入', '輸出', '快取寫入', '快取讀取', '費用USD', '成功', '備註'];

/* ═════════════ API 進入點 ═════════════ */

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return jsonOut_({ ok: true, data: '文件核對工作台後端運作中' });
}

/**
 * 前端送 { action, token, args }（Content-Type 用 text/plain，避免 CORS 預檢）
 * 回傳 { ok: true, data } 或 { ok: false, error, auth }（auth=true 代表需要重新輸入密碼）
 */
function doPost(e) {
  var actions = {
    bootstrap: getBootstrap, saveSettings: saveSettings, testConnection: testConnection,
    runCheckTask: runCheckTask, previewPrompts: previewPrompts, fetchClosePrices: fetchClosePrices, chat: chat,
    getUsage: getUsage, clearUsage: clearUsage
  };
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (req.action === 'login') return jsonOut_({ ok: true, data: login_(req.args && req.args.password) });
    if (!checkToken_(req.token)) return jsonOut_({ ok: false, auth: true, error: '請輸入密碼（密碼可能已變更）' });
    var fn = actions[req.action];
    if (!fn) return jsonOut_({ ok: false, error: '未知的動作：' + req.action });
    return jsonOut_({ ok: true, data: fn(req.args) });
  } catch (err) {
    return jsonOut_({ ok: false, error: err.message || String(err) });
  }
}

/* ═════════════ 密碼 ═════════════ */

var LOGIN_MAX_FAILS = 10;      // 15 分鐘內密碼錯幾次就暫停登入
var LOGIN_LOCK_SECONDS = 900;

/** 登入憑證 = SHA-256(密碼 + 隨機鹽)。瀏覽器只存這串憑證，不存密碼；改密碼後舊憑證自動失效 */
function expectedToken_() {
  var props = PropertiesService.getScriptProperties();
  var pw = props.getProperty('APP_PASSWORD');
  if (!pw) return null;
  var salt = props.getProperty('TOKEN_SALT');
  if (!salt) { salt = Utilities.getUuid(); props.setProperty('TOKEN_SALT', salt); }
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, pw + '|' + salt, Utilities.Charset.UTF_8);
  return bytes.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

function checkToken_(token) {
  var want = expectedToken_();
  return !!want && typeof token === 'string' && token === want;
}

function login_(password) {
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('APP_PASSWORD')) throw new Error('後端尚未設定密碼：請在 Apps Script 指令碼屬性新增 APP_PASSWORD。');
  var cache = CacheService.getScriptCache();
  var fails = parseInt(cache.get('login_fails') || '0', 10);
  if (fails >= LOGIN_MAX_FAILS) throw new Error('密碼錯誤次數過多，請 15 分鐘後再試。');
  if (String(password || '') !== props.getProperty('APP_PASSWORD')) {
    cache.put('login_fails', String(fails + 1), LOGIN_LOCK_SECONDS);
    throw new Error('密碼錯誤');
  }
  return { token: expectedToken_() };
}

/* ═════════════ 設定 ═════════════ */

function loadSettings_() {
  var props = PropertiesService.getScriptProperties();
  var saved = {};
  try { saved = JSON.parse(props.getProperty('SETTINGS') || '{}'); } catch (e) { saved = {}; }
  var s = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
  Object.keys(saved).forEach(function (k) { if (k in DEFAULT_SETTINGS) s[k] = saved[k]; });
  // 新增的模型價格也補進去
  var pricing = JSON.parse(JSON.stringify(DEFAULT_PRICING));
  Object.keys(saved.pricing || {}).forEach(function (m) { pricing[m] = saved.pricing[m]; });
  s.pricing = pricing;
  return s;
}

function apiKey_() {
  return PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY') || '';
}

/** 前端開啟時呼叫：設定（不含 key）＋ 本月用量 */
function getBootstrap() {
  var s = loadSettings_();
  s.api_key_set = !!apiKey_();
  s.model_choices = Object.keys(s.pricing);
  s.effort_choices = EFFORT_CHOICES;
  s.prompt_version = PROMPT_VERSION;
  s.check_tasks = getCheckTaskList();
  s.usage_pill = usagePill_();
  return s;
}

function saveSettings(changes) {
  var s = loadSettings_();
  Object.keys(changes || {}).forEach(function (k) { if (k in DEFAULT_SETTINGS) s[k] = changes[k]; });
  s.check_concurrency = Math.max(1, Math.min(10, parseInt(s.check_concurrency, 10) || 3));
  s.monthly_budget_usd = Math.max(0, parseFloat(s.monthly_budget_usd) || 0);
  PropertiesService.getScriptProperties().setProperty('SETTINGS', JSON.stringify(s));
  return getBootstrap();
}

/** 用免費的 Models API 確認 key 可用，不花 token */
function testConnection() {
  var key = apiKey_();
  if (!key) return { ok: false, message: '尚未設定 API key：請到 Apps Script「專案設定 → 指令碼屬性」新增 ANTHROPIC_API_KEY。' };
  var model = loadSettings_().check_model;
  var res = UrlFetchApp.fetch('https://api.anthropic.com/v1/models/' + encodeURIComponent(model), {
    method: 'get', muteHttpExceptions: true,
    headers: { 'x-api-key': key, 'anthropic-version': API_VERSION }
  });
  if (res.getResponseCode() === 200) {
    var info = JSON.parse(res.getContentText());
    return { ok: true, message: '連線成功，可使用模型：' + (info.display_name || model) };
  }
  return { ok: false, message: friendlyError_(res.getResponseCode(), res.getContentText()) };
}

/* ═════════════ Claude 呼叫 ═════════════ */

function friendlyError_(code, body) {
  var msg = '';
  try { msg = JSON.parse(body).error.message; } catch (e) { msg = String(body).slice(0, 300); }
  if (code === 401) return 'API key 無效，請到 Apps Script 指令碼屬性確認 ANTHROPIC_API_KEY。';
  if (code === 403) return '這個 API key 沒有使用此模型的權限。';
  if (code === 404) return '找不到指定的模型，請到設定頁確認模型名稱。';
  if (code === 413) return '檔案太大，超過 API 單次請求上限。';
  if (code === 429) return '超過 API 速率限制（重試後仍失敗），請降低同時處理數量或稍後再試。';
  if (code === 400) return '請求內容有誤：' + msg;
  if (code === 529) return 'Claude API 目前過載，請稍後再試。';
  return 'API 錯誤（' + code + '）：' + msg;
}

/**
 * 送出一次 Messages API 請求並記錄用量。
 * GAS 的 UrlFetchApp 不支援串流，所以等整個回覆完成才回傳。
 * opts: { feature, model, effort, system, messages, max_tokens, format, note }
 */
function callClaude_(opts) {
  var key = apiKey_();
  if (!key) throw new Error('尚未設定 API key：請到 Apps Script「專案設定 → 指令碼屬性」新增 ANTHROPIC_API_KEY。');
  var settings = loadSettings_();

  var body = {
    model: opts.model,
    max_tokens: opts.max_tokens || 16000,
    system: opts.system,
    messages: opts.messages,
    output_config: { effort: opts.effort || 'medium' }
  };
  if (opts.format) body.output_config.format = opts.format;
  var headers = { 'x-api-key': key, 'anthropic-version': API_VERSION };
  if (FALLBACK_MODELS.indexOf(opts.model) >= 0) {
    body.fallbacks = 'default';
    headers['anthropic-beta'] = FALLBACK_BETA;
  }

  var res, code, text;
  // 429 / 5xx 自動重試（指數退避）
  for (var attempt = 0; attempt < 4; attempt++) {
    try {
      res = UrlFetchApp.fetch(API_URL, {
        method: 'post', contentType: 'application/json', headers: headers,
        payload: JSON.stringify(body), muteHttpExceptions: true
      });
    } catch (e) {
      recordUsage_(opts.feature, opts.model, {}, settings.pricing, false, (opts.note || '') + ' 連線失敗：' + e.message);
      throw new Error('呼叫 Claude API 失敗：' + e.message + '（若訊息是逾時，請把設定頁的思考深度調低，或把核對拆成更小的任務）');
    }
    code = res.getResponseCode();
    text = res.getContentText();
    if (code === 429 || code === 500 || code === 502 || code === 503 || code === 529) {
      Utilities.sleep(Math.min(30000, 2000 * Math.pow(2, attempt)));
      continue;
    }
    break;
  }
  if (code !== 200) {
    var err = friendlyError_(code, text);
    recordUsage_(opts.feature, opts.model, {}, settings.pricing, false, (opts.note || '') + ' ' + err);
    throw new Error(err);
  }

  var msg = JSON.parse(text);
  var usage = usageDict_(msg.usage);
  var cost = recordUsage_(opts.feature, msg.model || opts.model, usage, settings.pricing,
    msg.stop_reason !== 'refusal', opts.note || '');
  if (msg.stop_reason === 'refusal') {
    var cat = msg.stop_details && msg.stop_details.category;
    throw new Error('模型拒絕處理這個請求（類別：' + (cat || '未提供') + '）。');
  }
  if (msg.stop_reason === 'max_tokens') {
    throw new Error('回覆超過長度上限被截斷，請把核對拆成較小的任務。');
  }
  var notice = (msg.content || []).some(function (b) { return b.type === 'fallback'; })
    ? '原模型拒絕，已由備援模型回覆' : '';
  return { message: msg, usage: usage, cost: cost, notice: notice };
}

function usageDict_(u) {
  u = u || {};
  return {
    input_tokens: u.input_tokens || 0,
    output_tokens: u.output_tokens || 0,
    cache_write_tokens: u.cache_creation_input_tokens || 0,
    cache_read_tokens: u.cache_read_input_tokens || 0
  };
}

function messageText_(msg) {
  return (msg.content || []).filter(function (b) { return b.type === 'text'; })
    .map(function (b) { return b.text; }).join('');
}

/* ═════════════ 文件核對 ═════════════ */

/**
 * 前端對每個商品、每個檢核任務呼叫一次。
 * req: { code, taskId, row: {表頭: 值}, prospectus: {name, data(base64)}, notice: {name, data} }
 */
function runCheckTask(req) {
  var settings = loadSettings_();
  var task = buildCheckTask(req.taskId, req.code, req.row);
  var content = [
    pdfBlock_(req.prospectus, '產品說明書：' + req.prospectus.name, false),
    // 快取放在最後一份文件：同一商品的第二個任務會直接讀快取，不重複付全額
    pdfBlock_(req.notice, '投資人須知：' + req.notice.name, true),
    { type: 'text', text: task.instruction }
  ];
  var out = callClaude_({
    feature: 'check', model: settings.check_model, effort: settings.check_effort,
    system: CHECK_SYSTEM_PROMPT, messages: [{ role: 'user', content: content }],
    max_tokens: 16000, format: CHECK_RESULT_FORMAT, note: req.code + ' ' + task.name
  });
  var parsed = JSON.parse(messageText_(out.message));
  return {
    taskId: req.taskId, taskName: task.name,
    results: parsed.results || [], underlyings: parsed.underlyings || [],
    isin_found: parsed.isin_found || [], tdcc_found: parsed.tdcc_found || [],
    model: out.message.model, usage: out.usage, cost: out.cost, notice: out.notice,
    // 實際送出的 prompt，給前端「查看 Prompt」用
    prompt: { system: CHECK_SYSTEM_PROMPT, instruction: task.instruction, model: settings.check_model,
      effort: settings.check_effort, attachments: [req.prospectus.name, req.notice.name], version: PROMPT_VERSION }
  };
}

/** 不呼叫 Claude，只組出會送出的 prompt（給前端在送出前預覽） */
function previewPrompts(req) {
  var settings = loadSettings_();
  return {
    system: CHECK_SYSTEM_PROMPT, model: settings.check_model, effort: settings.check_effort, version: PROMPT_VERSION,
    tasks: CHECK_TASKS.map(function (t) {
      var built = buildCheckTask(t.id, req.code, req.row);
      return { id: t.id, name: built.name, instruction: built.instruction };
    })
  };
}

function pdfBlock_(file, title, cache) {
  var block = {
    type: 'document', title: title,
    source: { type: 'base64', media_type: 'application/pdf', data: file.data }
  };
  if (cache) block.cache_control = { type: 'ephemeral' };
  return block;
}

/** 前端開始核對時先取得要跑哪些任務 */
function getCheckTaskList() {
  return CHECK_TASKS.map(function (t) { return { id: t.id, name: t.name }; });
}

/* ═════════════ Yahoo Finance 收盤價 ═════════════ */

/**
 * 把 Excel 的標的代碼轉成 Yahoo 代碼：
 *   AAPL US → AAPL、BRK/B US → BRK-B、7011 JP → 7011.T、9988 HK → 9988.HK、700 HK → 0700.HK
 */
function toYahooSymbol(code) {
  var m = String(code || '').trim().toUpperCase().match(/^(\S+)\s+(\S+)$/);
  if (!m) return null;
  var root = m[1].replace(/\//g, '-'), mkt = m[2];
  var suffix = {
    US: '', UN: '', UW: '', UQ: '', UP: '', UA: '', UR: '', UV: '',
    JP: '.T', JT: '.T', HK: '.HK', TT: '.TW', KS: '.KS', AU: '.AX', LN: '.L',
    GY: '.DE', FP: '.PA', NA: '.AS', SM: '.MC', IM: '.MI', SW: '.SW', CN: '.TO', SP: '.SI'
  };
  if (!(mkt in suffix)) return null;
  if (mkt === 'HK') root = ('0000' + root.replace(/^0+/, '')).slice(-4);
  return root + suffix[mkt];
}

/**
 * 批次抓收盤價。items: [{ ticker: 'DELL US', date: '2026/12/09' }]
 * 回傳 { 'DELL US|2026/12/09': { symbol, date, close, prevDate, prevClose, error } }
 * close = 該交易所當地日期 date 當天的收盤價；prevClose = 前一個交易日收盤價。
 */
function fetchClosePrices(items) {
  var out = {};
  var reqs = [], keys = [];
  (items || []).forEach(function (it) {
    var key = it.ticker + '|' + it.date;
    if (out[key] || keys.indexOf(key) >= 0) return;
    var sym = toYahooSymbol(it.ticker);
    if (!sym) { out[key] = { error: '無法轉換成 Yahoo 代碼' }; return; }
    var d = parseDate_(it.date);
    if (!d) { out[key] = { symbol: sym, error: '日期格式無法辨識：' + it.date }; return; }
    var p1 = Math.floor(d.getTime() / 1000) - 14 * 86400, p2 = Math.floor(d.getTime() / 1000) + 3 * 86400;
    keys.push(key);
    reqs.push({ key: key, sym: sym, date: d, url: '/v8/finance/chart/' + encodeURIComponent(sym) +
      '?interval=1d&period1=' + p1 + '&period2=' + p2 });
  });
  var hosts = ['https://query1.finance.yahoo.com', 'https://query2.finance.yahoo.com'];
  var pending = reqs;
  for (var h = 0; h < hosts.length && pending.length; h++) {
    if (h > 0) Utilities.sleep(1500);
    var responses = UrlFetchApp.fetchAll(pending.map(function (r) {
      return { url: hosts[h] + r.url, muteHttpExceptions: true, headers: { 'User-Agent': 'Mozilla/5.0' } };
    }));
    var retry = [];
    responses.forEach(function (res, i) {
      var r = pending[i];
      if (res.getResponseCode() !== 200) {
        if (h + 1 < hosts.length) retry.push(r);
        else out[r.key] = { symbol: r.sym, error: 'Yahoo 回應 ' + res.getResponseCode() };
        return;
      }
      out[r.key] = pickClose_(r.sym, r.date, JSON.parse(res.getContentText()));
    });
    pending = retry;
  }
  return out;
}

function pickClose_(sym, target, data) {
  try {
    var r = data.chart.result[0];
    var off = r.meta.gmtoffset || 0;
    var ts = r.timestamp || [], closes = (r.indicators.quote[0] || {}).close || [];
    var targetStr = fmtDate_(target);
    var rows = [];
    for (var i = 0; i < ts.length; i++) {
      rows.push({ date: fmtDate_(new Date((ts[i] + off) * 1000)), close: closes[i] });
    }
    // 最新一天的日K有時還沒有 close，改用 regularMarketPrice（當天收盤後就是收盤價）
    if (r.meta.regularMarketTime && r.meta.regularMarketPrice != null) {
      var rmDate = fmtDate_(new Date((r.meta.regularMarketTime + off) * 1000));
      rows.forEach(function (row) { if (row.date === rmDate && row.close == null) row.close = r.meta.regularMarketPrice; });
    }
    rows = rows.filter(function (row) { return row.close != null; });
    var hit = null, prev = null;
    rows.forEach(function (row) {
      if (row.date === targetStr) hit = row;
      if (row.date < targetStr) prev = row;
    });
    var result = { symbol: sym, date: targetStr, close: hit ? round4_(hit.close) : null,
      prevDate: prev ? prev.date : null, prevClose: prev ? round4_(prev.close) : null };
    if (!hit) result.error = targetStr + ' 沒有收盤價（非交易日或尚未收盤）';
    return result;
  } catch (e) {
    return { symbol: sym, error: 'Yahoo 資料格式無法解析' };
  }
}

function round4_(n) { return Math.round(n * 10000) / 10000; }

function parseDate_(s) {
  var m = String(s || '').match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
  if (!m) return null;
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
}

function fmtDate_(d) {
  return d.getUTCFullYear() + '/' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '/' + ('0' + d.getUTCDate()).slice(-2);
}

/* ═════════════ AI 助理 ═════════════ */

/** messages：前端保存的完整對話（含圖片、PDF、文字檔內容） */
function chat(messages) {
  var settings = loadSettings_();
  var out = callClaude_({
    feature: 'chat', model: settings.chat_model, effort: settings.chat_effort,
    system: settings.chat_system_prompt, messages: messages, max_tokens: 16000,
    note: '對話第 ' + Math.ceil(messages.length / 2) + ' 輪'
  });
  return {
    content: out.message.content, text: messageText_(out.message),
    model: out.message.model, usage: out.usage, cost: out.cost, notice: out.notice
  };
}

/* ═════════════ 用量紀錄（存在一份 Google 試算表） ═════════════ */

function usageSheet_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('USAGE_SHEET_ID');
  var ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create('文件核對工作台_API用量紀錄');
    props.setProperty('USAGE_SHEET_ID', ss.getId());
    var sh0 = ss.getSheets()[0];
    sh0.setName('usage');
    sh0.appendRow(USAGE_HEADERS);
    sh0.setFrozenRows(1);
  }
  return ss.getSheetByName('usage') || ss.getSheets()[0];
}

function estimateCost_(model, usage, pricing) {
  var p = pricing[model];
  if (!p) return 0;
  return (usage.input_tokens * p.input + usage.output_tokens * p.output +
    usage.cache_write_tokens * p.cache_write + usage.cache_read_tokens * p.cache_read) / 1e6;
}

function recordUsage_(feature, model, usage, pricing, ok, note) {
  usage = usageDict_({
    input_tokens: usage.input_tokens, output_tokens: usage.output_tokens,
    cache_creation_input_tokens: usage.cache_write_tokens, cache_read_input_tokens: usage.cache_read_tokens
  });
  var cost = estimateCost_(model, usage, pricing);
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    usageSheet_().appendRow([
      Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm:ss'), feature, model,
      usage.input_tokens, usage.output_tokens, usage.cache_write_tokens, usage.cache_read_tokens,
      cost, ok ? 'Y' : 'N', String(note || '').slice(0, 300)
    ]);
  } catch (e) {
    console.error('用量紀錄寫入失敗：' + e.message);
  } finally {
    lock.releaseLock();
  }
  return cost;
}

function readUsageRows_() {
  var sh = usageSheet_();
  var n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, USAGE_HEADERS.length).getValues().map(function (r) {
    var ts = r[0] instanceof Date ? Utilities.formatDate(r[0], 'Asia/Taipei', 'yyyy-MM-dd HH:mm:ss') : String(r[0]);
    return {
      ts: ts, feature: r[1], model: r[2], input_tokens: +r[3] || 0, output_tokens: +r[4] || 0,
      cache_write_tokens: +r[5] || 0, cache_read_tokens: +r[6] || 0, cost_usd: +r[7] || 0,
      ok: r[8] === 'Y', note: r[9]
    };
  });
}

function emptyAgg_() {
  return { calls: 0, input_tokens: 0, output_tokens: 0, cache_write_tokens: 0, cache_read_tokens: 0, cost_usd: 0 };
}

function addAgg_(a, r) {
  a.calls++; a.input_tokens += r.input_tokens; a.output_tokens += r.output_tokens;
  a.cache_write_tokens += r.cache_write_tokens; a.cache_read_tokens += r.cache_read_tokens; a.cost_usd += r.cost_usd;
}

function getUsage() {
  var rows = readUsageRows_();
  var now = new Date();
  var today = Utilities.formatDate(now, 'Asia/Taipei', 'yyyy-MM-dd');
  var month = today.slice(0, 7);
  var since = Utilities.formatDate(new Date(now.getTime() - 29 * 86400000), 'Asia/Taipei', 'yyyy-MM-dd');
  var all = emptyAgg_(), mon = emptyAgg_(), day = emptyAgg_();
  var byDay = {}, byFeature = {}, byModel = {};
  rows.forEach(function (r) {
    var d = r.ts.slice(0, 10);
    addAgg_(all, r);
    if (d.slice(0, 7) === month) addAgg_(mon, r);
    if (d === today) addAgg_(day, r);
    if (d >= since) { byDay[d] = byDay[d] || emptyAgg_(); addAgg_(byDay[d], r); }
    byFeature[r.feature] = byFeature[r.feature] || emptyAgg_(); addAgg_(byFeature[r.feature], r);
    byModel[r.model] = byModel[r.model] || emptyAgg_(); addAgg_(byModel[r.model], r);
  });
  var toList = function (obj, key) {
    return Object.keys(obj).map(function (k) { var o = obj[k]; o[key] = k; return o; })
      .sort(function (a, b) { return b.cost_usd - a.cost_usd; });
  };
  return {
    all_time: all, this_month: mon, today: day,
    by_day: Object.keys(byDay).sort().map(function (k) { var o = byDay[k]; o.day = k; return o; }),
    by_feature: toList(byFeature, 'feature'), by_model: toList(byModel, 'model'),
    recent: rows.slice(-50).reverse(),
    monthly_budget_usd: loadSettings_().monthly_budget_usd,
    sheet_url: usageSheet_().getParent().getUrl()
  };
}

function usagePill_() {
  try {
    var u = getUsage();
    return { this_month: u.this_month.cost_usd, budget: u.monthly_budget_usd };
  } catch (e) {
    return { this_month: 0, budget: 0 };
  }
}

function clearUsage() {
  var sh = usageSheet_();
  if (sh.getLastRow() > 1) sh.deleteRows(2, sh.getLastRow() - 1);
  return true;
}
