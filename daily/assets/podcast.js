/* 語音導讀播放器：刊頭按鈕 <button class="mbtn pod-btn" data-pod="../audio/YYYY-MM-DD"> 開啟底部播放列。
   音檔 data-pod + .mp3；章節 data-pod + .json（tools/podcast.py 產生）。 */
(function () {
  var btn = document.querySelector('.pod-btn');
  if (!btn) return;
  var base = btn.getAttribute('data-pod');
  var id = document.body.getAttribute('data-report');
  // 按鈕指到別天的音檔（複製範本的殘留）就不顯示
  if (base.split('/').pop() !== id) { btn.hidden = true; btn.style.display = 'none'; return; }
  var KEY = 'md-pod-' + id;   // 記住聽到哪裡
  var bar, audio, chapters = [], seeking = false;

  function fmt(t) {
    t = Math.max(0, Math.floor(t || 0));
    return Math.floor(t / 60) + ':' + ('0' + (t % 60)).slice(-2);
  }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  function build() {
    bar = el('div', 'pod-bar');
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', '語音導讀播放器');
    bar.innerHTML =
      '<div class="pod-in">' +
      '<div class="pod-top"><span class="pod-title">🎧 語音導讀</span><span class="pod-ch" aria-live="polite"></span>' +
      '<button class="pod-x" type="button" aria-label="關閉播放器">✕</button></div>' +
      '<div class="pod-seek"><span class="pod-cur">0:00</span>' +
      '<input class="pod-range" type="range" min="0" max="1000" value="0" step="1" aria-label="播放進度">' +
      '<span class="pod-dur">0:00</span></div>' +
      '<div class="pod-ctl">' +
      '<button type="button" class="pod-b pod-prev" aria-label="上一章">⏮</button>' +
      '<button type="button" class="pod-b pod-back" aria-label="倒退 15 秒">↺15</button>' +
      '<button type="button" class="pod-b pod-play" aria-label="播放">▶</button>' +
      '<button type="button" class="pod-b pod-fwd" aria-label="快轉 15 秒">15↻</button>' +
      '<button type="button" class="pod-b pod-next" aria-label="下一章">⏭</button>' +
      '<button type="button" class="pod-b pod-rate" aria-label="播放速度">1x</button>' +
      '</div>' +
      '<div class="pod-list" hidden></div>' +
      '</div>';
    document.body.appendChild(bar);
    document.body.classList.add('pod-open');

    audio = new Audio(base + '.mp3');
    audio.preload = 'metadata';
    var $ = function (s) { return bar.querySelector(s); };
    var range = $('.pod-range'), play = $('.pod-play'), rateB = $('.pod-rate'), list = $('.pod-list'), chLabel = $('.pod-ch');
    var RATES = [1, 1.25, 1.5, 0.85], ri = 0;

    function dur() { return audio.duration && isFinite(audio.duration) ? audio.duration : 0; }
    function curCh() {
      var i = 0;
      for (var k = 0; k < chapters.length; k++) if (audio.currentTime + 0.3 >= chapters[k].start) i = k;
      return i;
    }
    function update() {
      var d = dur();
      $('.pod-cur').textContent = fmt(audio.currentTime);
      $('.pod-dur').textContent = fmt(d);
      if (!seeking && d) range.value = Math.round(audio.currentTime / d * 1000);
      if (chapters.length) {
        var i = curCh();
        chLabel.textContent = (i + 1) + '/' + chapters.length + '　' + chapters[i].title;
        Array.prototype.forEach.call(list.children, function (b, k) { b.classList.toggle('on', k === i); });
      }
    }
    function go(t) { audio.currentTime = Math.max(0, Math.min(dur() || t, t)); update(); }

    play.addEventListener('click', function () { if (audio.paused) audio.play(); else audio.pause(); });
    audio.addEventListener('play', function () { play.textContent = '❚❚'; play.setAttribute('aria-label', '暫停'); });
    audio.addEventListener('pause', function () { play.textContent = '▶'; play.setAttribute('aria-label', '播放'); });
    audio.addEventListener('timeupdate', function () {
      update();
      try { localStorage.setItem(KEY, Math.floor(audio.currentTime)); } catch (e) {}
    });
    audio.addEventListener('loadedmetadata', function () {
      var t = 0;
      try { t = parseInt(localStorage.getItem(KEY), 10) || 0; } catch (e) {}
      if (t > 10 && t < audio.duration - 10) audio.currentTime = t;   // 接著上次的地方
      update();
    });
    audio.addEventListener('ended', function () { try { localStorage.removeItem(KEY); } catch (e) {} });
    // 手機鎖定畫面、耳機的控制鍵
    if ('mediaSession' in navigator && window.MediaMetadata) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: document.title + ' 語音導讀', artist: '市場日報',
        artwork: [{ src: '../assets/icons/icon-180.png', sizes: '180x180', type: 'image/png' }]
      });
      [['play', function () { audio.play(); }], ['pause', function () { audio.pause(); }],
       ['seekbackward', function () { go(audio.currentTime - 15); }], ['seekforward', function () { go(audio.currentTime + 15); }],
       ['previoustrack', function () { $('.pod-prev').click(); }], ['nexttrack', function () { $('.pod-next').click(); }]
      ].forEach(function (h) { try { navigator.mediaSession.setActionHandler(h[0], h[1]); } catch (e) {} });
    }
    audio.addEventListener('error', function () { chLabel.textContent = '音檔載入失敗'; });
    $('.pod-back').addEventListener('click', function () { go(audio.currentTime - 15); });
    $('.pod-fwd').addEventListener('click', function () { go(audio.currentTime + 15); });
    $('.pod-prev').addEventListener('click', function () {
      if (!chapters.length) return go(0);
      var i = curCh();
      // 章節開頭 3 秒內按，跳到上一章；否則回到本章開頭
      go(audio.currentTime - chapters[i].start < 3 && i > 0 ? chapters[i - 1].start : chapters[i].start);
    });
    $('.pod-next').addEventListener('click', function () {
      var i = curCh();
      if (i + 1 < chapters.length) go(chapters[i + 1].start);
    });
    rateB.addEventListener('click', function () {
      ri = (ri + 1) % RATES.length; audio.playbackRate = RATES[ri]; rateB.textContent = RATES[ri] + 'x';
    });
    range.addEventListener('input', function () {
      seeking = true; $('.pod-cur').textContent = fmt(range.value / 1000 * dur());
    });
    range.addEventListener('change', function () { seeking = false; go(range.value / 1000 * dur()); });
    chLabel.addEventListener('click', function () { list.hidden = !list.hidden; });
    $('.pod-x').addEventListener('click', function () {
      audio.pause(); bar.hidden = true; document.body.classList.remove('pod-open');
    });

    fetch(base + '.json').then(function (r) { return r.json(); }).then(function (j) {
      chapters = j.chapters || [];
      chapters.forEach(function (c, k) {
        var b = el('button', 'pod-chap', '<span>' + fmt(c.start) + '</span>' + c.title);
        b.type = 'button';
        b.addEventListener('click', function () { go(c.start); if (audio.paused) audio.play(); });
        list.appendChild(b);
      });
      chLabel.title = '點這裡看章節';
      chLabel.classList.add('has-list');
      update();
    }).catch(function () {});

    audio.play().catch(function () {});
  }

  btn.addEventListener('click', function () {
    if (!bar) return build();
    bar.hidden = false; document.body.classList.add('pod-open');
    if (audio.paused) audio.play();
  });
})();
