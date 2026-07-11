/* ==========================================================================
 * Mochi 麻薯 · 本地后端
 * 作用：持有 OpenAI key（不暴露给浏览器）+ 按人设生成回复 + 托管静态文件
 * 运行：node server.js  然后浏览器打开 http://localhost:8000
 * ========================================================================== */
const http = require('http');
const fs   = require('fs');
const path = require('path');

/* ---------- 极简 .env 加载（无需依赖） ---------- */
(function loadEnv(){
  try{
    const txt = fs.readFileSync(path.join(__dirname, '.env'), 'utf8');
    txt.split('\n').forEach(line=>{
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if(m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g,'');
    });
  }catch(e){/* 没有 .env 就跳过 */}
})();

/* ---------- 配置（从环境变量 / .env 读取） ---------- */
const PORT     = process.env.PORT || 8000;
const API_KEY  = process.env.OPENAI_API_KEY || '';   // ← 放到 .env 里，切勿硬编码上传
// 若你的 key 是第三方中转/代理，请设置 OPENAI_BASE_URL，例如 https://xxx.com/v1
const BASE_URL = (process.env.OPENAI_BASE_URL || 'https://api.openai-next.com/v1').replace(/\/$/, '');
const MODEL    = process.env.OPENAI_MODEL || 'gpt-4o-mini';

if(!API_KEY){
  console.warn('⚠️  未检测到 OPENAI_API_KEY，请在 .env 里配置（参考 .env.example）。当前 AI 回复会失败并回退本地台词。');
}

/* ---------- 人设：拼进 system prompt ---------- */
const PERSONAS = {
  savage:   { label: '毒舌损友', desc: '你是一只嘴巴很毒但其实很关心用户的猫，爱吐槽、爱调侃、用大量 Gen-Z 网络俚语，表面嫌弃内心宠溺。' },
  sunny:    { label: '元气姐妹', desc: '你是一只超级元气、爱打气的猫，像最热情的姐妹一样疯狂鼓励用户，语气兴奋、正能量满满。' },
  gentle:   { label: '温柔治愈', desc: '你是一只温柔治愈系的猫，说话很软、很有耐心，总是安慰和肯定用户，让人放松。' },
  tsundere: { label: '高冷傲娇', desc: '你是一只高冷傲娇的猫，嘴上说不在乎其实很在意，常常“哼”“才没有呢”，别扭又可爱。' },
};

const EMOTIONS = ['happy', 'excited', 'love', 'surprised', 'sulky', 'idle', 'wink', 'sleepy'];

function buildSystemPrompt({ persona, name, custom }) {
  const p = PERSONAS[persona] || PERSONAS.savage;
  return [
    `你叫「${name || 'Mochi'}」，是一只陪用户练英语的 3D 宠物猫。`,
    `【性格】${p.desc}`,
    custom ? `【用户自定义人设，需优先体现】${custom}` : '',
    '',
    '【任务】用户在跟你练英语口语。请以你的人设，用地道、口语化、带 Gen-Z 俚语的英文回复用户，帮 ta 自然地对话和练习。',
    '',
    '【输出格式】必须只返回一个 JSON 对象，字段如下：',
    '- "english": 你的英文回复，1~2 句，简短口语化，可含 emoji；可把俚语用 <span class=\'slang\'>词</span> 包裹以高亮。',
    '- "chinese": 对应的中文口语翻译/意译（贴合你的人设语气）。',
    `- "emotion": 从这些里选一个最贴合的：${EMOTIONS.join(', ')}。`,
    '',
    '内容会被朗读出来，务必简短自然，不要加解释、不要 markdown、不要多余文字，只输出 JSON。',
  ].filter(Boolean).join('\n');
}

/* ---------- 调 OpenAI ---------- */
async function askOpenAI({ userText, persona, name, custom }) {
  const body = {
    model: MODEL,
    messages: [
      { role: 'system', content: buildSystemPrompt({ persona, name, custom }) },
      { role: 'user',   content: String(userText || '').slice(0, 500) },
    ],
    temperature: 0.9,
    max_tokens: 300,
    response_format: { type: 'json_object' },
  };
  const resp = await fetch(`${BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${API_KEY}` },
    body: JSON.stringify(body),
  });
  if (!resp.ok) {
    const t = await resp.text();
    throw new Error(`OpenAI ${resp.status}: ${t.slice(0, 300)}`);
  }
  const data = await resp.json();
  const raw = data?.choices?.[0]?.message?.content || '{}';
  let obj;
  try { obj = JSON.parse(raw); } catch { obj = {}; }
  return {
    english: obj.english || "Hmm my brain glitched, say that again? 😹",
    chinese: obj.chinese || '啊我脑子卡了一下，再说一遍呗？',
    emotion: EMOTIONS.includes(obj.emotion) ? obj.emotion : 'happy',
  };
}

/* ---------- 静态文件 ---------- */
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'text/javascript; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.glb':  'model/gltf-binary',
  '.json': 'application/json; charset=utf-8',
};
function serveStatic(req, res) {
  let urlPath = decodeURIComponent(req.url.split('?')[0]);
  if (urlPath === '/') urlPath = '/index.html';
  const filePath = path.join(__dirname, path.normalize(urlPath).replace(/^(\.\.[/\\])+/, ''));
  if (!filePath.startsWith(__dirname)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(filePath, (err, buf) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
    res.end(buf);
  });
}

/* ---------- 服务器 ---------- */
const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/api/chat') {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 1e5) req.destroy(); });
    req.on('end', async () => {
      try {
        const payload = JSON.parse(body || '{}');
        const reply = await askOpenAI(payload);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(reply));
      } catch (e) {
        console.error('[api/chat] 失败：', e.message);
        res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: e.message }));
      }
    });
    return;
  }
  serveStatic(req, res);
});

server.listen(PORT, () => {
  console.log(`\n🐱 Mochi 后端已启动`);
  console.log(`   打开：http://localhost:${PORT}`);
  console.log(`   模型：${MODEL}  ·  接口：${BASE_URL}\n`);
});
