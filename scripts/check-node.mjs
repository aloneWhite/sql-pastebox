const major = Number(process.versions.node.split('.')[0])

if (Number.isNaN(major) || major < 16) {
  console.error('')
  console.error(`错误: 需要 Node.js >= 16，当前为 ${process.version}`)
  console.error('请先执行: nvm use 16')
  console.error('')
  process.exit(1)
}
