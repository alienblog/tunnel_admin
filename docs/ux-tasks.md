# UI/UX 任务清单（2026-08 前端审查）

> 来源：web/src 全量 UI/UX 审查（39 项）。按 P0 → P1 → P2 顺序执行。
> 验收：每项完成后 `npm run build -w web`（含 tsc 类型检查）必须通过；
> 涉及交互/布局的用 `node scripts/ux-shot.mjs <场景>` 截图并视觉核对；通过后单独 git 提交。
> 全部完成后 push origin/master。

## P0（高优先级：日常使用受阻 / 数据丢失风险）

- [x] **UX-01** 终端搜索快捷键 Ctrl+F → Ctrl+Shift+F（TerminalView.tsx:372 拦截 \x06 破坏 readline 前进键且冲突浏览器查找；在 attachCustomKeyEventHandler 中处理并 preventDefault，onData 不再拦截 \x06；同步 README）
- [x] **UX-02** 多行粘贴确认改页内确认条（TerminalView.tsx:493 原生 window.confirm：阻塞、Electron 焦点丢失；改页内确认条 + “不再询问”持久化到 localStorage）
- [x] **UX-03** 幽灵补全错位修复（TerminalView.tsx:402-482：Ctrl+A/左移后 ghost 不清除，右键会把 suffix 插到行中间；仅当光标在行尾/补全前缀末尾时显示 ghost，光标移动即清除）
- [x] **UX-04** 删除补全下拉浮层死代码（requestCompletion(true) 无调用点，浮层永不可达；清理 force 分支/completion 状态/浮层 JSX/矛盾注释；Tab 保持直发 shell readline 行为不变）
- [x] **UX-05** Toast 增加 title 字段（App.tsx:599 标题写死“命令完成”，但连接断开/阈值告警等场景不符；store Toast 加可选 title，缺省“命令完成”，更新各 pushToast 调用点）
- [x] **UX-06** 编辑器 Ctrl+S 改 CodeMirror keymap（tabs.tsx:85-93 window 级监听 + 内容池隐藏 tab 常驻 → 任意位置 Ctrl+S 保存远程文件；FileEditor 加 onSave prop + Mod-s keymap，移除 window 监听）
- [x] **UX-07** 编辑器未保存保护（重载按钮 dirty 时确认；关闭 editor tab 确认（外层组 + 右栏两处入口，store 加 confirmCloseOuterTab）；App 级 beforeunload 守卫）
- [x] **UX-08** 编辑器大小显示不再每键 new Blob（tabs.tsx:166 5MB 文件每键 MB 级拷贝；改 300ms 防抖计算）
- [x] **UX-09** SFTP 预览抽屉动态定位（SideBar.tsx:1138 left-48 写死与侧边栏宽度 200-800 不匹配；按 store.sidebarWidth 定位）
- [x] **UX-10** 审批弹窗（ApprovalModal.tsx:9 默认勾选“始终信任”：command 类型默认不勾选并改写文案；增加 60s 超时倒计时；多待审批可切换查看）

## P1（中优先级：交互不一致 / 反馈缺失）

- [x] **UX-11** SFTP 新建/重命名页内化 + 文件名校验（prompt() 3 处 SideBar.tsx:614/626/638，无校验、输入 / 静默嵌套；树内联输入行或模态输入，校验非法字符并提示）
- [x] **UX-12** SFTP alert() 统一改 toast（约 10 处 SideBar.tsx）
- [x] **UX-13** SFTP 拖拽落点与工具栏一致（drop 跟随悬停目录、空白回退选中目录，而非固定树根 SideBar.tsx:973-996）
- [x] **UX-14** opTarget 选中文件时回退文件父目录（SideBar.tsx:564-572 现回退树根）
- [x] **UX-15** ws 断连全局状态指示（状态栏加 连接中断/重连中/已恢复 指示项，ws.ts 暴露状态）
- [x] **UX-16** 指标轮询 visibilitychange 暂停 + 跳过 closed 终端（App.tsx:273-297）
- [x] **UX-17** 右键粘贴失败 toast（TerminalView.tsx:832-840 clipboard.readText 被拒静默；提示改用 Ctrl+V）
- [x] **UX-18** TUI 滚轮方向键节流 30-50ms（TerminalView.tsx:320-331 触控板连发）
- [x] **UX-19** 常用快捷键：Ctrl+Tab/Ctrl+PageDown 切换终端 tab、Ctrl+Shift+` 新终端、Ctrl+W 关闭 tab
- [x] **UX-20** HostForm 文案与行为一致（HostForm.tsx:201“下方可继续填写内联凭据备用”但字段隐藏且不提交）
- [x] **UX-21** 删除凭据确认文案修正（tabs.tsx CredentialsSettings.remove“回退为内联凭据”与实际必然认证失败不符）
- [x] **UX-22** 终端搜索命中计数 n/m（TerminalView.tsx:878-931 仅“已找到/无结果”）
- [x] **UX-23** 传输管理器：失败任务重试按钮 + 时间带日期 + 已完成显示 100 条（tabs.tsx TransferTab）
- [x] **UX-24** 审计日志分页/关键词/主机过滤（tabs.tsx AuditTab 仅 limit 200 + source 单选）
- [x] **UX-25** 主机编辑弹窗关闭前确认未保存（SideBar.tsx:394-410 HostForm 无 dirty 跟踪，✕/ESC 直接丢）
- [x] **UX-26** 右键菜单按实测高度 clamp / 超出底部向上翻转（SideBar.tsx:1017、1453 固定 320/130px 拍脑袋值）
- [x] **UX-27** 状态栏指标：点击固定详情面板 + “CPU --%”占位 + 终端断开时陈旧数据标注（App.tsx MetricsBar）
- [x] **UX-28** Toast 数量上限 5-8 条挤掉最旧（store.ts:790-794）
- [x] **UX-29** 回放定时器链式调度（ReplayOverlay.tsx:57-75 一次创建全部 setTimeout）
- [x] **UX-30** 插件安装 .taplugin 进度/忙态提示（PluginsManage.tsx:44-54 仅 disabled）
- [x] **UX-31** 401 过期提示（App.tsx onUnauth 静默回登录页；toast/登录页横幅说明会话过期，含未保存内容丢失提示）

## P2（低优先级 / 打磨）

- [x] **UX-32** “⚡ 快速终端”命名与 title 修正（SideBar.tsx:269-276 打开第一台主机，名称不传达语义）
- [x] **UX-33** trusted ● 绿点 tooltip 说明（HostRow/HostsSideBar 无解释）
- [x] **UX-34** emoji 图标统一为 SVG（新建 components/icons.tsx 37 个 16×16 SVG 图标，替换 SideBar/tabs/Terminals/TerminalView/OuterLayout/ReplayOverlay/App/PluginsManage/HostForm 中全部 30+ emoji 与符号图标（✎ ✕ ⚡ 🗑 📋 🤖 🔒 🔑 📂 🖥 🚫 🗜 🔗 📥 📌 📈 👁 🎲 ⌨ ⏳ ⬆⬇ ↻ ✓✗⚠ ⏵⏸ ⇱ ⧉ ⤵ × 等）；树形展开三角改 SVG、section/设置导航图标参数改 ReactNode、toast 图标改组件；纯文本箭头（↑↓→‹›）与状态圆点 ● 保留）
- [x] **UX-35** ErrorBoundary 增加“重新加载页面”按钮（确定性崩溃时“重试”仅清 state 会循环崩溃；“重新加载页面”= window.location.reload() 作主按钮兜底，“重试”降为次按钮）
- [x] **UX-36** TransferTab 无进行中任务时停 tick（tabs.tsx:1057 每秒空转；tick effect 依赖 hasRunning，无进行中任务时不注册 1s 定时器）
- [x] **UX-37** 空工作区提示加“展开侧边栏”按钮（OuterLayout.tsx:294 侧边栏收起时无路可走；sidebarCollapsed 时空工作区显示「展开侧边栏」按钮，点击展开侧边栏并切到主机视图；代码随 UX-36 提交 8862892 落地）
- [x] **UX-38** 登录成功不再整页 reload（抽出共享 initAfterAuth(authInit.ts)：restoreWorkspace→setAuthed→ws/主机/插件/会话/审批/MCP 地址；App 挂载与 Login 提交共用；Login 成功后取 /api/me 版本并页内初始化，不再 location.reload()）
- [x] **UX-39** 主机行操作入口统一（终端视图 HostRow 悬停补齐 克隆/删除，主机视图行补 克隆，两视图统一为 编辑/克隆/删除；克隆/删除复用右键菜单同一 cloneHost/removeHost；HostRow 双击加按钮守卫）

## 完成记录

（每完成一项追加：UX-xx — 提交号 — 验证方式）

- UX-39 — 见提交历史（UX-39） — 行为验证：两视图悬停均出现 编辑/克隆/删除 三按钮（title 核对）；点克隆「local」→ 生成「local 副本」行数+1；点副本删除 → confirm 后行数回落，环境复原
- UX-38 — 见提交历史（UX-38） — 行为验证（TUNNELADMIN_AUTH=password 独立 8091 实例）：未登录显示表单；错误密码显示错误且停留表单；正确密码后主 UI 页内初始化（window 标记保持=未 reload，仅 1 次导航），状态栏版本/MCP 地址均来自初始化链路
- UX-37 — 代码随 8862892（UX-36）落地 — 视觉+行为验证：侧边栏展开时空工作区无按钮（0 个）、收起后出现「展开侧边栏」按钮（1 个）、点击后侧边栏恢复并切到主机视图
- UX-36 — 见提交历史（UX-36） — 运行时验证（playwright 包裹 setInterval/clearInterval 统计存活 1000ms 定时器）：传输 tab 打开且无进行中=基线不变；下载 500MB 期间 tick 定时器 +1 存活 39/120 采样；完成后回落基线
- UX-35 — 见提交历史（UX-35） — 临时给 ErrorBoundary 挂必抛异常的 child 视觉验证：错误面板 + 双按钮渲染正常；点“重试”对确定性崩溃确实再次进入错误态（循环成立），验证“重新加载页面”兜底必要
- UX-34 — 见提交历史（UX-34） — `npm run build -w web` 通过；ux-shot 场景 home/hosts/settings/sftp/transfer/terminal/host-modal/quick-connect/ctx-flip 截图核对（2x 放大确认侧边栏 section 图标、SFTP 工具栏/右键菜单 13 图标、主机右键 3 图标、设置导航 7 图标、空态图标、tab 关闭 × 均为 SVG 且对齐）
