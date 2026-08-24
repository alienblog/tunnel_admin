import { api, type ApprovalInfo } from './api';
import { ws, type SessionInfo } from './ws';
import { useStore } from './store';

/**
 * 认证成功后的应用初始化（页面刷新与页内登录共用，避免整页 reload）：
 * 先恢复工作区（必须在 setAuthed 之前：setAuthed 触发持久化订阅，空状态会覆盖已保存数据），
 * 再置 authed、连 ws、加载数据。
 */
export function initAfterAuth(version?: string): void {
  const st = useStore.getState();
  st.restoreWorkspace();
  st.setAuthed(true);
  if (version) st.setAppVersion(version);
  ws.connect();
  void st.loadHosts();
  void st.loadPlugins();
  // MCP 地址（状态栏显示；独立端口时来自 /api/mcp/info）
  void api<{ url: string }>('/api/mcp/info')
    .then((i) => useStore.getState().setMcpUrl(i.url))
    .catch(() => {});
  // 初始同步：活跃会话列表（刷新页面/登录恢复 agent 会话 tab）
  void api<SessionInfo[]>('/api/sessions').then((list) => {
    const s = useStore.getState();
    const known = new Set(s.tabs.filter((t) => t.kind === 'agent').map((t) => t.sessionId));
    const fresh = list.filter((x) => x.source === 'mcp' && !known.has(x.sessionId));
    if (fresh.length > 0) {
      const hasActive = s.activeTabId !== null;
      fresh.forEach((x, i) => s.addAgentTab(x, { activate: !hasActive && i === fresh.length - 1 }));
    }
    s.updateSessions(list);
  });
  void api<ApprovalInfo[]>('/api/approvals/pending').then((list) => {
    for (const a of list) useStore.getState().upsertApproval(a);
  });
}
