#!/bin/bash
# 一键视觉验证：构建 web → 重启隔离测试服务（:8090，独立数据目录）→ 跑截图场景
# 用法: scripts/ux-run.sh <场景>...   （场景见 scripts/ux-shot.mjs 头部注释）
set -e
cd "$(dirname "$0")/.."
npm run build -w web
# 重启隔离测试服务（pidfile + 端口兜底识别，不影响生产 8080 实例）
PIDFILE=/tmp/ta-test-server.pid
if [ -f "$PIDFILE" ]; then kill "$(cat "$PIDFILE")" 2>/dev/null || true; fi
OLDPID=$(ss -ltnp 2>/dev/null | awk '/:8090 /{ if (match($0, /pid=([0-9]+)/, a)) { print a[1]; exit } }')
if [ -n "$OLDPID" ]; then kill "$OLDPID" 2>/dev/null || true; fi
sleep 0.5
TUNNELADMIN_DATA_DIR=/tmp/ta-test-data TUNNELADMIN_AUTH=none PORT=8090 nohup node server/dist/index.js > /tmp/ta-test-server.log 2>&1 &
NEWPID=$!
echo $NEWPID > "$PIDFILE"
for i in $(seq 1 40); do
  kill -0 $NEWPID 2>/dev/null || { echo "测试服务进程已退出，见 /tmp/ta-test-server.log"; tail -5 /tmp/ta-test-server.log; exit 1; }
  curl -sf http://127.0.0.1:8090/api/me >/dev/null 2>&1 && break
  sleep 0.3
done
curl -sf http://127.0.0.1:8090/api/me >/dev/null 2>&1 || { echo "测试服务启动失败，见 /tmp/ta-test-server.log"; exit 1; }
echo "[ux-run] 测试服务已就绪 :8090 (pid $(cat $PIDFILE))"
node scripts/ux-shot.mjs "$@"

