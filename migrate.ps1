# STELLAR NYX Portable - Data Migration Tool
# 便携版数据迁移工具：灵魂 / 记忆 / 对话 / LLM 配置 / DID 身份
# 用法：双击 migrate.bat，或把旧版便携包文件夹拖到 migrate.bat 上

$ErrorActionPreference = 'Stop'

Write-Host ''
Write-Host '==============================================' -ForegroundColor Cyan
Write-Host '  STELLAR NYX 便携版 - 数据迁移工具' -ForegroundColor Cyan
Write-Host '  迁移内容：灵魂 / 记忆 / 对话 / LLM 配置 / DID 身份' -ForegroundColor Cyan
Write-Host '==============================================' -ForegroundColor Cyan
Write-Host ''

# 新包根目录 = 本脚本所在目录
$newRoot = Split-Path -Parent $MyInvocation.MyCommand.Path

# 旧包路径：拖拽传入 or 交互输入
$oldPath = $args[0]
if (-not $oldPath -or -not (Test-Path $oldPath)) {
  Write-Host '请提供旧版本便携包的路径：' -ForegroundColor Yellow
  $oldPath = Read-Host '旧包路径（可直接把旧包文件夹拖入本窗口后回车）'
  $oldPath = $oldPath.Trim().Trim('"').Trim("'")
}

if (-not $oldPath -or -not (Test-Path $oldPath)) {
  Write-Host '' -ForegroundColor Red
  Write-Host "错误：找不到路径 [$oldPath]" -ForegroundColor Red
  Write-Host '请确认拖入/输入的是旧版 STELLAR NYX 便携包根目录（含 STELLAR NYX 3.1.exe 的文件夹）。' -ForegroundColor Red
  Write-Host ''
  pause
  exit 1
}

$oldAnima = Join-Path $oldPath 'resourcesdata.anima'
$newAnima = Join-Path $newRoot 'resourcesdata.anima'

# 校验旧包是否包含有效数据
$hasData = (Test-Path (Join-Path $oldAnima 'config.json')) -or (Test-Path (Join-Path $oldAnima 'persona.soul.txt'))
if (-not $hasData) {
  Write-Host '' -ForegroundColor Red
  Write-Host "错误：[$oldPath] 不是有效的 STELLAR 便携包（未找到 resources\data\.anima 数据目录）" -ForegroundColor Red
  Write-Host '请确认选中的是旧版便携包根目录。' -ForegroundColor Red
  Write-Host ''
  pause
  exit 1
}

Write-Host ('旧包：' + $oldPath) -ForegroundColor Cyan
Write-Host ('新包：' + $newRoot) -ForegroundColor Cyan
Write-Host ''

# 新包已有数据则确认是否覆盖
if (Test-Path (Join-Path $newAnima 'config.json')) {
  Write-Host '注意：当前新包已经存在数据（config.json）。' -ForegroundColor Yellow
  $ans = Read-Host '用旧包数据覆盖？(y/N)'
  if ($ans -notmatch '^[yY]') {
    Write-Host '已取消，未做任何修改。' -ForegroundColor Cyan
    pause
    exit 0
  }
}

Write-Host '正在迁移数据，请稍候...' -ForegroundColor Cyan
New-Item -ItemType Directory -Force -Path $newAnima | Out-Null

$log = Join-Path $env:TEMP 'stellar_migrate.log'
robocopy $oldAnima $newAnima /E /NFL /NDL /NJH /NJS /R:2 /W:2 | Out-Null
$rc = $LASTEXITCODE
if ($rc -ge 8) {
  Write-Host ("迁移过程中出现错误（robocopy 代码 $rc），详情见：$log") -ForegroundColor Red
  pause
  exit 1
}

Write-Host ''
Write-Host '✅ 迁移完成！' -ForegroundColor Green
Write-Host '已复制：灵魂文件 / 记忆库 / 对话记录 / LLM 配置 / DID 身份 / 收件箱' -ForegroundColor Green
Write-Host ''
Write-Host '现在可以启动新版本的 STELLAR NYX 了。' -ForegroundColor Cyan
Write-Host '旧包确认数据无误后，可自行删除（或保留作为备份）。' -ForegroundColor Cyan
Write-Host ''
pause
