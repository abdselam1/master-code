# ═══════════════════════════════════════════════════════════════
#  الألواح — مُشغِّل سطح المكتب
# ═══════════════════════════════════════════════════════════════
#
#  يبني النسخة إن لزم، ثم يشغّل خادمًا محلّيًّا، ثم يفتح اللعبة في
#  نافذة مستقلّة بلا شريط عناوين — فتبدو تطبيقًا لا صفحة ويب.
#  حين تُغلق نافذة اللعبة يُطفأ الخادم وحده.
#
#  ⚠️ كُتب بـ PowerShell لا بـ .bat عمدًا: النسخة السابقة أخفقت في فتح
#     المتصفّح بسبب تداخل علامات الاقتباس داخل `start`، فلم ير اللاعب
#     إلّا نافذة الأوامر. هنا الانتظار حقيقي: نستطلع المنفذ حتى يستجيب.

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$port = 4173
$url  = "http://127.0.0.1:$port/"

Set-Location $root
$Host.UI.RawUI.WindowTitle = 'الألواح — الخادم (لا تُغلق هذه النافذة أثناء اللعب)'

Write-Host ''
Write-Host '   الألواح — تَنقُشُ فيَستجيبُ الحَجَر' -ForegroundColor Yellow
Write-Host '   ------------------------------------'
Write-Host ''

# ── ١) البناء إن لزم ─────────────────────────────
if (-not (Test-Path (Join-Path $root 'dist\index.html'))) {
  Write-Host '   يُبنى العمل لأول مرة… قد يستغرق دقيقة.' -ForegroundColor DarkGray
  & cmd /c 'npm run build'
  if ($LASTEXITCODE -ne 0) {
    Write-Host ''
    Write-Host '   تعذّر البناء. تأكّد من تثبيت Node.js.' -ForegroundColor Red
    Read-Host '   اضغط Enter للخروج'
    exit 1
  }
}

# ── ٢) الخادم ─────────────────────────────
Write-Host '   يستيقظ الخادم…' -ForegroundColor DarkGray
$server = Start-Process -FilePath 'cmd' `
  -ArgumentList '/c', "npx vite preview --port $port --strictPort --host 127.0.0.1" `
  -WorkingDirectory $root -WindowStyle Hidden -PassThru

# ننتظر استجابة حقيقية لا مدّةً مقدّرة — الأجهزة تختلف
$ready = $false
foreach ($i in 1..40) {
  Start-Sleep -Milliseconds 500
  try {
    $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 3
    if ($r.StatusCode -eq 200) { $ready = $true; break }
  } catch { }
}

if (-not $ready) {
  Write-Host '   لم يستجب الخادم. جرّب إغلاق النافذة وإعادة التشغيل.' -ForegroundColor Red
  if ($server -and -not $server.HasExited) { Stop-Process -Id $server.Id -Force -ErrorAction SilentlyContinue }
  Read-Host '   اضغط Enter للخروج'
  exit 1
}

# ── ٣) نافذة اللعبة ─────────────────────────────
# وضع التطبيق (--app) يعطي نافذة بلا شريط عنوان ولا تبويبات.
$browsers = @(
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
)
$exe = $browsers | Where-Object { Test-Path $_ } | Select-Object -First 1

Write-Host ''
Write-Host "   اللعبة تعمل:  $url" -ForegroundColor Green
Write-Host ''

if ($exe) {
  $profileDir = Join-Path $env:LOCALAPPDATA 'alwah-app'
  $game = Start-Process -FilePath $exe -PassThru -ArgumentList @(
    "--app=$url",
    "--user-data-dir=$profileDir",
    '--window-size=1280,800'
  )
  Write-Host '   أغلِق نافذة اللعبة لإيقاف كل شيء.' -ForegroundColor DarkGray
  $game.WaitForExit()
} else {
  # لا كروم ولا إيدج — نفتح المتصفّح الافتراضي ونبقى حتى يغلق المستخدم النافذة
  Start-Process $url
  Write-Host '   أغلِق هذه النافذة حين تنتهي من اللعب.' -ForegroundColor DarkGray
  Read-Host '   اضغط Enter لإيقاف الخادم'
}

# ── ٤) الإطفاء ─────────────────────────────
if ($server -and -not $server.HasExited) {
  Stop-Process -Id $server.Id -Force -ErrorAction SilentlyContinue
}
Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -like '*vite*preview*' -and $_.CommandLine -like "*$port*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
