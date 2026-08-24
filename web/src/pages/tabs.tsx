import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type AuditEntry, type CmdRule, type Credential, type McpToken } from '../api';
import { useStore, type OuterTab } from '../store';
import FileEditor from '../components/FileEditor';
import { THEME_NAMES } from '../themes';
import { getDesktop, type DownloadPrefs } from '../desktop';
import { downloadWithProgress } from '../transfer';
import {
  IcBan,
  IcBolt,
  IcChart,
  IcClose,
  IcCopy,
  IcDice,
  IcDownload,
  IcEdit,
  IcFolder,
  IcFolderOpen,
  IcInbox,
  IcKey,
  IcKeyboard,
  IcLock,
  IcRefresh,
  IcRobot,
  IcTrash,
  IcUpload,
  IcWarn,
} from '../components/icons';

/** 外层工具 tab：文件编辑器 / 设置 / 传输管理器 / 审计 */

function fmtBytes(n: number): string {
  if (n >= 1024 * 1024 * 1024) return `${(n / 1024 / 1024 / 1024).toFixed(1)}G`;
  if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)}M`;
  if (n >= 1024) return `${(n / 1024).toFixed(0)}K`;
  return `${n}B`;
}

const inputCls =
  'rounded-sm border border-[#3c3c3c] bg-[#1e1e1e] px-2 py-1 text-[12px] text-[#cccccc] outline-none focus:border-[#007acc]';

/** 文件编辑器：双击文件打开，Ctrl+S 保存，5MB 上限（超限只读）；CodeMirror 语法高亮；未保存标识（顶栏 + tab ●） */
export function EditorTab({ tab }: { tab: Extract<OuterTab, { kind: 'editor' }> }) {
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [binary, setBinary] = useState(false);
  const [tooBig, setTooBig] = useState(false);
  const [error, setError] = useState('');
  const [cursor, setCursor] = useState({ line: 1, col: 1 });
  const [loaded, setLoaded] = useState(false);
  const [reloadSeq, setReloadSeq] = useState(0);
  const [content, setContent] = useState<string>('');
  // 文件大小防抖显示：避免每次按键 new Blob 全量拷贝（5MB 文件每键 MB 级拷贝导致输入卡顿）
  const [fileSize, setFileSize] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setFileSize(new Blob([content]).size), 300);
    return () => clearTimeout(t);
  }, [content]);
  const editorKey = `${reloadSeq}`;
  const closeOuterTab = useStore((s) => s.closeOuterTab);
  const setEditorDirty = useStore((s) => s.setEditorDirty);
  const pushToast = useStore((s) => s.pushToast);
  const dirtyRef = useRef(false);
  dirtyRef.current = dirty;

  const load = useCallback(async (): Promise<void> => {
    if (dirtyRef.current && !window.confirm('有未保存的修改，重新加载将丢失，确认重新加载？')) return;
    setError('');
    setLoaded(false);
    try {
      const r = await api<{ content: string; binary: boolean; truncated: boolean }>(
        `/api/sftp/read?hostId=${tab.hostId}&path=${encodeURIComponent(tab.path)}&maxBytes=${5 * 1024 * 1024}`,
      );
      setBinary(r.binary);
      setTooBig(r.truncated);
      setContent(r.binary ? '' : r.content);
      setDirty(false);
      setEditorDirty(tab.id, false);
      setReloadSeq((n) => n + 1); // 强制重建编辑器（新内容）
      setLoaded(true);
    } catch (err) {
      setError((err as Error).message);
      setLoaded(true);
    }
  }, [tab.hostId, tab.path, tab.id, setEditorDirty]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = useCallback(async (): Promise<void> => {
    if (binary || tooBig || saving || !dirtyRef.current) return;
    setSaving(true);
    setError('');
    try {
      await api('/api/sftp/write', {
        method: 'POST',
        body: JSON.stringify({ hostId: Number(tab.hostId), path: tab.path, content }),
      });
      setDirty(false);
      setEditorDirty(tab.id, false);
      const parent = tab.path.slice(0, tab.path.lastIndexOf('/')) || '/';
      useStore.getState().invalidateSftpPath(tab.hostId, parent);
      pushToast({ hostName: tab.hostName, kind: 'success', title: '编辑器', text: `已保存 ${tab.name}` });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }, [binary, tooBig, saving, content, tab, pushToast, setEditorDirty]);

  const markDirty = (text: string): void => {
    setContent(text); // 同步最新内容（保存/大小显示）
    setDirty(true);
    setEditorDirty(tab.id, true);
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#1e1e1e]">
      {/* 顶栏 */}
      <div className="flex h-9 shrink-0 items-center gap-2 border-b border-[#252526] bg-[#252526] px-3 text-[12px]">
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 text-[#858585]" fill="currentColor">
          <path d="M2 1.5h4.5l2 2H14a1 1 0 011 1V13a1 1 0 01-1 1H2a1 1 0 01-1-1V2.5a1 1 0 011-1z" />
        </svg>
        <span className="truncate font-mono text-[#9cdcfe]">{tab.path}</span>
        {dirty && <span className="shrink-0 rounded-sm bg-[#3b3b1d] px-1.5 py-0.5 text-[10px] text-[#cca700]">● 未保存</span>}
        {tooBig && <span className="shrink-0 rounded-sm bg-[#3b1d1d] px-1.5 py-0.5 text-[10px] text-[#f14c4c]">超过 5MB，只读</span>}
        {binary && <span className="shrink-0 rounded-sm bg-[#3b1d1d] px-1.5 py-0.5 text-[10px] text-[#f14c4c]">二进制文件</span>}
        <span className="ml-auto flex shrink-0 items-center gap-1">
          <button
            onClick={() => void load()}
            title="重新加载"
            className="rounded-sm px-1.5 py-0.5 text-[#858585] hover:bg-[#3a3d41] hover:text-white"
          >
            <IcRefresh className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => void save()}
            disabled={binary || tooBig || saving || !dirty}
            title="保存 (Ctrl+S)"
            className={`rounded-sm px-2.5 py-0.5 font-medium ${
              dirty && !binary && !tooBig
                ? 'bg-[#0e639c] text-white hover:bg-[#1177bb]'
                : 'border border-[#3c3c3c] text-[#858585] hover:bg-[#3a3d41]'
            } disabled:cursor-not-allowed disabled:opacity-50`}
          >
            {saving ? '保存中…' : '保存'}
          </button>
          <button
            onClick={() => closeOuterTab(tab.id)}
            title="关闭"
            className="rounded-sm px-1.5 py-0.5 text-[#858585] hover:bg-[#f14c4c]/20 hover:text-[#f14c4c]"
          >
            <IcClose className="h-3.5 w-3.5" />
          </button>
        </span>
      </div>
      {error && <div className="border-b border-[#252526] bg-[#3b1d1d] px-3 py-1 text-[11px] text-[#f14c4c]">{error}</div>}
      {/* 编辑区：CodeMirror 语法高亮；超限/二进制只读 */}
      <div className="relative min-h-0 flex-1">
        {!loaded ? (
          <div className="flex h-full items-center justify-center text-[#5a5a5a]">加载中…</div>
        ) : binary ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-[#5a5a5a]">
            <IcBan className="h-9 w-9" />
            <div>二进制文件无法编辑</div>
            <div className="font-mono text-[11px]">{tab.path}</div>
          </div>
        ) : (
          <FileEditor
            key={editorKey}
            initialContent={content}
            filename={tab.name}
            readOnly={tooBig}
            onChange={markDirty}
            onCursor={(line, col) => setCursor({ line, col })}
            onSave={() => void save()}
          />
        )}
      </div>
      {/* 底部状态 */}
      <div className="flex h-6 shrink-0 items-center gap-3 border-t border-[#252526] bg-[#007acc] px-3 text-[11px] text-white">
        <span>{tab.hostName}</span>
        <span>{tab.name}</span>
        {!binary && <span>{fmtBytes(fileSize)}</span>}
        {tooBig && <span className="text-[#ffd700]">只读</span>}
        <span className="ml-auto">行 {cursor.line}, 列 {cursor.col}</span>
      </div>
    </div>
  );
}

// ---------- 设置 ----------

/** 告警阈值配置（localStorage 持久） */
function AlertThresholds() {
  const alertThresholds = useStore((s) => s.alertThresholds);
  const setAlertThresholds = useStore((s) => s.setAlertThresholds);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('ta-alert-thresholds');
      if (saved) setAlertThresholds(JSON.parse(saved));
    } catch {
      // 忽略
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (key: 'cpu' | 'mem' | 'disk', v: string): void => {
    const n = Math.min(100, Math.max(1, parseInt(v, 10) || 90));
    const next = { ...alertThresholds, [key]: n };
    setAlertThresholds(next);
    localStorage.setItem('ta-alert-thresholds', JSON.stringify(next));
  };

  const rows: Array<[keyof typeof alertThresholds, string]> = [
    ['cpu', 'CPU'],
    ['mem', '内存'],
    ['disk', '磁盘'],
  ];
  return (
    <div className="flex flex-col gap-2">
      {rows.map(([key, label]) => (
        <label key={key} className="flex items-center gap-2 text-[12px] text-[#cccccc]">
          <span className="w-10">{label}</span>
          <input
            type="number"
            min={1}
            max={100}
            value={alertThresholds[key]}
            onChange={(e) => set(key, e.target.value)}
            className={`${inputCls} w-20`}
          />
          <span className="text-[#858585]">%</span>
        </label>
      ))}
      <div className="text-[11px] text-[#5a5a5a]">指标超限时状态栏弹出提醒（恢复后重置）</div>
    </div>
  );
}

/** 快捷命令编辑（状态栏显示 name，点击执行 value） */
function QuickCommands() {
  const quickCommands = useStore((s) => s.quickCommands);
  const setQuickCommands = useStore((s) => s.setQuickCommands);
  const [name, setName] = useState('');
  const [value, setValue] = useState('');

  const add = (e: React.FormEvent): void => {
    e.preventDefault();
    const cmd = value.trim();
    if (!cmd) return;
    setQuickCommands([...quickCommands, { name: name.trim() || cmd, value: cmd }]);
    setName('');
    setValue('');
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="text-[11px] text-[#5a5a5a]">
        状态栏显示名称，点击即在当前激活终端执行对应命令
      </div>
      <form onSubmit={add} className="flex gap-1.5">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="显示名称，如 ls"
          className={`${inputCls} w-28 shrink-0`}
        />
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="实际命令，如 ls -la"
          className={`${inputCls} min-w-0 flex-1 font-mono`}
        />
        <button type="submit" className="shrink-0 rounded-sm bg-[#0e639c] px-2.5 py-1 text-[12px] font-medium text-white hover:bg-[#1177bb]">
          ＋
        </button>
      </form>
      <div className="flex flex-col gap-1">
        {quickCommands.map((c, i) => (
          <div key={i} className="group flex items-center gap-1.5 rounded-sm px-2 py-1 text-[12px] hover:bg-[#2a2d2e]">
            <span className="shrink-0 text-[#cccccc]">{c.name}</span>
            <span className="min-w-0 flex-1 truncate font-mono text-[#5a5a5a]">{c.value}</span>
            <button
              title="上移"
              onClick={() => {
                if (i === 0) return;
                const next = [...quickCommands];
                [next[i - 1], next[i]] = [next[i], next[i - 1]];
                setQuickCommands(next);
              }}
              className="hidden rounded px-1 text-[#858585] hover:bg-[#3a3d41] hover:text-white group-hover:inline"
            >
              ↑
            </button>
            <button
              title="下移"
              onClick={() => {
                if (i === quickCommands.length - 1) return;
                const next = [...quickCommands];
                [next[i + 1], next[i]] = [next[i], next[i + 1]];
                setQuickCommands(next);
              }}
              className="hidden rounded px-1 text-[#858585] hover:bg-[#3a3d41] hover:text-white group-hover:inline"
            >
              ↓
            </button>
            <button
              title="删除"
              onClick={() => setQuickCommands(quickCommands.filter((_, j) => j !== i))}
              className="hidden rounded px-1 text-[#858585] hover:bg-[#f14c4c]/20 hover:text-[#f14c4c] group-hover:inline"
            >
              <IcClose className="h-3 w-3" />
            </button>
          </div>
        ))}
        {quickCommands.length === 0 && <div className="text-[11px] text-[#5a5a5a]">暂无快捷命令</div>}
      </div>
    </div>
  );
}

/** MCP 配置：令牌 + 危险命令规则 + 接入提示词 */
function McpSettings() {
  const pushToast = useStore((s) => s.pushToast);
  const [tokens, setTokens] = useState<McpToken[]>([]);
  const [name, setName] = useState('');
  const [created, setCreated] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [rules, setRules] = useState<CmdRule[]>([]);
  const [rulePattern, setRulePattern] = useState('');
  const [ruleAction, setRuleAction] = useState<'block' | 'approve'>('block');
  const [ruleNote, setRuleNote] = useState('');
  const [copying, setCopying] = useState(false);
  const mcpUrl = useStore((s) => s.mcpUrl);
  const setMcpUrl = useStore((s) => s.setMcpUrl);
  /** 待选择令牌（多个令牌时弹选择行） */
  const [promptPick, setPromptPick] = useState(false);
  /** MCP 端口配置 */
  const [mcpPortInput, setMcpPortInput] = useState('');
  const [mcpPortSaving, setMcpPortSaving] = useState(false);
  const [portEnvOverride, setPortEnvOverride] = useState(false);

  const loadRules = useCallback(async (): Promise<void> => {
    try {
      setRules(await api<CmdRule[]>('/api/cmd-rules'));
    } catch {
      // 忽略
    }
  }, []);

  const loadTokens = useCallback(async (): Promise<void> => {
    try {
      setTokens(await api<McpToken[]>('/api/tokens'));
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  useEffect(() => {
    void loadRules();
    void loadTokens();
    void api<{ url: string; port: number }>('/api/mcp/info')
      .then((r) => {
        setMcpUrl(r.url);
        setMcpPortInput(String(r.port));
      })
      .catch(() => {});
    void api<{ port: number | null; envOverride: number | null }>('/api/mcp/port')
      .then((r) => setPortEnvOverride(r.envOverride !== null))
      .catch(() => {});
  }, [loadRules, loadTokens]);

  const addRule = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!rulePattern.trim()) return;
    try {
      await api('/api/cmd-rules', { method: 'POST', body: JSON.stringify({ pattern: rulePattern, action: ruleAction, note: ruleNote }) });
      setRulePattern('');
      setRuleNote('');
      await loadRules();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const removeRule = async (id: number): Promise<void> => {
    try {
      await api(`/api/cmd-rules/${id}`, { method: 'DELETE' });
      await loadRules();
    } catch {
      // 忽略
    }
  };

  const create = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setError('');
    try {
      const r = await api<{ token: string }>('/api/tokens', { method: 'POST', body: JSON.stringify({ name }) });
      setCreated(r.token);
      setName('');
      await loadTokens();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const revoke = async (t: McpToken): Promise<void> => {
    if (!confirm(`确认吊销 token「${t.name}」？`)) return;
    try {
      await api(`/api/tokens/${t.id}`, { method: 'DELETE' });
      await loadTokens();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  /** 复制 MCP 接入提示词（动态地址 + 令牌选择；无令牌先提示创建） */
  const copyPrompt = async (tokenId?: number): Promise<void> => {
    const id = tokenId ?? (tokens.length === 1 ? tokens[0].id : undefined);
    if (id === undefined) {
      if (tokens.length === 0) {
        setError('还没有 MCP 令牌，请先在上方创建');
        return;
      }
      setPromptPick(true);
      return;
    }
    setCopying(true);
    setError('');
    try {
      const r = await api<{ prompt: string }>(`/api/mcp/prompt?tokenId=${id}`);
      await navigator.clipboard.writeText(r.prompt);
      setPromptPick(false);
      pushToast({ hostName: 'MCP', kind: 'success', title: 'MCP', text: '接入提示词已复制（含地址与令牌），可直接粘贴给 agent' });
    } catch (err) {
      setError(`生成失败：${(err as Error).message}`);
    } finally {
      setCopying(false);
    }
  };

  const availableTokens = tokens.filter((t) => !t.revoked);

  /** 保存 MCP 端口（保存即生效，持久化到服务端 data/config.json） */
  const saveMcpPort = async (): Promise<void> => {
    const raw = mcpPortInput.trim();
    const port = raw === '' ? null : Number(raw);
    if (port !== null && (!Number.isInteger(port) || port < 1 || port > 65535)) {
      setError('端口必须是 1-65535 的整数');
      return;
    }
    setMcpPortSaving(true);
    setError('');
    try {
      const r = await api<{ ok: boolean; port: number | null }>('/api/mcp/port', {
        method: 'POST',
        body: JSON.stringify({ port }),
      });
      const info = await api<{ url: string; port: number }>('/api/mcp/info');
      setMcpUrl(info.url);
      setMcpPortInput(r.port === null ? String(info.port) : String(r.port));
      pushToast({
        hostName: 'MCP',
        kind: 'success',
        title: 'MCP',
        text: r.port === null ? 'MCP 已切回主服务端口' : `MCP 端口已切换为 ${r.port}（保存即生效）`,
      });
    } catch (err) {
      setError(`端口设置失败：${(err as Error).message}`);
    } finally {
      setMcpPortSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="mb-2 flex items-center gap-2">
          <span className="text-[13px] font-semibold text-[#cccccc]">接入提示词</span>
          <button
            onClick={() => void copyPrompt()}
            disabled={copying}
            className="rounded-sm bg-[#0e639c] px-2.5 py-1 text-[12px] font-medium text-white hover:bg-[#1177bb] disabled:opacity-60"
          >
            {copying ? (
              '获取中…'
            ) : (
              <span className="flex items-center gap-1">
                <IcCopy className="h-3 w-3" /> 复制提示词
              </span>
            )}
          </button>
        </div>
        <div className="text-[11px] leading-relaxed text-[#5a5a5a]">
          一键复制一段说明（endpoint / 鉴权 / 工具清单），粘贴给 AI agent 即可接入本 MCP server
        </div>
        {mcpUrl && (
          <div className="mt-1.5 text-[11px] leading-relaxed text-[#5a5a5a]">
            MCP 地址：<code className="rounded-sm bg-[#1e1e1e] px-1 font-mono text-[10px] text-[#4ec9b0]">{mcpUrl}</code>
          </div>
        )}
        {/* MCP 端口配置：手动输入或随机生成，保存即生效 */}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-[#858585]">MCP 端口：</span>
          <input
            value={mcpPortInput}
            onChange={(e) => setMcpPortInput(e.target.value)}
            placeholder="留空 = 使用主服务端口"
            className={`${inputCls} w-28 font-mono`}
          />
          <button
            title="随机生成端口"
            onClick={() => setMcpPortInput(String(10000 + Math.floor(Math.random() * 50000)))}
            className="rounded-sm border border-[#3c3c3c] px-2 py-1 text-[11px] text-[#cccccc] hover:bg-[#2a2d2e]"
          >
            <span className="flex items-center gap-1"><IcDice className="h-3 w-3" /> 随机</span>
          </button>
          <button
            title="保存并应用端口"
            onClick={() => void saveMcpPort()}
            disabled={mcpPortSaving || portEnvOverride}
            className="rounded-sm bg-[#0e639c] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#1177bb] disabled:opacity-60"
          >
            {mcpPortSaving ? '保存中…' : '保存'}
          </button>
          <button
            title="关闭独立端口（MCP 回到主服务端口）"
            onClick={() => {
              setMcpPortInput('');
              void saveMcpPort();
            }}
            disabled={mcpPortSaving || portEnvOverride}
            className="rounded-sm border border-[#3c3c3c] px-2 py-1 text-[11px] text-[#858585] hover:bg-[#2a2d2e] disabled:opacity-60"
          >
            关闭独立端口
          </button>
        </div>
        {portEnvOverride && (
          <div className="mt-1 text-[11px] text-[#cca700]">已设置 TUNNELADMIN_MCP_PORT 环境变量，端口由环境变量控制</div>
        )}
        {promptPick && availableTokens.length > 1 && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            <span className="text-[11px] text-[#858585]">选择用于生成提示词的令牌：</span>
            {availableTokens.map((t) => (
              <button
                key={t.id}
                onClick={() => void copyPrompt(t.id)}
                disabled={copying}
                className="rounded-sm border border-[#3c3c3c] px-2 py-0.5 text-[11px] text-[#cccccc] hover:bg-[#2a2d2e] disabled:opacity-60"
              >
                {t.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-[#252526] pt-3">
        <div className="mb-2 text-[13px] font-semibold text-[#cccccc]">MCP 令牌</div>
        <div className="mb-2 text-[11px] leading-relaxed text-[#5a5a5a]">
          Agent 调用 <code className="rounded-sm bg-[#1e1e1e] px-1 font-mono text-[10px] text-[#4ec9b0]">{mcpUrl || `${location.origin}/mcp`}</code>，携带
          Bearer Token
        </div>
        <form onSubmit={create} className="mb-2 flex gap-1.5">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="用途标识，如 claude-code"
            className={`${inputCls} min-w-0 flex-1`}
          />
          <button type="submit" className="shrink-0 rounded-sm bg-[#0e639c] px-2.5 py-1 text-[12px] font-medium text-white hover:bg-[#1177bb]">
            生成
          </button>
        </form>
        {created && (
          <div className="mb-2 rounded-sm border border-[#cca700]/60 bg-[#3b3116] p-2">
            <div className="mb-1 text-[11px] font-medium text-[#cca700]">Token 仅显示一次：</div>
            <div className="break-all font-mono text-[11px] text-[#4ec9b0]">{created}</div>
            <button onClick={() => setCreated(null)} className="mt-1 text-[10px] text-[#858585] hover:text-[#cccccc]">
              已保存，关闭
            </button>
          </div>
        )}
        <div className="flex flex-col gap-1">
          {tokens.map((t) => (
            <div key={t.id} className="group flex items-center gap-1.5 rounded-sm px-2 py-[3px] text-[12px] hover:bg-[#2a2d2e]">
              <span className="truncate text-[#cccccc]">{t.name}</span>
              <span className="ml-auto hidden shrink-0 text-[10px] text-[#5a5a5a] group-hover:inline">{t.last_used_at ?? '未使用'}</span>
              <button
                title="吊销"
                className="hidden shrink-0 rounded px-1 text-[#858585] hover:bg-[#f14c4c]/20 hover:text-[#f14c4c] group-hover:block"
                onClick={() => void revoke(t)}
              >
                <IcClose className="h-3 w-3" />
              </button>
            </div>
          ))}
          {tokens.length === 0 && <div className="text-[11px] text-[#5a5a5a]">暂无 Token</div>}
        </div>
      </div>

      <div className="border-t border-[#252526] pt-3">
        <div className="mb-2 text-[13px] font-semibold text-[#cccccc]">危险命令规则</div>
        <div className="mb-2 text-[11px] leading-relaxed text-[#5a5a5a]">
          MCP 执行匹配规则的命令时：拦截（block）或弹窗审批（approve）
        </div>
        <form onSubmit={addRule} className="mb-2 flex flex-col gap-1.5">
          <input
            value={rulePattern}
            onChange={(e) => setRulePattern(e.target.value)}
            placeholder="正则，如 ^\s*rm\s+-rf\s+/"
            className={`${inputCls} font-mono`}
          />
          <div className="flex gap-1.5">
            <select
              value={ruleAction}
              onChange={(e) => setRuleAction(e.target.value as 'block' | 'approve')}
              className={`${inputCls} shrink-0`}
            >
              <option value="block">拦截</option>
              <option value="approve">审批</option>
            </select>
            <input
              value={ruleNote}
              onChange={(e) => setRuleNote(e.target.value)}
              placeholder="说明"
              className={`${inputCls} min-w-0 flex-1`}
            />
            <button type="submit" className="shrink-0 rounded-sm bg-[#0e639c] px-2 py-1 text-[12px] text-white hover:bg-[#1177bb]">
              ＋
            </button>
          </div>
        </form>
        <div className="flex flex-col gap-1">
          {rules.map((r) => (
            <div key={r.id} className="group flex items-center gap-1.5 rounded-sm px-2 py-[3px] text-[11px] hover:bg-[#2a2d2e]">
              {r.action === 'block' ? <IcBan className="h-3.5 w-3.5 shrink-0 text-[#f14c4c]" /> : <IcWarn className="h-3.5 w-3.5 shrink-0 text-[#cca700]" />}
              <span className="min-w-0 flex-1 truncate font-mono text-[#9cdcfe]">{r.pattern}</span>
              <span className="hidden shrink-0 text-[#5a5a5a] group-hover:inline">{r.note}</span>
              <button
                title="删除"
                className="hidden shrink-0 rounded px-1 text-[#858585] hover:bg-[#f14c4c]/20 hover:text-[#f14c4c] group-hover:block"
                onClick={() => void removeRule(r.id)}
              >
                <IcClose className="h-3 w-3" />
              </button>
            </div>
          ))}
          {rules.length === 0 && <div className="text-[11px] text-[#5a5a5a]">暂无规则</div>}
        </div>
      </div>

      {error && <div className="rounded-sm bg-[#3b1d1d] px-3 py-1 text-[11px] text-[#f14c4c]">{error}</div>}
    </div>
  );
}

/** 下载管理器：默认目录 / 每次询问模式（仅桌面版） */
function DownloadSettings() {
  const desktop = getDesktop();
  const [prefs, setPrefs] = useState<DownloadPrefs | null>(null);

  useEffect(() => {
    if (desktop) void desktop.getDownloadPrefs().then(setPrefs);
  }, [desktop]);

  if (!desktop) {
    return <div className="text-[12px] text-[#858585]">下载设置仅桌面版可用（Web 版由浏览器管理下载位置）</div>;
  }
  if (!prefs) return <div className="text-[12px] text-[#858585]">加载中…</div>;

  const update = (p: Partial<DownloadPrefs>): void => {
    void desktop.setDownloadPrefs(p).then(setPrefs);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="mb-1 text-[13px] font-semibold text-[#cccccc]">下载</div>
      <label className="flex cursor-pointer items-start gap-2 text-[12px] text-[#cccccc]">
        <input
          type="radio"
          name="dl-mode"
          checked={prefs.mode === 'ask'}
          onChange={() => update({ mode: 'ask' })}
          className="mt-0.5 accent-[#007acc]"
        />
        <span>
          每次下载前询问
          <span className="ml-1 text-[#858585]">（一次下载多个文件只询问一次，选择目录后本批文件全部存入）</span>
        </span>
      </label>
      <label className="flex cursor-pointer items-start gap-2 text-[12px] text-[#cccccc]">
        <input
          type="radio"
          name="dl-mode"
          checked={prefs.mode === 'default'}
          onChange={() => update({ mode: 'default' })}
          className="mt-0.5 accent-[#007acc]"
        />
        <span>
          直接下载到默认目录
          <span className="ml-1 text-[#858585]">（点击下载后立即开始，不再询问）</span>
        </span>
      </label>
      {prefs.mode === 'default' && (
        <div className="mt-1 flex items-center gap-2">
          <span className="shrink-0 text-[12px] text-[#cccccc]">默认目录：</span>
          <span
            title={prefs.dir || '系统下载目录'}
            className="min-w-0 flex-1 truncate rounded-sm border border-[#3c3c3c] bg-[#1e1e1e] px-2 py-1 text-[12px] text-[#cccccc]"
          >
            {prefs.dir || '系统下载目录'}
          </span>
          <button
            onClick={() => {
              void desktop.chooseDownloadDir().then((d) => {
                if (d) update({ dir: d });
              });
            }}
            className="shrink-0 rounded-sm border border-[#3c3c3c] px-3 py-1 text-[12px] text-[#cccccc] hover:bg-[#3a3d41]"
          >
            选择…
          </button>
          {prefs.dir && (
            <button
              onClick={() => update({ dir: '' })}
              title="改回系统下载目录"
              className="shrink-0 rounded-sm border border-[#3c3c3c] px-3 py-1 text-[12px] text-[#f14c4c] hover:bg-[#3b1d1d]"
            >
              恢复系统默认
            </button>
          )}
        </div>
      )}
      <div className="mt-2 text-[11px] text-[#5a5a5a]">
        下载完成后可在传输管理器中对每个文件点击「定位」打开所在文件夹并选中文件。
      </div>
    </div>
  );
}

/** 凭据管理：单独保存用户名/密码/私钥，设置主机时可下拉引用 */
function CredentialsSettings() {
  const hosts = useStore((s) => s.hosts);
  const [list, setList] = useState<Credential[]>([]);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<Credential | null>(null);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [authType, setAuthType] = useState<'password' | 'private_key'>('password');
  const [password, setPassword] = useState('');
  const [privateKey, setPrivateKey] = useState('');
  const [passphrase, setPassphrase] = useState('');

  const load = useCallback(async (): Promise<void> => {
    try {
      setList(await api<Credential[]>('/api/credentials'));
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const reset = (): void => {
    setEditing(null);
    setName('');
    setUsername('');
    setAuthType('password');
    setPassword('');
    setPrivateKey('');
    setPassphrase('');
    setError('');
  };

  const submit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setError('');
    const body: Record<string, unknown> = { name: name.trim(), username: username.trim(), auth_type: authType };
    if (authType === 'password') {
      if (password !== '') body.password = password;
    } else {
      if (privateKey !== '') body.private_key = privateKey;
      body.passphrase = passphrase !== '' ? passphrase : undefined;
    }
    try {
      if (editing) await api(`/api/credentials/${editing.id}`, { method: 'PUT', body: JSON.stringify(body) });
      else await api('/api/credentials', { method: 'POST', body: JSON.stringify(body) });
      reset();
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const remove = async (c: Credential): Promise<void> => {
    const refs = hosts.filter((h) => h.credential_id === c.id);
    const msg = refs.length > 0
      ? `确认删除凭据「${c.name}」？${refs.map((h) => `「${h.name}」`).join('、')}（${refs.length} 台主机）正在引用它；删除后这些主机将没有任何可用凭据、无法连接，需在主机编辑里重新填写凭据。`
      : `确认删除凭据「${c.name}」？`;
    if (!confirm(msg)) return;
    try {
      await api(`/api/credentials/${c.id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="text-[11px] leading-relaxed text-[#5a5a5a]">
        保存常用服务器凭据（用户名/密码/私钥），设置主机时可直接下拉引用；凭据更新对所有引用它的主机生效
      </div>
      {/* 新建/编辑表单 */}
      <form onSubmit={submit} className="flex flex-col gap-2 rounded-sm border border-[#252526] bg-[#252526] p-3">
        <div className="flex gap-1.5">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="凭据名称，如 服务器root" className={`${inputCls} w-40 shrink-0`} />
          <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="用户名" className={`${inputCls} w-32 shrink-0`} />
          <select value={authType} onChange={(e) => setAuthType(e.target.value as 'password' | 'private_key')} className={`${inputCls} w-20 shrink-0`}>
            <option value="password">密码</option>
            <option value="private_key">私钥</option>
          </select>
          <button type="submit" className="shrink-0 rounded-sm bg-[#0e639c] px-3 py-1 text-[12px] font-medium text-white hover:bg-[#1177bb]">
            {editing ? '保存修改' : '＋ 新建'}
          </button>
          {editing && (
            <button type="button" onClick={reset} className="shrink-0 rounded-sm border border-[#3c3c3c] px-2 py-1 text-[11px] text-[#858585] hover:bg-[#3a3d41]">
              取消编辑
            </button>
          )}
        </div>
        {authType === 'password' ? (
          <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" placeholder={editing ? '密码（留空保持不变）' : '密码'} className={`${inputCls} max-w-sm font-mono`} />
        ) : (
          <>
            <textarea value={privateKey} onChange={(e) => setPrivateKey(e.target.value)} placeholder={editing ? '私钥（留空保持不变）' : '私钥'} className={`${inputCls} h-20 max-w-lg font-mono text-xs`} />
            <input value={passphrase} onChange={(e) => setPassphrase(e.target.value)} type="password" placeholder="私钥口令（可选）" className={`${inputCls} max-w-sm`} />
          </>
        )}
        {error && <div className="text-[11px] text-[#f14c4c]">{error}</div>}
      </form>
      {/* 列表 */}
      <div className="flex flex-col gap-1">
        {list.map((c) => (
          <div key={c.id} className="group flex items-center gap-1.5 rounded-sm px-2 py-[3px] text-[12px] hover:bg-[#2a2d2e]">
            <IcKey className="h-3.5 w-3.5 text-[#cca700]" />
            <span className="truncate text-[#cccccc]">{c.name}</span>
            <span className="shrink-0 text-[#5a5a5a]">{c.username} · {c.auth_type === 'password' ? '密码' : '私钥'}</span>
            <span className="ml-auto hidden shrink-0 text-[10px] text-[#5a5a5a] group-hover:inline">更新于 {c.updated_at}</span>
            <button
              title="编辑"
              onClick={() => {
                setEditing(c);
                setName(c.name);
                setUsername(c.username);
                setAuthType(c.auth_type);
                setPassword('');
                setPrivateKey('');
                setPassphrase('');
                setError('');
              }}
              className="hidden shrink-0 rounded px-1 text-[#858585] hover:bg-[#3a3d41] hover:text-white group-hover:block"
            >
              <IcEdit className="h-3.5 w-3.5" />
            </button>
            <button
              title="删除"
              onClick={() => void remove(c)}
              className="hidden shrink-0 rounded px-1 text-[#858585] hover:bg-[#f14c4c]/20 hover:text-[#f14c4c] group-hover:block"
            >
              <IcClose className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
        {list.length === 0 && <div className="text-[11px] text-[#5a5a5a]">暂无凭据</div>}
      </div>
    </div>
  );
}

/** 修改 Web 登录密码 */
function PasswordSettings() {
  const pushToast = useStore((s) => s.pushToast);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [authRequired, setAuthRequired] = useState(true);

  useEffect(() => {
    void api<{ authRequired?: boolean }>('/api/me')
      .then((r) => setAuthRequired(r.authRequired ?? true))
      .catch(() => {});
  }, []);

  const submit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 6) {
      setError('新密码至少 6 位');
      return;
    }
    if (newPassword !== confirm) {
      setError('两次输入的新密码不一致');
      return;
    }
    setSaving(true);
    try {
      await api('/api/password', {
        method: 'POST',
        body: JSON.stringify({ oldPassword, newPassword }),
      });
      setOldPassword('');
      setNewPassword('');
      setConfirm('');
      pushToast({
        hostName: '设置',
        kind: 'success',
        title: '密码',
        text: authRequired ? '密码已修改，下次登录请使用新密码' : '密码已设置（免登录模式，重启并去掉 TUNNELADMIN_AUTH=none 后生效）',
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="text-[11px] leading-relaxed text-[#5a5a5a]">
        {authRequired
          ? '修改 Web 登录密码（旧密码验证后生效）'
          : '当前为免登录模式（TUNNELADMIN_AUTH=none），设置密码后需重启服务并去掉该环境变量才生效'}
      </div>
      <form onSubmit={submit} className="flex max-w-sm flex-col gap-2">
        {authRequired && (
          <label className="flex items-center gap-2 text-[12px] text-[#cccccc]">
            <span className="w-16 shrink-0">旧密码</span>
            <input
              type="password"
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              className={`${inputCls} min-w-0 flex-1`}
              autoComplete="current-password"
            />
          </label>
        )}
        <label className="flex items-center gap-2 text-[12px] text-[#cccccc]">
          <span className="w-16 shrink-0">新密码</span>
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className={`${inputCls} min-w-0 flex-1`}
            autoComplete="new-password"
          />
        </label>
        <label className="flex items-center gap-2 text-[12px] text-[#cccccc]">
          <span className="w-16 shrink-0">确认密码</span>
          <input
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className={`${inputCls} min-w-0 flex-1`}
            autoComplete="new-password"
          />
        </label>
        {error && <div className="text-[11px] text-[#f14c4c]">{error}</div>}
        <div>
          <button
            type="submit"
            disabled={saving}
            className="rounded-sm bg-[#0e639c] px-3 py-1 text-[12px] font-medium text-white hover:bg-[#1177bb] disabled:opacity-60"
          >
            {saving ? '保存中…' : '修改密码'}
          </button>
        </div>
      </form>
    </div>
  );
}

/** 设置页：左侧分类导航 + 右侧内容 */
export function SettingsTab() {
  const [section, setSection] = useState<'terminal' | 'monitor' | 'mcp' | 'quick' | 'password' | 'credentials' | 'download'>('terminal');
  const themeName = useStore((s) => s.terminalTheme);
  const setTerminalTheme = useStore((s) => s.setTerminalTheme);

  const nav: Array<{ key: typeof section; label: string; icon: React.ReactNode }> = [
    { key: 'terminal', label: '终端', icon: <IcKeyboard className="h-3.5 w-3.5" /> },
    { key: 'monitor', label: '监控', icon: <IcChart className="h-3.5 w-3.5" /> },
    { key: 'mcp', label: 'MCP', icon: <IcRobot className="h-3.5 w-3.5" /> },
    { key: 'credentials', label: '凭据', icon: <IcKey className="h-3.5 w-3.5" /> },
    ...(getDesktop() ? [{ key: 'download' as const, label: '下载', icon: <IcInbox className="h-3.5 w-3.5" /> }] : []),
    { key: 'quick', label: '快捷命令', icon: <IcBolt className="h-3.5 w-3.5" /> },
    { key: 'password', label: '密码', icon: <IcLock className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="flex h-full min-h-0 bg-[#1e1e1e]">
      {/* 左侧分类导航 */}
      <div className="flex w-40 shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-[#252526] bg-[#252526] p-2">
        {nav.map((n) => (
          <button
            key={n.key}
            onClick={() => setSection(n.key)}
            className={`flex items-center gap-2 rounded-sm px-2 py-1.5 text-left text-[13px] ${
              section === n.key ? 'bg-[#094771] text-white' : 'text-[#cccccc] hover:bg-[#2a2d2e]'
            }`}
          >
            <span>{n.icon}</span>
            {n.label}
          </button>
        ))}
      </div>
      {/* 内容 */}
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {section === 'terminal' && (
          <div className="flex flex-col gap-2">
            <div className="mb-1 text-[13px] font-semibold text-[#cccccc]">终端主题</div>
            {Object.entries(THEME_NAMES).map(([key, label]) => (
              <label key={key} className="flex cursor-pointer items-center gap-2 text-[12px] text-[#cccccc]">
                <input
                  type="radio"
                  name="terminal-theme"
                  checked={themeName === key}
                  onChange={() => {
                    setTerminalTheme(key);
                    localStorage.setItem('ta-terminal-theme', key);
                  }}
                  className="accent-[#007acc]"
                />
                {label}
              </label>
            ))}
          </div>
        )}
        {section === 'monitor' && (
          <div className="flex flex-col gap-2">
            <div className="mb-1 text-[13px] font-semibold text-[#cccccc]">告警阈值</div>
            <AlertThresholds />
          </div>
        )}
        {section === 'mcp' && <McpSettings />}
        {section === 'credentials' && <CredentialsSettings />}
        {section === 'download' && <DownloadSettings />}
        {section === 'quick' && (
          <div className="flex flex-col gap-2">
            <div className="mb-1 text-[13px] font-semibold text-[#cccccc]">快捷命令</div>
            <QuickCommands />
          </div>
        )}
        {section === 'password' && (
          <div className="flex flex-col gap-2">
            <div className="mb-1 text-[13px] font-semibold text-[#cccccc]">登录密码</div>
            <PasswordSettings />
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- 传输管理器 ----------

function fmtRate(n: number): string {
  if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)}M/s`;
  if (n >= 1024) return `${(n / 1024).toFixed(0)}K/s`;
  return `${n.toFixed(0)}B/s`;
}

export function TransferTab() {
  const transfers = useStore((s) => s.transfers);
  const clearTransfers = useStore((s) => s.clearTransfers);

  /** 失败下载重试：复用原记录重新拉取（需记录里有 hostId） */
  const retry = async (t: (typeof transfers)[number]): Promise<void> => {
    if (!t.hostId) return;
    try {
      await downloadWithProgress(t.hostName, `/api/sftp/download?hostId=${t.hostId}&path=${encodeURIComponent(t.path)}`, t.name, t.path, t.id);
    } catch {
      // 失败状态已由 downloadWithProgress 写回记录
    }
  };

  /** 相对时间（每秒 tick 自动刷新） */
  const fmtRel = (ts: number, now: number): string => {
    const s = Math.max(0, Math.floor((now - ts) / 1000));
    if (s < 60) return '刚刚';
    const m = Math.floor(s / 60);
    if (m < 60) return `${m} 分钟前`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h} 小时前`;
    return `${Math.floor(h / 24)} 天前`;
  };
  // 每秒刷新：进行中任务的平均速度/相对时间实时刷新；无进行中任务时停 tick（避免空转）
  const hasRunning = transfers.some((t) => t.status === 'running');
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!hasRunning) return;
    const id = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [hasRunning]);
  const now = Date.now();
  const running = transfers.filter((t) => t.status === 'running');
  const done = transfers.filter((t) => t.status === 'done').slice(-100).reverse();
  const failed = transfers.filter((t) => t.status === 'error').reverse();

  const Row = ({ t }: { t: (typeof transfers)[number] }) => {
    const pct = t.size > 0 ? Math.min(100, Math.round((t.transferred / t.size) * 100)) : 0;
    // 平均速度：完成 = 总大小 / 总耗时；进行中 = 已传输 / 已耗时
    let rate = 0;
    if (t.status === 'done' && t.doneAt) {
      const secs = (t.doneAt - t.ts) / 1000;
      rate = secs > 0 ? t.size / secs : t.size;
    } else if (t.status === 'running') {
      const secs = (now - t.ts) / 1000;
      rate = secs > 0 ? t.transferred / secs : 0;
    }
    return (
      <div className="rounded-sm border border-[#252526] bg-[#252526] px-3 py-2">
        <div className="flex items-center gap-2 text-[12px]">
          {t.direction === 'up' ? <IcUpload className="h-3.5 w-3.5 shrink-0 text-[#4fc1ff]" /> : <IcDownload className="h-3.5 w-3.5 shrink-0 text-[#4ec9b0]" />}
          <span className="min-w-0 flex-1 truncate text-[#cccccc]">{t.name}</span>
          <span className="shrink-0 text-[10px] text-[#5a5a5a]">{t.hostName}</span>
          <span className="shrink-0 text-[10px] text-[#5a5a5a]" title={new Date(t.ts).toLocaleString()}>
            {fmtRel(t.ts, now)}
          </span>
          {t.status === 'done' && t.direction === 'down' && t.localPath && (
            <button
              title="打开所在文件夹并定位文件"
              onClick={() => getDesktop()?.showItemInFolder(t.localPath ?? '')}
              className="shrink-0 rounded-sm border border-[#3c3c3c] px-1.5 py-0.5 text-[10px] text-[#4ec9b0] hover:bg-[#14352e]"
            >
              <span className="flex items-center gap-1"><IcFolderOpen className="h-3 w-3" /> 定位</span>
            </button>
          )}
          {t.status === 'error' && (
            <>
              <IcClose className="h-3.5 w-3.5 shrink-0 text-[#f14c4c]" />
              {t.direction === 'down' && t.hostId && (
                <button
                  title="重试下载（远端文件需仍存在）"
                  onClick={() => void retry(t)}
                  className="shrink-0 rounded-sm border border-[#3c3c3c] px-1.5 py-0.5 text-[10px] text-[#4fc1ff] hover:bg-[#14352e]"
                >
                  <span className="flex items-center gap-1"><IcRefresh className="h-3 w-3" /> 重试</span>
                </button>
              )}
            </>
          )}
        </div>
        {t.status === 'running' && t.size > 0 && (
          <div className="mt-1.5 flex items-center gap-2">
            <div className="h-1 min-w-0 flex-1 overflow-hidden rounded bg-[#3a3d41]">
              <div className="h-full bg-[#007acc]" style={{ width: `${pct}%` }} />
            </div>
            <span className="shrink-0 text-[10px] text-[#858585]">
              {fmtBytes(t.transferred)} / {fmtBytes(t.size)} · {pct}% · {fmtRate(rate)}
            </span>
          </div>
        )}
        {t.status === 'running' && t.size === 0 && (
          <div className="mt-1 text-[10px] text-[#5a5a5a]">
            传输中… {t.transferred > 0 ? `${fmtBytes(t.transferred)} · ${fmtRate(rate)}` : ''}
          </div>
        )}
        {t.status === 'done' && (
          <div className="mt-1 text-[10px] text-[#858585]">
            {fmtBytes(t.size)}
            {t.doneAt ? ` · 平均 ${fmtRate(rate)}` : ''}
          </div>
        )}
        {t.status === 'error' && (
          <div className="mt-1 text-[10px] text-[#858585]">
            已传输 {fmtBytes(t.transferred)}
            {t.size > 0 ? ` / ${fmtBytes(t.size)}` : ''}
          </div>
        )}
        {t.status === 'error' && t.error && <div className="mt-1 text-[10px] text-[#f14c4c]">{t.error}</div>}
      </div>
    );
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#1e1e1e]">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-[#252526] bg-[#252526] px-3 text-[12px]">
        <span className="font-medium text-[#cccccc]">文件传输</span>
        <button
          onClick={clearTransfers}
          className="rounded-sm px-2 py-0.5 text-[11px] text-[#858585] hover:bg-[#3a3d41] hover:text-white"
          title="清空已完成记录"
        >
          <span className="flex items-center gap-1"><IcTrash className="h-3 w-3" /> 清空记录</span>
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {running.length > 0 && (
          <div className="mb-3">
            <div className="mb-1.5 text-[11px] font-semibold tracking-wide text-[#4fc1ff]">进行中 ({running.length})</div>
            <div className="flex flex-col gap-1.5">
              {running.map((t) => (
                <Row key={t.id} t={t} />
              ))}
            </div>
          </div>
        )}
        {failed.length > 0 && (
          <div className="mb-3">
            <div className="mb-1.5 text-[11px] font-semibold tracking-wide text-[#f14c4c]">失败 ({failed.length})</div>
            <div className="flex flex-col gap-1.5">
              {failed.map((t) => (
                <Row key={t.id} t={t} />
              ))}
            </div>
          </div>
        )}
        {done.length > 0 && (
          <div>
            <div className="mb-1.5 text-[11px] font-semibold tracking-wide text-[#4ec9b0]">已完成 ({done.length})</div>
            <div className="flex flex-col gap-1.5">
              {done.map((t) => (
                <Row key={t.id} t={t} />
              ))}
            </div>
          </div>
        )}
        {transfers.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-[#5a5a5a]">
            <IcFolder className="h-9 w-9" />
            <div>暂无传输记录，上传/下载文件后这里会展示进度</div>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- 审计 ----------

const AUDIT_PAGE_SIZE = 50;

export function AuditTab() {
  const filter = useStore((s) => s.auditFilter);
  const setFilter = useStore((s) => s.setAuditFilter);
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [kw, setKw] = useState('');
  const [host, setHost] = useState('all');
  const [page, setPage] = useState(0);

  const load = useCallback(async (): Promise<void> => {
    try {
      setEntries(await api<AuditEntry[]>('/api/audit?limit=1000'));
    } catch {
      // 忽略
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const shown = entries.filter(
    (e) =>
      (filter === 'all' || e.source === filter) &&
      (host === 'all' || e.host_name === host) &&
      (!kw || (e.command ?? '').toLowerCase().includes(kw.toLowerCase())),
  );
  const hosts = [...new Set(entries.map((e) => e.host_name).filter((h): h is string => !!h))].sort();
  const pages = Math.max(1, Math.ceil(shown.length / AUDIT_PAGE_SIZE));
  const pageClamped = Math.min(page, pages - 1);
  const slice = shown.slice(pageClamped * AUDIT_PAGE_SIZE, pageClamped * AUDIT_PAGE_SIZE + AUDIT_PAGE_SIZE);

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#1e1e1e]">
      <div className="flex h-9 shrink-0 items-center gap-3 border-b border-[#252526] bg-[#252526] px-3">
        <span className="text-[12px] font-medium text-[#cccccc]">审计日志</span>
        <div className="flex gap-3 text-[11px] text-[#858585]">
          {(
            [
              ['all', '全部'],
              ['mcp', 'MCP'],
              ['web', 'Web'],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="flex cursor-pointer items-center gap-1">
              <input type="radio" name="audit-filter" checked={filter === value} onChange={() => { setFilter(value); setPage(0); }} className="accent-[#007acc]" />
              {label}
            </label>
          ))}
        </div>
        <select
          value={host}
          onChange={(e) => {
            setHost(e.target.value);
            setPage(0);
          }}
          className="h-6 rounded-sm border border-[#3c3c3c] bg-[#1e1e1e] px-1 text-[11px] text-[#cccccc] outline-none"
          title="按主机过滤"
        >
          <option value="all">全部主机</option>
          {hosts.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>
        <input
          value={kw}
          onChange={(e) => {
            setKw(e.target.value);
            setPage(0);
          }}
          placeholder="命令关键词…"
          className="h-6 w-40 rounded-sm border border-[#3c3c3c] bg-[#1e1e1e] px-2 text-[11px] text-[#cccccc] outline-none focus:border-[#007acc]"
        />
        <div className="ml-auto flex items-center gap-2 text-[11px] text-[#858585]">
          <button
            onClick={() => setPage(Math.max(0, pageClamped - 1))}
            disabled={pageClamped === 0}
            className="rounded px-1.5 hover:bg-[#3a3d41] hover:text-white disabled:opacity-40"
            title="上一页"
          >
            ‹
          </button>
          <span className="whitespace-nowrap">
            {pageClamped + 1}/{pages} · {shown.length} 条
          </span>
          <button
            onClick={() => setPage(Math.min(pages - 1, pageClamped + 1))}
            disabled={pageClamped >= pages - 1}
            className="rounded px-1.5 hover:bg-[#3a3d41] hover:text-white disabled:opacity-40"
            title="下一页"
          >
            ›
          </button>
        </div>
        <button onClick={() => void load()} className="rounded px-1.5 text-[#858585] hover:bg-[#3a3d41] hover:text-white" title="刷新">
          <IcRefresh className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {slice.map((e) => (
          <div key={e.id} className="rounded-sm px-2 py-[3px] hover:bg-[#2a2d2e]">
            <div className="flex items-center gap-1.5 text-[12px]">
              <span className={e.source === 'mcp' ? 'text-[#cca700]' : 'text-[#4fc1ff]'}>{e.source === 'mcp' ? 'MCP' : 'Web'}</span>
              <span className="truncate font-mono text-[#9cdcfe]">{e.command || '—'}</span>
              {e.exit_code !== null && (
                <span className={e.exit_code === 0 ? 'ml-auto shrink-0 text-[#4ec9b0]' : 'ml-auto shrink-0 text-[#f14c4c]'}>{e.exit_code}</span>
              )}
            </div>
            <div className="text-[10px] text-[#5a5a5a]">
              {e.ts} · {e.host_name ?? '-'} · {e.duration_ms}ms
            </div>
          </div>
        ))}
        {shown.length === 0 && <div className="px-3 py-1 text-[12px] text-[#5a5a5a]">暂无记录</div>}
      </div>
    </div>
  );
}
