import { Component, type ReactNode } from 'react';

/** 全局错误边界：渲染异常时显示错误信息与重试按钮，避免白屏 */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error): { error: Error } {
    return { error };
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <div className="flex h-screen items-center justify-center bg-[#1e1e1e]">
          <div className="max-w-lg rounded-sm border border-[#f14c4c]/40 bg-[#3b1d1d] p-4 text-[12px] text-[#f14c4c]">
            <div className="mb-2 font-semibold">界面渲染出错</div>
            <div className="break-all font-mono text-[11px]">{this.state.error.message}</div>
            <div className="mt-3 flex items-center gap-2">
              <button
                onClick={() => this.setState({ error: null })}
                className="rounded-sm border border-[#3c3c3c] px-3 py-1 text-[12px] text-[#cccccc] hover:bg-[#3a3d41]"
              >
                重试
              </button>
              {/* 确定性崩溃时仅清 state 会循环崩溃：提供整页重载兜底 */}
              <button
                onClick={() => window.location.reload()}
                className="rounded-sm bg-[#0e639c] px-3 py-1 text-[12px] font-medium text-white hover:bg-[#1177bb]"
              >
                重新加载页面
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
