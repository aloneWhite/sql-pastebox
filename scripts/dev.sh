#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [ -s "$HOME/.nvm/nvm.sh" ]; then
  # shellcheck disable=SC1090
  source "$HOME/.nvm/nvm.sh"
  if [ -f .nvmrc ]; then
    nvm use
  else
    nvm use 16
  fi
fi

NODE_MAJOR="$(node -p "process.versions.node.split('.')[0]")"
if [ "$NODE_MAJOR" -lt 16 ]; then
  echo "错误: 需要 Node.js >= 16，当前为 $(node -v)"
  echo "请先执行: nvm use 16"
  exit 1
fi

if [ ! -d node_modules ]; then
  echo "正在安装依赖..."
  npm install
fi

echo ""
echo "启动开发服务器..."
echo "若浏览器未自动打开，请访问终端里显示的 Local 地址"
echo ""

npm run dev
