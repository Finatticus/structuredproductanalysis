"""語音導讀產生器：把白話稿（## 章節標題 + 段落）用 Microsoft 神經語音念成一個 MP3，並輸出章節時間。

用法：
  python daily/tools/podcast.py 稿子.md daily/audio/2026-12-21 [--voice zh-TW-HsiaoChenNeural] [--rate +0%]

輸出：
  daily/audio/2026-12-21.mp3   整集音檔（24kHz 48kbps 單聲道，CBR）
  daily/audio/2026-12-21.json  {"voice", "duration", "chapters": [{"title", "start"}]}

需要：python -m pip install edge-tts（呼叫 Microsoft Edge 線上語音服務，只送出稿子文字）。
"""
import argparse
import asyncio
import json
import os
import re
import sys

try:
    import edge_tts
except ImportError:
    sys.exit('缺少 edge-tts：python -m pip install edge-tts')

BITRATE = 48000  # edge-tts 預設 audio-24khz-48kbitrate-mono-mp3，固定位元率


def parse(md):
    chapters, cur = [], None
    for line in md.splitlines():
        m = re.match(r'^##\s+(.+?)\s*$', line)
        if m:
            cur = {'title': m.group(1), 'paras': []}
            chapters.append(cur)
        elif line.strip() and cur is not None:
            cur['paras'].append(line.strip())
    if not chapters:
        sys.exit('稿子裡沒有「## 章節標題」')
    return chapters


async def speak(text, voice, rate, retries=3):
    for i in range(retries):
        try:
            buf = bytearray()
            async for chunk in edge_tts.Communicate(text, voice, rate=rate).stream():
                if chunk['type'] == 'audio':
                    buf.extend(chunk['data'])
            if buf:
                return bytes(buf)
        except Exception as e:  # 網路斷線等，重試
            print('  重試', i + 1, e, file=sys.stderr)
        await asyncio.sleep(2 * (i + 1))
    sys.exit('語音服務沒有回應')


async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('script')
    ap.add_argument('out', help='輸出路徑（不含副檔名）')
    ap.add_argument('--voice', default='zh-TW-HsiaoChenNeural')
    ap.add_argument('--rate', default='+0%')
    a = ap.parse_args()

    chapters = parse(open(a.script, encoding='utf-8').read())
    audio, meta, t = bytearray(), [], 0.0
    for ch in chapters:
        # 段落之間用換行，語音會自然停頓
        data = await speak('\n'.join(ch['paras']), a.voice, a.rate)
        meta.append({'title': ch['title'], 'start': round(t, 2)})
        t += len(data) * 8 / BITRATE
        audio.extend(data)
        print('%-16s %6.1f 秒' % (ch['title'], len(data) * 8 / BITRATE))

    os.makedirs(os.path.dirname(a.out) or '.', exist_ok=True)
    with open(a.out + '.mp3', 'wb') as f:
        f.write(audio)
    with open(a.out + '.json', 'w', encoding='utf-8') as f:
        json.dump({'voice': a.voice, 'duration': round(t, 2), 'chapters': meta}, f, ensure_ascii=False, indent=1)
    print('OK %s.mp3  %.1f 分鐘  %.1f MB' % (a.out, t / 60, len(audio) / 1e6))


asyncio.run(main())
