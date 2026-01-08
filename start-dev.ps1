<#
start-dev.ps1
用途：
- 若缺少，尝试下载 geotiff.browser.min.js 到 `code/lib/`（优先 jsDelivr，再 fallback 到 unpkg）
- 启动一个本地静态服务器（优先 Python `py`/`python`，否则使用 `npx http-server`）
- 在默认浏览器中打开 http://localhost:8000

用法：
在 PowerShell 中运行：
    cd 'D:\ShuJuKeShiHua\EndofTermDesign\code'
    .\start-dev.ps1

如果脚本被阻止，请用：
    powershell -ExecutionPolicy Bypass -File .\start-dev.ps1
#>

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$scriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Definition
$libDir = Join-Path $scriptRoot 'lib'
if (-not (Test-Path $libDir)) { New-Item -ItemType Directory -Path $libDir | Out-Null }

$target = Join-Path $libDir 'geotiff.browser.min.js'
if (-not (Test-Path $target)) {
    Write-Host "geotiff 未找到，尝试下载到： $target" -ForegroundColor Cyan
    $urls = @(
        'https://cdn.jsdelivr.net/npm/geotiff/dist/geotiff.browser.min.js',
        'https://unpkg.com/geotiff/dist/geotiff.browser.min.js'
    )
    $downloaded = $false
    foreach ($u in $urls) {
        try {
            Write-Host "尝试： $u" -ForegroundColor Gray
            Invoke-WebRequest -Uri $u -OutFile $target -UseBasicParsing -TimeoutSec 30
            Write-Host "下载成功： $u" -ForegroundColor Green
            $downloaded = $true
            break
        } catch {
            Write-Host "下载失败： $u -> $_" -ForegroundColor Yellow
            if (Test-Path $target) { Remove-Item $target -ErrorAction SilentlyContinue }
        }
    }
    if (-not $downloaded) {
        Write-Host "无法自动下载 geotiff.browser.min.js。请手动从 CDN 下载并保存到：`$target`" -ForegroundColor Red
    }
} else {
    Write-Host "已存在： $target" -ForegroundColor Green
}

# 启动本地静态服务器
$port = 8000
Write-Host "尝试启动本地静态服务器，端口： $port" -ForegroundColor Cyan

function Start-PythonServer($exe) {
    Write-Host "使用 $exe 启动 Python HTTP 服务器..." -ForegroundColor Gray
    try {
        Start-Process -FilePath $exe -ArgumentList "-3 -m http.server $port" -WorkingDirectory $scriptRoot
        return $true
    } catch {
        Write-Host "启动失败： $exe -> $_" -ForegroundColor Yellow
        return $false
    }
}

$started = $false
if (Get-Command py -ErrorAction SilentlyContinue) {
    $started = Start-PythonServer 'py'
} elseif (Get-Command python -ErrorAction SilentlyContinue) {
    $started = Start-PythonServer 'python'
} elseif (Get-Command npx -ErrorAction SilentlyContinue) {
    Write-Host "使用 npx http-server 启动..." -ForegroundColor Gray
    try {
        Start-Process -FilePath 'npx' -ArgumentList "http-server -p $port" -WorkingDirectory $scriptRoot
        $started = $true
    } catch {
        Write-Host "npx 启动失败： $_" -ForegroundColor Yellow
    }
} else {
    Write-Host "未检测到 Python 或 npx。请手动启动服务器：`python -m http.server $port` 或 `npx http-server -p $port`" -ForegroundColor Yellow
}

if ($started) {
    Start-Sleep -Seconds 1
    $url = "http://localhost:$port"
    Write-Host "打开浏览器： $url" -ForegroundColor Cyan
    Start-Process $url
    Write-Host "服务器已在后台启动（如需停止，请在任务管理器中结束对应进程，或在控制台手动启动以便查看日志）。" -ForegroundColor Green
} else {
    Write-Host "未能自动启动服务器，请按脚本提示手动启动并打开浏览器： http://localhost:$port" -ForegroundColor Red
}

Write-Host "完成。若需要，我可以改成在当前控制台直接启动并保持输出（这会占用当前窗口）。" -ForegroundColor Gray
