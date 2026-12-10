/**
 * ════════════════════════════════════════════════════════════════
 *  文件核對用的 prompt（要調整核對規則改這個檔案）
 * ════════════════════════════════════════════════════════════════
 *
 * 流程：前端對 Excel 每一列「商品細項 = FCN」的商品，依序送出 CHECK_TASKS 裡的每個任務。
 * 每個任務都附上同一商品的「中文產品說明書」和「中文投資人須知」兩份 PDF，
 * 第二個任務起會讀取 prompt 快取，不會重複付兩份 PDF 的全額。
 *
 * 期初價格和 Yahoo 收盤價的比對、KO/KI/執行價價格的算術檢查，在前端用程式算（Script.html），
 * Claude 只負責把文件裡的連結標的表格抽出來，數字比對交給程式，比較不會出錯。
 *
 * 改了 prompt 請順手把 PROMPT_VERSION 加一，用量紀錄比較好追。
 */

var PROMPT_VERSION = 'FCN-v3';

/* Excel 欄位：key → 可接受的表頭名稱（不分大小寫、忽略空白） */
var FIELD_HEADERS = {
  code: ['產品編號'],
  isin: ['ISIN', 'ISIN CODE'],
  type: ['商品細項'],
  currency: ['幣別'],
  tenor: ['商品天期(M)', '商品天期'],
  coupon: ['配息年率(%)', '配息年率'],
  freq: ['配息頻率'],
  strike: ['STRIKE', '履約價'],
  ki: ['KI', '下限價'],
  kiType: ['KI觀察頻率'],
  ko: ['KO', '提前出場價'],
  koFreq: ['KO評價頻率'],
  koLock: ['KO閉鎖期'],
  koMemory: ['KO記憶方式'],
  u1: ['標的1'], u2: ['標的2'], u3: ['標的3'], u4: ['標的4'], u5: ['標的5'],
  uf: ['UF'],
  tradeDate: ['申購交易日'],
  issueDate: ['發行日'],
  valuationDate: ['評價日'],
  maturityDate: ['到期日']
};

/** 從 Excel 一列（{表頭: 值}）依 key 取值 */
function fieldValue(row, key) {
  var norm = function (s) { return String(s).replace(/\s/g, '').toUpperCase(); };
  var wanted = FIELD_HEADERS[key].map(norm);
  var keys = Object.keys(row);
  for (var i = 0; i < keys.length; i++) {
    if (wanted.indexOf(norm(keys[i])) >= 0) return String(row[keys[i]] == null ? '' : row[keys[i]]).trim();
  }
  return '';
}

/* ───────────── 共用的系統提示（保持固定內容，才吃得到 prompt 快取） ───────────── */

var CHECK_SYSTEM_PROMPT = [
  '你是台灣境外結構型商品（FCN，固定配息股權連結商品）的文件審核人員。',
  '你會收到同一個商品的兩份 PDF：「中文產品說明書」與「中文投資人須知」，以及這個商品在系統中的商品條件（來自 Excel）。',
  '你的工作是逐項核對文件內容與商品條件是否一致，並找出兩份文件之間互相矛盾的地方。',
  '',
  '共通判斷原則：',
  '1. 兩份文件都要看。同一個條件在文件中出現多次（例如條款本文、表格、情境分析、商品名稱），每一處都要一致；任何一處寫錯就是「不一致」。',
  '2. 數值意思相同就算一致，不要求格式完全相同：40.90 與 40.9000%、65 與 65.00%、2026/12/09 與 2026年12月09日、USD 與 美元 都算一致。',
  '3. 兩份文件都是給客戶看的，只要「其中一份」有寫出這個條件且正確，另一份沒寫（或只寫「請見中文產品說明書」、只列範圍如費用 0%~5%）就不算錯，狀態填「一致」。' +
    '判斷重點是：有寫的地方都不能寫錯、兩份文件不能互相矛盾。',
  '4. 只有兩份文件都找不到該條件時，狀態才填「文件未提及」。',
  '5. 狀態為「一致」時 explanation 留空；「不一致」或「文件未提及」時，explanation 用一句繁體中文寫出哪裡錯，例如「說明書第5頁到期日寫2027/06/21，Excel 為2027/06/22」。',
  '6. prospectus_text / notice_text 各引用文件中最關鍵的一小段原文（30 字以內），該文件沒有提到就留空。page 寫說明書頁碼（文件頁尾印的頁碼），需要時可寫「說明書p.5、須知p.2」。',
  '7. document 欄位填「問題出在哪份文件」：只有說明書錯填「產品說明書」、只有須知錯填「投資人須知」、兩份都錯或兩份互相矛盾填「兩份文件」、一致時填「無」。',
  '8. 每個要求核對的欄位都必須回傳剛好一筆結果，field 填欄位名稱、expected 填 Excel 值。',
  '9. 不要猜測。看不清楚或無法判斷時，狀態填「文件未提及」並在 explanation 說明原因。'
].join('\n');

/* ───────────── 每個欄位的核對規則 ───────────── */

function couponPeriodMonths_(freq) {
  var m = String(freq).toUpperCase().match(/^(\d+)\s*M$/);
  if (m) return +m[1];
  var map = { 'MONTHLY': 1, 'QUARTERLY': 3, 'SEMI-ANNUAL': 6, 'ANNUAL': 12, '每月': 1, '每季': 3, '每半年': 6, '每年': 12 };
  return map[String(freq).toUpperCase()] || null;
}

function round_(n, d) { var f = Math.pow(10, d); return Math.round(n * f) / f; }

/** 每個欄位回傳 { field, value, rule }，rule 是給 Claude 的核對方式 */
var FIELD_RULES = {
  code: function (v) {
    return '文件中的商品代號（例如「受託或銷售機構商品代號」「受託機構商品代號」）必須是 ' + v + '。';
  },
  currency: function (v) {
    return '幣別代碼對照：USD=美元、EUR=歐元、JPY=日圓/日幣、AUD=澳幣、HKD=港幣、CNH/CNY=人民幣、GBP=英鎊、CHF=瑞士法郎。' +
      '核對「計價幣別」、商品名稱中的「X計價」、每單位面額的幣別、各項給付「以X為計價單位給付」都必須是 ' + v + '。' +
      '連結標的的期初價格幣別（例如日股用日圓）不在此項核對範圍。';
  },
  tenor: function (v) {
    return '商品天期為 ' + v + ' 個月。核對「商品年期」以及商品中、英文名稱中的天期（例如「6個月」「6-month」）。' +
      '另外確認發行日到到期日大約是 ' + v + ' 個月（差幾天屬正常，差超過半個月才算不一致）。';
  },
  coupon: function (v, row) {
    var months = couponPeriodMonths_(fieldValue(row, 'freq'));
    var annual = parseFloat(v);
    var hint = '';
    if (months && !isNaN(annual)) {
      hint = '依配息頻率每期 ' + months + ' 個月，每期配息率應約為 ' + annual + '% × ' + months + ' / 12 = ' +
        round_(annual * months / 12, 6) + '%（文件可能四捨五入到小數第 4 位，例如 ' + round_(annual * months / 12, 4) + '%）。';
    }
    return '配息年率為 ' + v + '%。核對文件中的「年率」數字（例如「年率 40.9000%」）必須相同，' +
      '並核對每期「配息率」與年率是否相符。' + hint +
      '情境分析裡使用的配息率也要與每期配息率相同。（情境分析的平均年化報酬率不用核對。）';
  },
  freq: function (v, row) {
    var months = couponPeriodMonths_(v);
    var tenor = parseFloat(fieldValue(row, 'tenor'));
    var periods = months && tenor ? Math.round(tenor / months) : null;
    return '配息頻率為 ' + v + '（1M=每月、3M=每季、6M=每半年、12M=每年）。' +
      '核對產品說明書中的配息週期表：相鄰配息日間隔應約為 ' + (months || '?') + ' 個月' +
      (periods ? '，配息週期總數應為 ' + periods + ' 期（天期 ' + tenor + ' 個月 ÷ ' + months + '）' : '') +
      '；若文件文字描述配息頻率（例如「每月配息」），也必須相符。';
  },
  uf: function (v) {
    return 'UF 為申購通路服務費，Excel 值 ' + v + ' 代表每單位面額的 ' + v + '%。' +
      '核對產品說明書中「申購通路服務費為每單位面額的 X%」（通常在第四章一般交易事項）必須是 ' + v + '%；' +
      '若文件同時寫出金額（例如「或40.00美元」），金額應等於每單位面額 × ' + v + '%。' +
      '費用表中通路服務費只寫範圍（例如 0%~5%）不算錯，但 ' + v + '% 必須落在該範圍內。';
  },
  tradeDate: function (v) {
    return '申購交易日為 ' + v + '，對應文件中的「訂價日」（也可能寫作交易日、定價日、Trade Date）。兩份文件有寫的地方都要核對。';
  },
  issueDate: function (v) {
    return '發行日為 ' + v + '，對應文件中的「發行日」或「發行日／交割日」。兩份文件有寫的地方都要核對。';
  },
  valuationDate: function (v) {
    return '評價日指最終評價日，為 ' + v + '。核對文件中的「最終評價日」，以及產品說明書配息週期表最後一期標示「（最終評價日）」的日期。';
  },
  maturityDate: function (v) {
    return '到期日為 ' + v + '。核對文件中的「到期日」，以及產品說明書配息週期表最後一期標示「（到期日）」的配息日。';
  },
  strike: function (v) {
    return '履約價（文件稱「執行價」）為期初價格的 ' + v + '%。核對文件中「執行價：連結標的期初價格的 X%」及連結標的表格欄位標題中的百分比，都必須是 ' + v + '%。' +
      '（各標的執行價金額的算術由程式另外檢查，這裡只核對百分比。）';
  },
  ki: function (v, row) {
    var kiType = fieldValue(row, 'kiType').toUpperCase();
    if (!v || kiType === 'NA') {
      return 'Excel 的 KI 為空白或 KI 觀察頻率為 NA，代表本商品沒有下限價（KI）條款。' +
        '文件中不應出現下限價；若文件有下限價或「觸及下限價」的條款，狀態填「不一致」。文件確實沒有下限價時填「一致」。';
    }
    return '下限價（KI）為期初價格的 ' + v + '%。核對文件中「下限價：連結標的期初價格的 X%」及連結標的表格欄位標題中的百分比，都必須是 ' + v + '%。';
  },
  kiType: function (v) {
    var t = String(v).toUpperCase();
    var base = 'KI 觀察頻率為 ' + v + '。';
    if (t === 'EKI') {
      return base + 'EKI 代表只在最終評價日觀察是否低於下限價（到期觀察）。文件的到期贖回條款應以「最終評價日」最差表現標的收盤價是否低於下限價來判斷，' +
        '且不應有「下限價觀察期間每日觀察」或「曾經觸及下限價」的設計；若文件是每日觀察，狀態填「不一致」。';
    }
    if (t === 'AKI') {
      return base + 'AKI 代表從訂價日隔天（或發行日）起，每個交易日都觀察是否觸及下限價，直到最終評價日。' +
        '文件應有下限價觀察期間（每一預定交易日觀察）以及「曾於觀察期間觸及下限價」的條款；若文件只在最終評價日觀察，狀態填「不一致」。' +
        '請在 prospectus_text 引用下限價觀察期間的起訖描述。';
    }
    if (t === 'NA') {
      return base + 'NA 代表沒有下限價條款。到期時應直接以最差表現標的收盤價是否低於執行價決定是否實體交付，文件中不應出現下限價。';
    }
    return base + '請依文件判斷是否與此設定相符。';
  },
  ko: function (v) {
    return '提前出場價（KO，文件稱「自動提前出場價」）為期初價格的 ' + v + '%。核對文件中「自動提前出場價：連結標的之期初價格的 X%」及表格欄位標題中的百分比，都必須是 ' + v + '%。';
  },
  koFreq: function (v) {
    var t = String(v).toUpperCase().replace(/\s/g, '');
    if (t === 'DAILY') {
      return 'KO 評價頻率為 Daily：提前出場觀察期間（可能稱「記憶事件觀察期間」「自動提前出場觀察期間」）內的每一個預定交易日都要觀察。' +
        '文件若只在每期期末或特定評價日觀察，狀態填「不一致」。';
    }
    if (t === 'PERIODEND') {
      return 'KO 評價頻率為 Period end：只在每個配息週期的最後一天（配息週期終止日或自動提前出場評價日）觀察。' +
        '各發行機構對配息區間是否包含最後一天的認定不同，觀察日與配息週期終止日前後相差 3 個營業日以內都算一致，不要因為差一兩天判為錯誤。' +
        '只有文件是觀察期間內「每日」觀察時，狀態才填「不一致」。';
    }
    return 'KO 評價頻率為 ' + v + '，請依文件判斷是否相符。';
  },
  koLock: function (v, row) {
    var n = parseInt(v, 10);
    var freq = String(fieldValue(row, 'koFreq')).toUpperCase().replace(/\s/g, '');
    return 'KO 閉鎖期為 ' + v + '：代表經過 ' + v + ' 個配息週期之後才開始觀察提前出場。' +
      '核對方式：找出提前出場觀察期間的起始日（或第一個自動提前出場評價日），它應等於產品說明書配息週期表中第 ' + n + ' 期的配息週期終止日' +
      '（也就是第 ' + (n + 1) + ' 期的配息週期起始日）。' +
      (freq === 'DAILY' ? '例如閉鎖期 1、每日觀察時，觀察期間應從第 1 期終止日（＝第 2 期起始日）開始。' : '') +
      '若文件有「自動提前出場事件發生於第 X–Y 個配息週期」的配息按比例條款，X 也應等於 ' + (n + 1) + '。' +
      '容許差異：各發行機構對配息區間是否包含最後一天的認定不同，觀察起始日與第 ' + n + ' 期終止日前後相差 3 個營業日以內都算「一致」，不要因為差一兩天判為錯誤。' +
      '只有差距明顯是另一個配息週期（例如晚了約一整期，代表閉鎖期其實是 ' + (n + 1) + '）時才填「不一致」。在 prospectus_text 寫出你找到的觀察起始日。';
  },
  koMemory: function (v) {
    if (String(v).indexOf('無') >= 0) {
      return 'KO 記憶方式為「無記憶」：必須在同一個觀察日，所有連結標的收盤價都大於或等於提前出場價，才發生提前出場。' +
        '文件若有「記憶事件」或「無須於同一預定交易日」的記憶式設計，狀態填「不一致」。';
    }
    return 'KO 記憶方式為「有記憶」：每個連結標的只要曾在觀察期間內任一觀察日收盤價大於或等於提前出場價，就被記住（成為自動提前出場標的），' +
      '所有標的都曾觸及時發生提前出場，不需要同一天。文件應有「記憶事件」及「所有連結標的無須於同一預定交易日」之類的描述，商品名稱通常含「記憶式」。' +
      '若文件要求所有標的在同一天都達到提前出場價，狀態填「不一致」。';
  },
  underlyings: function (v) {
    return '連結標的應為：' + v + '（Excel 用彭博代碼簡寫，US 結尾為美股、JP 為日股、HK 為港股）。' +
      '文件中的彭博代碼交易所後綴可能不同，例如美股 DELL US 在文件可能寫成 DELL UN 或 DELL UW、日股 7011 JP 可能寫成 7011 JT，這些視為同一檔。' +
      '有列出連結標的的文件，標的數量與代碼都必須和 Excel 完全相同（順序不同不算錯），多一檔或少一檔都算「不一致」；某份文件沒有列出標的不算錯。expected 填 Excel 的標的清單。';
  }
};

var FIELD_LABELS = {
  code: '產品編號', currency: '幣別', tenor: '商品天期', coupon: '配息年率', freq: '配息頻率', uf: 'UF',
  tradeDate: '申購交易日', issueDate: '發行日', valuationDate: '評價日', maturityDate: '到期日',
  strike: 'STRIKE', ki: 'KI', kiType: 'KI觀察頻率', ko: 'KO', koFreq: 'KO評價頻率', koLock: 'KO閉鎖期',
  koMemory: 'KO記憶方式', underlyings: '連結標的'
};

/* ───────────── 檢核任務：一個商品拆成兩次呼叫，避免單次太久逾時 ───────────── */

var CHECK_TASKS = [
  {
    id: 'basic', name: '基本條件與日期',
    fields: ['code', 'currency', 'tenor', 'coupon', 'freq', 'uf', 'tradeDate', 'issueDate', 'valuationDate', 'maturityDate'],
    extractUnderlyings: false,
    extractIdentifiers: true
  },
  {
    id: 'structure', name: '結構條款與連結標的',
    fields: ['strike', 'ki', 'kiType', 'ko', 'koFreq', 'koLock', 'koMemory', 'underlyings'],
    extractUnderlyings: true,
    extractIdentifiers: false
  }
];

function underlyingList_(row) {
  return ['u1', 'u2', 'u3', 'u4', 'u5'].map(function (k) { return fieldValue(row, k); }).filter(String);
}

/** 組出一個任務要送給 Claude 的文字 */
function buildCheckTask(taskId, code, row) {
  var task = CHECK_TASKS.filter(function (t) { return t.id === taskId; })[0];
  if (!task) throw new Error('未知的檢核任務：' + taskId);
  // 單一標的：記憶式與否沒有差別（各發行機構寫法不同都合理），不送去核對
  var fields = task.fields.filter(function (key) {
    return !(key === 'koMemory' && underlyingList_(row).length <= 1);
  });
  var lines = fields.map(function (key, i) {
    var value = key === 'underlyings' ? underlyingList_(row).join('、') : fieldValue(row, key);
    return (i + 1) + '. 【' + FIELD_LABELS[key] + '】Excel 值：' + (value === '' ? '（空白）' : value) +
      '\n   核對方式：' + FIELD_RULES[key](value, row);
  });
  var text = '產品編號：' + code + '\n\n請核對以下 ' + fields.length + ' 個欄位，每個欄位回傳一筆結果：\n\n' + lines.join('\n\n');
  if (task.extractIdentifiers) {
    text += '\n\n另外，請在兩份文件中找出 ISIN 與 TDCC 商品代號，逐一列出每一處出現的位置（同一份文件同一頁出現多次只列一次，每份文件最多各列 10 處）：\n' +
      '- isin_found：ISIN 代碼，格式通常是「XS」後面接 10 個數字（例如 XS2947592048），常出現在封面商品名稱下方、「ISIN 代碼」條目等處。' +
      '照抄文件上的原文（不要自行修正），找不到就回傳空陣列。\n' +
      '- tdcc_found：TDCC 商品代號，是 12 位數字（例如 037001024031），文件可能稱為「TDCC商品代號」「集保編號」「集保代號」或只寫「商品代號」。' +
      '注意「受託或銷售機構商品代號」（例如 ' + code + '）不是 TDCC 商品代號，不要列入。照抄原文，找不到就回傳空陣列。\n' +
      '每一筆的 document 填「產品說明書」或「投資人須知」，page 填頁碼，context 引用該處前後約 20 字的原文。';
  } else {
    text += '\n\nisin_found 與 tdcc_found 請回傳空陣列。';
  }
  if (task.extractUnderlyings) {
    text += '\n\n另外，請把兩份文件中的連結標的表格完整抽取到 underlyings：每份文件的每一檔標的各一筆，' +
      'document 填「產品說明書」或「投資人須知」，code 填文件上的彭博代碼原文（例如 DELL UN），name 填中文名稱，' +
      'initial_price / ko_price / ki_price / strike_price 照抄文件上的數字（保留小數位數，不含幣別文字，例如 354.0100；文件沒有該欄位就留空），page 填頁碼。' +
      '每份文件的每一檔標的只抽一次（產品說明書以第一章「主要給付項目」中的表格為準）。' +
      '若同一份文件中不同表格（例如情境分析表格）的期初價格、自動提前出場價、下限價或執行價數字不一樣，請在 KO、KI 或 STRIKE 的結果中列為「不一致」並寫出差異。';
  } else {
    text += '\n\nunderlyings 請回傳空陣列。';
  }
  return { name: task.name, instruction: text };
}

/* ───────────── Claude 回傳格式（structured outputs，保證是合法 JSON） ───────────── */

var CHECK_RESULT_FORMAT = {
  type: 'json_schema',
  schema: {
    type: 'object',
    properties: {
      results: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            field: { type: 'string', description: '欄位名稱' },
            expected: { type: 'string', description: 'Excel 值' },
            status: { type: 'string', enum: ['一致', '不一致', '文件未提及'] },
            document: { type: 'string', enum: ['產品說明書', '投資人須知', '兩份文件', '無'] },
            prospectus_text: { type: 'string', description: '產品說明書原文（簡短）' },
            notice_text: { type: 'string', description: '投資人須知原文（簡短）' },
            page: { type: 'string' },
            explanation: { type: 'string', description: '一句話說明哪裡錯；一致時留空' }
          },
          required: ['field', 'expected', 'status', 'document', 'prospectus_text', 'notice_text', 'page', 'explanation'],
          additionalProperties: false
        }
      },
      underlyings: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            document: { type: 'string', enum: ['產品說明書', '投資人須知'] },
            code: { type: 'string' },
            name: { type: 'string' },
            initial_price: { type: 'string' },
            ko_price: { type: 'string' },
            ki_price: { type: 'string' },
            strike_price: { type: 'string' },
            page: { type: 'string' }
          },
          required: ['document', 'code', 'name', 'initial_price', 'ko_price', 'ki_price', 'strike_price', 'page'],
          additionalProperties: false
        }
      }
    },
    required: ['results', 'underlyings', 'isin_found', 'tdcc_found'],
    additionalProperties: false
  }
};

// ISIN / TDCC 每一處出現的位置
var IDENTIFIER_ITEM_SCHEMA = {
  type: 'object',
  properties: {
    value: { type: 'string', description: '文件上的原文' },
    document: { type: 'string', enum: ['產品說明書', '投資人須知'] },
    page: { type: 'string' },
    context: { type: 'string', description: '前後約 20 字原文' }
  },
  required: ['value', 'document', 'page', 'context'],
  additionalProperties: false
};
CHECK_RESULT_FORMAT.schema.properties.isin_found = { type: 'array', items: IDENTIFIER_ITEM_SCHEMA };
CHECK_RESULT_FORMAT.schema.properties.tdcc_found = { type: 'array', items: IDENTIFIER_ITEM_SCHEMA };
