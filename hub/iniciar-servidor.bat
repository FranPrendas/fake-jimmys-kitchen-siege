@echo off
chcp 65001 >nul
title Fake Jimmy's Kitchen Siege - Launcher Unificado (3 Ediciones)
cd /d "%~dp0"

echo.
echo ====================================================================
echo   FAKE JIMMY'S KITCHEN SIEGE - SERVIDOR UNIFICADO (3D / ISO / FPS)
echo ====================================================================
echo.

if not exist "..\dist\fps\index.html" (
  echo [Build] Compilando las 3 ediciones ^(3D + Pixel Art Isometrica + FPS^)...
  pushd ".."
  call npm run build
  popd
)

echo [1/2] Iniciando servidor unificado + WebSocket en puerto 3000...
start "Fake Jimmy Hub Server (NO CERRAR)" cmd /k "node server.mjs"
timeout /t 2 /nobreak >nul

echo.
echo [2/2] Abriendo tunel publico HTTPS para tus amigos...
echo       (Cuando salga el link https://..., abrelo, elige la edicion
echo        que quieran jugar y pasales el link a tus compas!)
echo.

set "CF_BIN="
where cloudflared >nul 2>&1 && set "CF_BIN=cloudflared"
if "%CF_BIN%"=="" if exist "C:\Program Files (x86)\cloudflared\cloudflared.exe" set "CF_BIN=C:\Program Files (x86)\cloudflared\cloudflared.exe"
if "%CF_BIN%"=="" if exist "C:\Program Files\cloudflared\cloudflared.exe" set "CF_BIN=C:\Program Files\cloudflared\cloudflared.exe"

if not "%CF_BIN%"=="" (
  echo Usando Cloudflare Tunnel ^(gratis, rapido y sin contrasena^)...
  "%CF_BIN%" tunnel --url http://localhost:3000
  goto :end
)

echo Cloudflare Tunnel no encontrado; usando LocalTunnel...
npx --yes localtunnel --port 3000

:end
echo.
pause
