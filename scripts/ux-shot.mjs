#!/usr/bin/env node
/**
 * UI 视觉验证脚本：启动 headless Chromium 走关键用户流程并截图。
 *
 * 用法：
 *   node scripts/ux-shot.mjs <场景>...        # 一次可跑多个场景
 *
 * 场景：
 *   home            主界面（终端视图 + 侧边栏 + 状态栏）
 *   hosts           主机视图
 *   host-modal      主机视图 + 新建主机弹窗
 *   terminal        打开第一台主机的终端（等到 shell 提示符）
 *   type <文本...>  打开终端后输入命令并回车（文本以空格连接）
 *   search-ctrlf    终端输入命令后按 Ctrl+F（修复后不应弹出搜索浮层）
 *   search-ctrshf   终端输入命令后按 Ctrl+Shift+F（应弹出搜索浮层）
 *   paste-multiline 终端粘贴多行文本（修复后应显示页内确认条，非原生对话框）
 *   sftp            终端执行 cd /tmp 后切到文件视图（等待 reveal）
 *   editor-open     终端创建 /tmp/ta-test.txt → 文件视图双击打开编辑器
 *   editor-dirty    editor-open 后在编辑器输入内容（未保存 ● 标识）
 *   settings        设置页
 *   transfer        传输管理器页
 *
 * 环境变量：
 *   SHOT_URL  被测服务地址（默认 http://127.0.0.1:8090）
 *   SHOT_DIR  截图输出目录（默认 test-shots）
 */
import { chromium } from 'playwright';
import fs from 'node:fs';

const URL = process.env.SHOT_URL || 'http://127.0.0.1:8090';
const OUT = process.env.SHOT_DIR || 'test-shots';
fs.mkdirSync(OUT, { recursive: true });

const scenarios = process.argv.slice(2);
if (scenarios.length === 0) {
  console.error('用法: node scripts/ux-shot.mjs <场景>...');
  process.exit(1);
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1560, height: 900 } });
page.on('dialog', (d) => {
  console.log('[dialog] ' + d.type() + ': ' + d.message());
  d.dismiss().catch(() => {});
});

const shot = async (name) => {
  await page.screenshot({ path: OUT + '/' + name + '.png' });
  console.log('[shot] ' + OUT + '/' + name + '.png');
};

/** 等待应用主界面就绪（活动栏出现） */
async function waitApp() {
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('button[title="终端"], button[title="主机"]', { timeout: 15000 });
}

/** 点击活动栏图标（按 title）。
 *  注意：点击“当前视图”图标是 VSCode 式折叠侧边栏行为——折叠后立即展开回来 */
async function nav(title) {
  await page.click('button[title="' + title + '"]');
  await page.waitForTimeout(300);
  const hasExpand = await page.locator('button[title="展开侧边栏"]').count();
  if (hasExpand) {
    await page.click('button[title="展开侧边栏"]');
    await page.waitForTimeout(300);
  }
}

/** 等待终端出现 shell 提示符 */
async function waitPrompt() {
  await page.waitForFunction(() => {
    const rows = document.querySelector('.xterm-rows');
    if (!rows) return false;
    const t = rows.innerText || '';
    return /[$#]\s*$/.test(t) || t.includes('$ ') || t.includes('# ');
  }, { timeout: 20000 });
}

/** 打开第一台主机的终端（侧边栏主机行双击） */
async function openTerminal() {
  await nav('终端');
  const row = page.locator('div[title*="@"]').first();
  await row.waitFor({ timeout: 15000 });
  await row.dblclick();
  await waitPrompt();
  await page.waitForTimeout(500);
}

async function runCmd(text) {
  await page.locator('.xterm:visible').first().click();
  await page.keyboard.type(text, { delay: 8 });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1200);
}

/** reveal 文件树：SFTP 跟随依赖显式 pwd（缓冲必须恰为 pwd） */
async function revealDir() {
  await runCmd('pwd');
  await page.waitForTimeout(1200);
}

async function makeTestFile() {
  await runCmd('echo hello tunnel > /tmp/ta-test.txt && cd /tmp');
  await revealDir();
}

async function openEditor() {
  await nav('文件');
  const file = page.locator('span', { hasText: /^ta-test\.txt$/ }).first();
  await file.waitFor({ timeout: 15000 });
  await file.dblclick();
  await page.waitForTimeout(1500);
}

async function run(args) {
  await waitApp();
  for (const s of args) {
    const sp = s.indexOf(' ');
    const cmd = sp < 0 ? s : s.slice(0, sp);
    const arg = sp < 0 ? '' : s.slice(sp + 1);
    switch (cmd) {
      case 'home':
        await shot('home');
        break;
      case 'hosts':
        await nav('主机');
        await shot('hosts');
        break;
      case 'host-modal':
        await nav('主机');
        await page.click('button[title="新建主机"]');
        await page.waitForTimeout(400);
        await shot('host-modal');
        break;
      case 'terminal':
        await openTerminal();
        await shot('terminal');
        break;
      case 'type':
        await openTerminal();
        await page.locator('.xterm:visible').first().click();
        await page.keyboard.type(arg, { delay: 15 });
        await page.keyboard.press('Enter');
        await page.waitForTimeout(800);
        await shot('type-' + (arg.replace(/[^a-z0-9]/gi, '').slice(0, 12) || 'cmd'));
        break;
      case 'search-ctrlf':
        await openTerminal();
        await page.locator('.xterm:visible').first().click();
        await page.keyboard.type('echo hello world 12345', { delay: 10 });
        await page.keyboard.press('Enter');
        await page.waitForTimeout(500);
        await page.keyboard.press('Control+f');
        await page.waitForTimeout(400);
        await shot('search-ctrlf');
        break;
      case 'search-ctrshf':
        await openTerminal();
        await page.locator('.xterm:visible').first().click();
        await page.keyboard.type('echo hello world 12345', { delay: 10 });
        await page.keyboard.press('Enter');
        await page.waitForTimeout(500);
        await page.keyboard.press('Control+Shift+f');
        await page.waitForTimeout(400);
        await shot('search-ctrshf');
        break;
      case 'paste-multiline': {
        await openTerminal();
        await page.locator('.xterm:visible').first().click();
        // 拦截 ws.send 观察应用实际发出的 terminal:input 块（确认条正常工作时应为 0 块）
        await page.evaluate(() => {
          window.__taSent = [];
          const orig = WebSocket.prototype.send;
          WebSocket.prototype.send = function (data) {
            try {
              const m = JSON.parse(data);
              if (m.type === 'terminal:input') window.__taSent.push(m.data);
            } catch (e) { /* ignore */ }
            return orig.call(this, data);
          };
        });
        // insertText 会被浏览器拆成按键序列；用 ClipboardEvent 派发真实 paste（整段一次到达）
        await page.evaluate((text) => {
          const ta = document.querySelector('.xterm-helper-textarea');
          if (!ta) throw new Error('no xterm textarea');
          ta.focus();
          const dt = new DataTransfer();
          dt.setData('text/plain', text);
          ta.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
        }, 'line one alpha\nline two beta\necho done');
        await page.waitForTimeout(600);
        const sent = await page.evaluate(() => window.__taSent);
        console.log('SENT CHUNKS: ' + JSON.stringify(sent));
        await shot('paste-multiline');
        break;
      }
      case 'sftp':
        await openTerminal();
        await runCmd('cd /tmp');
        await revealDir();
        await nav('文件');
        await page.waitForTimeout(1500);
        await shot('sftp');
        break;
      case 'editor-open':
        await openTerminal();
        await makeTestFile();
        await openEditor();
        await shot('editor-open');
        break;
      case 'editor-dirty':
        await openTerminal();
        await makeTestFile();
        await openEditor();
        await page.locator('.cm-content').click();
        await page.keyboard.type(' world');
        await page.waitForTimeout(600);
        await shot('editor-dirty');
        break;
      case 'ghost': {
        await openTerminal();
        await page.locator('.xterm:visible').first().click();
        await page.keyboard.type('ls /e', { delay: 30 });
        await page.waitForTimeout(900);
        await shot('ghost');
        break;
      }
      case 'ghost-home': {
        await openTerminal();
        await page.locator('.xterm:visible').first().click();
        await page.keyboard.type('ls /e', { delay: 30 });
        await page.waitForTimeout(900);
        await page.keyboard.press('Control+a');
        await page.waitForTimeout(400);
        await shot('ghost-home');
        break;
      }
      case 'tab': {
        await openTerminal();
        await page.locator('.xterm:visible').first().click();
        await page.keyboard.type('ls /e', { delay: 30 });
        await page.waitForTimeout(300);
        await page.keyboard.press('Tab');
        await page.waitForTimeout(700);
        await shot('tab');
        break;
      }
      case 'toast-copy': {
        await openTerminal();
        await page.locator('.xterm:visible').first().click();
        const line = page.locator('.xterm-rows > div', { hasText: /Last login/ }).first();
        await line.click({ clickCount: 3, force: true });
        await page.waitForTimeout(200);
        await line.click({ button: 'right', force: true });
        await page.waitForTimeout(700);
        await shot('toast-copy');
        break;
      }
      case 'editor-save': {
        await openTerminal();
        await makeTestFile();
        await openEditor();
        await page.locator('.cm-content').click();
        await page.keyboard.type(' world');
        await page.waitForTimeout(400);
        await page.keyboard.press('Control+s');
        await page.waitForTimeout(1000);
        await shot('editor-save');
        break;
      }
      case 'editor-guard': {
        await openTerminal();
        await makeTestFile();
        await openEditor();
        await page.locator('.cm-content').click();
        await page.keyboard.type(' world');
        await page.waitForTimeout(400);
        // 重载按钮 → 应触发原生 confirm（日志 [dialog]），自动拒绝后仍保持 dirty
        await page.locator('button[title="重新加载"]').click();
        await page.waitForTimeout(500);
        // 外层 tab 栏关闭编辑器 tab（第 2 个 tab）→ 应触发 confirm
        await page.locator('button[title="关闭"]').nth(1).click();
        await page.waitForTimeout(500);
        await shot('editor-guard');
        break;
      }
      case 'sftp-preview': {
        await openTerminal();
        await makeTestFile();
        await nav('文件');
        const file = page.locator('span', { hasText: /^ta-test\.txt$/ }).first();
        await file.waitFor({ timeout: 15000 });
        await file.click({ button: 'right', force: true });
        await page.waitForTimeout(400);
        await page.locator('button', { hasText: /预览/ }).first().click();
        await page.waitForTimeout(1200);
        await shot('sftp-preview');
        break;
      }
      case 'approval': {
        const base = process.env.SHOT_URL || 'http://127.0.0.1:8090';
        const j = (m, p, body) => fetch(base + p, { method: m, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }).then((r) => r.json().catch(() => null));
        // 1) MCP 令牌
        const tok = await j('POST', '/api/tokens', { name: 'uxtest' });
        if (!tok || !tok.token) throw new Error('no mcp token');
        // 2) 第二个未信任主机
        let hosts = await j('GET', '/api/hosts');
        let h2 = hosts.find((h) => h.name === 'local2');
        if (!h2) {
          h2 = await j('POST', '/api/hosts', { name: 'local2', host: '127.0.0.1', port: 22, username: 'alien', auth_type: 'private_key', private_key: fs.readFileSync('/tmp/ta-sshkey', 'utf8') });
          hosts = await j('GET', '/api/hosts');
          h2 = hosts.find((h) => h.name === 'local2');
        }
        // 3) MCP initialize（streamable HTTP）
        const mh = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: 'Bearer ' + tok.token };
        const mcp = async (payload, sid) => {
          const h = { ...mh };
          if (sid) h['mcp-session-id'] = sid;
          return fetch(base + '/mcp', { method: 'POST', headers: h, body: JSON.stringify(payload) });
        };
        const initRes = await mcp({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'uxtest', version: '1' } } });
        const sid = initRes.headers.get('mcp-session-id');
        await Promise.race([initRes.text(), new Promise((r) => setTimeout(() => r(''), 5000))]);
        const initNot = await mcp({ jsonrpc: '2.0', method: 'notifications/initialized' }, sid);
        await initNot.text().catch(() => {});
        // 4) 两台主机并发 ssh_connect → 两个连接审批
        const calls = [];
        calls.push(mcp({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'ssh_connect', arguments: { host: 1 } } }, sid).then((r) => r.text()).catch(() => ''));
        await page.waitForTimeout(600);
        calls.push(mcp({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'ssh_connect', arguments: { host: h2.id } } }, sid).then((r) => r.text()).catch(() => ''));
        // 5) 弹窗：多审批 chips + 60s 倒计时
        await page.waitForSelector('text=AI Agent 请求', { timeout: 20000 });
        await page.waitForTimeout(900);
        await shot('approval-connect');
        const chip2 = page.locator('button', { hasText: /^2\./ }).first();
        await chip2.click();
        await page.waitForTimeout(500);
        await shot('approval-switch');
        // 6) API 批准两个连接审批 → 取 sessionId → 触发命令审批
        const Database = (await import('better-sqlite3')).default;
        const pendDb = () => {
          const d = new Database('/tmp/ta-test-data/tunneladmin.db', { readonly: true });
          const rows = d.prepare("SELECT id FROM approvals WHERE status = 'pending'").all();
          d.close();
          return rows;
        };
        for (const p of pendDb()) await j('POST', `/api/approvals/${p.id}/resolve`, { approved: true, remember: false });
        const connText = await Promise.race([calls[0], new Promise((r) => setTimeout(() => r(''), 15000))]);
        // 解析 SSE → 外层 JSON → 内层 text(JSON) → sessionId
        let mcpSession = '';
        const dataLine = String(connText).split('\n').find((l) => l.startsWith('data: ') && l.includes('"id":2'));
        if (dataLine) {
          try {
            const outer = JSON.parse(dataLine.slice(6));
            const inner = outer.result?.content?.[0]?.text;
            mcpSession = inner ? JSON.parse(inner).sessionId ?? '' : '';
          } catch {
            mcpSession = '';
          }
        }
        const rules0 = await j('GET', '/api/cmd-rules');
        if (!rules0.find((x) => x.pattern === 'uxtest-echo')) await j('POST', '/api/cmd-rules', { pattern: 'uxtest-echo', action: 'approve', note: 'ux 视觉测试' });
        calls.push(mcp({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'ssh_exec', arguments: mcpSession ? { command: 'uxtest-echo hi', session: mcpSession } : { command: 'uxtest-echo hi' } } }, sid).then((r) => r.text()).catch(() => ''));
        await page.waitForSelector('text=AI Agent 请求执行命令', { timeout: 20000 });
        await page.waitForTimeout(900);
        await shot('approval-command');
        // 7) 收尾：拒绝残留审批
        for (const p of pendDb()) await j('POST', `/api/approvals/${p.id}/resolve`, { approved: false, remember: false });
        break;
      }


      case 'sftp-inline': {
        await openTerminal();
        await makeTestFile();
        await nav('文件');
        // 新建文件：非法名 → 行内错误提示
        await page.locator('button', { hasText: /＋ 文件/ }).first().click();
        await page.waitForTimeout(400);
        const inp = page.locator('input[placeholder*="文件名称"]');
        await inp.waitFor({ timeout: 5000 });
        await inp.fill('bad/name');
        await page.keyboard.press('Enter');
        await page.waitForTimeout(500);
        await shot('sftp-inline-error');
        // 合法名 → 创建成功
        await inp.fill('ux-new.txt');
        await page.keyboard.press('Enter');
        await page.waitForTimeout(1200);
        // 重命名 ta-test.txt → 行内输入
        const file = page.locator('span', { hasText: /^ta-test\.txt$/ }).first();
        await file.click({ button: 'right', force: true });
        await page.waitForTimeout(400);
        await page.locator('button', { hasText: /重命名/ }).first().click();
        await page.waitForTimeout(400);
        const rin = page.locator('input[value="ta-test.txt"]');
        await rin.waitFor({ timeout: 5000 });
        await rin.fill('ux-renamed.txt');
        await page.keyboard.press('Enter');
        await page.waitForTimeout(1200);
        await shot('sftp-inline-done');
        break;
      }


      case 'sftp-toast': {
        await openTerminal();
        await makeTestFile();
        await nav('文件');
        const f1 = page.locator('span', { hasText: /^ta-test\.txt$/ }).first();
        await f1.waitFor({ state: 'attached', timeout: 15000 });
        await f1.click({ button: 'right', force: true });
        await page.waitForTimeout(400);
        await page.locator('button', { hasText: /剪切/ }).first().click();
        await page.waitForTimeout(400);
        // 回到终端删除源文件
        await nav('终端');
        await page.locator('.xterm:visible').first().click();
        await page.keyboard.type('rm /tmp/ta-test.txt', { delay: 8 });
        await page.keyboard.press('Enter');
        await page.waitForTimeout(1200);
        // 回文件视图点击粘贴 → 源文件已不存在 → 服务端报错 → toast
        await nav('文件');
        await page.waitForTimeout(400);
        await page.locator('button', { hasText: /粘贴/ }).first().click();
        await page.waitForTimeout(1500);
        await shot('sftp-toast');
        break;
      }


      case 'sftp-drop': {
        await openTerminal();
        await makeTestFile();
        await nav('文件');
        const f1 = page.locator('span', { hasText: /^ta-test\.txt$/ }).first();
        await f1.waitFor({ state: 'attached', timeout: 15000 });
        await f1.click({ force: true });
        await page.waitForTimeout(400);
        // 合成 drop 事件到树容器空白处（DataTransfer 携带真实 File）
        await page.evaluate(() => {
          const file = new File(['ux drop test'], 'ux-drop.txt', { type: 'text/plain' });
          const dt = new DataTransfer();
          dt.items.add(file);
          const container = document.querySelector('.min-h-0.flex-1.overflow-y-auto');
          const rect = container.getBoundingClientRect();
          const ev = new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt });
          Object.defineProperty(ev, 'clientX', { value: rect.right - 30 });
          Object.defineProperty(ev, 'clientY', { value: rect.bottom - 30 });
          container.dispatchEvent(ev);
        });
        await page.waitForTimeout(2000);
        await nav('传输');
        await page.waitForTimeout(800);
        await shot('sftp-drop');
        break;
      }


      case 'ws-drop': {
        // 杀掉测试服务 → ws 断开 → 状态栏出现重连指示
        const pid = parseInt(fs.readFileSync('/tmp/ta-test-server.pid', 'utf8').trim(), 10);
        process.kill(pid, 'SIGTERM');
        await page.waitForTimeout(1800);
        await shot('ws-drop');
        // 重启测试服务 → 自动重连 → 指示消失
        const { spawn } = await import('node:child_process');
        const child = spawn('bash', ['-c', 'TUNNELADMIN_DATA_DIR=/tmp/ta-test-data TUNNELADMIN_AUTH=none PORT=8090 node server/dist/index.js > /tmp/ta-test-server.log 2>&1 & echo $! > /tmp/ta-test-server.pid'], { cwd: '/home/alien/sources/tunneladmin', detached: true });
        child.unref();
        await new Promise((r) => setTimeout(r, 2500));
        // 等待 /api/me 就绪
        for (let i = 0; i < 20; i++) {
          const ok = await fetch('http://127.0.0.1:8090/api/me').then((r) => r.ok).catch(() => false);
          if (ok) break;
          await new Promise((r) => setTimeout(r, 500));
        }
        await page.waitForTimeout(2500);
        await shot('ws-restored');
        break;
      }


      case 'paste-fail': {
        await openTerminal();
        // 模拟剪贴板权限被拒
        await page.evaluate(() => {
          navigator.clipboard.readText = () => Promise.reject(new Error('denied'));
        });
        await page.locator('.xterm:visible').first().click();
        await page.locator('.xterm:visible').first().click({ button: 'right' });
        await page.waitForTimeout(900);
        await shot('paste-fail');
        break;
      }


      case 'shortcuts': {
        await openTerminal();
        // Ctrl+Shift+backquote：新终端（同一主机第二个内层终端）
        await page.keyboard.press('Control+Shift+Backquote');
        await page.waitForTimeout(1500);
        // 第二个外层 tab：双击主机树 local2 开终端
        const l2 = page.locator('div[title*="@"]').filter({ hasText: 'local2' }).first();
        await l2.dblclick();
        await page.waitForFunction(() => {
          const rows = document.querySelector('.xterm-rows');
          return rows && /[$#]\s*$/.test(rows.innerText || '');
        }, { timeout: 20000 });
        // Ctrl+Tab：外层 tab 循环 local2 -> local
        await page.keyboard.press('Control+Tab');
        await page.waitForTimeout(800);
        await shot('shortcuts');
        break;
      }

      case 'search-count': {
        await openTerminal();
        await page.locator('.xterm:visible').first().click();
        await page.keyboard.press('Control+Shift+F');
        await page.waitForTimeout(400);
        await page.keyboard.type('Documentation', { delay: 8 });
        await page.waitForTimeout(600);
        await page.keyboard.press('Enter');
        await page.waitForTimeout(400);
        await shot('search-count-1');
        await page.locator('button[title="下一个"]').first().click();
        await page.waitForTimeout(400);
        await shot('search-count-2');
        break;
      }

      case 'transfer-retry': {
        await openTerminal();
        await makeTestFile();
        // 把测试文件设为 000 → 下载必然失败（读取无权限）
        await nav('终端');
        await page.locator('.xterm:visible').first().waitFor({ timeout: 15000 });
        await page.locator('.xterm:visible').first().click();
        await page.keyboard.type('chmod 000 /tmp/ta-test.txt', { delay: 8 });
        await page.keyboard.press('Enter');
        await page.waitForTimeout(800);
        await nav('文件');
        const f1 = page.locator('span', { hasText: /^ta-test\.txt$/ }).first();
        await f1.waitFor({ state: 'attached', timeout: 15000 });
        await f1.click({ button: 'right', force: true });
        await page.waitForTimeout(400);
        await page.locator('button', { hasText: /↓ 下载/ }).first().click();
        await page.waitForTimeout(1500);
        await nav('传输');
        await page.waitForTimeout(800);
        await shot('transfer-retry-1');
        // 恢复权限后重试（先切回 local 外层 tab，再回终端视图）
        await page.locator('div.cursor-grab').filter({ hasText: 'local' }).first().click();
        await page.waitForTimeout(400);
        await nav('终端');
        await page.locator('.xterm:visible').first().waitFor({ timeout: 15000 });
        await page.locator('.xterm:visible').first().click();
        await page.keyboard.type('chmod 644 /tmp/ta-test.txt', { delay: 8 });
        await page.keyboard.press('Enter');
        await page.waitForTimeout(800);
        await nav('传输');
        await page.locator('button', { hasText: /重试/ }).first().click();
        await page.waitForTimeout(2000);
        await shot('transfer-retry-2');
        break;
      }

      case 'audit': {
        // 审计表仅 MCP exec 写入：注入测试数据验证过滤/分页（测试库，可写）
        const { default: Database } = await import('better-sqlite3');
        const db = new Database('/tmp/ta-test-data/tunneladmin.db');
        const ins = db.prepare('INSERT INTO audit_log (source, host_id, host_name, command, exit_code, duration_ms) VALUES (?, ?, ?, ?, ?, ?)');
        for (let i = 0; i < 120; i++) {
          ins.run(i % 2 ? 'mcp' : 'web', i % 2 ? 2 : 1, i % 2 ? 'local2' : 'local', `seed-cmd-${i} ${i % 3 ? 'ls' : 'df'}`, i % 7 === 0 ? 1 : 0, 10 + i);
        }
        db.close();
        await openTerminal();
        await nav('审计');
        await page.waitForTimeout(800);
        await shot('audit');
        await page.locator('input[placeholder="命令关键词…"]').fill('seed-cmd-1');
        await page.waitForTimeout(400);
        await shot('audit-filter');
        break;
      }

      case 'host-modal-dirty': {
        await openTerminal();
        await nav('主机');
        await page.locator('button[title="新建主机"]').first().click();
        await page.waitForTimeout(500);
        await page.locator('input[placeholder="留空则用主机地址"]').fill('ux-dirty-host');
        await page.waitForTimeout(300);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(700);
        await shot('host-modal-dirty');
        break;
      }

      case 'ctx-flip': {
        await openTerminal();
        await makeTestFile();
        await nav('文件');
        await page.waitForTimeout(800);
        // 树滚到底，取最贴近底部的条目右键 → 菜单应向上翻转完整显示
        await page.evaluate(() => {
          const c = document.querySelector('.min-h-0.flex-1.overflow-y-auto');
          if (c) c.scrollTop = c.scrollHeight;
        });
        await page.waitForTimeout(600);
        const target = await page.evaluate(() => {
          const c = document.querySelector('.min-h-0.flex-1.overflow-y-auto');
          const rows = [...c.querySelectorAll('button')].filter((b) => b.querySelector('svg') && b.textContent.trim());
          let best = null;
          for (const b of rows) {
            const r = b.getBoundingClientRect();
            if (r.bottom <= window.innerHeight && r.bottom > (best ? best.bottom : 0)) best = { bottom: r.bottom, y: r.y };
          }
          return best;
        });
        console.log('target row bottom:', JSON.stringify(target));
        if (!target) throw new Error('no visible row');
        await page.mouse.click(200, target.y + 4, { button: 'right' });
        await page.waitForTimeout(500);
        const menu = await page.evaluate(() => {
          const el = document.querySelector('div.fixed.z-50.min-w-44');
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { top: r.top, bottom: r.bottom, height: r.height, innerH: window.innerHeight, fullyVisible: r.top >= 0 && r.bottom <= window.innerHeight };
        });
        console.log('menu:', JSON.stringify(menu));
        await shot('ctx-flip');
        break;
      }

      case 'metrics-pin': {
        await openTerminal();
        await page.waitForTimeout(4500); // 等首轮指标
        const mspan = page.locator('div.group.relative span.font-medium').first();
        await mspan.hover();
        await page.waitForTimeout(500);
        await page.locator('button[title="钉住面板（持续显示）"]').click();
        await page.mouse.move(760, 400); // 移开鼠标，钉住后面板应仍在
        await page.waitForTimeout(500);
        await shot('metrics-pin');
        // shell 退出（status=closed）→ 轮询跳过 → 10s 后出现「数据过期」
        await page.locator('.xterm:visible').first().click();
        await page.keyboard.type('exit', { delay: 10 });
        await page.keyboard.press('Enter');
        await page.waitForTimeout(13000);
        await shot('metrics-stale');
        break;
      }

      case 'toast-cap': {
        await openTerminal();
        await runCmd('echo toast toast toast toast');
        for (let i = 0; i < 10; i++) {
          await page.locator('.xterm:visible').first().click();
          // 双击选中一个词 → 右键复制 → toast
          await page.locator('.xterm-rows').first().locator('span').filter({ hasText: 'toast' }).first().dblclick({ force: true }).catch(() => {});
          await page.waitForTimeout(150);
          await page.locator('.xterm:visible').first().click({ button: 'right' });
          await page.waitForTimeout(250);
        }
        await page.waitForTimeout(500);
        const n = await page.evaluate(() => document.querySelectorAll('[class*="toast"], [data-toast]').length);
        console.log('toast-ish elements:', n);
        await shot('toast-cap');
        break;
      }

      case 'replay': {
        await openTerminal();
        await runCmd('echo replay-step-1');
        await runCmd('echo replay-step-2');
        // 悬停终端左上角出现「⏵ 回放」
        const xbox = await page.locator('.xterm:visible').first().boundingBox();
        await page.mouse.move(xbox.x + 40, xbox.y + 12);
        await page.waitForTimeout(400);
        await page.locator('button', { hasText: /回放/ }).first().click();
        await page.waitForTimeout(800);
        await page.locator('button', { hasText: /播放/ }).first().click();
        await page.waitForTimeout(2500);
        const prog = await page.evaluate(() => {
          const el = document.querySelector('.border-t .flex span');
          return el ? el.innerText : null;
        });
        console.log('progress:', prog);
        await shot('replay');
        break;
      }

      case 'plugin-install': {
        await page.locator('button[title="插件"]').first().click();
        await page.waitForTimeout(1000);
        await page.setInputFiles('input[type="file"][accept=".taplugin"]', '/tmp/ux-test-plugin.taplugin');
        // 轮询安装按钮文本，捕获「正在安装」忙态（安装完成前）
        const btnTexts = await page.evaluate(async () => {
          const seen = new Set();
          const t0 = Date.now();
          while (Date.now() - t0 < 8000) {
            const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('安装') || b.textContent.includes('处理中'));
            if (btn) seen.add(btn.textContent.trim());
            if (seen.size > 1) break;
            await new Promise((r) => setTimeout(r, 30));
          }
          return [...seen];
        });
        console.log('install button texts:', JSON.stringify(btnTexts));
        await shot('plugin-install-busy');
        await page.waitForTimeout(4000);
        await shot('plugin-install-done');
        break;
      }

      case 'unauth': {
        await openTerminal(); // 确保指标轮询在跑
        // 模拟会话过期：指标轮询返回 401
        await page.route('**/api/metrics*', (route) =>
          route.fulfill({ status: 401, contentType: 'application/json', body: '{}' }),
        );
        await page.waitForTimeout(5000);
        const txt = await page.evaluate(() => document.body.innerText.slice(0, 500));
        console.log('on login page:', txt.includes('登录'), '| has note:', txt.includes('会话已过期'));
        await shot('unauth');
        break;
      }

      case 'quick-connect': {
        // 把 local 设为受信任 → 绿点 + tooltip 可见
        const hosts = await (await fetch('http://127.0.0.1:8090/api/hosts')).json();
        const h = hosts.find((x) => x.id === 1);
        await fetch(`http://127.0.0.1:8090/api/hosts/${h.id}`, {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ name: h.name, host: h.host, port: h.port, username: h.username, auth_type: h.auth_type, jump_host_id: h.jump_host_id, credential_id: h.credential_id, group: h.group, tags: h.tags, note: h.note, trusted: true }),
        });
        await page.reload({ waitUntil: 'networkidle' });
        await page.waitForTimeout(1500);
        await nav('主机');
        await page.waitForTimeout(600);
        await shot('quick-connect');
        break;
      }

      case 'settings':
        await nav('设置');
        await page.waitForTimeout(600);
        await shot('settings');
        break;
      case 'transfer':
        await nav('传输');
        await page.waitForTimeout(400);
        await shot('transfer');
        break;
      default:
        console.error('未知场景: ' + s);
        process.exit(1);
    }
  }
}

await run(scenarios).catch((e) => {
  console.error('FAIL: ' + e.message);
  process.exitCode = 1;
});
await browser.close();

