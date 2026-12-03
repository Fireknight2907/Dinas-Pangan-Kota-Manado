# Dinas-Pangan-Kota-Manado (SI PATOKAAN)

**Sistem Informasi Pengendalian Pangan Terpadu Kota Manado (SI PATOKAAN)**  
Dinas Pangan Pemerintah Kota Manado.  
Aplikasi ini memantau perkembangan harga komoditas pangan harian, verifikasi berjenjang (Staf ➔ Kabid ➔ Publik), tren inflasi pangan untuk Kepala Dinas, serta pendaftaran tiket antrean digital Gerakan Pangan Murah (GPM) bagi masyarakat Kota Manado.

---

### Platform & Arsitektur Sistem:
1. **Website Portal Publik & Dashboard Petugas**: React + Vite (Tailwind / Modern CSS)
2. **Aplikasi Mobile Android**: Vue 3 + Ionic Framework + Capacitor (File APK siap pasang: `SIPATOKAAN.apk`)
3. **Database & API**: 
   - **Mode Cloud (Aktif Saat Ini)**: PostgreSQL / Supabase REST API (Sinkronisasi langsung real-time Web & Mobile).
   - **Mode On-Premise (Server Mandiri)**: Node.js Express API + PostgreSQL Lokal (`sipatokaan_db`).

---

## 🛠️ PANDUAN 1: SETUP MENGGUNAKAN SUPABASE CLOUD (DEFAULT)

Gunakan panduan ini jika Anda menggunakan layanan Supabase Cloud baru:

### 1. Inisialisasi Database di Supabase
1. Buka [Dashboard Supabase](https://supabase.com/dashboard) dan buat proyek baru.
2. Buka menu **SQL Editor**, salin seluruh isi file berikut:
   📄 **`backend/database/setup_lengkap_supabase.sql`**
3. Klik tombol **Run**. Seluruh tabel (`pengguna`, `harga_pangan`, `acara_gpm`, `pendaftar_gpm`), aturan keamanan RLS, fungsi RPC login aman (`rpc_login_pengguna`), serta data awal komoditas & akun dinas akan otomatis terpasang.

### 2. Konfigurasi Kunci Lingkungan (.env)
Buka dan sesuaikan kredensial di file `.env` masing-masing modul:
* **Website (`website/.env`):**
  ```env
  VITE_SUPABASE_URL=https://PROYEK_ANDA.supabase.co
  VITE_SUPABASE_ANON_KEY=sb_publishable_KUNCI_ANON_ANDA
  ```
* **Mobile (`mobile/.env`):**
  ```env
  VITE_SUPABASE_URL=https://PROYEK_ANDA.supabase.co
  VITE_SUPABASE_ANON_KEY=sb_publishable_KUNCI_ANON_ANDA
  ```
* **Backend (`backend/.env`):**
  ```env
  PORT=3000
  URL_SUPABASE=https://PROYEK_ANDA.supabase.co
  KUNCI_SUPABASE=sb_publishable_KUNCI_ANON_ANDA
  KUNCI_JWT=kunci_rahasia
  ```

---

## 🏢 PANDUAN 2: SETUP LOKAL / SERVER MANDIRI DINAS (TANPA SUPABASE)

Gunakan panduan ini jika aplikasi hendak diserahkan ke pihak klien / Dinas Pangan untuk di-install pada server lokal kantor (*on-premise*) tanpa ketergantungan pada pihak ketiga (Supabase Cloud):

### Prasyarat Perangkat Lunak di Komputer Server:
* **Node.js LTS** (v18 atau lebih baru) ➔ [Unduh di nodejs.org](https://nodejs.org/)
* **PostgreSQL** (v14/v15/v16) atau **pgAdmin 4** ➔ [Unduh di postgresql.org](https://www.postgresql.org/)

---

### Langkah 1: Pasang & Buat Database PostgreSQL Lokal
1. Buka terminal atau jalankan skrip pembantu otomatis:
   * Klik dua kali file **`setup_app.bat`** di folder utama.
   * Pilih menu **`[2] Inisialisasi Database PostgreSQL Mandiri`**.
2. **Atau Secara Manual via pgAdmin 4:**
   * Buka pgAdmin 4, buat basis data baru bernama: `sipatokaan_db`.
   * Buka Query Tool pada database `sipatokaan_db`.
   * Salin dan jalankan seluruh isi file:
     📄 **`backend/database/setup_postgresql_mandiri.sql`**
   * *Skrip ini akan otomatis membuat tabel, master pasar, master kecamatan, akun petugas resmi, serta 15 komoditas harga awal.*

---

### Langkah 2: Konfigurasi & Jalankan Server Backend Mandiri
1. Buka berkas **`backend/.env`**, sesuaikan konfigurasi port dan kunci lokal:
   ```env
   PORT=3000
   KUNCI_JWT=kunci_rahasia_dinas_pangan_manado_2026
   ```
2. Jalankan server API backend:
   * Lewat `setup_app.bat`: Pilih menu **`[4] Jalankan Server API Backend Mandiri`**.
   * Atau lewat terminal:
     ```bash
     cd backend
     npm install
     node server.js
     ```
   * Server API backend akan aktif berjalan di `http://localhost:3000` (atau IP jaringan kantor, misal: `http://192.168.1....`).

---

### Langkah 3: Mengarahkan Website Portal ke Server Lokal
1. Buka berkas **`website/.env`**, arahkan ke alamat API server lokal:
   ```env
   VITE_API_ROOT=http://localhost:3000/api
   ```
   *(Jika website dibuka dari komputer lain di jaringan LAN kantor, ganti `localhost` dengan IP komputer server, misal: `http://192.168.1.....`)*.
2. Kompilasi aset website siap saji:
   ```bash
   cd website
   npm run build
   ```
3. Folder produksi `website/dist` siap diunggah ke web server lokal (Nginx, Apache, IIS, atau hosting intranet pemkot).

---

### Langkah 4: Mengarahkan Aplikasi Android APK ke Server Kantor
Ada 2 cara mudah untuk menghubungkan aplikasi Android ke server lokal kantor:

* **Cara A (Sangat Mudah — Langsung dari Layar HP Tanpa Koding):**
  1. Buka aplikasi SI PATOKAAN di HP Android.
  2. Klik ikon atau menu **Pengaturan Server** (di beranda / pojok layar).
  3. Masukkan alamat IP komputer server kantor Anda, contoh:
     `http://192.168.1.....`
  4. Klik **Simpan & Uji Koneksi**. Aplikasi HP akan langsung terhubung ke database lokal kantor secara real-time!

* **Cara B (Build Ulang APK dengan Default IP Server Kantor Baru):**
  1. Buka berkas `mobile/src/services/ServerConfig.ts`, sesuaikan IP bawaan:
     ```typescript
     export const DEFAULT_HOST_LAN = '192.168.1.....'; // Ganti dengan IP komputer server Anda
     export const DEFAULT_PORT = '3000';
     ```
  2. Buka terminal dan kompilasi APK baru:
     ```bash
     cd mobile
     npm run build
     npx cap copy android
     cd android
     ./gradlew.bat assembleDebug
     ```
  3. Salin berkas APK hasil kompilasi:
     `mobile/android/app/build/outputs/apk/debug/app-debug.apk` ➔ Bagikan file APK ke perangkat petugas dinas.

---

## 👥 AKUN BAWAAN RESMI (LOGIN SISTEM)

Akun dinas default memiliki username admin dan memiliki kata sandi awal default: **`admin`**


---



## ☁️ PANDUAN 3: DEPLOYMENT SERVER PEMERINTAH / KOMINFO (AZURE / CLOUD / DOMAIN RESMI .GO.ID)

Jika dinas hendak meng-hosting aplikasi ini di infrastruktur resmi pemerintah daerah (seperti **Microsoft Azure Kominfo**, **Pusat Data Nasional / PDN**, atau **VPS Server Diskominfo**) menggunakan domain resmi kedinasan berakhiran **`.go.id`** (contoh: `https://pangan.manadokota.go.id` atau `https://sipatokaan.manadokota.go.id`):

Di mana saja alamat server, IP, dan domain harus diganti? Berikut rincian berkasnya:

### 1. Di Sisi Server Backend API (Azure / VPS Kominfo):
1. Pasang Node.js dan PostgreSQL di VPS / Azure Linux VM / Azure App Service.
2. Impor database master: [`backend/database/setup_postgresql_mandiri.sql`](file:backend/database/setup_postgresql_mandiri.sql).
3. Buka berkas konfigurasi **`backend/.env`**:
   ```env
   PORT=3000
   KUNCI_JWT=kunci_rahasia
   ```
4. Pasang reverse proxy Nginx / Apache dengan sertifikat SSL (HTTPS) agar API dapat diakses melalui domain dinas, misalnya:
   `https://pangan.manadokota.go.id/api` atau `https://api-pangan.manadokota.go.id`

### 2. Di Sisi Website Portal (React / Vite):
1. Buka berkas **`website/.env`**, arahkan ke domain resmi Kominfo:
   ```env
   VITE_API_ROOT=https://pangan.manadokota.go.id/api
   ```
2. Kompilasi aset website:
   ```bash
   cd website
   npm run build
   ```
3. Seluruh isi folder **`website/dist/`** siap diunggah ke web server Kominfo (`/var/www/html/` atau Azure App Service).

### 3. Di Sisi Aplikasi Mobile Android (APK):
Ada 2 pilihan untuk mengarahkan aplikasi Android petugas ke server Kominfo:

* **Opsi 1 (Langsung dari Layar HP — Tanpa Koding / Build Ulang):**
  1. Buka aplikasi di HP Android.
  2. Buka menu **Pengaturan Server** (ada di beranda aplikasi).
  3. Masukkan domain resmi dinas: `https://pangan.manadokota.go.id`
  4. Klik **Simpan & Uji Koneksi**. HP akan langsung terhubung ke server Azure / Kominfo secara instan!

* **Opsi 2 (Build Ulang APK dengan Default Domain .go.id Bawaan):**
  1. Buka berkas `mobile/src/services/ServerConfig.ts`, sesuaikan konstanta domain resmi:
     ```typescript
     export const VERCEL_HOST = 'https://pangan.manadokota.go.id'; // Domain resmi dinas
     export const DEFAULT_HOST_LAN = 'pangan.manadokota.go.id';     // Hostname server
     export const DEFAULT_PORT = '443';                           // Port HTTPS standar
     ```
  2. Buka berkas `mobile/.env`, sesuaikan API root:
     ```env
     VITE_API_ROOT=https://pangan.manadokota.go.id/api
     ```
  3. Kompilasi APK baru:
     ```bash
     cd mobile
     npm run build
     npx cap copy android
     cd android
     ./gradlew.bat assembleDebug
     ```
  4. Berkas APK resmi siap dibagikan ke seluruh petugas lapangan Dinas Pangan:
     `mobile/android/app/build/outputs/apk/debug/app-debug.apk` (atau file di root `SIPATOKAAN.apk`).

Kunci JWT diisi dengan bebas (cuman sebagai kunci rahasia acak oleh server backend nodejs)

---

## 🔄 PANDUAN 4: PERALIHAN INSTAN CLOUD SUPABASE ↔ POSTGRESQL LOKAL MANDIRI (REALTIME SSE)

Aplikasi SIPATOKAAN kini mendukung **Dual-Mode PostgreSQL OOP**: Anda dapat berpindah dari **Cloud Supabase** ke **PostgreSQL Lokal (On-Premise / LAN)** tanpa mengubah satu baris kode layanan pun, dengan pembaruan **realtime otomatis** lewat **Server-Sent Events (SSE)** dan trigger bawaan PostgreSQL `LISTEN/NOTIFY`.

### Langkah Pindah ke PostgreSQL Lokal (3 Langkah):
1. **Siapkan Basis Data PostgreSQL Lokal:**
   - Buat database `sipatokaan_db` di pgAdmin 4 / `psql`, lalu jalankan berkas:
     [`backend/database/setup_postgresql_mandiri.sql`](backend/database/setup_postgresql_mandiri.sql)
   - Skema ini 100% setara dengan Supabase (14 tabel, 8 fungsi RPC, trigger riwayat harga, dan trigger realtime `pg_notify`, 0% data dummy).
2. **Nyalakan Server Backend Lokal:**
   - Salin `backend/.env.example` menjadi `backend/.env` lalu isi `DB_USER`, `DB_PASSWORD`, `DB_NAME=sipatokaan_db`, `PORT=3000`.
   - Jalankan:
     ```bash
     npm --prefix backend start
     ```
   - Uji kesiapan lewat browser: `http://localhost:3000/api/kesehatan` (pastikan `"database_terhubung": true`).
3. **Alihkan Website & Mobile ke Mode Lokal:**
   - **Website (Cara 1 — 1 Klik di Browser):** Klik tombol status **`☁️ Cloud Supabase`** di pojok kanan atas halaman Login atau Topbar Admin/Superadmin → pilih **🏠 Server Lokal (PG)** → masukkan `http://localhost:3000` (atau IP LAN komputer server) → klik **Simpan & Aktifkan Mode**.
   - **Website (Cara 2 — Permanen via `.env`):** Di `website/.env`, atur `VITE_MODE_SERVER=lokal` dan `VITE_LOCAL_API_URL=http://localhost:3000`.
   - **Aplikasi Mobile (`SIPATOKAAN.apk`):** Ketuk titik status koneksi di pojok kanan atas → pilih **🏠 PostgreSQL Lokal** → masukkan IP LAN komputer server (misal `http://192.168.0.201:3000`) → klik **Simpan & Hubungkan**.
   - Begitu aktif, seluruh Website dan HP dalam satu Wi-Fi langsung tersambung ke `/api/realtime/stream` (SSE) dan memperbarui data secara instan tanpa perlu refresh F5!
