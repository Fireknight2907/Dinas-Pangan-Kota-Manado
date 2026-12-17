@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
title SIPATOKAAN - Dinas Pangan Kota Manado (Setup Otomatis)
color 0A

:: Pastikan direktori kerja selalu berada di folder root proyek
:: (aman meski dijalankan sebagai Administrator atau pada folder dengan spasi/tanda kurung)
set "ROOT_DIR=%~dp0"
cd /d "!ROOT_DIR!"

:: Mode argumen baris perintah (opsional untuk uji otomatis):
::   setup_app.bat --check        : Cek requirement, .env, & kesiapan modul tanpa menyalakan server
::   setup_app.bat --auto-install : Pasang seluruh dependensi, siapkan .env, & build website otomatis
::   setup_app.bat --test-lan     : Uji deteksi IP LAN & prasyarat tanpa menyalakan server
set "MODE_CLI="
if /i "%~1"=="--check" set "MODE_CLI=CHECK"
if /i "%~1"=="--auto-install" set "MODE_CLI=AUTO_INSTALL"
if /i "%~1"=="--test-lan" set "MODE_CLI=TEST_LAN"

set "AUTO_MODE=0"
set "DB_HOST=localhost"
set "DB_PORT=5432"
set "DB_USER=postgres"
set "DB_NAME=sipatokaan_db"
set "DB_PASS="
set "PSQL_EXE="
set "IP_LAN=localhost"

echo ===============================================================================
echo     SISTEM INFORMASI PANGAN KOTA MANADO (SI PATOKAAN)
echo     DINAS PANGAN PEMERINTAH KOTA MANADO
if exist "!ROOT_DIR!mobile\package.json" (
    echo     Skrip Setup Otomatis ^& Peluncur Aplikasi ^(Backend, Website, Mobile^)
) else (
    echo     Skrip Setup Otomatis ^& Peluncur Aplikasi ^(Backend ^& Website^)
)
echo ===============================================================================
echo.

:: ============================================================================
:: 1. PEMERIKSAAN ^& PEMASANGAN OTOMATIS REQUIREMENT SISTEM (NODE.JS, NPM, PSQL)
:: ============================================================================
call :CEK_REQUIREMENT
if errorlevel 1 (
    echo.
    echo [X] Setup dihentikan karena prasyarat utama Node.js/npm belum tersedia.
    if "!MODE_CLI!"=="" pause
    exit /b 1
)

:: Jalankan langsung bila dipanggil dengan flag CLI
if "!MODE_CLI!"=="CHECK" (
    call :SIAPKAN_ENV_OTOMATIS
    call :VERIFIKASI_MODUL
    exit /b !errorlevel!
)
if "!MODE_CLI!"=="TEST_LAN" (
    call :CARI_IP_LAN
    echo [V] IP LAN Terdeteksi: !IP_LAN!
    call :SIAPKAN_ENV_OTOMATIS
    call :VERIFIKASI_MODUL
    exit /b !errorlevel!
)
if "!MODE_CLI!"=="AUTO_INSTALL" (
    set "AUTO_MODE=1"
    call :PASANG_SEMUA_DEPENDENSI
    if errorlevel 1 exit /b 1
    call :SIAPKAN_ENV_OTOMATIS
    call :KOMPILASI_WEBSITE
    if errorlevel 1 exit /b 1
    call :CARI_IP_LAN
    echo [V] IP LAN Server Siap: http://!IP_LAN!:3000
    call :VERIFIKASI_MODUL
    exit /b !errorlevel!
)

:: ============================================================================
:: 2. MENU UTAMA INTERAKTIF
:: ============================================================================
:MENU_UTAMA
set "AUTO_MODE=0"
echo.
echo ===============================================================================
echo   PILIH TINDAKAN SETUP SIPATOKAAN:
if exist "!ROOT_DIR!mobile\package.json" (
    echo   [1] Pasang Seluruh Dependensi ^& Siapkan .env ^(Backend, Website, Mobile^)
) else (
    echo   [1] Pasang Seluruh Dependensi ^& Siapkan .env ^(Backend ^& Website^)
)
echo   [2] Buat ^& Inisialisasi Database PostgreSQL Mandiri (sipatokaan_db)
echo   [3] Kompilasi Aset Website (Build Production)
echo   [4] Jalankan Server API Backend Mandiri (Port 3000)
echo   [5] Setup Penuh Otomatis (Langkah 1, 2, 3 + Jalankan Website ^& Backend)
echo   [6] Jalankan Website + Backend Sekaligus ^& Buka Browser
echo   [0] Keluar
echo ===============================================================================
set "PILIHAN="
set /p PILIHAN="Masukkan nomor pilihan [0-6]: "
for /f "tokens=1" %%a in ("!PILIHAN!") do set "PILIHAN=%%a"

if "!PILIHAN!"=="1" goto MENU_PASANG_DEPENDENSI
if "!PILIHAN!"=="2" goto MENU_SETUP_DATABASE
if "!PILIHAN!"=="3" goto MENU_BUILD_WEBSITE
if "!PILIHAN!"=="4" goto MENU_JALANKAN_BACKEND
if "!PILIHAN!"=="5" goto MENU_SETUP_PENUH
if "!PILIHAN!"=="6" goto MENU_JALANKAN_SEMUA
if "!PILIHAN!"=="0" goto KELUAR
if "!PILIHAN!"=="" goto MENU_UTAMA
echo [X] Pilihan tidak dikenali. Silakan masukkan angka 0 sampai 6.
goto MENU_UTAMA

:: ============================================================================
:: HANDLER MENU
:: ============================================================================
:MENU_PASANG_DEPENDENSI
call :PASANG_SEMUA_DEPENDENSI
if not errorlevel 1 call :SIAPKAN_ENV_OTOMATIS
call :VERIFIKASI_MODUL
goto MENU_UTAMA

:MENU_SETUP_DATABASE
call :SETUP_DATABASE_PG
goto MENU_UTAMA

:MENU_BUILD_WEBSITE
call :PASTIKAN_MODUL_TERPASANG "website" "Website Portal"
if errorlevel 1 goto MENU_UTAMA
call :SIAPKAN_ENV_OTOMATIS
call :KOMPILASI_WEBSITE
goto MENU_UTAMA

:MENU_JALANKAN_BACKEND
call :PASTIKAN_MODUL_TERPASANG "backend" "Backend API"
if errorlevel 1 goto MENU_UTAMA
call :SIAPKAN_ENV_OTOMATIS
call :JALANKAN_BACKEND_SINKRON
goto MENU_UTAMA

:MENU_JALANKAN_SEMUA
call :PASTIKAN_MODUL_TERPASANG "backend" "Backend API"
if errorlevel 1 goto MENU_UTAMA
call :PASTIKAN_MODUL_TERPASANG "website" "Website Portal"
if errorlevel 1 goto MENU_UTAMA
call :SIAPKAN_ENV_OTOMATIS
call :JALANKAN_WEBSITE_DAN_BACKEND
goto MENU_UTAMA

:MENU_SETUP_PENUH
set "AUTO_MODE=1"
echo.
echo ===============================================================================
echo [*] MEMULAI SETUP PENUH OTOMATIS SIPATOKAAN (4 TAHAP)
echo ===============================================================================
echo.
call :PASANG_SEMUA_DEPENDENSI
if errorlevel 1 (
    echo [X] Pemasangan dependensi gagal. Periksa koneksi internet Anda lalu coba lagi.
    pause
    goto MENU_UTAMA
)

call :SIAPKAN_ENV_OTOMATIS
call :SETUP_DATABASE_PG
call :KOMPILASI_WEBSITE
if errorlevel 1 (
    echo [X] Kompilasi Website gagal. Periksa pesan galat di atas.
    pause
    goto MENU_UTAMA
)

call :VERIFIKASI_MODUL
call :JALANKAN_WEBSITE_DAN_BACKEND
goto MENU_UTAMA

:KELUAR
echo.
echo [*] Menutup skrip setup. Semoga sukses dengan SIPATOKAAN Dinas Pangan Kota Manado.
exit /b 0

:: ============================================================================
:: SUBROUTINE: CEK ^& AUTO-INSTALL REQUIREMENT SISTEM
:: ============================================================================
:CEK_REQUIREMENT
echo [*] Memeriksa prasyarat sistem (Node.js, npm, PostgreSQL)...

:: Tambahkan lokasi default Node.js ke PATH sesi jika belum terdaftar
if exist "C:\Program Files\nodejs\node.exe" (
    where node >nul 2>nul
    if errorlevel 1 set "PATH=C:\Program Files\nodejs;!PATH!"
)

where node >nul 2>nul
if errorlevel 1 (
    echo [X] Node.js belum terpasang pada komputer ini.
    where winget >nul 2>nul
    if not errorlevel 1 (
        if "!MODE_CLI!"=="AUTO_INSTALL" (
            set "JAWAB_NODE=y"
        ) else if not "!MODE_CLI!"=="" (
            set "JAWAB_NODE=n"
        ) else (
            set "JAWAB_NODE=y"
            set /p JAWAB_NODE="    Pasang Node.js LTS otomatis via winget sekarang? [Y/n]: "
        )
        if /i not "!JAWAB_NODE!"=="n" (
            echo [*] Memasang Node.js LTS melalui winget...
            winget install --id OpenJS.NodeJS.LTS -e --accept-source-agreements --accept-package-agreements
            if exist "C:\Program Files\nodejs\node.exe" set "PATH=C:\Program Files\nodejs;!PATH!"
        )
    )
)

where node >nul 2>nul
if errorlevel 1 (
    echo [X] Node.js tetap tidak ditemukan.
    echo     Silakan unduh ^& pasang manual dari: https://nodejs.org/
    exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
    if exist "C:\Program Files\nodejs\npm.cmd" set "PATH=C:\Program Files\nodejs;!PATH!"
)

where npm >nul 2>nul
if errorlevel 1 (
    echo [X] npm tidak ditemukan meskipun Node.js terpasang.
    exit /b 1
)

for /f "delims=" %%v in ('node -v') do set "NODE_VER=%%v"
for /f "delims=" %%v in ('call npm -v') do set "NPM_VER=%%v"
echo [V] Node.js !NODE_VER! dan npm v!NPM_VER! siap digunakan.

:: Deteksi otomatis psql.exe (PATH maupun folder instalasi standar PostgreSQL 12-18)
call :CARI_PSQL
if defined PSQL_EXE (
    echo [V] PostgreSQL CLI ^(psql^) terdeteksi: !PSQL_EXE!
) else (
    echo [i] PostgreSQL lokal ^(psql^) belum terdeteksi di komputer ini.
    echo     Catatan: Mode Cloud Supabase tetap dapat berjalan langsung tanpa PostgreSQL lokal.
)
echo.
exit /b 0

:: ============================================================================
:: SUBROUTINE: DETEKSI OTOMATIS PSQL.EXE
:: ============================================================================
:CARI_PSQL
set "PSQL_EXE="
for /f "delims=" %%p in ('where psql 2^>nul') do (
    if not defined PSQL_EXE set "PSQL_EXE=%%p"
)
if defined PSQL_EXE exit /b 0

for %%v in (18 17 16 15 14 13 12) do (
    if not defined PSQL_EXE (
        if exist "C:\Program Files\PostgreSQL\%%v\bin\psql.exe" (
            set "PSQL_EXE=C:\Program Files\PostgreSQL\%%v\bin\psql.exe"
            set "PATH=C:\Program Files\PostgreSQL\%%v\bin;!PATH!"
        )
    )
    if not defined PSQL_EXE (
        if exist "C:\Program Files (x86)\PostgreSQL\%%v\bin\psql.exe" (
            set "PSQL_EXE=C:\Program Files (x86)\PostgreSQL\%%v\bin\psql.exe"
            set "PATH=C:\Program Files (x86)\PostgreSQL\%%v\bin;!PATH!"
        )
    )
)
exit /b 0

:: ============================================================================
:: SUBROUTINE: PASTIKAN MODUL TERPASANG OTOMATIS SEBELUM RUNNING
:: ============================================================================
:PASTIKAN_MODUL_TERPASANG
set "MOD_CEK=%~1"
set "LBL_CEK=%~2"
if not exist "!ROOT_DIR!!MOD_CEK!\node_modules" (
    echo [i] Dependensi !LBL_CEK! belum terpasang. Memasang otomatis sekarang...
    call :INSTALL_SATU_MODUL "!MOD_CEK!" "!LBL_CEK!"
    exit /b !errorlevel!
)
exit /b 0

:: ============================================================================
:: SUBROUTINE: PASANG SELURUH DEPENDENSI (BACKEND, WEBSITE, & MOBILE OPSIONAL)
:: ============================================================================
:PASANG_SEMUA_DEPENDENSI
echo.
echo ===============================================================================
echo [*] Memasang seluruh dependensi Node.js proyek SIPATOKAAN...
echo ===============================================================================

set "TOTAL_MOD=2"
if exist "!ROOT_DIR!mobile\package.json" set "TOTAL_MOD=3"

call :INSTALL_SATU_MODUL "backend" "[1/!TOTAL_MOD!] Backend API"
if errorlevel 1 exit /b 1

call :INSTALL_SATU_MODUL "website" "[2/!TOTAL_MOD!] Website Portal (React + Vite)"
if errorlevel 1 exit /b 1

if exist "!ROOT_DIR!mobile\package.json" (
    call :INSTALL_SATU_MODUL "mobile" "[3/3] Mobile App (Vue + Ionic + Capacitor)"
    if errorlevel 1 exit /b 1
    echo.
    echo [V] Seluruh dependensi Backend, Website, dan Mobile berhasil terpasang.
) else (
    echo.
    echo [V] Seluruh dependensi Backend dan Website berhasil terpasang.
)
exit /b 0

:INSTALL_SATU_MODUL
set "FOLDER_MOD=%~1"
set "LABEL_MOD=%~2"
echo.
echo !LABEL_MOD! ^(!FOLDER_MOD!^)...
if not exist "!ROOT_DIR!!FOLDER_MOD!\package.json" (
    echo [X] Berkas !FOLDER_MOD!\package.json tidak ditemukan.
    exit /b 1
)

pushd "!ROOT_DIR!!FOLDER_MOD!"
call npm install --no-audit --no-fund
if errorlevel 1 (
    echo [i] Pemasangan standar menemui kendala peer-dependency. Mencoba ulang dengan --legacy-peer-deps...
    call npm install --legacy-peer-deps --no-audit --no-fund
    if errorlevel 1 (
        popd
        echo [X] GAGAL memasang dependensi pada folder !FOLDER_MOD!.
        exit /b 1
    )
)
popd
echo [V] !LABEL_MOD! selesai dipasang.
exit /b 0

:: ============================================================================
:: SUBROUTINE: SIAPKAN BERKAS .ENV OTOMATIS (BACKEND, WEBSITE, MOBILE)
:: ============================================================================
:SIAPKAN_ENV_OTOMATIS
echo.
echo [*] Memeriksa ^& menyiapkan berkas konfigurasi lingkungan ^(.env^)...

:: 1. Website .env
if not exist "!ROOT_DIR!website\.env" (
    if exist "!ROOT_DIR!website\.env.example" (
        copy /y "!ROOT_DIR!website\.env.example" "!ROOT_DIR!website\.env" >nul
        echo [V] Berkas website\.env dibuat otomatis dari website\.env.example.
    )
) else (
    echo [V] Berkas website\.env sudah tersedia.
)

:: 2. Mobile .env (Opsional — hanya bila folder mobile tersedia)
if exist "!ROOT_DIR!mobile\package.json" (
    if not exist "!ROOT_DIR!mobile\.env" (
        if exist "!ROOT_DIR!mobile\.env.example" (
            copy /y "!ROOT_DIR!mobile\.env.example" "!ROOT_DIR!mobile\.env" >nul
            echo [V] Berkas mobile\.env dibuat otomatis dari mobile\.env.example.
        )
    ) else (
        echo [V] Berkas mobile\.env sudah tersedia.
    )
)

:: 3. Backend .env
if not exist "!ROOT_DIR!backend\.env" (
    if "!MODE_CLI!"=="" (
        if "!DB_PASS!"=="" (
            set /p DB_PASS="    Masukkan password PostgreSQL lokal untuk backend\.env [kosongkan jika mode Cloud / tanpa sandi]: "
        )
    )
    (
        echo PORT=3000
        echo JWT_SECRET=sipatokaan_kunci_rahasia_kedinasan_pemerintah_kota_manado_2026
        echo DB_HOST=!DB_HOST!
        echo DB_PORT=!DB_PORT!
        echo DB_USER=!DB_USER!
        echo DB_PASSWORD=!DB_PASS!
        echo DB_NAME=!DB_NAME!
        echo DB_SSL=false
    ) > "!ROOT_DIR!backend\.env"
    echo [V] Berkas backend\.env berhasil dibuat otomatis.
) else (
    echo [V] Berkas backend\.env sudah tersedia.
)
exit /b 0

:: ============================================================================
:: SUBROUTINE: VERIFIKASI KELENGKAPAN MODUL INTI
:: ============================================================================
:VERIFIKASI_MODUL
echo.
echo [*] Memverifikasi kesiapan seluruh requirement proyek...
set "ADA_KURANG=0"

if not exist "!ROOT_DIR!backend\node_modules\express" (echo [X] Modul backend\express belum terpasang. & set "ADA_KURANG=1")
if not exist "!ROOT_DIR!backend\node_modules\pg" (echo [X] Modul backend\pg belum terpasang. & set "ADA_KURANG=1")
if not exist "!ROOT_DIR!backend\node_modules\bcrypt" (echo [X] Modul backend\bcrypt belum terpasang. & set "ADA_KURANG=1")
if not exist "!ROOT_DIR!website\node_modules\vite" (echo [X] Modul website\vite belum terpasang. & set "ADA_KURANG=1")
if not exist "!ROOT_DIR!website\node_modules\react" (echo [X] Modul website\react belum terpasang. & set "ADA_KURANG=1")
if not exist "!ROOT_DIR!website\node_modules\leaflet" (echo [X] Modul website\leaflet belum terpasang. & set "ADA_KURANG=1")
if not exist "!ROOT_DIR!website\node_modules\html5-qrcode" (echo [X] Modul website\html5-qrcode belum terpasang. & set "ADA_KURANG=1")
if not exist "!ROOT_DIR!backend\.env" (echo [X] Berkas backend\.env belum tersedia. & set "ADA_KURANG=1")
if not exist "!ROOT_DIR!website\.env" (echo [X] Berkas website\.env belum tersedia. & set "ADA_KURANG=1")

if exist "!ROOT_DIR!mobile\package.json" (
    if not exist "!ROOT_DIR!mobile\node_modules\vite" (echo [X] Modul mobile\vite belum terpasang. & set "ADA_KURANG=1")
    if not exist "!ROOT_DIR!mobile\node_modules\vue" (echo [X] Modul mobile\vue belum terpasang. & set "ADA_KURANG=1")
    if not exist "!ROOT_DIR!mobile\node_modules\leaflet" (echo [X] Modul mobile\leaflet belum terpasang. & set "ADA_KURANG=1")
    if not exist "!ROOT_DIR!mobile\node_modules\html5-qrcode" (echo [X] Modul mobile\html5-qrcode belum terpasang. & set "ADA_KURANG=1")
    if not exist "!ROOT_DIR!mobile\.env" (echo [X] Berkas mobile\.env belum tersedia. & set "ADA_KURANG=1")
)

if "!ADA_KURANG!"=="1" (
    echo [X] Masih ada requirement yang kurang. Pilih menu [1] untuk memasang ulang.
    exit /b 1
)
if exist "!ROOT_DIR!mobile\package.json" (
    echo [V] Seluruh requirement Backend, Website, Mobile, dan berkas .env SIAP 100%%.
) else (
    echo [V] Seluruh requirement Backend, Website, dan berkas .env SIAP 100%%.
)
exit /b 0

:: ============================================================================
:: SUBROUTINE: INISIALISASI DATABASE POSTGRESQL MANDIRI (AMAN ^& OPSIONAL)
:: ============================================================================
:SETUP_DATABASE_PG
echo.
echo ===============================================================================
echo [*] Inisialisasi Database PostgreSQL Mandiri ^(sipatokaan_db^)...
echo ===============================================================================
call :CARI_PSQL

if not defined PSQL_EXE (
    echo [i] PostgreSQL ^(psql.exe^) belum terpasang di komputer ini.
    where winget >nul 2>nul
    if not errorlevel 1 (
        set "JAWAB_PG=n"
        set /p JAWAB_PG="    Pasang PostgreSQL 16 otomatis via winget sekarang? [y/N - pilih N jika pakai Cloud Supabase]: "
        if /i "!JAWAB_PG!"=="y" (
            echo [*] Memasang PostgreSQL 16 melalui winget...
            winget install --id PostgreSQL.PostgreSQL.16 -e --accept-source-agreements --accept-package-agreements
            call :CARI_PSQL
        )
    )
)

if not defined PSQL_EXE (
    echo [i] Melewati inisialisasi PostgreSQL lokal ^(mode Cloud Supabase tetap aktif^).
    echo     Bila ingin memakai server lokal nanti, pasang PostgreSQL lalu jalankan menu [2]
    echo     atau impor manual berkas: backend\database\setup_postgresql_mandiri.sql
    exit /b 0
)

if "!AUTO_MODE!"=="1" (
    set "LANJUT_DB=y"
    set /p LANJUT_DB="    Inisialisasi database PostgreSQL lokal sekarang? [Y/n - pilih n jika pakai Cloud Supabase]: "
    if /i "!LANJUT_DB!"=="n" (
        echo [i] Inisialisasi PostgreSQL lokal dilewati.
        exit /b 0
    )
)

set "INPUT_USER="
set /p INPUT_USER="    Username PostgreSQL [default: !DB_USER!]: "
if not "!INPUT_USER!"=="" set "DB_USER=!INPUT_USER!"

set "INPUT_DB="
set /p INPUT_DB="    Nama basis data [default: !DB_NAME!]: "
if not "!INPUT_DB!"=="" set "DB_NAME=!INPUT_DB!"

set "INPUT_PASS="
set /p INPUT_PASS="    Password PostgreSQL untuk user '!DB_USER!' [kosongkan jika tanpa sandi]: "
set "DB_PASS=!INPUT_PASS!"
set "PGPASSWORD=!DB_PASS!"

echo [*] Memeriksa koneksi ke PostgreSQL ^(!DB_HOST!:!DB_PORT!^)...
"!PSQL_EXE!" -U "!DB_USER!" -h "!DB_HOST!" -p "!DB_PORT!" -d postgres -c "SELECT 1;" >nul 2>nul
if errorlevel 1 (
    echo [X] Gagal terhubung ke PostgreSQL lokal. Pastikan layanan PostgreSQL aktif dan sandi benar.
    set "PGPASSWORD="
    exit /b 0
)

echo [*] Memastikan basis data '!DB_NAME!' tersedia...
"!PSQL_EXE!" -U "!DB_USER!" -h "!DB_HOST!" -p "!DB_PORT!" -d postgres -c "CREATE DATABASE \"!DB_NAME!\";" >nul 2>nul

:: Lindungi data lama jika tabel pengguna sudah ada
set "SUDAH_ADA_TABEL="
for /f "usebackq delims=" %%r in (`"!PSQL_EXE!" -U "!DB_USER!" -h "!DB_HOST!" -p "!DB_PORT!" -d "!DB_NAME!" -t -A -c "SELECT to_regclass('public.pengguna');" 2^>nul`) do (
    set "SUDAH_ADA_TABEL=%%r"
)

set "TABEL_TERDETEKSI=0"
if /i "!SUDAH_ADA_TABEL!"=="pengguna" set "TABEL_TERDETEKSI=1"
if /i "!SUDAH_ADA_TABEL!"=="public.pengguna" set "TABEL_TERDETEKSI=1"

if "!TABEL_TERDETEKSI!"=="1" (
    set "RESET_DB=n"
    set /p RESET_DB="    Database '!DB_NAME!' sudah berisi tabel. Reset ulang seluruh tabel? [y/N]: "
    if /i not "!RESET_DB!"=="y" (
        call :SINKRON_ENV_BACKEND
        echo [V] Database lokal '!DB_NAME!' dipertahankan tanpa menghapus data lama.
        set "PGPASSWORD="
        exit /b 0
    )
)

echo [*] Mengimpor skema tabel, akun resmi, dan master data pangan...
"!PSQL_EXE!" -v ON_ERROR_STOP=1 -U "!DB_USER!" -h "!DB_HOST!" -p "!DB_PORT!" -d "!DB_NAME!" -f "!ROOT_DIR!backend\database\setup_postgresql_mandiri.sql"
if errorlevel 1 (
    echo [X] Terjadi kendala saat mengimpor skema SQL. Periksa pesan galat di atas.
    set "PGPASSWORD="
    exit /b 1
)

call :SINKRON_ENV_BACKEND
set "PGPASSWORD="
echo [V] Database PostgreSQL mandiri '!DB_NAME!' berhasil diinisialisasi ^& disinkronkan ke backend\.env.
exit /b 0

:: ============================================================================
:: SUBROUTINE: SINKRONKAN KREDENSIAL POSTGRESQL TERVERIFIKASI KE backend\.env
:: ============================================================================
:SINKRON_ENV_BACKEND
node -e "const fs=require('fs');const p=process.argv[1];const e=process.env;const upd={DB_HOST:e.DB_HOST?e.DB_HOST:'localhost',DB_PORT:e.DB_PORT?e.DB_PORT:'5432',DB_USER:e.DB_USER?e.DB_USER:'postgres',DB_PASSWORD:e.DB_PASS?e.DB_PASS:'',DB_NAME:e.DB_NAME?e.DB_NAME:'sipatokaan_db',DB_SSL:'false'};let lines=fs.existsSync(p)?fs.readFileSync(p,'utf8').split(/\r?\n/):['PORT=3000','JWT_SECRET=sipatokaan_kunci_rahasia_kedinasan_pemerintah_kota_manado_2026'];const seen=new Set();const out=[];for(const ln of lines){const m=ln.match(/^\s*([A-Z0-9_]+)\s*=/);if(m){if(Object.prototype.hasOwnProperty.call(upd,m[1])){seen.add(m[1]);out.push(m[1]+'='+upd[m[1]]);continue;}}out.push(ln);}for(const k of Object.keys(upd)){if(!seen.has(k))out.push(k+'='+upd[k]);}while(out.length){if(out[out.length-1]===''){out.pop();}else{break;}}fs.writeFileSync(p,out.join('\r\n')+'\r\n','utf8');" "!ROOT_DIR!backend\.env" >nul 2>nul
exit /b 0

:: ============================================================================
:: SUBROUTINE: KOMPILASI WEBSITE PRODUKSI (VITE BUILD)
:: ============================================================================
:KOMPILASI_WEBSITE
echo.
echo ===============================================================================
echo [*] Mengompilasi Website SIPATOKAAN ^(Vite Production Build^)...
echo ===============================================================================
pushd "!ROOT_DIR!website"
call npm run build
set "BUILD_ERR=!errorlevel!"
popd
if not "!BUILD_ERR!"=="0" (
    echo [X] Kompilasi Website gagal dengan kode !BUILD_ERR!.
    exit /b !BUILD_ERR!
)
if not exist "!ROOT_DIR!website\dist\index.html" (
    echo [X] Hasil build website\dist\index.html tidak ditemukan.
    exit /b 1
)
echo [V] Kompilasi aset Website berhasil disimpan di folder 'website\dist'.
exit /b 0

:: ============================================================================
:: SUBROUTINE: DETEKSI IP LAN UNTUK KONEKSI APK ANDROID (NODE.JS TANPA PIPE/REDIR)
:: ============================================================================
:CARI_IP_LAN
set "IP_LAN=localhost"
for /f "usebackq delims=" %%i in (`node -e "const n=require('os').networkInterfaces();const skip=['vethernet','wsl','virtual','vbox','vmware','docker','loopback','tailscale','zerotier'];const cand=[];for(const k in n){const kl=k.toLowerCase();let bad=false;for(const s of skip){if(kl.includes(s))bad=true;}if(bad)continue;for(const a of n[k]){if(a.family==='IPv4'){if(a.internal===false){const ip=a.address;if(ip.startsWith('169.254.'))continue;if(ip.startsWith('192.168.56.'))continue;let score=1;if(ip.startsWith('192.168.')){score+=10;}else if(ip.startsWith('10.')){score+=8;}else if(ip.startsWith('172.')){score+=5;}if(kl.includes('wi-fi')){score+=4;}else if(kl.includes('wifi')){score+=4;}else if(kl.includes('wlan')){score+=4;}else if(kl.includes('ethernet')){score+=2;}cand.push({ip:ip,score:score});}}}}cand.sort(function(a,b){return b.score-a.score;});if(cand.length)console.log(cand[0].ip);" 2^>nul`) do (
    if not "%%i"=="" set "IP_LAN=%%i"
)
exit /b 0

:: ============================================================================
:: SUBROUTINE: JALANKAN BACKEND SAJA DI JENDELA SAAT INI
:: ============================================================================
:JALANKAN_BACKEND_SINKRON
call :CARI_IP_LAN
echo.
echo ===============================================================================
echo [*] Menjalankan Server API Backend SIPATOKAAN...
echo ===============================================================================
echo [*] Server API Lokal         : http://localhost:3000
if exist "!ROOT_DIR!mobile\package.json" (
    echo [*] Alamat LAN ^(untuk APK^)   : http://!IP_LAN!:3000
) else (
    echo [*] Alamat LAN ^(Jaringan^)    : http://!IP_LAN!:3000
)
echo [*] Adapter REST/RPC Lokal   : http://localhost:3000/rest/v1
echo [*] Stream Realtime SSE      : http://localhost:3000/api/realtime/stream
echo [*] Cek Kesehatan Database   : http://localhost:3000/api/kesehatan
echo [*] Tekan Ctrl+C untuk menghentikan server dan kembali ke menu.
echo.
pushd "!ROOT_DIR!backend"
call npm start
popd
exit /b 0

:: ============================================================================
:: SUBROUTINE: JALANKAN WEBSITE + BACKEND SEKALIGUS ^& BUKA BROWSER
:: ============================================================================
:JALANKAN_WEBSITE_DAN_BACKEND
call :CARI_IP_LAN
if not exist "!ROOT_DIR!website\dist\index.html" (
    call :KOMPILASI_WEBSITE
    if errorlevel 1 exit /b 1
)

echo.
echo ===============================================================================
echo [*] Menjalankan Backend API ^(Port 3000^) ^& Website Portal ^(Port 4173^)...
echo ===============================================================================
start "SIPATOKAAN - Backend API (Port 3000)" /D "!ROOT_DIR!backend" cmd /k "npm start"
start "SIPATOKAAN - Website Portal (Port 4173)" /D "!ROOT_DIR!website" cmd /k "npm run preview -- --host 0.0.0.0 --port 4173"

echo [*] Menunggu layanan aktif...
ping -n 4 127.0.0.1 >nul

echo.
echo [V] SIPATOKAAN BERHASIL DIJALANKAN.
echo     - Website Portal (Lokal) : http://localhost:4173
echo     - Website Portal (LAN)   : http://!IP_LAN!:4173
echo     - Backend API (Lokal)    : http://localhost:3000
if exist "!ROOT_DIR!mobile\package.json" (
    echo     - Backend API ^(APK HP^)   : http://!IP_LAN!:3000
) else (
    echo     - Backend API ^(LAN^)      : http://!IP_LAN!:3000
)
echo     - Cek Kesehatan Backend  : http://localhost:3000/api/kesehatan
echo.
echo [*] Membuka Website SIPATOKAAN di peramban utama...
start "" "http://localhost:4173"
pause
exit /b 0
