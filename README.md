# Mochi 麻薯 · 你的英语损友宠 🐱

一个 3D 语音宠物网页 Demo：可爱的猫咪陪你练英语口语，支持多种性格人设、自定义形象、语音朗读，并接入大模型按人设实时生成回复。

## 功能
- 🐱 3D 手绘 Q 版猫 / 真实 GLB 模型（Dingus、Fox），可换毛色、配饰
- 😼 四种性格人设（毒舌损友 / 元气姐妹 / 温柔治愈 / 高冷傲娇）+ 自定义人设
- 🤖 接入 OpenAI（兼容中转接口）：AI 按当前人设生成中英文回复
- 🎤 语音识别输入 + 语音朗读（浏览器 TTS，另可选 Edge-TTS 甜美音色）
- 💬 聊天 / 🎧 听她讲 / 🔁 跟读 三种模式，今日流行梗卡片

## 快速开始

### 1. 配置密钥
复制 `.env.example` 为 `.env`，填入你的 key：
```bash
cp .env.example .env
# 然后编辑 .env
```
```
OPENAI_API_KEY=你的key
OPENAI_BASE_URL=https://api.openai-next.com/v1   # 中转接口地址；用官方则填 https://api.openai.com/v1
OPENAI_MODEL=gpt-4o-mini
```

### 2. 启动后端（Node，零依赖）
```bash
node server.js
```
浏览器打开 **http://localhost:8000**（必须走此地址，不能直接双击 index.html）。

### 3.（可选）更甜美的中文语音
```bash
pip3 install edge-tts
python3 tts_server.py   # 打开 http://localhost:8123
```

## 安全提示
`.env` 已被 `.gitignore` 忽略，**不会上传**。请勿把真实 key 硬编码进代码。

## 模型来源（CC-BY 需署名）
- “Dingus the cat” by alwayshasbean
- “Fox” by Khronos Group
