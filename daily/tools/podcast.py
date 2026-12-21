"""語音導讀（RULES.md 第十節）：把白話稿念成 MP3，並把播放按鈕加進報告。

用法（在 repo 根目錄執行，ID 例如 2026-12-21、2026-12-21-pm、2026-12-19-wk）：
  python daily/tools/podcast.py text  ID [--full]     印出報告純文字給查核子代理對照（--full 含摺疊的表格）
  python daily/tools/podcast.py check ID 稿子.md      列出報告裡找不到的數字、語音容易念錯的寫法
  python daily/tools/podcast.py make  ID 稿子.md      產生 daily/audio/ID.mp3、ID.json，並把按鈕加進報告
  python daily/tools/podcast.py prune [--days 28]     刪掉超過保留天數的音檔與報告裡的按鈕

稿子格式：「## 章節標題」加段落，每章一段語音。
需要：python -m pip install edge-tts imageio-ffmpeg
（edge-tts 呼叫 Microsoft 線上語音服務，只送出稿子文字；imageio-ffmpeg 附 ffmpeg，用來壓縮。）
"""
import argparse
import asyncio
import datetime
import html
import json
import os
import re
import subprocess
import sys
from decimal import ROUND_HALF_UP, Decimal

sys.stdout.reconfigure(encoding='utf-8')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # daily/
VOICE = 'zh-TW-HsiaoChenNeural'
SR = 24000            # edge-tts 輸出 24kHz 單聲道
GAP = 0.7             # 章節之間的停頓（秒）
ID_RE = r'^\d{4}-\d{2}-\d{2}(-pm|-wk)?$'
BTN = '      <button class="mbtn pod-btn" type="button" data-pod="../audio/%s">🎧 語音導讀</button>\n'
JS = '<script src="../assets/podcast.js"></script>\n'


def report_path(i):
    return os.path.join(ROOT, 'reports', i + '.html')


def read(p):
    with open(p, encoding='utf-8', newline='') as f:
        return f.read()


def write(p, s):
    with open(p, 'w', encoding='utf-8', newline='') as f:
        f.write(s)


def report_text(i, full=True):
    s = read(report_path(i))
    if not full:
        s = re.sub(r'(?s)<details class="more".*?</details>', '', s)
        s = re.sub(r'(?s)<svg.*?</svg>', '', s)
    # 週報的隱藏區塊（AI 成績單）不可進語音稿：整段拿掉，稿子用到它的數字就會被 check 抓到
    s = re.sub(r'(?s)<section class="panel vault".*?(?=<section class="panel|</main>)', '', s)
    s = re.sub(r'(?s)<(script|style)[^>]*>.*?</\1>', '', s)
    s = re.sub(r'<(br|/p|/li|/h\d|/tr|/div|/section|/summary|/text)[^>]*>', '\n', s)
    s = re.sub(r'<t[dh][^>]*>', ' | ', s)
    s = html.unescape(re.sub(r'<[^>]+>', '', s))
    return re.sub(r'\s*\n\s*', '\n', re.sub(r'[ \t]+', ' ', s)).strip()


def parse(md):
    chapters = []
    for line in md.splitlines():
        m = re.match(r'^##\s+(.+?)\s*$', line)
        if m:
            chapters.append({'title': m.group(1), 'paras': []})
        elif line.strip() and chapters:
            chapters[-1]['paras'].append(line.strip())
    if not chapters or any(not c['paras'] for c in chapters):
        sys.exit('稿子要有「## 章節標題」，而且每章都要有內容')
    return chapters


# ---------- check ----------
NUM = re.compile(r'\d[\d,]*(?:\.\d+)?')
HARD = [
    (r'\d+\s*/\s*\d+', '日期或分數用斜線：改成「12月18號」'),
    (r'\d{1,2}:\d{2}', '時刻用冒號：改成「晚上9點半」'),
    (r'[−＋+]\s*\d|(?<![\w\d])-\d', '正負號：改成「漲」「跌」「增加」「減少」'),
    (r'(?i)\d\s*bps?\b', 'bp：改成「個基點」'),
    (r'S&P|D:1', '符號會念錯：改成「標普」「D1 國家組別」'),
    (r'[→｜|~～＝=<>]|https?:', '符號或網址不能念'),
    (r'[（(][^）)]*[）)]', '括號：改成一句話講出來'),
]


def to_dec(t):
    return Decimal(t.replace(',', '').rstrip('.'))


def cmd_check(a):
    md = read(a.script)
    chapters = parse(md)
    nums = {to_dec(t) for t in NUM.findall(report_text(a.id))}
    bad = 0
    for c in chapters:
        for p in c['paras']:
            for m in NUM.finditer(p):
                v = to_dec(m.group())
                if v == v.to_integral() and v <= 31:   # 日期、幾點、個數：交給查核子代理
                    continue
                q = Decimal(1).scaleb(v.as_tuple().exponent)
                if v in nums or any(n.quantize(q, ROUND_HALF_UP) == v for n in nums if n < Decimal(10) ** 15):
                    continue
                bad += 1
                print('數字不在報告裡 [%s] …%s…' % (c['title'], p[max(0, m.start() - 14):m.end() + 8]))
            for rx, why in HARD:
                for m in re.finditer(rx, p):
                    bad += 1
                    print('難念 [%s] 「%s」%s' % (c['title'], m.group(), why))
    n = sum(len(p) for c in chapters for p in c['paras'])
    print('%s：%d 章、%d 字，約 %.0f 分鐘；%d 處要看' % ('OK' if not bad else '請逐一確認', len(chapters), n, n / 262, bad))


# ---------- make ----------
async def speak(edge_tts, text, rate):
    for i in range(4):
        try:
            buf = bytearray()

            async def run():
                async for ch in edge_tts.Communicate(text, VOICE, rate=rate).stream():
                    if ch['type'] == 'audio':
                        buf.extend(ch['data'])
            await asyncio.wait_for(run(), 150)
            if buf:
                return bytes(buf)
        except Exception as e:
            print('  重試 %d：%s' % (i + 1, type(e).__name__), file=sys.stderr)
        await asyncio.sleep(3 * (i + 1))
    raise SystemExit('FAIL 語音服務沒有回應；報告不受影響，照規則略過語音')


def cmd_make(a):
    try:
        import edge_tts
        import imageio_ffmpeg
    except ImportError:
        sys.exit('FAIL 缺少套件：python -m pip install edge-tts imageio-ffmpeg')
    ff = imageio_ffmpeg.get_ffmpeg_exe()
    chapters = parse(read(a.script))
    if not os.path.exists(report_path(a.id)):
        sys.exit('FAIL 找不到報告 ' + report_path(a.id))

    async def all_():
        sem = asyncio.Semaphore(3)

        async def one(c):
            async with sem:
                return await speak(edge_tts, '\n'.join(c['paras']), a.rate)
        return await asyncio.gather(*[one(c) for c in chapters])

    pcm, meta = bytearray(), []
    for c, mp3 in zip(chapters, asyncio.run(all_())):
        raw = subprocess.run([ff, '-v', 'error', '-i', 'pipe:0', '-f', 's16le', '-ac', '1', '-ar', str(SR), 'pipe:1'],
                             input=mp3, stdout=subprocess.PIPE, check=True).stdout
        sec, chars = len(raw) / 2 / SR, sum(map(len, c['paras']))
        if not 2.5 <= chars / sec <= 7.5:   # 正常約每秒 4–5 字；太快代表音檔被截斷
            sys.exit('FAIL 「%s」%d 字只有 %.1f 秒，音檔可能不完整，請重跑' % (c['title'], chars, sec))
        if pcm:
            pcm.extend(bytes(int(SR * GAP) * 2))
        meta.append({'title': c['title'], 'start': round(len(pcm) / 2 / SR, 2)})
        pcm.extend(raw)
        print('%6.1f 秒  %s' % (sec, c['title']))

    out = os.path.join(ROOT, 'audio', a.id)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    subprocess.run([ff, '-v', 'error', '-y', '-f', 's16le', '-ac', '1', '-ar', str(SR), '-i', 'pipe:0',
                    '-c:a', 'libmp3lame', '-b:a', '32k', out + '.mp3'], input=bytes(pcm), check=True)
    dur = len(pcm) / 2 / SR
    write(out + '.json', json.dumps({'voice': VOICE, 'duration': round(dur, 2), 'chapters': meta},
                                    ensure_ascii=False, indent=1) + '\n')
    add_button(a.id)
    print('OK daily/audio/%s.mp3  %.1f 分鐘  %.1f MB；按鈕已加進報告' % (a.id, dur / 60, os.path.getsize(out + '.mp3') / 1e6))


def strip_button(s):
    s = re.sub(r'[ \t]*<button class="mbtn pod-btn".*?</button>\r?\n', '', s)
    return re.sub(r'[ \t]*<script src="\.\./assets/podcast\.js"></script>\r?\n', '', s)


def add_button(i):
    p = report_path(i)
    s = strip_button(read(p))
    nl = '\r\n' if '\r\n' in s else '\n'
    m1 = re.search(r'<div class="mast-r">\r?\n', s)
    m2 = re.search(r'<script src="\.\./assets/report\.js"></script>\r?\n', s)
    if not m1 or not m2:
        sys.exit('FAIL 報告裡找不到 mast-r 或 report.js，按鈕沒有加')
    s = s[:m2.end()] + JS.replace('\n', nl) + s[m2.end():]
    s = s[:m1.end()] + (BTN % i).replace('\n', nl) + s[m1.end():]
    write(p, s)


# ---------- prune ----------
def cmd_prune(a):
    d, n = os.path.join(ROOT, 'audio'), 0
    limit = datetime.date.today() - datetime.timedelta(days=a.days)
    for f in sorted(os.listdir(d)) if os.path.isdir(d) else []:
        i = f[:-4]
        if not f.endswith('.mp3') or not re.match(ID_RE, i) or datetime.date.fromisoformat(i[:10]) >= limit:
            continue
        for ext in ('.mp3', '.json'):
            if os.path.exists(os.path.join(d, i + ext)):
                os.remove(os.path.join(d, i + ext))
        if os.path.exists(report_path(i)):
            write(report_path(i), strip_button(read(report_path(i))))
        n += 1
        print('已刪除', i)
    print('OK 刪除 %d 份（保留 %d 天）' % (n, a.days))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest='cmd', required=True)
    for name in ('text', 'check', 'make'):
        p = sub.add_parser(name)
        p.add_argument('id')
        if name == 'text':
            p.add_argument('--full', action='store_true')
        else:
            p.add_argument('script')
        if name == 'make':
            p.add_argument('--rate', default='+0%')
    sub.add_parser('prune').add_argument('--days', type=int, default=28)
    a = ap.parse_args()
    if getattr(a, 'id', None) and not re.match(ID_RE, a.id):
        sys.exit('ID 格式：2026-12-21、2026-12-21-pm、2026-12-19-wk')
    if a.cmd == 'text':
        print(report_text(a.id, a.full))
    else:
        {'check': cmd_check, 'make': cmd_make, 'prune': cmd_prune}[a.cmd](a)


main()
