#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Mochi 本地语音服务
  · 托管当前目录的网页（index.html 等静态文件）
  · 提供 /tts 接口，用微软 Edge-TTS 合成"甜美普通话 Xiaoxiao"等音色（免费）

用法：
  1) 安装依赖：   pip3 install edge-tts
  2) 启动服务：   python3 tts_server.py
  3) 打开浏览器： http://localhost:8123

/tts 参数：
  text  要朗读的文字（必填）
  voice 音色，默认 zh-CN-XiaoxiaoNeural
  rate  语速，如 +0% / -8% / +10%
  pitch 音调，如 +0Hz / +12Hz
"""
import asyncio
import os
import sys
import urllib.parse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

try:
    import edge_tts
except ImportError:
    sys.exit("缺少依赖 edge-tts，请先运行：  pip3 install edge-tts")

PORT = 8123
DEFAULT_VOICE = "zh-CN-XiaoxiaoNeural"


class Handler(SimpleHTTPRequestHandler):
    # 静默一点的日志
    def log_message(self, fmt, *args):
        pass

    def do_GET(self):
        if self.path.startswith("/tts"):
            return self.handle_tts()
        return super().do_GET()

    def handle_tts(self):
        q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
        text = (q.get("text") or [""])[0].strip()
        voice = (q.get("voice") or [DEFAULT_VOICE])[0]
        rate = (q.get("rate") or ["+0%"])[0]
        pitch = (q.get("pitch") or ["+0Hz"])[0]
        if not text:
            self.send_error(400, "missing text")
            return
        try:
            audio = asyncio.run(self._synth(text, voice, rate, pitch))
            self.send_response(200)
            self.send_header("Content-Type", "audio/mpeg")
            self.send_header("Content-Length", str(len(audio)))
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(audio)
        except BrokenPipeError:
            pass  # 客户端打断（换了一句），忽略
        except Exception as e:
            self.send_error(500, "tts failed")
            print("TTS 出错：", e)

    async def _synth(self, text, voice, rate, pitch):
        comm = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch)
        buf = bytearray()
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                buf += chunk["data"]
        return bytes(buf)


if __name__ == "__main__":
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    httpd = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    print(f"✅ Mochi 语音服务已启动 → http://localhost:{PORT}")
    print("   默认音色：", DEFAULT_VOICE, "（Ctrl+C 停止）")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n已停止。")
