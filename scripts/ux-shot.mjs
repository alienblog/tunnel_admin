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

