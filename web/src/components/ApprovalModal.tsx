import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { api } from '../api';

/** agent 连接/命令审批弹窗：展示待批准请求，支持批准/拒绝/记住信任，多请求可切换 */
export default function ApprovalModal() {
  const approvals = useStore((s) => s.approvals);
  const removeApproval = useStore((s) => s.removeApproval);
  // 当前查看的审批（多请求时可在顶部切换；缺省第一个）
  const [activeId, setActiveId] = useState<number | null>(null);
  const a = approvals.find((x) => x.id === activeId) ?? approvals[0];
  // 命令审批默认不勾选「记住该主机」（连接审批保留默认勾选）；切换请求时重置
  const [remember, setRemember] = useState(false);
  // 批准按钮 60s 倒计时：防误点（拒绝不受限）
  const [left, setLeft] = useState(60);

  useEffect(() => {
    setRemember(a ? a.kind !== 'command' : false);
    setLeft(60);
    const iv = setInterval(() => setLeft((x) => (x > 0 ? x - 1 : 0)), 1000);
    return () => clearInterval(iv);
  }, [a?.id]);

  if (approvals.length === 0) return null;

  const resolve = async (approved: boolean): Promise<void> => {
    const id = a.id;
    removeApproval(id);
    try {
      await api(`/api/approvals/${id}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ approved, remember }),
      });
    } catch {
      // 审批已过期等情况忽略
    }
  };

  const isCmd = a.kind === 'command';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-105 max-w-[90vw] rounded-xl border border-amber-700/60 bg-slate-900 p-6 shadow-2xl">
        <div className="mb-1 flex items-center gap-2 text-amber-400">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-500" />
          </span>
          <span className="font-semibold">{isCmd ? 'AI Agent 请求执行命令' : 'AI Agent 请求连接'}</span>
        </div>
        <p className="mt-3 text-sm text-slate-400">
          {isCmd
            ? '检测到 AI Agent 请求在当前会话执行命令，请确认是否允许：'
            : '检测到 AI Agent 请求通过 MCP 建立 SSH 连接，请确认是否允许：'}
        </p>
        <div className="mt-4 rounded-lg border border-slate-700 bg-slate-800 p-4 font-mono text-sm">
          <div className="text-slate-300">
            目标：<span className="text-emerald-400">{a.hostName}</span>
          </div>
          <div className="mt-1 text-slate-400">
            {a.username}@{a.host}:{a.port}
          </div>
          <div className="mt-1 text-xs text-slate-500">来源：{a.source === 'mcp' ? 'MCP (AI Agent)' : a.source}</div>
          {isCmd && a.command && (
            <div className="mt-3 border-t border-slate-700 pt-3">
              <div className="mb-1 font-sans text-xs text-amber-400">Agent 请求执行以下命令：</div>
              <div className="break-all rounded bg-slate-950 p-2 text-xs text-slate-200">{a.command}</div>
            </div>
          )}
        </div>
        {approvals.length > 1 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {approvals.map((x, i) => (
              <button
                key={x.id}
                onClick={() => setActiveId(x.id)}
                className={`rounded-full border px-2.5 py-0.5 text-[11px] ${
                  x.id === a.id
                    ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                    : 'border-slate-600 text-slate-400 hover:bg-slate-800'
                }`}
              >
                {i + 1}. {x.kind === 'command' ? '命令' : '连接'} · {x.hostName}
              </button>
            ))}
          </div>
        )}
        <div className="mt-5 flex items-center justify-between gap-2">
          <label
            className="flex cursor-pointer items-center gap-2 text-sm text-slate-400"
            title={isCmd ? '勾选后该主机后续命令审批将自动通过' : '勾选后该主机连接请求将自动通过'}
          >
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="accent-emerald-500" />
            {isCmd ? '记住该主机（跳过后续命令审批）' : '始终信任该主机（免审批）'}
          </label>
          <div className="flex gap-2">
            <button
              onClick={() => void resolve(false)}
              className="rounded-lg border border-slate-600 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              拒绝
            </button>
            <button
              onClick={() => void resolve(true)}
              disabled={left > 0}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
            >
              {left > 0 ? `批准并连接（${left}s）` : '批准并连接'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
