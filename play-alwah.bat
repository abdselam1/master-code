@echo off
chcp 65001 >nul
title AL-ALWAH - الألواح
cd /d "%~dp0"

echo.
echo   الألواح — تَنقُشُ فيَستجيبُ الحَجَر
echo   ------------------------------------
echo.

rem تُبنى النسخة أول مرة فقط، أو بعد أي تغيير في الكود.
if not exist "dist\index.html" (
  echo   يُبنى العمل لأول مرة... قد يستغرق دقيقة.
  call npm run build || goto :fail
  echo.
)

rem المتصفح يُفتح بعد ثلاث ثوانٍ — حتى يكون الخادم قد استيقظ.
start "" /b cmd /c "timeout /t 3 >nul & start "" http://127.0.0.1:4173/"

echo   اللعبة تعمل على:  http://127.0.0.1:4173/
echo.
echo   أغلِق هذه النافذة حين تنتهي من اللعب.
echo.

npx vite preview --port 4173 --strictPort --host 127.0.0.1
goto :eof

:fail
echo.
echo   تعذّر البناء. تأكّد من تثبيت Node.js ومن تشغيل npm install.
pause
