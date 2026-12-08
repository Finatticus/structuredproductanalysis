/* 旅行工具箱：行李打包清單
 * #/tool/packing              所有旅程的打包進度
 * #/tool/packing/<tripId>     這趟的清單 + 出發須知
 * 清單由 AI 依行程列出（也可以自己加），存在 trip.packing */
(function () {
  const U = TA.u, S = TA.store, E = TA.u.esc, UI = TA.ui;
  const CATS = ['證件與金錢', '電子產品', '衣物', '盥洗保養', '藥品', '其他'];
  const BAGS = { carry: '隨身', check: '託運', '': '未分類' };
  const MUST_CARRY = /行動電源|鋰電池|備用電池|打火機/;

  // ---------- 天氣：取「去年同期」實際氣溫（Open-Meteo 歷史資料，免金鑰） ----------
  async function climate(t) {
    if (!t.startDate) return null;
    const n = Math.min(UI.nDays(t) || 1, 16);
    const md = t.startDate.slice(4);
    let y = +t.startDate.slice(0, 4);
    const limit = U.addDays(U.todayStr(), -6); // 歷史資料約晚 5 天
    while (U.addDays(y + md, n - 1) > limit) y--;
    const s = y + md, e = U.addDays(s, n - 1);
    const seen = new Set();
    const pts = TA.geo.placePoints(t.countries, t.cities, t).filter(p => { const k = p.ll.join(); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 8);
    const avg = a => a.filter(v => v != null).reduce((x, v) => x + v, 0) / Math.max(1, a.filter(v => v != null).length);
    const list = await Promise.all(pts.map(async p => {
      const key = `ta.clim.${p.ll.join()}.${s}.${e}`;
      try { const c = JSON.parse(localStorage.getItem(key) || 'null'); if (c) return c; } catch { }
      try {
        const r = await fetch(`https://archive-api.open-meteo.com/v1/archive?latitude=${p.ll[0]}&longitude=${p.ll[1]}&start_date=${s}&end_date=${e}&daily=temperature_2m_max,temperature_2m_min&timezone=auto`);
        const j = await r.json();
        if (!j?.daily?.temperature_2m_max?.some(v => v != null)) return null;
        const c = { name: p.name, max: Math.round(avg(j.daily.temperature_2m_max)), min: Math.round(avg(j.daily.temperature_2m_min)) };
        try { localStorage.setItem(key, JSON.stringify(c)); } catch { }
        return c;
      } catch { return null; }
    }));
    return { year: y, list: list.filter(Boolean) };
  }

  // ---------- 目的地一定要帶的（入境文件、轉接頭），用整理好的國家資料，不靠 AI 猜 ----------
  function destItems(t) {
    const list = [], plugs = new Set();
    for (const c of t.countries || []) {
      const info = TA.countryInfo.get(c);
      (info?.docs || []).forEach(d => list.push({ ...d, from: c, why: `${c}入境` }));
      const a = TA.countryInfo.adapterNote(info);
      if (a?.need) plugs.add(a.type);
    }
    // 多國合併成一個轉接頭項目；插頭系統不只一種（例如英國 G ＋ 歐陸 C）時建議萬用轉接頭
    const types = [...new Set([...plugs].flatMap(p => p.split('／')))].sort();
    if (types.length) {
      const families = new Set(types.map(x => ('CEFJKL'.includes(x) ? 'EU' : x)));
      list.push({ name: `${families.size > 1 ? '萬用轉接頭' : '轉接頭'}（${types.join('／')} 型）`, cat: '電子產品', bag: 'check', from: '目的地', why: '當地插座和台灣不同' });
    }
    return list;
  }

  // ---------- AI 列清單（由 Apps Script 呼叫 Claude，金鑰不在網站裡） ----------
  /** 給 AI 看的行程文字：不含訂位代號、金額、電話、訂位備註 */
  function tripText(t, clim) {
    const R = TA.rich;
    const out = [`旅程：${t.title}`, `日期：${t.startDate || '未定'} 到 ${t.endDate || '未定'}，共 ${UI.nDays(t) || 1} 天`,
      `國家：${(t.countries || []).join('、')}`];
    if (t.summary) out.push(`簡介：${t.summary}`);
    if (t.tags?.length) out.push(`標籤：${t.tags.join('、')}`);
    if (clim?.list.length) out.push(`去年同期氣溫：${clim.list.map(c => `${c.name} ${c.min}–${c.max}°C`).join('、')}`);
    for (const b of t.bookings || []) {
      if (b.type === 'flight') out.push(`航班：${[b.airline, b.from && b.to ? `${b.from} 到 ${b.to}` : '', b.bag && `行李額度 ${b.bag}`].filter(Boolean).join('，')}`);
      if (b.type === 'car') out.push('有租車自駕');
      if (b.type === 'ticket' && b.name) out.push(`門票／活動：${b.name}${b.when ? `（${b.when.slice(0, 10)}）` : ''}`);
    }
    (t.days || []).forEach((d, i) => {
      out.push('', `D${i + 1} ${d.date || ''} ${d.title || ''}`.trimEnd());
      (d.stops || []).forEach(p => p.name && out.push(`- ${p.time ? p.time + ' ' : ''}${p.name}`));
      // 換行和清單項目之間補空白，文字才不會黏在一起
      const note = R.textOf(String(d.notes || '').replace(/<(br|\/p|\/li|\/h\d|\/tr|\/td)[^>]*>/gi, ' $&'));
      if (note) out.push(`備註：${note}`);
    });
    return out.join('\n');
  }
  /** 打開對話框等 AI 回答，勾選後加入；中途關掉就不會加。清單上還沒有的入境文件和轉接頭也會一起列 */
  function askAI(t, climP, onAdd) {
    const m = U.modal('<div id="pk-ai-body"></div>', { title: 'AI 列行李清單' });
    const body = U.$('#pk-ai-body', m.el);
    const run = async () => {
      body.innerHTML = '<p class="pk-ai-wait" role="status">正在看你的行程，大約 20–60 秒…</p>';
      const mine = (t.packing?.items || []).map(i => i.name);
      const seen = new Set(mine);
      const fresh = x => x.name && !seen.has(x.name) && seen.add(x.name);
      const dest = destItems(t).filter(fresh);
      let list;
      try {
        const clim = await Promise.race([climP, new Promise(r => setTimeout(r, 5000))]);   // 氣溫查太久就不等了
        if (!body.isConnected) return;
        const r = await S.call('packList', { trip: tripText(t, clim), have: [...mine, ...dest.map(x => x.name)] });
        const ai = (r.items || []).map(x => ({ ...x, name: String(x.name || '').trim(), why: String(x.why || '').trim(), from: 'AI' })).filter(fresh);
        if (!mine.length && !ai.length) throw new Error('AI 沒有列出東西，請再試一次');
        list = [...dest, ...ai].map(x => ({ ...x, cat: CATS.includes(x.cat) ? x.cat : '其他' }));
      } catch (e) {
        if (!body.isConnected) return;
        const msg = /未知動作/.test(e.message) ? '雲端程式還是舊版，請先更新 Code.gs 並重新部署（步驟在「設定 → 網站說明 → 行李打包清單」）' : e.message.replace(/^(Error:\s*)+/, '');
        body.innerHTML = `<p>${E(msg)}</p><div class="modal-actions"><button class="btn ghost" data-close>關閉</button><button class="btn primary" id="pk-ai-retry">再試一次</button></div>`;
        U.$('#pk-ai-retry', body).onclick = run;
        return;
      }
      if (!body.isConnected) return;
      if (!list.length) { body.innerHTML = '<p>看完行程，目前的清單已經夠用，沒有要補的。</p><div class="modal-actions"><button class="btn primary" data-close>好</button></div>'; return; }
      body.innerHTML = `<p class="hint">不需要的取消勾選。AI 可能會看錯，入境規定請以出發須知和官方公告為準。</p>
        <div class="pk-ai-list">${CATS.map(cat => {
          const rows = list.map((x, i) => x.cat !== cat ? '' : `<label><input type="checkbox" value="${i}" checked><span><b>${E(x.name)}${x.qty > 1 ? ` × ${+x.qty}` : ''}</b>${x.why ? `<small>${E(x.why)}</small>` : ''}</span></label>`).join('');
          return rows && `<h4>${cat}</h4>${rows}`;
        }).join('')}</div>
        <div class="modal-actions"><button class="btn ghost" data-close>取消</button><button class="btn primary" id="pk-ai-ok">加入清單</button></div>`;
      U.$('#pk-ai-ok', body).onclick = () => {
        const add = U.$$('input:checked', body).map(i => list[+i.value]).map(x => ({
          id: U.uid('k'), name: x.name, cat: x.cat, bag: MUST_CARRY.test(x.name) ? 'carry' : (x.bag in BAGS ? x.bag : ''),
          qty: Math.min(99, Math.max(1, Math.round(+x.qty) || 1)), done: false, back: false, from: x.from, ...(x.why ? { why: x.why } : {}) }));
        m.close(); if (add.length) onAdd(add);
      };
    };
    run();
  }

  // ---------- 出發須知 ----------
  function tzRow(ctry, t) {
    const tz = ctry && TA.countries.tzFor(ctry, t.cities);
    if (!tz) return '';
    const diff = TA.ticker.tzOffsetMin(tz) - TA.ticker.tzOffsetMin(S.settings().homeTz);
    const h = Math.abs(diff) / 60;
    return `<div class="nt-row"><dt>時差</dt><dd>${diff ? `比台灣${diff > 0 ? '快' : '慢'} ${Number.isInteger(h) ? h : h.toFixed(1)} 小時` : '與台灣相同'}　當地現在 ${TA.ticker.fmtTime(tz)}</dd></div>`;
  }
  function noticeHtml(t, clim) {
    const cards = (t.countries || []).map((c, i) => {
      const info = TA.countryInfo.get(c);
      const ctry = TA.countries.find(c);
      const r = ctry ? TA.ticker.rateOf(ctry.cur) : null;
      const base = TA.ticker.rates()?.base || 'TWD';
      const ad = TA.countryInfo.adapterNote(info);
      const row = (k, v) => v ? `<div class="nt-row"><dt>${k}</dt><dd>${v}</dd></div>` : '';
      return `<div class="fold nt${i === 0 ? ' open' : ''}">
        <div class="fold-title">${UI.flag(c)}<span>${E(c)}</span></div>
        <div class="fold-body"><dl class="nt-dl">
          ${info ? `
            ${row('簽證', E(info.visa))}
            ${info.entry?.length ? row('入境手續', `<ul>${info.entry.map(x => `<li>${E(x.t)}${x.url ? ` <a href="${E(x.url)}" target="_blank" rel="noopener">官方網站</a>` : ''}</li>`).join('')}</ul>`) : ''}
            ${row('電源', ad ? E(ad.text) : '')}
            ${row('行車', info.drive ? `靠${info.drive}行駛` : '')}
            ${row('緊急電話', E(info.sos))}
            ${info.tips?.length ? row('注意事項', `<ul>${info.tips.map(x => `<li>${E(x)}</li>`).join('')}</ul>`) : ''}
          ` : row('簽證', `尚未整理這個國家的入境規定，請至 <a href="${TA.countryInfo.BOCA}" target="_blank" rel="noopener">外交部領事事務局</a> 查詢`) + row('行車', ctry ? `靠${ctry.drive}行駛` : '')}
          ${tzRow(ctry, t)}
          ${ctry && ctry.cur !== base ? row('匯率', `${r ? `${r.unit} ${ctry.cur} ≈ <b>${r.text}</b> ${base}` : '載入中'}
            <div class="conv" data-cur="${ctry.cur}" data-rate="${r ? r.val / r.unit : ''}">
              <input type="number" class="cv-a" placeholder="${ctry.cur}" inputmode="decimal"><span>=</span><input type="number" class="cv-b" placeholder="${base}" inputmode="decimal">
            </div>`) : ''}
        </dl></div>
      </div>`;
    }).join('');
    const wx = clim?.list.length ? `<div class="nt-wx"><div class="nt-wx-h">天氣參考<small>${clim.year} 年同期實際氣溫</small></div>
      ${clim.list.map(c => `<div class="nt-wx-r"><span>${E(c.name)}</span><b>${c.min}° — ${c.max}°C</b></div>`).join('')}</div>` : '';
    return `<aside class="pk-notice">
      <h3>出發須知</h3>
      ${wx}
      ${cards || '<p class="muted">這趟旅程還沒有填國家。</p>'}
      <p class="hint nt-foot">以中華民國護照為準，資料整理於 2026 年。入境規定常有變動，出發前請以各國官方網站及 <a href="${TA.countryInfo.BOCA}" target="_blank" rel="noopener">外交部領事事務局</a> 公告為準。</p>
    </aside>`;
  }
  function bindConverter(el) {
    el.addEventListener('input', e => {
      const box = e.target.closest('.conv');
      if (!box || !box.dataset.rate) return;
      const rate = +box.dataset.rate;
      const a = box.querySelector('.cv-a'), b = box.querySelector('.cv-b');
      const fmt = n => (Math.round(n * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 }).replace(/,/g, '');
      if (e.target === a) b.value = a.value === '' ? '' : fmt(+a.value * rate);
      else a.value = b.value === '' ? '' : fmt(+b.value / rate);
    });
  }

  // ---------- 這趟的清單 ----------
  function renderTrip(el, t) {
    let onlyLeft = false, clim = null;
    const save = U.debounce(() => S.upsert(t), 500);
    const head = `<a class="back" href="#/trip/${t.id}">${UI.icon('back', 16)}${E(t.title)}</a>
      <header class="page-head slim"><div class="eyebrow">Packing List</div><h1 class="display">行李打包</h1>
      <p class="lede">${E(t.title)}　${UI.range(t.startDate, t.endDate)}　${UI.nDays(t)} 天</p></header>`;

    function setupHtml() {
      if (S.isGuest()) return '<section class="panel"><p class="muted">這趟旅程還沒有建立行李清單。</p></section>';
      return `<section class="panel pk-setup">
        <h3>建立這趟的清單</h3>
        <p>AI 會看過這趟的天數、天氣和每天的行程，列出要帶的東西，你再勾選要留哪些。</p>
        <p class="hint">會把每日行程和備註傳給 Claude，每次約台幣 3–4 元。</p>
        <div class="add-row"><button class="btn primary" data-act="gen">讓 AI 列清單</button><button class="btn ghost" data-act="blank">自己列</button></div>
      </section>`;
    }

    function listHtml() {
      const p = t.packing, key = p.mode === 'back' ? 'back' : 'done';
      const items = p.items;
      const n = items.filter(x => x[key]).length;
      const carry = items.filter(x => x.bag === 'carry').length, check = items.filter(x => x.bag === 'check').length;
      return `<section class="pk-list">
        <div class="pk-bar">
          <div class="tabs-text"><button data-mode="go" class="${key === 'done' ? 'on' : ''}">去程打包</button><button data-mode="back" class="${key === 'back' ? 'on' : ''}">回程檢查</button></div>
          <label class="mini-check"><input type="checkbox" id="pk-left" ${onlyLeft ? 'checked' : ''}>只看未完成</label>
        </div>
        <div class="pk-progress">
          <div class="pk-count"><b>${n}</b> / ${items.length}<span>${key === 'back' ? '回程已收好' : '已打包'}</span></div>
          <div class="bar"><i style="width:${items.length ? n / items.length * 100 : 0}%"></i></div>
          <div class="pk-sum">隨身 ${carry}　託運 ${check}${items.length - carry - check ? `　未分類 ${items.length - carry - check}` : ''}</div>
        </div>
        <form class="pk-add">
          <input type="text" id="pk-name" placeholder="新增項目，例如：相機" required>
          <select id="pk-cat">${CATS.map(c => `<option>${c}</option>`).join('')}</select>
          <select id="pk-bag"><option value="carry">隨身</option><option value="check">託運</option><option value="">未分類</option></select>
          <button class="btn" type="submit">${UI.icon('plus', 16)}加入</button>
        </form>
        ${CATS.map(cat => {
          const list = items.filter(x => x.cat === cat && (!onlyLeft || !x[key]));
          if (!list.length) return '';
          const all = items.filter(x => x.cat === cat);
          return `<div class="pk-group"><div class="pk-gh"><span>${cat}</span><small>${all.filter(x => x[key]).length} / ${all.length}</small></div>
            ${list.map(x => `<div class="pk-item${x[key] ? ' on' : ''}" data-id="${x.id}">
              <button class="pk-cb" data-act="tick" aria-label="勾選"></button>
              <input class="pk-n" value="${E(x.name)}" data-f="name">
              <div class="pk-qty"><button data-act="minus" aria-label="減少">−</button><span>${x.qty}</span><button data-act="plus" aria-label="增加">+</button></div>
              <button class="pk-bag b-${x.bag || 'none'}" data-act="bag" title="切換隨身／託運">${BAGS[x.bag || '']}</button>
              <button class="icon-btn pk-del" data-act="del" title="移除">${UI.icon('x', 14)}</button>
            </div>${x.why ? `<p class="pk-why">${E(x.why)}</p>` : ''}${MUST_CARRY.test(x.name) ? '<p class="pk-warn">鋰電池類禁止託運，請放隨身行李</p>' : ''}`).join('')}
          </div>`;
        }).join('')}
        ${onlyLeft && items.every(x => x[key]) ? '<p class="empty-box">全部完成了，一路順風。</p>' : ''}
        <div class="add-row pk-tools">
          <button class="btn sm ghost" data-act="ai">讓 AI 補清單</button>
          <button class="btn sm ghost" data-act="reset">清除${key === 'back' ? '回程' : '去程'}勾選</button>
          <button class="btn sm ghost" data-act="remove">刪除整份清單</button>
        </div>
      </section>`;
    }

    function paint() {
      const y = window.scrollY;
      el.innerHTML = `<div class="pk">${head}<div class="pk-layout"><div class="pk-main">${t.packing ? listHtml() : setupHtml()}</div>${noticeHtml(t, clim)}</div></div>`;
      window.scrollTo({ top: y, behavior: 'instant' });
    }
    paint();
    const safePaint = () => { if (!el.isConnected || el.querySelector('.conv input:focus')) return; paint(); };
    TA.ticker.loadRates().then(safePaint);
    const climP = climate(t).catch(() => null);
    climP.then(c => { clim = c; safePaint(); });
    bindConverter(el);

    const create = () => (t.packing = { items: [], mode: 'go', createdAt: new Date().toISOString() });
    const addFromAI = () => askAI(t, climP, add => { (t.packing || create()).items.push(...add); S.upsert(t); paint(); U.toast(`加入了 ${add.length} 項`); });
    const find = node => t.packing.items.find(x => x.id === node.closest('.pk-item')?.dataset.id);
    el.addEventListener('submit', e => {
      if (!e.target.classList.contains('pk-add')) return;
      e.preventDefault();
      const name = U.$('#pk-name', el).value.trim(); if (!name) return;
      t.packing.items.push({ id: U.uid('k'), name, cat: U.$('#pk-cat', el).value, bag: MUST_CARRY.test(name) ? 'carry' : U.$('#pk-bag', el).value, qty: 1, done: false, back: false });
      S.upsert(t); paint(); U.$('#pk-name', el).focus();
    });
    el.addEventListener('change', e => {
      if (e.target.id === 'pk-left') { onlyLeft = e.target.checked; paint(); return; }
      if (e.target.dataset.f === 'name') { const x = find(e.target); if (x) { x.name = e.target.value.trim() || x.name; save(); } }
    });
    el.addEventListener('click', async e => {
      const ft = e.target.closest('.fold-title'); if (ft) { ft.parentElement.classList.toggle('open'); return; }
      const md = e.target.closest('[data-mode]'); if (md) { t.packing.mode = md.dataset.mode; if (!S.isGuest()) S.upsert(t); paint(); return; }
      const a = e.target.closest('[data-act]'); if (!a) return;
      const key = t.packing?.mode === 'back' ? 'back' : 'done';
      const x = a.closest('.pk-item') ? find(a) : null;
      switch (a.dataset.act) {
        case 'gen': addFromAI(); return;
        case 'blank': create(); S.upsert(t); paint(); U.$('#pk-name', el).focus(); return;
        case 'ai': if (await U.confirm('把這趟的每日行程和備註傳給 Claude，請它補上清單還缺的東西？每次約台幣 3–4 元。', { ok: '開始' })) addFromAI(); return;
        case 'tick': x[key] = !x[key]; S.upsert(t); paint(); return;
        case 'plus': x.qty++; save(); paint(); return;
        case 'minus': x.qty = Math.max(1, x.qty - 1); save(); paint(); return;
        case 'bag': if (MUST_CARRY.test(x.name)) { U.toast('鋰電池類必須放隨身行李', 'err'); return; } x.bag = x.bag === 'carry' ? 'check' : x.bag === 'check' ? '' : 'carry'; save(); paint(); return;
        case 'del': t.packing.items = t.packing.items.filter(i => i !== x); save(); paint(); return;
        case 'reset': if (await U.confirm(`清除所有${key === 'back' ? '回程' : '去程'}勾選？`)) { t.packing.items.forEach(i => (i[key] = false)); S.upsert(t); paint(); } return;
        case 'remove': if (await U.confirm('刪除這趟的整份行李清單？', { ok: '刪除', danger: true })) { delete t.packing; S.upsert(t); paint(); } return;
      }
    });
  }

  // ---------- 總覽 ----------
  function renderOverview(el) {
    const trips = S.all().slice().sort((a, b) => {
      const pa = S.statusOf(a) !== 'done', pb = S.statusOf(b) !== 'done';
      if (pa !== pb) return pa ? -1 : 1;
      return pa ? (a.startDate || '').localeCompare(b.startDate || '') : (b.startDate || '').localeCompare(a.startDate || '');
    });
    const row = t => {
      const p = t.packing, n = p ? p.items.filter(x => x.done).length : 0;
      return `<a class="pk-trip" href="#/tool/packing/${t.id}">
        <span class="c-date"><b>${UI.dot(t.startDate, false) || '—'}</b><span>${(t.startDate || '').slice(0, 4)}</span></span>
        <span class="c-title"><b>${E(t.title)}</b><span>${E((t.countries || []).join('、'))}　${UI.nDays(t)} 天</span></span>
        <span class="pk-st">${p ? `<span class="bar"><i style="width:${p.items.length ? n / p.items.length * 100 : 0}%"></i></span><small>${n} / ${p.items.length}</small>` : '<small class="muted">尚未建立</small>'}</span>
      </a>`;
    };
    const planning = trips.filter(t => S.statusOf(t) !== 'done'), done = trips.filter(t => S.statusOf(t) === 'done');
    el.innerHTML = `<div class="narrow">
      <a class="back" href="#/tools">${UI.icon('back', 16)}旅行工具箱</a>
      <header class="page-head"><div class="eyebrow">Packing List</div><h1 class="display">行李打包清單</h1>
        <p class="lede">選一段旅程，讓 AI 依行程列清單，出發前一項一項勾。</p></header>
      ${planning.length ? `<div class="group"><span>安排中</span></div>${planning.map(row).join('')}` : ''}
      ${done.length ? `<div class="group"><span>過去的旅程</span></div>${done.map(row).join('')}` : ''}
    </div>`;
  }

  // ---------- 註冊到工具箱 ----------
  const tool = TA.tools.get('packing');
  tool.status = 'ready';
  tool.render = (el, { trip, sub }) => {
    if (trip) return renderTrip(el, trip);
    if (sub) { el.innerHTML = `<div class="empty-box">找不到這段旅程<br><a class="btn" href="#/tool/packing">回行李打包清單</a></div>`; return; }
    return renderOverview(el);
  };
  TA.packing = { destItems, tripText };
})();
