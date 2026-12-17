<template>
  <!-- ===================================================================================
       APLIKASI MOBILE DINAS PANGAN KOTA MANADO - SIPATOKAAN
       Framework: Vue 3 + Ionic Framework + Capacitor
       Mode Tampilan:
       1. Publik: Beranda Harga Pangan Masyarakat (Gambar 2)
       2. Login: Portal Utama Login Petugas Mobile (Gambar 4)
       3. Petugas: Modul Penetapan Harga & Dashboard Staf (Gambar 3 - 768w Responsive)
       =================================================================================== -->
  <ion-page class="mobile-page-container">

    <!-- ===============================================================================
         MODE 1: HALAMAN LOGIN PETUGAS MOBILE (SESUAI GAMBAR 4)
         =============================================================================== -->
    <div v-if="tampilanMode === 'login'" class="mobile-login-screen">
      <!-- Tombol Kembali -->
      <button class="btn-back-to-public" @click="tampilanMode = 'publik'">
        ← Kembali ke Beranda
      </button>

      <div :class="['mobile-login-card', berhasilLoginMobile ? 'is-login-success' : '']">
        <!-- Logo& Brand Header -->
        <div class="mobile-login-brand">
          <div class="mobile-login-logo">
            <img src="/logodinaspangan.png" alt="LogoSIPATOKAAN" class="mobile-logo-img" />
          </div>
          <div>
            <h2 class="mobile-login-title">SI PATOKAAN</h2>
            <p class="mobile-login-subtitle">PORTAL UTAMA</p>
          </div>
        </div>

        <!-- Sambutan -->
        <div class="mobile-welcome-text">
          <h3>Selamat Datang</h3>
          <p>Masuk ke akun Anda untuk melanjutkan</p>
        </div>

        <!-- Form Login Mobile -->
        <form @submit.prevent="eksekusiLogin" class="mobile-login-form">
          <div class="m-input-group">
            <label>NAMA PENGGUNA / SUREL</label>
            <div class="m-input-icon-box">
              <span class="m-icon">👤</span>
              <input 
                type="text" 
                v-model="loginInput.email" 
                required 
                placeholder="Masukan nama pengguna atau surel"
              />
            </div>
          </div>

          <div class="m-input-group">
            <label>KATA SANDI</label>
            <div class="m-input-icon-box">
              <span class="m-icon">🔒</span>
              <input 
                :type="lihatPassword ? 'text' : 'password'" 
                v-model="loginInput.password" 
                required 
                placeholder="Masukan kata sandi"
              />
              <button type="button" class="btn-eye" @click="lihatPassword = !lihatPassword">
                {{ lihatPassword ? '👁️' : '🙈' }}
              </button>
            </div>
          </div>

          <div class="m-options-row">
            <label class="m-remember">
              <input type="checkbox" v-model="loginInput.ingatSaya" />
              <span>Ingat saya</span>
            </label>
            <a href="#" class="m-forgot" @click.prevent="alertLupaPassword">Lupa kata sandi?</a>
          </div>

          <!-- [CEK-06] Peringatan lockout -->
          <div v-if="sisaWaktuLockoutMobile > 0" class="m-lockout-alert">
            🔒 Akses dikunci — coba lagi dalam
            <strong>{{ Math.floor(sisaWaktuLockoutMobile / 60) }}:{{ String(sisaWaktuLockoutMobile % 60).padStart(2, '0') }}</strong>
          </div>

          <!-- Alert Sukses Animasi saat berhasil login Mobile -->
          <div v-if="berhasilLoginMobile" class="m-login-success-banner">
            ✓ Masuk berhasil! Membuka dasbor...
          </div>

          <button type="submit" class="btn-m-submit" :disabled="sedangLogin || berhasilLoginMobile || sisaWaktuLockoutMobile > 0">
            <span v-if="sedangLogin && !berhasilLoginMobile" class="m-login-spinner"></span>
            <span>{{ berhasilLoginMobile ? '✓ Berhasil Masuk' : (sedangLogin ? 'Memproses...' : (sisaWaktuLockoutMobile > 0 ? '🔒 Dikunci' : 'Masuk Sekarang')) }}</span>
          </button>
        </form>
      </div>
    </div>


    <!-- ===============================================================================
         MODE 2: MODUL PETUGAS / STAF BIDANG DISTRIBUSI & CADANGAN (SESUAI GAMBAR 3)
         =============================================================================== -->
    <div v-else-if="tampilanMode === 'petugas'" class="mobile-staff-module">
      <ion-header class="ion-no-border mobile-staff-header">
        <!-- Top bar Petugas -->
        <div class="staff-header-top">
          <div class="staff-header-brand">
            <div class="staff-logo-box">
              <img src="/logodinaspangan.png" alt="LogoSIPATOKAAN" class="staff-logo-img" />
            </div>
            <div class="staff-brand-details">
              <div class="staff-brand-title-line">
                <h2 class="staff-header-name">SI PATOKAAN</h2>
                <!-- Indikator Status Koneksi 1 Titik (Hijau = Terhubung, Merah = Terputus) -->
                <button 
                  type="button" 
                  class="btn-server-status-pill is-dot-only" 
                  :class="statusKoneksi.online ? 'is-online' : 'is-offline'" 
                  @click="bukaModalServer"
                  :title="statusKoneksi.online ? 'Terhubung ke Peladen' : 'Tidak Terhubung ke Peladen'"
                  :aria-label="statusKoneksi.online ? 'Status koneksi terhubung' : 'Status koneksi terputus'"
                >
                  <span class="status-pulse-dot"></span>
                </button>
              </div>
              <div class="staff-header-sub-row">
                <span class="user-role-badge" :class="'role-' + peranAktif.toLowerCase()">
                  {{ formatPeranLengkap(peranAktif) }}
                </span>
                <span class="user-greeting-name">{{ userAktif?.nama || 'Petugas' }}</span>
              </div>
            </div>
          </div>

          <div class="staff-header-user">
            <!-- Tombol Notifikasi Dinamis Mobile -->
            <button
              type="button"
              class="btn-notif-mobile"
              @click="modalNotifMobileBuka = true"
              title="Notifikasi Sistem"
              style="position: relative; background: none; border: none; padding: 6px; cursor: pointer; display: flex; align-items: center; justify-content: center; color: #1e293b;"
            >
              <span style="font-size: 1.15rem;">🔔</span>
              <span v-if="daftarNotifMobile.length > 0" class="red-dot" style="position: absolute; top: 4px; right: 4px; width: 8px; height: 8px; background: #dc2626; border-radius: 50%; border: 1.5px solid #fff;"></span>
            </button>

            <!-- Profil User Button -->
            <div class="staff-avatar-mini" @click="bukaModalProfil" :title="'Profil ' + (userAktif?.nama || 'Petugas')">
              <img v-if="userAktif?.foto_profil" :src="userAktif.foto_profil" class="avatar-img-fit" alt="Avatar" />
              <span v-else>{{ (userAktif?.nama ? userAktif.nama.charAt(0) : 'P').toUpperCase() }}</span>
            </div>

            <!-- Tombol Keluar (Logout) -->
            <button class="btn-logout-mini" @click="eksekusiLogout" title="Keluar">
              Keluar
            </button>
          </div>
        </div>

        <!-- // Modul: Bar Konteks Menu Aktif Mobile (Bersih tanpa tombol Menu ganda; navigasi penuh di Bottom Bar) -->
        <div class="m-staff-context-bar">
          <div class="m-staff-context-current">
            <span class="m-staff-ctx-ico">{{ menuPetugasAktifMeta.icon }}</span>
            <div class="m-staff-ctx-copy">
              <span class="m-staff-ctx-eyebrow">{{ sapaanWaktuWITA }} · {{ formatPeranLengkap(peranAktif) }}</span>
              <strong class="m-staff-ctx-title">{{ menuPetugasAktifMeta.label }}</strong>
            </div>
          </div>
        </div>
      </ion-header>

      <ion-content class="mobile-staff-content">
        <ion-refresher slot="fixed" @ionRefresh="handleRefresh($event)">
          <ion-refresher-content pulling-text="Tarik ke bawah untuk memperbarui..." refreshing-spinner="crescent" refreshing-text="Menyinkronkan data dari web..."></ion-refresher-content>
        </ion-refresher>
        <!-- SUB-VIEW A: PENGAJUAN HARGA PANGAN HYBRID (STAF / SUPERADMIN) -->
        <div v-if="menuPetugas === 'input-harga' || menuPetugas === 'tetapkan'" class="staff-view-container">
          <div class="staff-heading-area" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
            <div>
              <h1 class="staff-view-title">Pengajuan Harga Pangan per Pasar</h1>
              <p class="staff-view-desc">
                Tambahkan komoditas satu per satu atau muat semua harga pasar untuk ubah cepat, simpan Draf, lalu ajukan ke Kepala Bidang.
              </p>
            </div>
            <button
              v-if="isKabid"
              type="button"
              class="btn-m-super-csv"
              style="background: #166534; color: #ffffff; padding: 6px 12px; font-size: 0.78rem; border-radius: 6px;"
              @click="unduhLaporanPanganKabid"
            >
              📊 Unduh Excel
            </button>
          </div>

          <!-- Alert jika berhasil simpan/ajukan -->
          <div v-if="pesanSuksesMobile" class="staff-success-banner">
            {{ pesanSuksesMobile }}
          </div>

          <!-- SUB-TAB PENGAJUAN: BARU | DAFTAR | TERBIT -->
          <div class="m-pengajuan-subtabs">
            <button
              type="button"
              :class="['m-pengajuan-stab', subTabPengajuanStafMobile === 'baru' ? 'active' : '']"
              @click="subTabPengajuanStafMobile = 'baru'"
            >
              {{
                dokumenPengajuanDieditMobile?.status === 'Revisi'
                  ? '🔄 Revisi'
                  : dokumenPengajuanDieditMobile?.id
                    ? `✏️ Ubah ${pengajuanHargaMobileService.formatLabelStatus(dokumenPengajuanDieditMobile.status)}`
                    : '📝 Baru'
              }}
            </button>
            <button
              type="button"
              :class="['m-pengajuan-stab', subTabPengajuanStafMobile === 'daftar' ? 'active' : '']"
              @click="subTabPengajuanStafMobile = 'daftar'"
            >
              📋 Daftar ({{ daftarPengajuanAktifTampilMobile.length }})
            </button>
            <button
              type="button"
              :class="['m-pengajuan-stab', subTabPengajuanStafMobile === 'terbit' ? 'active' : '']"
              @click="subTabPengajuanStafMobile = 'terbit'"
            >
              🏷️ Terbit ({{ hargaAktifPasarDipilihMobile.length }})
            </button>
          </div>

          <!-- ── TAB 1: PENGAJUAN BARU (FORM + DAFTAR HARGA PANGAN HYBRID) ── -->
          <template v-if="subTabPengajuanStafMobile === 'baru'">
            <!-- Banner Konteks Edit / Revisi -->
            <div
              v-if="dokumenPengajuanDieditMobile"
              :class="[
                'm-pengajuan-ctx-banner',
                dokumenPengajuanDieditMobile.status === 'Revisi'
                  ? 'is-reject'
                  : dokumenPengajuanDieditMobile.status === 'Draft'
                    ? 'is-draft'
                    : 'is-pending'
              ]"
            >
              <div>
                <template v-if="dokumenPengajuanDieditMobile.status === 'Revisi'">
                  <strong>🔄 Mode Revisi ({{ dokumenPengajuanDieditMobile.nama_pasar }}):</strong>
                  {{ dokumenPengajuanDieditMobile.catatan_verifikasi || 'Perbaiki harga lalu Ajukan kembali.' }}
                </template>
                <template v-else-if="dokumenPengajuanDieditMobile.status === 'Draft'">
                  <strong>📝 Membuka Draf ({{ dokumenPengajuanDieditMobile.nama_pasar }}):</strong> Ubah daftar lalu klik Simpan atau Ajukan.
                </template>
                <template v-else>
                  <strong>⏳ Mengubah Pengajuan Aktif ({{ dokumenPengajuanDieditMobile.nama_pasar }}):</strong> Mengajukan ulang akan otomatis menimpa paket ini.
                </template>
              </div>
              <button type="button" class="m-staf-mini-btn" style="margin-top: 6px;" @click="mulaiPengajuanBaruKosongMobile">
                ➕ Buat Pengajuan Baru
              </button>
            </div>

            <!-- Banner Paket Aktif / Draft jika belum masuk mode edit -->
            <div
              v-else-if="pengajuanAktifPasarIniMobile || draftAktifPasarIniMobile"
              class="m-pengajuan-ctx-banner is-pending"
            >
              <div>
                <template v-if="pengajuanAktifPasarIniMobile">
                  <strong>⏳ Ada Pengajuan Aktif ({{ pengajuanAktifPasarIniMobile.items?.length || 0 }} komoditas)</strong> untuk {{ formPenetapan.nama_pasar }} tanggal ini. Muat untuk ubah agar item lama terbawa.
                </template>
                <template v-else-if="draftAktifPasarIniMobile">
                  <strong>📝 Ada Draf Tersimpan ({{ draftAktifPasarIniMobile.items?.length || 0 }} komoditas)</strong> untuk {{ formPenetapan.nama_pasar }} tanggal ini.
                </template>
              </div>
              <div style="display: flex; gap: 6px; flex-wrap: wrap; margin-top: 6px;">
                <button
                  type="button"
                  class="m-staf-mini-btn"
                  @click="bukaDokumenUntukUbahMobile((pengajuanAktifPasarIniMobile || draftAktifPasarIniMobile)!)"
                >
                  📂 Muat untuk Ubah
                </button>
                <button
                  v-if="pengajuanAktifPasarIniMobile"
                  type="button"
                  class="m-staf-mini-btn"
                  style="color: #b91c1c; border-color: #fca5a5;"
                  :disabled="sedangAjukanBatchMobile"
                  @click="batalkanPengajuanBatchMobile(pengajuanAktifPasarIniMobile)"
                >
                  🗑️ Batalkan
                </button>
              </div>
            </div>

            <!-- Bilah Pintasan Draft Tersimpan per Pasar (Terpisah & Tidak Saling Menimpa) -->
            <div
              v-if="daftarPengajuanHargaMobile.some((p) => p.status === 'Draft')"
              style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; padding: 8px 10px; margin-bottom: 10px;"
            >
              <div style="font-size: 0.72rem; font-weight: 800; color: #1e3a8a; margin-bottom: 6px;">
                📝 Draf Tersimpan (Terpisah per Pasar):
              </div>
              <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                <button
                  v-for="dr in daftarPengajuanHargaMobile.filter((p) => p.status === 'Draft')"
                  :key="dr.id"
                  type="button"
                  class="m-staf-mini-btn"
                  :style="
                    dokumenPengajuanDieditMobile?.id && String(dokumenPengajuanDieditMobile.id) === String(dr.id)
                      ? 'background: #1d4ed8; color: #ffffff; border-color: #1d4ed8;'
                      : 'background: #ffffff; color: #1e40af; border-color: #93c5fd;'
                  "
                  @click="bukaDokumenUntukUbahMobile(dr)"
                >
                  📍 {{ dr.nama_pasar }} ({{ dr.items?.length || 0 }})
                </button>
              </div>
            </div>

            <!-- PANEL 1: FORM PENGAJUAN BARU -->
            <div class="staff-form-panel" id="formPenetapanPanel">
              <div style="margin-bottom: 10px; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px;">
                <strong style="font-size: 0.94rem; color: #0f172a;">📝 Pengajuan Baru</strong>
                <div style="font-size: 0.72rem; color: #64748b;">Pilih pasar &amp; komoditas, lalu klik Tambah ke Daftar Harga Pangan.</div>
              </div>

              <form @submit.prevent="tambahItemKeKeranjangMobile">
                <div class="m-fast-header-grid">
                  <div class="s-field">
                    <label>Pilih Pasar *</label>
                    <select
                      :value="formPenetapan.nama_pasar"
                      @change="gantiPasarPengajuanMobile(($event.target as HTMLSelectElement).value, $event.target as HTMLSelectElement)"
                      class="s-select-market"
                      required
                    >
                      <option value="">-- Pilih Pasar --</option>
                      <option v-for="p in Array.from(new Set([...daftarPasar, formPenetapan.nama_pasar].filter(Boolean)))" :key="p" :value="p">
                        {{ p }}
                      </option>
                    </select>
                  </div>
                  <div class="s-field">
                    <label>Tanggal *</label>
                    <input
                      type="date"
                      :value="tanggalPengambilanMobile"
                      @change="gantiTanggalPengajuanMobile(($event.target as HTMLInputElement).value, $event.target as HTMLInputElement)"
                      class="m-date-input"
                      required
                    />
                  </div>
                </div>

                <div class="s-field" style="margin-bottom: 8px;">
                  <label>Jenis Komoditas</label>
                  <select
                    v-model="jenisKomoditasTerpilihMobile"
                    @change="formPenetapan.nama_komoditas = ''; if (jenisKomoditasTerpilihMobile !== 'Semua') formPenetapan.kategori = jenisKomoditasTerpilihMobile"
                    class="s-select-market"
                  >
                    <option value="Semua">Semua Jenis Komoditas</option>
                    <option v-for="kat in daftarJenisKomoditasMobile" :key="kat" :value="kat">{{ kat }}</option>
                  </select>
                </div>

                <div class="s-field" style="margin-bottom: 8px;">
                  <label>Nama Komoditas *</label>
                  <select
                    class="s-select-market"
                    :value="formPenetapan.nama_komoditas"
                    @change="pilihKomoditasMasterStafHybrid(($event.target as HTMLSelectElement).value)"
                    required
                  >
                    <option value="">-- Pilih Nama Komoditas --</option>
                    <optgroup v-for="grup in grupKomoditasTerfilterJenisMobile" :key="grup.kelompok" :label="`🌾 ${grup.kelompok}`">
                      <option v-for="k in grup.items" :key="k.nama_komoditas" :value="k.nama_komoditas">
                        {{ k.nama_komoditas }} ({{ formatSatuanTampil(k.satuan_bawaan) }})
                      </option>
                    </optgroup>
                  </select>
                </div>

                <div class="s-row-two" style="margin-bottom: 8px;">
                  <div class="s-field">
                    <label>Satuan</label>
                    <select v-model="formPenetapan.satuan" class="s-select-market">
                      <option
                        v-for="sat in Array.from(new Set([...daftarSatuan.map((s) => formatSatuanTampil(s)), formatSatuanTampil(formPenetapan.satuan)].filter(Boolean)))"
                        :key="sat"
                        :value="sat"
                      >
                        {{ sat }}
                      </option>
                    </select>
                  </div>
                  <div class="s-field">
                    <label>Harga Pangan (Rp) *</label>
                    <input
                      type="text"
                      inputmode="numeric"
                      pattern="[0-9]*"
                      v-model="formPenetapan.harga"
                      @keydown="hanyaBolehAngka"
                      @input="formPenetapan.harga = (($event.target as HTMLInputElement).value || '').replace(/[^0-9]/g, '')"
                      required
                      placeholder="15000"
                    />
                  </div>
                </div>

                <!-- Patokan Harga Terbit Saat Ini -->
                <div v-if="formPenetapan.nama_komoditas && formPenetapan.nama_pasar" class="m-pengajuan-ref-box">
                  <template v-if="hargaTerbitKomoditasDipilihMobile">
                    <span>
                      🏷️ Terbit saat ini: <strong>{{ formatRupiah(hargaTerbitKomoditasDipilihMobile.harga) }}</strong> / {{ formatSatuanTampil(hargaTerbitKomoditasDipilihMobile.satuan) }}
                    </span>
                    <button
                      type="button"
                      class="m-staf-mini-btn"
                      @click="formPenetapan.harga = String(Math.round(Number(hargaTerbitKomoditasDipilihMobile.harga) || 0))"
                    >
                      Pakai Angka
                    </button>
                  </template>
                  <span v-else>✨ Komoditas ini belum memiliki harga terbit di {{ formPenetapan.nama_pasar }}.</span>
                </div>

                <!-- 3 TOMBOL UTAMA PERSIS CONTOH DOSEN: TAMBAH | SIMPAN | AJUKAN -->
                <div class="m-pengajuan-3btns">
                  <button type="submit" class="m-btn-p-tambah" :disabled="sedangAjukanBatchMobile">
                    ➕ Tambah
                  </button>
                  <button
                    type="button"
                    class="m-btn-p-simpan"
                    :disabled="sedangAjukanBatchMobile || ringkasanKeranjangMobile.valid.length === 0"
                    @click="simpanAtauAjukanPengajuanMobile('Draft')"
                  >
                    💾 Simpan
                  </button>
                  <button
                    type="button"
                    class="m-btn-p-ajukan"
                    :disabled="sedangAjukanBatchMobile || ringkasanKeranjangMobile.valid.length === 0"
                    @click="simpanAtauAjukanPengajuanMobile('Diajukan')"
                  >
                    {{ sedangAjukanBatchMobile ? '⏳...' : (sedangMenimpaDiajukanMobile ? '🔄 Timpa' : '📨 Ajukan') }}
                  </button>
                </div>
              </form>
            </div>

            <!-- PANEL 2: DAFTAR HARGA PANGAN (KERANJANG + PINTASAN HYBRID MUAT SEMUA) -->
            <div class="staff-list-panel">
              <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; flex-wrap: wrap; margin-bottom: 10px;">
                <div>
                  <strong style="font-size: 0.92rem; color: #0f172a;">📋 Daftar Harga Pangan ({{ keranjangPengajuanMobile.length }})</strong>
                  <div style="font-size: 0.72rem; color: #64748b;">
                    {{ formPenetapan.nama_pasar || 'Pilih pasar terlebih dahulu' }}
                  </div>
                </div>
                <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                  <button
                    type="button"
                    class="m-btn-hybrid-load"
                    :disabled="!formPenetapan.nama_pasar || sedangAjukanBatchMobile"
                    @click="muatSemuaHargaPasarKeKeranjangMobile"
                  >
                    ⚡ Muat Harga Pasar
                  </button>
                  <button
                    v-if="keranjangPengajuanMobile.length > 0 && ringkasanKeranjangMobile.berubah.length > 0 && ringkasanKeranjangMobile.berubah.length < keranjangPengajuanMobile.length"
                    type="button"
                    class="m-staf-mini-btn"
                    @click="saringHanyaBerubahKeranjangMobile"
                  >
                    ✂️ Berubah ({{ ringkasanKeranjangMobile.berubah.length }})
                  </button>
                  <button
                    v-if="keranjangPengajuanMobile.length > 0"
                    type="button"
                    class="m-staf-mini-btn"
                    style="color: #b91c1c; border-color: #fca5a5;"
                    @click="kosongkanKeranjangMobile"
                  >
                    🗑️ Kosongkan
                  </button>
                </div>
              </div>

              <div v-if="keranjangPengajuanMobile.length > 4" class="m-fast-search-wrap">
                <input
                  type="text"
                  v-model="cariKeranjangStafMobile"
                  placeholder="🔍 Filter isi Daftar Harga Pangan..."
                  class="m-fast-search-input"
                />
              </div>

              <div v-if="keranjangPengajuanMobile.length === 0" class="m-empty-box">
                Daftar Harga Pangan masih kosong. Tambahkan komoditas lewat tombol <strong>➕ Tambah</strong> di atas, atau ketuk <strong>⚡ Muat Harga Pasar</strong> untuk langsung memuat semua komoditas pasar.
              </div>
              <div v-else class="m-fast-rows-list">
                <div
                  v-for="row in keranjangTerfilterMobile"
                  :key="row.tempId"
                  :class="['m-fast-row-card', cekBarisBerubahMobile(row) ? 'is-edited' : '']"
                >
                  <div class="m-fast-row-top">
                    <div>
                      <strong class="m-fast-row-name">{{ row.nama_komoditas }}</strong>
                      <div class="m-fast-row-meta">{{ row.kategori }} · {{ row.satuan }}</div>
                    </div>
                    <div style="display: flex; align-items: center; gap: 6px;">
                      <span :class="['m-fast-diff-badge', hitungBadgeSelisihMobile(row).kelas]">
                        {{ hitungBadgeSelisihMobile(row).teks }}
                      </span>
                      <button
                        type="button"
                        class="m-btn-row-hapus"
                        @click="hapusItemKeranjangMobile(row.tempId)"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                  <div class="m-fast-row-bottom">
                    <div class="m-fast-old-col">
                      <span class="m-fast-old-lbl">Harga Terbit</span>
                      <strong>{{ row.harga_lama !== null ? formatRupiah(row.harga_lama) : 'Baru' }}</strong>
                    </div>
                    <div class="m-fast-input-col">
                      <span class="m-fast-old-lbl">Harga Pangan (Rp)</span>
                      <input
                        type="text"
                        inputmode="numeric"
                        pattern="[0-9]*"
                        placeholder="Isi angka..."
                        class="m-fast-num-input"
                        :value="row.harga_usulan"
                        @keydown="hanyaBolehAngka"
                        @input="ubahHargaItemKeranjangMobile(row.tempId, ($event.target as HTMLInputElement).value)"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div class="m-fast-submit-panel">
                <div class="m-fast-safe-note">
                  Siap diproses: <strong>{{ ringkasanKeranjangMobile.valid.length }} komoditas</strong>
                </div>
                <div class="m-fast-submit-btns">
                  <button
                    type="button"
                    class="m-btn-p-simpan"
                    style="padding: 10px 12px;"
                    :disabled="sedangAjukanBatchMobile || ringkasanKeranjangMobile.valid.length === 0"
                    @click="simpanAtauAjukanPengajuanMobile('Draft')"
                  >
                    💾 Simpan Draf
                  </button>
                  <button
                    type="button"
                    class="btn-publish-action"
                    style="flex: 1; justify-content: center;"
                    :disabled="sedangAjukanBatchMobile || ringkasanKeranjangMobile.valid.length === 0"
                    @click="simpanAtauAjukanPengajuanMobile('Diajukan')"
                  >
                    {{
                      sedangAjukanBatchMobile
                        ? '⏳ Memproses...'
                        : sedangMenimpaDiajukanMobile
                          ? `🔄 Perbarui & Ajukan (${ringkasanKeranjangMobile.valid.length})`
                          : `📨 Ajukan (${ringkasanKeranjangMobile.valid.length})`
                    }}
                  </button>
                </div>
              </div>
            </div>
          </template>

          <!-- ── TAB 2: DAFTAR PENGAJUAN (PERSIS TABEL DOSEN TANPA KODE PASAR) ── -->
          <div v-else-if="subTabPengajuanStafMobile === 'daftar'" class="staff-list-panel">
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px;">
              <strong style="font-size: 0.94rem; color: #0f172a;">📋 Daftar Pengajuan</strong>
              <button type="button" class="m-staf-mini-btn" style="background: #8b1e1e; color: #fff; border-color: #8b1e1e;" @click="mulaiPengajuanBaruKosongMobile">
                ➕ Pengajuan Baru
              </button>
            </div>

            <div class="m-fast-pills-row">
              <button
                type="button"
                :class="['m-fast-pill', filterStatusPengajuanStafMobile === 'semua' ? 'active' : '']"
                @click="filterStatusPengajuanStafMobile = 'semua'"
              >
                Semua ({{ daftarPengajuanAktifTampilMobile.length }})
              </button>
              <button
                type="button"
                :class="['m-fast-pill', filterStatusPengajuanStafMobile === 'Draft' ? 'active' : '']"
                @click="filterStatusPengajuanStafMobile = 'Draft'"
              >
                Draf ({{ daftarPengajuanAktifTampilMobile.filter((x) => x.status === 'Draft').length }})
              </button>
              <button
                type="button"
                :class="['m-fast-pill', filterStatusPengajuanStafMobile === 'Diajukan' ? 'active' : '']"
                @click="filterStatusPengajuanStafMobile = 'Diajukan'"
              >
                Diajukan ({{ daftarPengajuanAktifTampilMobile.filter((x) => x.status === 'Diajukan').length }})
              </button>
              <button
                type="button"
                :class="['m-fast-pill', filterStatusPengajuanStafMobile === 'Diverifikasi' ? 'active' : '']"
                @click="filterStatusPengajuanStafMobile = 'Diverifikasi'"
              >
                Disetujui ({{ daftarPengajuanAktifTampilMobile.filter((x) => x.status === 'Diverifikasi').length }})
              </button>
              <button
                type="button"
                :class="['m-fast-pill', filterStatusPengajuanStafMobile === 'Ditolak' ? 'active' : '']"
                @click="filterStatusPengajuanStafMobile = 'Ditolak'"
              >
                Ditolak ({{ daftarPengajuanAktifTampilMobile.filter((x) => x.status === 'Ditolak').length }})
              </button>
            </div>

            <div class="prices-items-stack">
              <div v-if="daftarPengajuanTerfilterMobile.length === 0" class="m-empty-box">
                {{ belumMigrasiPengajuanMobile ? 'Menunggu migrasi tabel pengajuan_harga.' : 'Belum ada dokumen pengajuan untuk status ini.' }}
              </div>
              <div v-else v-for="p in pagMobile('staf-daftar', daftarPengajuanTerfilterMobile, 5).items" :key="p.id" class="m-staf-sub-card">
                <div class="m-staf-sub-top">
                  <strong>📍 {{ p.nama_pasar }}</strong>
                  <span :class="['m-staf-batch-pill', 'st-' + String(p.status || 'Diajukan').toLowerCase()]">
                    {{ pengajuanHargaMobileService.formatLabelStatus(p.status) }}
                  </span>
                </div>
                <div class="m-staf-sub-meta">📅 {{ p.tanggal_tampil }} · {{ p.items?.length || 0 }} komoditas</div>
                <div v-if="p.catatan_verifikasi" :class="['m-staf-sub-note is-clamped', p.status === 'Ditolak' ? 'is-reject' : '']">
                  💬 {{ p.catatan_verifikasi }}
                </div>
                <div class="m-staf-sub-btns">
                  <template v-if="p.status === 'Diverifikasi'">
                    <button type="button" class="m-staf-mini-btn" @click="detailPengajuanBatchMobile = p">👁️ Lihat</button>
                    <button type="button" class="m-staf-mini-btn" @click="bukaDokumenUntukUbahMobile(p, true)">📋 Salin ke Baru</button>
                  </template>
                  <template v-else>
                    <button
                      type="button"
                      :class="['m-staf-mini-btn', p.status === 'Ditolak' ? 'is-revisi' : '']"
                      @click="bukaDokumenUntukUbahMobile(p)"
                    >
                      {{ p.status === 'Ditolak' ? '🔄 Lihat / Revisi' : '✏️ Lihat / Ubah' }}
                    </button>
                    <button
                      v-if="p.status === 'Draft' || p.status === 'Diajukan'"
                      type="button"
                      class="m-staf-mini-btn"
                      style="color: #b91c1c; border-color: #fca5a5;"
                      :disabled="sedangAjukanBatchMobile"
                      @click="batalkanPengajuanBatchMobile(p)"
                    >
                      {{ p.status === 'Draft' ? '🗑️ Hapus' : '🗑️ Batalkan' }}
                    </button>
                  </template>
                </div>
              </div>
              <BarPaginasiMobile
                :hasil-paginasi="pagMobile('staf-daftar', daftarPengajuanTerfilterMobile, 5)"
                label-satuan="pengajuan"
                @ganti-halaman="aturHalMobile('staf-daftar', $event)"
              />
            </div>
          </div>

          <!-- // Modul: Tab 3 Referensi Harga Terbit Staf Mobile (Dengan Pencarian & Filter Kategori) -->
          <div v-else class="staff-list-panel">
            <div class="m-staf-terbit-filters">
              <div class="m-staf-terbit-search">
                <span>🔍</span>
                <input
                  type="text"
                  v-model="cariHargaTerbitStafMobile"
                  placeholder="Cari komoditas terbit..."
                />
                <button
                  v-if="cariHargaTerbitStafMobile"
                  type="button"
                  class="m-staf-terbit-clear"
                  @click="cariHargaTerbitStafMobile = ''"
                >
                  ✕
                </button>
              </div>
              <div class="m-kabid-filter-row">
                <select
                  v-model="filterKategoriHargaTerbitStafMobile"
                  class="s-select-market"
                >
                  <option value="Semua">Semua Kategori ({{ hargaAktifPasarDipilihMobile.length }})</option>
                  <option v-for="kat in daftarKategoriTerbitStafMobile" :key="kat" :value="kat">
                    {{ kat }}
                  </option>
                </select>
                <select
                  :value="formPenetapan.nama_pasar"
                  @change="gantiPasarPengajuanMobile(($event.target as HTMLSelectElement).value); filterKategoriHargaTerbitStafMobile = 'Semua'"
                  class="s-select-market"
                >
                  <option value="">-- Pilih Pasar --</option>
                  <option v-for="p in Array.from(new Set([...daftarPasar, formPenetapan.nama_pasar].filter(Boolean)))" :key="p" :value="p">
                    {{ p }}
                  </option>
                </select>
              </div>
              <div class="m-staf-terbit-count">
                Menampilkan <strong>{{ hargaAktifPasarTerfilterMobile.length }}</strong> dari <strong>{{ hargaAktifPasarDipilihMobile.length }}</strong> komoditas terbit
              </div>
            </div>
            <div class="prices-items-stack">
              <div v-if="hargaAktifPasarDipilihMobile.length === 0" class="m-empty-box">
                Belum ada komoditas terbit untuk {{ formPenetapan.nama_pasar || 'pasar ini' }}.
              </div>
              <div v-else-if="hargaAktifPasarTerfilterMobile.length === 0" class="m-empty-box">
                Tidak ada komoditas yang cocok dengan pencarian atau kategori terpilih.
              </div>
              <div v-for="item in pagMobile('staf-terbit', hargaAktifPasarTerfilterMobile, 8).items" :key="item.id" class="price-stack-row">
                <div class="price-info-left">
                  <div class="item-main-title">
                    <strong>{{ item.nama_komoditas }}</strong>
                    <span class="unit-text"> / {{ formatSatuanTampil(item.satuan) }}</span>
                  </div>
                  <div class="item-sub-meta">
                    {{ item.nama_pasar }} · {{ item.tanggal_penetapan || '-' }}
                  </div>
                </div>
                <div class="price-info-right">
                  <div class="price-nominal-red">{{ formatRupiah(item.harga) }}</div>
                  <div class="item-actions-row">
                    <button
                      type="button"
                      class="btn-mini-action edit"
                      @click.stop="
                        jenisKomoditasTerpilihMobile = item.kategori || 'Semua';
                        formPenetapan.nama_pasar = item.nama_pasar;
                        formPenetapan.nama_komoditas = item.nama_komoditas;
                        formPenetapan.kategori = item.kategori || 'Bahan Pokok';
                        formPenetapan.satuan = formatSatuanTampil(item.satuan);
                        formPenetapan.harga = String(Math.round(Number(item.harga) || 0));
                        subTabPengajuanStafMobile = 'baru';
                      "
                    >
                      ✏️ Ajukan Ubah
                    </button>
                    <button
                      v-if="isKabid"
                      type="button"
                      class="btn-mini-action delete"
                      @click.stop="hapusItem(item)"
                      title="Hapus komoditas"
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              </div>
              <BarPaginasiMobile
                :hasil-paginasi="pagMobile('staf-terbit', hargaAktifPasarTerfilterMobile, 8)"
                label-satuan="komoditas"
                @ganti-halaman="aturHalMobile('staf-terbit', $event)"
              />
            </div>
          </div>
        </div>

        <!-- SUB-VIEW B: DASHBOARD OPERASIONAL STAF & BERANDA PERAN LAINNYA -->
        <div v-if="menuPetugas === 'dashboard'" class="staff-view-container">
          <!-- BERANDA OPERASIONAL KHUSUS STAF -->
          <template v-if="peranAktif === 'Staf'">
            <div class="m-staf-hero-box">
              <span class="m-staf-date-chip">📅 Operasional · {{ ringkasanBerandaStafMobile.hariIniID }}</span>
              <h2 class="m-staf-hero-title">Beranda Staf</h2>
              <div class="m-staf-hero-btns">
                <button
                  type="button"
                  class="m-staf-hero-btn primary"
                  @click="bukaInputCepatPasarMobile(ringkasanBerandaStafMobile.statusPerPasar[0]?.nama_pasar || daftarPasar[0] || '')"
                >
                  📝 Mulai Survei Harga Pasar
                </button>
              </div>
            </div>

            <div class="staff-stats-grid">
              <div class="stat-box-card" @click="bukaModalStatusPasarMobile('staf')" style="cursor: pointer;">
                <div class="stat-val">{{ ringkasanBerandaStafMobile.kpi.pasarSelesaiHariIni }}/{{ ringkasanBerandaStafMobile.kpi.totalPasar }}</div>
                <div class="stat-lbl">Survei Hari Ini</div>
                <div class="stat-sub">{{ ringkasanBerandaStafMobile.kpi.persenProgresPasar }}% pasar selesai</div>
              </div>
              <div class="stat-box-card" @click="subTabPengajuanStafMobile = 'daftar'; menuPetugas = 'input-harga'" style="cursor: pointer;">
                <div class="stat-val" :style="{ color: ringkasanBerandaStafMobile.kpi.pengajuanDitolak > 0 ? '#dc2626' : '' }">
                  {{ ringkasanBerandaStafMobile.kpi.pengajuanMenunggu }}
                </div>
                <div class="stat-lbl">Menunggu Kabid</div>
                <div class="stat-sub">
                  {{ ringkasanBerandaStafMobile.kpi.pengajuanDitolak > 0 ? `⚠️ ${ringkasanBerandaStafMobile.kpi.pengajuanDitolak} ditolak` : '0 ditolak' }}
                  {{ ringkasanBerandaStafMobile.kpi.pengajuanDraft > 0 ? ` · 📝 ${ringkasanBerandaStafMobile.kpi.pengajuanDraft} draf` : '' }}
                </div>
              </div>
              <div class="stat-box-card">
                <div class="stat-val">{{ ringkasanBerandaStafMobile.kpi.totalTerbit }}</div>
                <div class="stat-lbl">Harga Terbit</div>
                <div class="stat-sub">dari {{ ringkasanBerandaStafMobile.kpi.totalMasterKom }} master</div>
              </div>
              <div class="stat-box-card" @click="bukaMenuKelolaGpmMobile('aktif')" style="cursor: pointer;">
                <div class="stat-val">{{ ringkasanBerandaStafMobile.kpi.jumlahGPMAktif }}</div>
                <div class="stat-lbl">GPM Aktif</div>
                <div class="stat-sub">{{ ringkasanBerandaStafMobile.kpi.totalMenungguScanGPM }} tiket menunggu</div>
              </div>
            </div>

            <!-- Ringkasan Status Survei Pasar + Tombol Buka Menu -->
            <div class="m-staf-ops-section">
              <div class="m-staf-sec-head">
                <div>
                  <h3>📋 Status Survei per Pasar Hari Ini</h3>
                  <small>{{ ringkasanBerandaStafMobile.kpi.pasarSelesaiHariIni }} dari {{ ringkasanBerandaStafMobile.kpi.totalPasar }} pasar sudah diperbarui</small>
                </div>
                <span class="m-staf-pct-pill">{{ ringkasanBerandaStafMobile.kpi.persenProgresPasar }}%</span>
              </div>

              <div class="m-staf-bar-track">
                <div class="m-staf-bar-fill" :style="{ width: ringkasanBerandaStafMobile.kpi.persenProgresPasar + '%' }"></div>
              </div>

              <div v-if="ringkasanBerandaStafMobile.statusPerPasar.length === 0" class="m-empty-box" style="margin-top: 10px;">
                Belum ada pasar di Master Pasar.
              </div>
              <template v-else>
                <div class="m-market-summary-grid">
                  <div class="m-ms-tile is-ok">
                    <span>✅ Sudah</span>
                    <strong>{{ ringkasanBerandaStafMobile.statusPerPasar.filter(p => p.kodeStatus === 'terbaru').length }}</strong>
                  </div>
                  <div class="m-ms-tile is-wait">
                    <span>⏳ Tunggu/Draf</span>
                    <strong>{{ ringkasanBerandaStafMobile.statusPerPasar.filter(p => p.kodeStatus === 'menunggu' || p.kodeStatus === 'draft').length }}</strong>
                  </div>
                  <div class="m-ms-tile is-pending">
                    <span>📌 Belum</span>
                    <strong>{{ ringkasanBerandaStafMobile.statusPerPasar.filter(p => p.kodeStatus === 'perlu_update' || p.kodeStatus === 'kosong').length }}</strong>
                  </div>
                  <div :class="['m-ms-tile', ringkasanBerandaStafMobile.statusPerPasar.some(p => p.kodeStatus === 'revisi') ? 'is-urgent' : '']">
                    <span>⚠️ Revisi</span>
                    <strong>{{ ringkasanBerandaStafMobile.statusPerPasar.filter(p => p.kodeStatus === 'revisi').length }}</strong>
                  </div>
                </div>

                <!-- Tampilkan cepat jika ada pasar yang ditolak Kabid -->
                <div
                  v-if="ringkasanBerandaStafMobile.statusPerPasar.some(p => p.kodeStatus === 'revisi')"
                  class="m-staf-market-list"
                  style="margin-bottom: 10px;"
                >
                  <div
                    v-for="pasar in ringkasanBerandaStafMobile.statusPerPasar.filter(p => p.kodeStatus === 'revisi')"
                    :key="pasar.nama_pasar"
                    class="m-staf-market-card st-revisi"
                  >
                    <div class="m-staf-mc-top">
                      <strong>📍 {{ pasar.nama_pasar }}</strong>
                      <span class="m-staf-status-tag st-revisi">{{ pasar.labelStatus }}</span>
                    </div>
                    <div v-if="pasar.catatanPenolakanTerbaru" class="m-staf-sub-note is-reject">
                      💬 Catatan Kabid: {{ pasar.catatanPenolakanTerbaru }}
                    </div>
                    <button
                      type="button"
                      class="m-staf-mc-btn is-urgent"
                      @click="bukaInputCepatPasarMobile(pasar.nama_pasar)"
                    >
                      🔄 Perbaiki Harga Pasar Ini →
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  class="m-btn-buka-menu-pasar"
                  @click="bukaModalStatusPasarMobile('staf')"
                >
                  📂 Buka Menu Status Pasar ({{ ringkasanBerandaStafMobile.statusPerPasar.length }} Pasar) →
                </button>
              </template>
            </div>

            <!-- Status Pengajuan Harga Terbaru -->
            <div class="m-staf-ops-section">
              <div class="m-staf-sec-head">
                <div>
                  <h3>📨 Status Pengajuan Harga Terbaru</h3>
                  <small>Hasil verifikasi Kepala Bidang atas pengajuan harga pangan Anda</small>
                </div>
              </div>

              <div v-if="ringkasanBerandaStafMobile.pengajuanTerbaru.length === 0" class="m-empty-box">
                Belum ada pengajuan harga pangan tercatat.
              </div>
              <div v-else class="m-staf-market-list">
                <div v-for="p in pagMobile('beranda-staf-sub', ringkasanBerandaStafMobile.pengajuanTerbaru, 3).items" :key="p.id" class="m-staf-sub-card">
                  <div class="m-staf-sub-top">
                    <strong>📍 {{ p.nama_pasar }}</strong>
                    <span :class="['m-staf-batch-pill', 'st-' + String(p.status || 'Diajukan').toLowerCase()]">
                      {{ pengajuanHargaMobileService.formatLabelStatus(p.status) }}
                    </span>
                  </div>
                  <div class="m-staf-sub-meta">📅 {{ p.tanggal_tampil }} · {{ p.items?.length || 0 }} komoditas</div>
                  <div v-if="p.catatan_verifikasi" :class="['m-staf-sub-note is-clamped', p.status === 'Ditolak' ? 'is-reject' : '']">
                    💬 {{ p.catatan_verifikasi }}
                  </div>
                  <div class="m-staf-sub-btns">
                    <button
                      v-if="p.status === 'Diverifikasi'"
                      type="button"
                      class="m-staf-mini-btn"
                      @click="detailPengajuanBatchMobile = p"
                    >
                      👁️ Lihat
                    </button>
                    <button
                      v-else
                      type="button"
                      :class="['m-staf-mini-btn', p.status === 'Ditolak' ? 'is-revisi' : '']"
                      @click="bukaDokumenUntukUbahMobile(p)"
                    >
                      {{ p.status === 'Ditolak' ? '🔄 Revisi' : '✏️ Lihat / Ubah' }}
                    </button>
                    <button
                      v-if="p.status === 'Diajukan' || p.status === 'Draft'"
                      type="button"
                      class="m-staf-mini-btn"
                      style="color: #b91c1c; border-color: #fca5a5;"
                      :disabled="sedangAjukanBatchMobile"
                      @click="batalkanPengajuanBatchMobile(p)"
                    >
                      {{ p.status === 'Draft' ? '🗑️ Hapus' : '🗑️ Batalkan' }}
                    </button>
                  </div>
                </div>
                <BarPaginasiMobile
                  :hasil-paginasi="pagMobile('beranda-staf-sub', ringkasanBerandaStafMobile.pengajuanTerbaru, 3)"
                  label-satuan="pengajuan"
                  @ganti-halaman="aturHalMobile('beranda-staf-sub', $event)"
                />
              </div>
            </div>

            <!-- Agenda GPM Terdekat -->
            <div class="m-staf-ops-section">
              <div class="m-staf-sec-head">
                <div>
                  <h3>🎟️ Agenda Tugas GPM Terdekat</h3>
                  <small>Lokasi aktif siap layanan pemindaian QR</small>
                </div>
              </div>
              <div v-if="ringkasanBerandaStafMobile.agendaGPMTerdekat.length === 0" class="m-empty-box">
                Tidak ada jadwal GPM aktif saat ini.
              </div>
              <div v-else class="m-staf-market-list">
                <div v-for="acara in pagMobile('beranda-staf-gpm', ringkasanBerandaStafMobile.agendaGPMTerdekat, 3).items" :key="acara.id" class="m-staf-sub-card">
                  <div class="m-staf-sub-top">
                    <strong>{{ acara.nama_acara }}</strong>
                    <span class="m-staf-batch-pill st-diverifikasi">{{ acara.statusOperasional.label }}</span>
                  </div>
                  <div class="m-staf-sub-meta">
                    📍 {{ acara.lokasi }} · 📅 {{ acara.tanggal }} ({{ acara.jam_mulai }}–{{ acara.jam_selesai }} WITA)
                  </div>
                  <div class="m-staf-sub-meta">
                    Terdaftar: <strong>{{ acara.statusOperasional.terisi }}/{{ acara.statusOperasional.kuotaMaks }}</strong> · Hadir: <strong>{{ acara.statusOperasional.totalHadir }}</strong>
                  </div>
                  <button
                    type="button"
                    class="m-staf-mc-btn"
                    style="background: #8b1e1e; margin-top: 8px;"
                    @click="menuPetugas = 'kelola-gpm'; bukaKelolaAcaraMobile(acara, 'scan')"
                  >
                    📂 Kelola Acara &amp; Pindai QR →
                  </button>
                </div>
                <BarPaginasiMobile
                  :hasil-paginasi="pagMobile('beranda-staf-gpm', ringkasanBerandaStafMobile.agendaGPMTerdekat, 3)"
                  label-satuan="agenda"
                  @ganti-halaman="aturHalMobile('beranda-staf-gpm', $event)"
                />
              </div>
            </div>
          </template>

          <!-- BERANDA OPERASIONAL KEPALA BIDANG (100% DATA RIIL + FILTER PERIODE) -->
          <template v-else-if="peranAktif === 'Kabid'">
            <div class="m-staf-hero-box">
              <span class="m-staf-date-chip">🏛️ {{ ringkasanBerandaKabidMobile.hariIniID }} · {{ ringkasanBerandaKabidMobile.labelPeriode }}</span>
              <h2 class="m-staf-hero-title">Beranda Kepala Bidang</h2>

              <div class="m-kabid-period-bar">
                <button
                  type="button"
                  :class="['m-kabid-period-btn', periodeBerandaKabidMobile === 'bulan_ini' ? 'active' : '']"
                  @click="periodeBerandaKabidMobile = 'bulan_ini'"
                >
                  Bulan Ini
                </button>
                <button
                  type="button"
                  :class="['m-kabid-period-btn', periodeBerandaKabidMobile === 'tahun_ini' ? 'active' : '']"
                  @click="periodeBerandaKabidMobile = 'tahun_ini'"
                >
                  Tahun {{ ringkasanBerandaKabidMobile.tahunBerjalan }}
                </button>
                <button
                  type="button"
                  :class="['m-kabid-period-btn', periodeBerandaKabidMobile === 'semua' ? 'active' : '']"
                  @click="periodeBerandaKabidMobile = 'semua'"
                >
                  Semua
                </button>
              </div>

              <div class="m-staf-hero-btns">
                <button type="button" class="m-staf-hero-btn primary" @click="bukaTabInputLangsungKabidMobile">
                  ⚡ Catat Harga Langsung
                </button>
              </div>
            </div>

            <div class="staff-stats-grid">
              <div class="stat-box-card" @click="subTabVerifKabidMobile = 'antrean'; menuPetugas = 'verif-harga'" style="cursor: pointer;">
                <div class="stat-val" style="color: #b45309;">{{ ringkasanBerandaKabidMobile.kpi.menungguVerifikasiPaket }}</div>
                <div class="stat-lbl">Menunggu Verif</div>
                <div class="stat-sub">pengajuan harga pangan</div>
              </div>
              <div class="stat-box-card" @click="bukaModalStatusPasarMobile('kabid')" style="cursor: pointer;">
                <div class="stat-val">{{ ringkasanBerandaKabidMobile.kpi.pasarSelesaiHariIni }}/{{ ringkasanBerandaKabidMobile.kpi.totalPasar }}</div>
                <div class="stat-lbl">Pembaruan Pasar</div>
                <div class="stat-sub">{{ ringkasanBerandaKabidMobile.kpi.persenKepatuhanPasar }}% · {{ ringkasanBerandaKabidMobile.kpi.totalHargaTerbit }} terbit</div>
              </div>
              <div class="stat-box-card" @click="bukaMenuKelolaGpmMobile('riwayat')" style="cursor: pointer;">
                <div class="stat-val" style="color: #166534;">{{ ringkasanBerandaKabidMobile.kpi.gpmTerlaksanaPeriode }}</div>
                <div class="stat-lbl">GPM Terlaksana</div>
                <div class="stat-sub">Total arsip: {{ ringkasanBerandaKabidMobile.kpi.gpmTerlaksanaTotalArsip }} kegiatan</div>
              </div>
              <!-- // Modul: Kartu KPI Agenda GPM Aktif Beranda Kabid Mobile -->
              <div class="stat-box-card" @click="bukaMenuKelolaGpmMobile('aktif')" style="cursor: pointer;">
                <div class="stat-val" style="color: #1d4ed8;">{{ ringkasanBerandaKabidMobile.kpi.gpmAktifSekarang }}</div>
                <div class="stat-lbl">Agenda GPM Aktif</div>
                <div class="stat-sub">
                  {{ ringkasanBerandaKabidMobile.kpi.agendaGpmAktifTerdekat
                    ? `${ringkasanBerandaKabidMobile.kpi.agendaGpmAktifTerdekat.nama_acara} · ${ringkasanBerandaKabidMobile.kpi.agendaGpmAktifTerdekat.tanggalID}`
                    : 'Belum ada jadwal aktif' }}
                </div>
              </div>
            </div>

            <!-- Antrean Pengajuan Harga Pangan -->
            <div class="m-staf-ops-section">
              <div class="m-staf-sec-head">
                <div>
                  <h3>📦 Antrean Pengajuan Harga Pangan</h3>
                  <small>Usulan resmi Staf siap disetujui atau ditolak</small>
                </div>
                <button type="button" class="m-btn-link-inline" @click="subTabVerifKabidMobile = 'antrean'; menuPetugas = 'verif-harga'">Buka →</button>
              </div>
              <div v-if="ringkasanBerandaKabidMobile.antreanPengajuanTerbaru.length === 0" class="m-empty-box">
                Tidak ada antrean pengajuan harga pangan yang tertunda saat ini.
              </div>
              <div v-else class="m-staf-market-list">
                <div v-for="p in pagMobile('beranda-kabid-antre', ringkasanBerandaKabidMobile.antreanPengajuanTerbaru, 3).items" :key="p.id" class="m-staf-sub-card">
                  <div class="m-staf-sub-top">
                    <strong>📍 {{ p.nama_pasar }}</strong>
                    <span class="m-staf-batch-pill st-diajukan">{{ p.items?.length || 0 }} komoditas</span>
                  </div>
                  <div class="m-staf-sub-meta">📅 {{ p.tanggal_tampil }} · 👤 {{ p.nama_petugas }}</div>
                  <div class="m-verif-actions" style="margin-top: 8px;">
                    <button type="button" class="btn-m-edit" @click="detailPengajuanBatchMobile = p">👁️ Tinjau</button>
                    <button type="button" class="btn-m-approve" :disabled="sedangAjukanBatchMobile" @click="setujuiPengajuanBatchMobile(p)">✓ Setujui</button>
                  </div>
                </div>
                <BarPaginasiMobile
                  :hasil-paginasi="pagMobile('beranda-kabid-antre', ringkasanBerandaKabidMobile.antreanPengajuanTerbaru, 3)"
                  label-satuan="antrean"
                  @ganti-halaman="aturHalMobile('beranda-kabid-antre', $event)"
                />
              </div>
            </div>

            <!-- Ringkasan Status Pembaruan Pasar Hari Ini + Tombol Buka Menu -->
            <div class="m-staf-ops-section">
              <div class="m-staf-sec-head">
                <div>
                  <h3>🏪 Status Pembaruan Pasar Hari Ini</h3>
                  <small>{{ ringkasanBerandaKabidMobile.kpi.pasarSelesaiHariIni }} dari {{ ringkasanBerandaKabidMobile.kpi.totalPasar }} pasar sudah melapor</small>
                </div>
                <span class="m-staf-batch-pill st-diverifikasi">{{ ringkasanBerandaKabidMobile.kpi.persenKepatuhanPasar }}%</span>
              </div>
              <div class="m-staf-bar-track" style="margin-bottom: 10px;">
                <div class="m-staf-bar-fill" :style="{ width: ringkasanBerandaKabidMobile.kpi.persenKepatuhanPasar + '%' }"></div>
              </div>
              <div v-if="ringkasanBerandaKabidMobile.kepatuhanPerPasar.length === 0" class="m-empty-box">
                Belum ada data master pasar.
              </div>
              <template v-else>
                <div class="m-market-summary-grid m-ms-3col">
                  <div class="m-ms-tile is-ok">
                    <span>✅ Sudah</span>
                    <strong>{{ ringkasanBerandaKabidMobile.kepatuhanPerPasar.filter(m => m.kodeStatus === 'terbaru').length }}</strong>
                  </div>
                  <div class="m-ms-tile is-wait">
                    <span>⏳ Menunggu</span>
                    <strong>{{ ringkasanBerandaKabidMobile.kepatuhanPerPasar.filter(m => m.kodeStatus === 'menunggu').length }}</strong>
                  </div>
                  <div class="m-ms-tile is-pending">
                    <span>📌 Belum</span>
                    <strong>{{ ringkasanBerandaKabidMobile.kepatuhanPerPasar.filter(m => m.kodeStatus !== 'terbaru' && m.kodeStatus !== 'menunggu').length }}</strong>
                  </div>
                </div>
                <button
                  type="button"
                  class="m-btn-buka-menu-pasar"
                  @click="bukaModalStatusPasarMobile('kabid')"
                >
                  📂 Buka Menu Status Pasar ({{ ringkasanBerandaKabidMobile.kepatuhanPerPasar.length }} Pasar) →
                </button>
              </template>
            </div>

            <!-- Pelaksanaan GPM Periode Aktif -->
            <div class="m-staf-ops-section">
              <div class="m-staf-sec-head">
                <div>
                  <h3>🎟️ Pelaksanaan GPM ({{ ringkasanBerandaKabidMobile.labelPeriode }})</h3>
                  <small>Realisasi kuota &amp; kehadiran warga</small>
                </div>
                <button
                  type="button"
                  class="m-btn-link-inline"
                  @click="filterLaporanGPMKabidMobile.periode = periodeBerandaKabidMobile; subTabLaporanKabidMobile = 'gpm'; menuPetugas = 'laporan'"
                >
                  Laporan →
                </button>
              </div>
              <div v-if="ringkasanBerandaKabidMobile.gpmPeriodeList.length === 0" class="m-empty-box">
                Belum ada kegiatan GPM pada periode {{ ringkasanBerandaKabidMobile.labelPeriode }}.
              </div>
              <div v-else class="m-staf-market-list">
                <div v-for="a in pagMobile('beranda-kabid-gpm', ringkasanBerandaKabidMobile.gpmPeriodeList, 4).items" :key="a.id" class="m-staf-sub-card">
                  <div class="m-staf-sub-top">
                    <strong>{{ a.nama_acara }}</strong>
                    <span :class="['m-staf-batch-pill', a.statusOperasional.sudahBerakhir ? 'st-diverifikasi' : 'st-diajukan']">
                      {{ a.statusOperasional.sudahBerakhir ? 'Selesai' : 'Aktif' }}
                    </span>
                  </div>
                  <div class="m-staf-sub-meta">📍 {{ a.lokasi }} ({{ a.kecamatan || '-' }}) · 📅 {{ a.tanggal }}</div>
                  <div class="m-staf-sub-meta">
                    Hadir <strong>{{ a.hadirRiil }}</strong> / {{ a.kuotaRiil }} kuota ({{ paginasiAdminMobileService.formatPersenRealisasi(a.hadirRiil, a.kuotaRiil) }}) · Daftar: {{ a.terdaftarRiil }}
                  </div>
                  <div class="m-kabid-serapan-bar">
                    <div class="m-kabid-serapan-fill" :style="{ width: (a.hadirRiil > 0 ? Math.max(4, a.persenSerapan) : 0) + '%' }"></div>
                  </div>
                </div>
                <BarPaginasiMobile
                  :hasil-paginasi="pagMobile('beranda-kabid-gpm', ringkasanBerandaKabidMobile.gpmPeriodeList, 4)"
                  label-satuan="kegiatan"
                  @ganti-halaman="aturHalMobile('beranda-kabid-gpm', $event)"
                />
              </div>
            </div>
          </template>

          <!-- BERANDA EKSEKUTIF KEPALA DINAS (100% DATA RIIL + FILTER PERIODE) -->
          <template v-else-if="peranAktif === 'Kadis'">
            <div class="m-staf-hero-box">
              <span class="m-staf-date-chip">🏛️ {{ ringkasanBerandaKadisMobile.hariIniID }} · {{ ringkasanBerandaKadisMobile.labelPeriode }}</span>
              <h2 class="m-staf-hero-title">Beranda Kepala Dinas</h2>

              <div class="m-kabid-period-bar">
                <button
                  type="button"
                  :class="['m-kabid-period-btn', periodeBerandaKadisMobile === 'bulan_ini' ? 'active' : '']"
                  @click="periodeBerandaKadisMobile = 'bulan_ini'"
                >
                  Bulan Ini
                </button>
                <button
                  type="button"
                  :class="['m-kabid-period-btn', periodeBerandaKadisMobile === 'tahun_ini' ? 'active' : '']"
                  @click="periodeBerandaKadisMobile = 'tahun_ini'"
                >
                  Tahun {{ ringkasanBerandaKadisMobile.tahunBerjalan }}
                </button>
                <button
                  type="button"
                  :class="['m-kabid-period-btn', periodeBerandaKadisMobile === 'semua' ? 'active' : '']"
                  @click="periodeBerandaKadisMobile = 'semua'"
                >
                  Semua
                </button>
              </div>
            </div>

            <div class="staff-stats-grid">
              <div
                class="stat-box-card"
                style="cursor: pointer;"
                @click="subTabLaporanKadisMobile = 'harga'; menuPetugas = 'laporan-gpm'"
              >
                <div class="stat-val" style="color: #8b1e1e;">{{ ringkasanBerandaKadisMobile.kpi.jumlahKomoditasUnik }}</div>
                <div class="stat-lbl">Komoditas Terpantau ({{ ringkasanBerandaKadisMobile.labelPeriode }})</div>
                <div class="stat-sub">{{ ringkasanBerandaKadisMobile.kpi.totalHargaTerbit }} harga terbit · {{ ringkasanBerandaKadisMobile.kpi.pasarTerpantau }}/{{ ringkasanBerandaKadisMobile.kpi.totalPasarMaster }} pasar</div>
              </div>
              <div
                class="stat-box-card"
                style="cursor: pointer;"
                @click="filterLaporanGPMKadisMobile.periode = periodeBerandaKadisMobile; subTabLaporanKadisMobile = 'gpm'; menuPetugas = 'laporan-gpm'"
              >
                <div class="stat-val" style="color: #166534;">{{ ringkasanBerandaKadisMobile.kpi.gpmSelesaiPeriode }}</div>
                <div class="stat-lbl">GPM Terlaksana</div>
                <div class="stat-sub">Aktif: {{ ringkasanBerandaKadisMobile.kpi.gpmAktifPeriode }} · Arsip: {{ ringkasanBerandaKadisMobile.kpi.gpmSelesaiArsip }}</div>
              </div>
              <div
                class="stat-box-card"
                style="cursor: pointer;"
                @click="filterLaporanGPMKadisMobile.periode = periodeBerandaKadisMobile; subTabLaporanKadisMobile = 'gpm'; menuPetugas = 'laporan-gpm'"
              >
                <div class="stat-val" style="color: #1d4ed8;">{{ ringkasanBerandaKadisMobile.kpi.persenSerapanPeriode }}%</div>
                <div class="stat-lbl">Serapan Kuota GPM</div>
                <div class="stat-sub">{{ ringkasanBerandaKadisMobile.kpi.totalHadirPeriode }}/{{ ringkasanBerandaKadisMobile.kpi.totalKuotaPeriode }} hadir</div>
              </div>
              <div
                class="stat-box-card"
                style="cursor: pointer;"
                @click="filterLaporanGPMKadisMobile.periode = periodeBerandaKadisMobile; subTabLaporanKadisMobile = 'gpm'; menuPetugas = 'laporan-gpm'"
              >
                <div class="stat-val" style="color: #b45309;">{{ ringkasanBerandaKadisMobile.kpi.kecamatanTerjangkau }}/{{ ringkasanBerandaKadisMobile.kpi.totalKecamatan }}</div>
                <div class="stat-lbl">Cakupan Kecamatan</div>
                <div class="stat-sub">{{ ringkasanBerandaKadisMobile.kpi.persenCakupanWilayah }}% wilayah terjangkau</div>
              </div>
            </div>

            <!-- Pemerataan Pelaksanaan GPM per Kecamatan -->
            <div class="m-staf-ops-section">
              <div class="m-staf-sec-head">
                <div>
                  <h3>🗺️ Pemerataan GPM per Kecamatan</h3>
                  <small>Sebaran &amp; serapan wilayah ({{ ringkasanBerandaKadisMobile.labelPeriode }})</small>
                </div>
                <button
                  type="button"
                  class="m-btn-link-inline"
                  @click="filterLaporanGPMKadisMobile.periode = periodeBerandaKadisMobile; subTabLaporanKadisMobile = 'gpm'; menuPetugas = 'laporan-gpm'"
                >
                  Laporan →
                </button>
              </div>
              <div v-if="ringkasanBerandaKadisMobile.pemerataanKecamatan.length === 0" class="m-empty-box">
                Belum ada data wilayah kecamatan.
              </div>
              <div v-else class="m-staf-market-list">
                <div v-for="wil in ringkasanBerandaKadisMobile.pemerataanKecamatan" :key="wil.kecamatan" class="m-staf-sub-card">
                  <div class="m-staf-sub-top">
                    <strong>📍 {{ wil.kecamatan }}</strong>
                    <span :class="['m-staf-batch-pill', wil.totalKegiatan > 0 ? 'st-diverifikasi' : 'st-draft']">
                      {{ wil.totalKegiatan > 0 ? `${wil.totalKegiatan} kegiatan` : 'Belum ada' }}
                    </span>
                  </div>
                  <div class="m-staf-sub-meta">
                    Selesai: <strong>{{ wil.selesai }}</strong> · Aktif: <strong>{{ wil.aktif }}</strong> · Hadir: <strong>{{ wil.hadir }}</strong>/{{ wil.kuota }} ({{ wil.persenSerapan }}%)
                  </div>
                  <div class="m-kabid-serapan-bar">
                    <div class="m-kabid-serapan-fill" :style="{ width: wil.persenSerapan + '%' }"></div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Sorotan Disparitas Harga Antar Pasar -->
            <div class="m-staf-ops-section">
              <div class="m-staf-sec-head">
                <div>
                  <h3>⚖️ Sorotan Disparitas Harga Pasar</h3>
                  <small>Rata-rata &amp; selisih harga antar pasar ({{ ringkasanBerandaKadisMobile.labelPeriode }})</small>
                </div>
                <button
                  type="button"
                  class="m-btn-link-inline"
                  @click="subTabLaporanKadisMobile = 'harga'; menuPetugas = 'laporan-gpm'"
                >
                  Semua →
                </button>
              </div>
              <div v-if="ringkasanBerandaKadisMobile.sorotanDisparitasHarga.length === 0" class="m-empty-box">
                Belum ada data harga pangan terbit pada periode {{ ringkasanBerandaKadisMobile.labelPeriode }}.
              </div>
              <div v-else class="m-staf-market-list">
                <div v-for="item in ringkasanBerandaKadisMobile.sorotanDisparitasHarga" :key="item.nama_komoditas" class="m-staf-sub-card">
                  <div class="m-staf-sub-top">
                    <strong>{{ item.nama_komoditas }} <small style="font-weight: 500; color: #64748b;">({{ formatSatuanTampil(item.satuan) }})</small></strong>
                    <span :class="['m-staf-batch-pill', item.persenDisparitas >= 15 ? 'st-ditolak' : item.disparitas > 0 ? 'st-diajukan' : 'st-diverifikasi']">
                      {{ item.disparitas > 0 ? `Selisih ${item.persenDisparitas}%` : 'Seragam' }}
                    </span>
                  </div>
                  <div class="m-staf-sub-meta">
                    Rata-rata: <strong style="color: #8b1e1e;">{{ formatRupiah(item.rataRata) }}</strong> · Rentang: {{ formatRupiah(item.terendah) }} – {{ formatRupiah(item.tertinggi) }} ({{ item.jumlahPasar }} pasar)
                  </div>
                  <div style="margin-top: 6px;">
                    <button
                      type="button"
                      class="btn-m-edit"
                      style="width: 100%;"
                      @click="bukaGrafikKomoditasKadisMobile(item.nama_komoditas)"
                    >
                      📈 Lihat Grafik Tren Komoditas
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </template>

          <!-- BERANDA ADMINISTRATOR SISTEM (100% DATA RIIL) -->
          <template v-else-if="peranAktif === 'Admin'">
            <div class="m-staf-hero-box">
              <span class="m-staf-date-chip">🛡️ {{ ringkasanBerandaAdminMobile.hariIniID }}</span>
              <h2 class="m-staf-hero-title">Beranda Administrator</h2>
            </div>

            <div class="staff-stats-grid">
              <div class="stat-box-card" style="cursor: pointer;" @click="menuPetugas = 'kelola-user'">
                <div class="stat-val" style="color: #8b1e1e;">{{ ringkasanBerandaAdminMobile.kpi.totalPengguna }}</div>
                <div class="stat-lbl">Akun Pengguna</div>
                <div class="stat-sub">Staf {{ ringkasanBerandaAdminMobile.kpi.rincianPeran.Staf }} · Kabid {{ ringkasanBerandaAdminMobile.kpi.rincianPeran.Kabid }} · Kadis {{ ringkasanBerandaAdminMobile.kpi.rincianPeran.Kadis }}</div>
              </div>
              <div class="stat-box-card" style="cursor: pointer;" @click="menuPetugas = 'master-komoditas'">
                <div class="stat-val" style="color: #b45309;">{{ ringkasanBerandaAdminMobile.kpi.totalMasterKomoditas }}</div>
                <div class="stat-lbl">Master Komoditas</div>
                <div class="stat-sub">{{ ringkasanBerandaAdminMobile.kpi.totalKelompokKomoditas }} induk · {{ ringkasanBerandaAdminMobile.kpi.totalSatuan }} satuan</div>
              </div>
              <div class="stat-box-card" style="cursor: pointer;" @click="menuPetugas = 'master-wilayah'">
                <div class="stat-val" style="color: #166534;">{{ ringkasanBerandaAdminMobile.kpi.pasarDenganPeta }}/{{ ringkasanBerandaAdminMobile.kpi.totalPasar }}</div>
                <div class="stat-lbl">Pasar Berpeta</div>
                <div class="stat-sub">{{ ringkasanBerandaAdminMobile.kpi.persenPasarBerpeta }}% · {{ ringkasanBerandaAdminMobile.kpi.totalKecamatan }} kec.</div>
              </div>
              <div class="stat-box-card" style="cursor: pointer;" @click="menuPetugas = 'cek-gpm'">
                <div class="stat-val" style="color: #1d4ed8;">{{ ringkasanBerandaAdminMobile.kpi.gpmAktif }}</div>
                <div class="stat-lbl">GPM Aktif</div>
                <div class="stat-sub">{{ ringkasanBerandaAdminMobile.kpi.gpmSelesai }} selesai · {{ ringkasanBerandaAdminMobile.kpi.totalTerdaftarGPM }} daftar</div>
              </div>
            </div>

            <!-- Distribusi Akun per Peran -->
            <div class="m-staf-ops-section">
              <div class="m-staf-sec-head">
                <div>
                  <h3>👥 Distribusi Akun per Peran</h3>
                  <small>Komposisi hak akses aktif di basis data</small>
                </div>
                <button type="button" class="m-btn-link-inline" @click="menuPetugas = 'kelola-user'">Kelola →</button>
              </div>
              <div class="m-admin-role-grid">
                <div class="m-admin-role-tile"><span>Staf</span><strong>{{ ringkasanBerandaAdminMobile.kpi.rincianPeran.Staf }}</strong></div>
                <div class="m-admin-role-tile"><span>Kabid</span><strong>{{ ringkasanBerandaAdminMobile.kpi.rincianPeran.Kabid }}</strong></div>
                <div class="m-admin-role-tile"><span>Kadis</span><strong>{{ ringkasanBerandaAdminMobile.kpi.rincianPeran.Kadis }}</strong></div>
                <div class="m-admin-role-tile"><span>Admin</span><strong>{{ ringkasanBerandaAdminMobile.kpi.rincianPeran.Admin }}</strong></div>
                <div class="m-admin-role-tile is-protected"><span>Superadmin 🔒</span><strong>{{ ringkasanBerandaAdminMobile.kpi.rincianPeran.Superadmin }}</strong></div>
              </div>
            </div>

            <!-- Kelengkapan Peta Master Pasar -->
            <div class="m-staf-ops-section">
              <div class="m-staf-sec-head">
                <div>
                  <h3>🗺️ Kelengkapan Titik Peta Pasar</h3>
                  <small>Status koordinat pasar untuk peta publik</small>
                </div>
                <button type="button" class="m-btn-link-inline" @click="menuPetugas = 'master-wilayah'">Atur →</button>
              </div>
              <div v-if="ringkasanBerandaAdminMobile.daftarPasarTanpaPeta.length === 0" class="m-empty-box" style="background: #f0fdf4; color: #166534; border-color: #bbf7d0;">
                ✅ Seluruh {{ ringkasanBerandaAdminMobile.kpi.totalPasar }} pasar sudah memiliki titik koordinat peta.
              </div>
              <div v-else class="m-staf-market-list">
                <div v-for="p in ringkasanBerandaAdminMobile.daftarPasarTanpaPeta" :key="p.id || p.nama_pasar" class="m-staf-sub-card">
                  <div class="m-staf-sub-top">
                    <strong>⚠️ {{ p.nama_pasar }}</strong>
                    <span class="m-staf-batch-pill st-diajukan">Belum berpeta</span>
                  </div>
                  <div class="m-staf-sub-meta">Lengkapi koordinat Garis Lintang &amp; Garis Bujur di menu Master Pasar &amp; Wilayah.</div>
                </div>
              </div>
            </div>
          </template>

          <!-- BERANDA PUSAT KENDALI SUPERADMIN (FULL FEATURE LINTAS PERAN) -->
          <template v-else>
            <div class="m-staf-hero-box">
              <span class="m-staf-date-chip">👑 {{ ringkasanBerandaAdminMobile.hariIniID }}</span>
              <h2 class="m-staf-hero-title">Beranda Superadmin</h2>
              <div class="m-staf-hero-btns">
                <button type="button" class="m-staf-hero-btn primary" @click="bukaTabInputLangsungKabidMobile">
                  ⚡ Catat Harga Langsung
                </button>
                <button type="button" class="m-staf-hero-btn secondary" @click="menuPetugas = 'kelola-gpm'; modeKelolaGpmMobile = 'buat'">
                  ➕ Jadwalkan GPM
                </button>
              </div>
            </div>

            <div class="staff-stats-grid">
              <div class="stat-box-card" style="cursor: pointer;" @click="menuPetugas = 'verif-harga'">
                <div class="stat-val" style="color: #8b1e1e;">{{ ringkasanBerandaAdminMobile.kpi.totalHargaTerbit }}</div>
                <div class="stat-lbl">Harga Terbit</div>
                <div class="stat-sub">{{ ringkasanBerandaAdminMobile.kpi.pengajuanMenunggu }} paket menunggu verif</div>
              </div>
              <div class="stat-box-card" style="cursor: pointer;" @click="menuPetugas = 'kelola-gpm'">
                <div class="stat-val" style="color: #166534;">{{ ringkasanBerandaAdminMobile.kpi.gpmAktif }}</div>
                <div class="stat-lbl">GPM Aktif</div>
                <div class="stat-sub">{{ ringkasanBerandaAdminMobile.kpi.gpmSelesai }} selesai · {{ ringkasanBerandaAdminMobile.kpi.totalHadirGPM }} hadir</div>
              </div>
              <div class="stat-box-card" style="cursor: pointer;" @click="menuPetugas = 'kelola-user'">
                <div class="stat-val" style="color: #b45309;">{{ ringkasanBerandaAdminMobile.kpi.totalPengguna }}</div>
                <div class="stat-lbl">Total Akun</div>
                <div class="stat-sub">SA {{ ringkasanBerandaAdminMobile.kpi.rincianPeran.Superadmin }} · Adm {{ ringkasanBerandaAdminMobile.kpi.rincianPeran.Admin }} · Lainnya {{ ringkasanBerandaAdminMobile.kpi.totalPengguna - ringkasanBerandaAdminMobile.kpi.rincianPeran.Superadmin - ringkasanBerandaAdminMobile.kpi.rincianPeran.Admin }}</div>
              </div>
              <div class="stat-box-card" style="cursor: pointer;" @click="menuPetugas = 'master-komoditas'">
                <div class="stat-val" style="color: #1d4ed8;">{{ ringkasanBerandaAdminMobile.kpi.totalMasterKomoditas }}</div>
                <div class="stat-lbl">Master Komoditas</div>
                <div class="stat-sub">{{ ringkasanBerandaAdminMobile.kpi.totalPasar }} pasar · {{ ringkasanBerandaAdminMobile.kpi.totalKecamatan }} kec.</div>
              </div>
            </div>

            <!-- Akses Cepat Modul Terpadu Superadmin (Tanpa Menu Duplikat) -->
            <div class="m-qa-panel">
              <h3 class="m-qa-title">🧭 Akses Cepat Modul Terpadu Superadmin:</h3>
              <div class="m-qa-grid">
                <button type="button" class="m-qa-card m-qa-primary" @click="menuPetugas = 'verif-harga'">
                  <span class="m-qa-icon">✅</span>
                  <div class="m-qa-detail">
                    <strong>Kelola &amp; Verifikasi Harga</strong>
                    <small>{{ ringkasanBerandaAdminMobile.kpi.pengajuanMenunggu }} paket menunggu + catat &amp; terbit langsung</small>
                  </div>
                </button>
                <button type="button" class="m-qa-card" @click="menuPetugas = 'kelola-gpm'">
                  <span class="m-qa-icon">🎟️</span>
                  <div class="m-qa-detail">
                    <strong>Kelola &amp; Arsip GPM</strong>
                    <small>Jadwal GPM, pindai QR, kuota, arsip selesai &amp; Excel</small>
                  </div>
                </button>
                <button type="button" class="m-qa-card" @click="menuPetugas = 'laporan'">
                  <span class="m-qa-icon">📑</span>
                  <div class="m-qa-detail">
                    <strong>Laporan Bidang Pangan</strong>
                    <small>Rekap harga &amp; GPM, unduh Excel (.xlsx) &amp; PDF A4</small>
                  </div>
                </button>
                <button type="button" class="m-qa-card" @click="menuPetugas = 'grafik-pangan'; muatTrenKadis()">
                  <span class="m-qa-icon">📈</span>
                  <div class="m-qa-detail">
                    <strong>Grafik Tren Pangan</strong>
                    <small>Analisis fluktuasi harga &amp; ekspor Excel/PDF tren</small>
                  </div>
                </button>
                <button type="button" class="m-qa-card" @click="menuPetugas = 'laporan-gpm'">
                  <span class="m-qa-icon">📋</span>
                  <div class="m-qa-detail">
                    <strong>Laporan Eksekutif Kadis</strong>
                    <small>Rekap GPM &amp; harga terbit bertanda tangan Kadis</small>
                  </div>
                </button>
                <button type="button" class="m-qa-card m-qa-primary" @click="menuPetugas = 'kelola-user'">
                  <span class="m-qa-icon">👥</span>
                  <div class="m-qa-detail">
                    <strong>Kelola Pengguna &amp; Hak Akses</strong>
                    <small>Atur semua peran (termasuk Superadmin) &amp; atur ulang sandi</small>
                  </div>
                </button>
                <button type="button" class="m-qa-card" @click="menuPetugas = 'penandatangan'">
                  <span class="m-qa-icon">🖋️</span>
                  <div class="m-qa-detail">
                    <strong>Pejabat Penandatangan</strong>
                    <small>Atur nama, gelar &amp; NIP Kadis/Kabid untuk dokumen resmi</small>
                  </div>
                </button>
                <button type="button" class="m-qa-card" @click="menuPetugas = 'master-komoditas'">
                  <span class="m-qa-icon">🌾</span>
                  <div class="m-qa-detail">
                    <strong>Master Komoditas &amp; Satuan</strong>
                    <small>Komoditas induk/varian, ubah, urutan tampil &amp; satuan</small>
                  </div>
                </button>
                <button type="button" class="m-qa-card" @click="menuPetugas = 'master-wilayah'">
                  <span class="m-qa-icon">🗺️</span>
                  <div class="m-qa-detail">
                    <strong>Master Pasar &amp; Wilayah</strong>
                    <small>Titik peta pasar tradisional &amp; kecamatan Kota Manado</small>
                  </div>
                </button>
              </div>
            </div>
          </template>
        </div>

        <!-- SUB-VIEW C: PENGELOLAAN GPM — MASTER-DETAIL EVENT WORKSPACE (MOBILE RESPONSIF) -->
        <div v-if="menuPetugas === 'gpm' || menuPetugas === 'kelola-gpm'" class="staff-view-container">
          <div class="staff-heading-area">
            <h1 class="staff-view-title">Menu Kelola GPM</h1>
            <p class="staff-view-desc">
              Pilih acara GPM yang dijadwalkan untuk memindai QR, memantau antrean, dan mendaftarkan warga manual
            </p>
          </div>

          <!-- ═══════════════════════════════════════════════════════════════════
               MODE 1: DAFTAR GPM (AKTIF / DIJADWALKAN & RIWAYAT SELESAI)
               ═══════════════════════════════════════════════════════════════════ -->
          <template v-if="modeKelolaGpmMobile === 'daftar'">
            <div class="m-gpm-ws-topbar">
              <div class="m-gpm-ws-tabs">
                <button
                  type="button"
                  :class="['m-gpm-ws-tab-btn', tabDaftarGpmMobile === 'aktif' ? 'active' : '']"
                  @click="tabDaftarGpmMobile = 'aktif'"
                >
                  🎟️ Aktif ({{ daftarAcaraGPM.length }})
                </button>
                <button
                  type="button"
                  :class="['m-gpm-ws-tab-btn', tabDaftarGpmMobile === 'riwayat' ? 'active' : '']"
                  @click="tabDaftarGpmMobile = 'riwayat'"
                >
                  📜 Riwayat ({{ daftarRiwayatGPM.length }})
                </button>
              </div>
              <button
                type="button"
                class="m-gpm-btn-schedule"
                @click="modeKelolaGpmMobile = 'buat'"
              >
                ➕ Jadwalkan GPM Baru
              </button>
            </div>

            <!-- TAB 1A: DAFTAR GPM AKTIF / DIJADWALKAN -->
            <div v-if="tabDaftarGpmMobile === 'aktif'" class="staff-form-panel">
              <div class="m-gpm-sec-head-row">
                <div>
                  <h3 style="margin: 0; font-size: 0.98rem; font-weight: 800; color: #0f172a;">
                    🎟️ GPM Aktif &amp; Dijadwalkan
                  </h3>
                  <p style="margin: 2px 0 0 0; font-size: 0.76rem; color: #64748b;">
                    Ketuk acara untuk membuka Pindai QR &amp; Rekap Antrean khusus acara tersebut.
                  </p>
                </div>
                <button
                  type="button"
                  class="m-gpm-refresh-chip"
                  @click="muatDataGPM()"
                >
                  🔄 Segarkan
                </button>
              </div>

              <div v-if="daftarAcaraGPM.length === 0" class="m-gpm-empty-card">
                <span class="m-gpm-empty-ico">📭</span>
                <h4>Belum Ada GPM yang Dijadwalkan</h4>
                <p>
                  Jadwalkan acara GPM terlebih dahulu agar muncul di sini dan siap untuk pendaftaran warga, pemindaian QR, maupun pendaftaran manual.
                </p>
                <div class="m-gpm-empty-actions">
                  <button
                    type="button"
                    class="m-gpm-btn-schedule"
                    @click="modeKelolaGpmMobile = 'buat'"
                  >
                    ➕ Jadwalkan GPM Pertama
                  </button>
                  <button
                    v-if="daftarRiwayatGPM.length > 0"
                    type="button"
                    class="m-gpm-btn-outline-slate"
                    @click="tabDaftarGpmMobile = 'riwayat'"
                  >
                    📜 Lihat {{ daftarRiwayatGPM.length }} Riwayat Selesai
                  </button>
                </div>
              </div>

              <div v-else class="m-gpm-active-list">
                <div
                  v-for="acara in pagMobile('kelola-gpm-aktif', daftarAcaraGPM, 4).items"
                  :key="acara.id"
                  class="m-gpm-active-card"
                >
                  <div class="m-gpm-ac-top">
                    <span
                      :class="[
                        'm-gpm-status-pill',
                        'st-' + jadwalGPMMobileService.hitungStatusOperasional(acara, waktuSekarangGPMMs).kode.toLowerCase().replace(/\s+/g, '-')
                      ]"
                    >
                      {{ jadwalGPMMobileService.hitungStatusOperasional(acara, waktuSekarangGPMMs).label }}
                    </span>
                    <span class="m-gpm-mode-pill">
                      {{ jadwalGPMMobileService.ambilInfoModePendaftaran(acara.mode_pendaftaran).labelRingkas }} · {{ String(acara.mode_penerima || 'individu').toLowerCase() === 'keluarga' ? '1 KK' : '1 NIK' }}
                    </span>
                  </div>

                  <h4 class="m-gpm-ac-title">{{ acara.nama_acara }}</h4>
                  <p class="m-gpm-ac-meta">📍 {{ acara.lokasi }} (Kec. {{ acara.kecamatan }})</p>
                  <p class="m-gpm-ac-meta">
                    📅 {{ jadwalGPMMobileService.formatTanggalID(acara.tanggal) }} · ⏰ {{ acara.jam_mulai }}–{{ acara.jam_selesai }} WITA
                    <template v-if="acara.mode_pendaftaran !== 'langsung'">
                      · <strong :style="{ color: jadwalGPMMobileService.hitungStatusOperasional(acara, waktuSekarangGPMMs).lewatBatasHadir ? '#b45309' : '#991b1b' }">
                        ⏱️ Batas Daring {{ jadwalGPMMobileService.hitungStatusOperasional(acara, waktuSekarangGPMMs).batasHadir }} WITA
                      </strong>
                    </template>
                  </p>

                  <div class="m-gpm-ac-metrics">
                    <div class="m-gpm-ac-m">
                      <span>Kuota</span>
                      <strong>{{ jadwalGPMMobileService.hitungStatusOperasional(acara, waktuSekarangGPMMs).kuotaMaks }}</strong>
                    </div>
                    <div class="m-gpm-ac-m">
                      <span>Aktif</span>
                      <strong style="color: #1d4ed8;">{{ jadwalGPMMobileService.hitungStatusOperasional(acara, waktuSekarangGPMMs).terisi }}</strong>
                    </div>
                    <div class="m-gpm-ac-m">
                      <span>Hadir</span>
                      <strong style="color: #15803d;">{{ jadwalGPMMobileService.hitungStatusOperasional(acara, waktuSekarangGPMMs).totalHadir }}</strong>
                    </div>
                    <div class="m-gpm-ac-m">
                      <span>Menunggu</span>
                      <strong style="color: #b45309;">{{ Math.max(0, (jadwalGPMMobileService.hitungStatusOperasional(acara, waktuSekarangGPMMs).terisi || 0) - (jadwalGPMMobileService.hitungStatusOperasional(acara, waktuSekarangGPMMs).totalHadir || 0)) }}</strong>
                    </div>
                  </div>

                  <div
                    v-if="jadwalGPMMobileService.hitungStatusOperasional(acara, waktuSekarangGPMMs).totalHangus > 0"
                    style="font-size: 0.72rem; font-weight: 700; color: #991b1b; background: #fef2f2; border: 1px solid #fecaca; border-radius: 7px; padding: 5px 8px;"
                  >
                    🔄 {{ jadwalGPMMobileService.hitungStatusOperasional(acara, waktuSekarangGPMMs).totalHangus }} tiket daring Hangus — kuota dialihkan ke jalur Langsung
                  </div>

                  <div class="m-gpm-progress-track">
                    <div
                      class="m-gpm-progress-fill"
                      :class="{ full: jadwalGPMMobileService.hitungStatusOperasional(acara, waktuSekarangGPMMs).kuotaPenuh }"
                      :style="{ width: jadwalGPMMobileService.hitungStatusOperasional(acara, waktuSekarangGPMMs).persenTerisi + '%' }"
                    ></div>
                  </div>

                  <!-- // Modul: Kartu Chip Komoditas Rapi & Expandable pada Kelola GPM Mobile (OOP) -->
                  <div
                    v-if="formatTampilanMobileService.ringkasKomoditasGPM(acara.komoditas_tersedia, Boolean(komoditasAcaraTerbukaMobile[acara.id]), 4).total > 0"
                    class="m-gpm-ac-kom-box"
                  >
                    <div class="m-gpm-ac-kom-head">
                      <span class="m-gpm-ac-kom-title">
                        🌾 Komoditas Tersedia
                        <span class="m-gpm-ac-kom-count">
                          {{ formatTampilanMobileService.ringkasKomoditasGPM(acara.komoditas_tersedia, Boolean(komoditasAcaraTerbukaMobile[acara.id]), 4).total }}
                        </span>
                      </span>
                      <button
                        v-if="formatTampilanMobileService.ringkasKomoditasGPM(acara.komoditas_tersedia, Boolean(komoditasAcaraTerbukaMobile[acara.id]), 4).perluToggle"
                        type="button"
                        class="m-gpm-ac-kom-more"
                        @click="toggleKomoditasAcaraMobile(acara.id)"
                      >
                        {{ formatTampilanMobileService.ringkasKomoditasGPM(acara.komoditas_tersedia, Boolean(komoditasAcaraTerbukaMobile[acara.id]), 4).labelToggle }}
                      </button>
                    </div>
                    <div :class="['m-gpm-ac-kom-chips', komoditasAcaraTerbukaMobile[acara.id] ? 'is-expanded' : '']">
                      <span
                        v-for="(km, idxKm) in formatTampilanMobileService.ringkasKomoditasGPM(acara.komoditas_tersedia, Boolean(komoditasAcaraTerbukaMobile[acara.id]), 4).daftarTampil"
                        :key="idxKm"
                        class="m-gpm-ac-kom-tag"
                      >
                        {{ km.nama }}<small v-if="km.satuan" class="m-gpm-ac-kom-unit"> ({{ km.satuan }})</small>
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    class="m-gpm-ac-open-btn"
                    @click="bukaKelolaAcaraMobile(acara, 'scan')"
                  >
                    📂 Kelola Acara (Pindai QR &amp; Antrean) →
                  </button>

                  <div class="m-gpm-ac-secondary-row">
                    <button
                      type="button"
                      class="m-gpm-ac-sec-btn is-manual"
                      :disabled="!jadwalGPMMobileService.hitungStatusOperasional(acara, waktuSekarangGPMMs).bisaDaftarLangsung"
                      @click="bukaModalManualMobile(acara.id)"
                    >
                      ➕ Manual
                    </button>
                    <button
                      v-if="isKabid"
                      type="button"
                      class="m-gpm-ac-sec-btn is-quota"
                      @click="bukaModalUbahKuotaMobile(acara)"
                    >
                      🔧 Atur
                    </button>
                    <button
                      v-if="isKabid"
                      type="button"
                      class="m-gpm-ac-sec-btn is-close"
                      :disabled="sedangSelesaikanAcaraMobile"
                      @click="selesaikanAcaraMobile(acara)"
                    >
                      🔒 Selesai
                    </button>
                  </div>
                </div>
                <BarPaginasiMobile
                  :hasil-paginasi="pagMobile('kelola-gpm-aktif', daftarAcaraGPM, 4)"
                  label-satuan="agenda aktif"
                  @ganti-halaman="aturHalMobile('kelola-gpm-aktif', $event)"
                />
              </div>
            </div>

            <!-- TAB 1B: RIWAYAT GPM SELESAI -->
            <div v-if="tabDaftarGpmMobile === 'riwayat'" class="staff-form-panel">
              <div class="m-gpm-sec-head-row">
                <div>
                  <h3 style="margin: 0; font-size: 0.98rem; font-weight: 800; color: #0f172a;">
                    📜 Riwayat Kegiatan GPM
                  </h3>
                  <p style="margin: 2px 0 0 0; font-size: 0.76rem; color: #64748b;">
                    Arsip kegiatan selesai / lewat jam WITA. {{ isKabid ? 'Kabid dapat ekspor Excel (satuan/semua/rentang) & hapus arsip.' : 'Staf dapat tinjau & unduh Excel (satuan/semua/rentang).' }}
                  </p>
                </div>
                <button
                  type="button"
                  class="m-gpm-refresh-chip"
                  @click="muatDataGPM()"
                >
                  🔄 Segarkan
                </button>
              </div>

              <!-- // Modul: Filter Rentang Waktu & Unduh Excel Semua / Terfilter Riwayat GPM Mobile -->
              <div v-if="daftarRiwayatGPM.length > 0" class="m-riwayat-filter-box">
                <div class="m-riwayat-presets">
                  <button
                    v-for="p in [
                      { key: 'semua', label: 'Semua' },
                      { key: '7hari', label: '7 Hari' },
                      { key: '30hari', label: '30 Hari' },
                      { key: 'bulan_ini', label: 'Bulan Ini' }
                    ]"
                    :key="p.key"
                    type="button"
                    :class="['m-riwayat-preset-btn', presetRiwayatGpmMobile === p.key ? 'active' : '']"
                    @click="pilihPresetRiwayatGpmMobile(p.key as any)"
                  >
                    {{ p.label }}
                  </button>
                </div>

                <div class="m-riwayat-date-row">
                  <label class="m-riwayat-date-field">
                    <span>Dari</span>
                    <input
                      v-model="filterRiwayatMulaiMobile"
                      type="date"
                      @change="presetRiwayatGpmMobile = 'kustom'; aturHalMobile('kelola-gpm-riwayat', 1)"
                    />
                  </label>
                  <label class="m-riwayat-date-field">
                    <span>Sampai</span>
                    <input
                      v-model="filterRiwayatAkhirMobile"
                      type="date"
                      @change="presetRiwayatGpmMobile = 'kustom'; aturHalMobile('kelola-gpm-riwayat', 1)"
                    />
                  </label>
                </div>

                <div class="m-riwayat-batch-row">
                  <button
                    type="button"
                    class="m-riwayat-batch-excel-btn"
                    :disabled="sedangEksporBanyakRiwayatMobile || daftarRiwayatGPMTerfilter.length === 0"
                    @click="unduhBanyakRiwayatMobile()"
                  >
                    {{ sedangEksporBanyakRiwayatMobile
                      ? '⏳ Menyiapkan Excel...'
                      : (filterRiwayatMulaiMobile || filterRiwayatAkhirMobile)
                        ? `📥 Unduh Rentang Excel (.xlsx) (${daftarRiwayatGPMTerfilter.length})`
                        : `📥 Unduh Semua Excel (.xlsx) (${daftarRiwayatGPMTerfilter.length})` }}
                  </button>
                  <button
                    v-if="filterRiwayatMulaiMobile || filterRiwayatAkhirMobile"
                    type="button"
                    class="m-riwayat-reset-btn"
                    @click="pilihPresetRiwayatGpmMobile('semua')"
                  >
                    ✕
                  </button>
                </div>
              </div>

              <div v-if="daftarRiwayatGPM.length === 0" class="m-gpm-empty-card">
                <span class="m-gpm-empty-ico">📭</span>
                <h4>Belum Ada Riwayat GPM</h4>
                <p>Kegiatan GPM yang telah selesai akan otomatis terarsip di sini.</p>
              </div>

              <div v-else-if="daftarRiwayatGPMTerfilter.length === 0" class="m-gpm-empty-card">
                <span class="m-gpm-empty-ico">📅</span>
                <h4>Tidak Ada Riwayat pada Rentang Ini</h4>
                <p>Ubah rentang tanggal atau tampilkan kembali seluruh arsip ({{ daftarRiwayatGPM.length }} kegiatan).</p>
                <button
                  type="button"
                  class="m-riwayat-preset-btn active"
                  style="margin-top: 8px;"
                  @click="pilihPresetRiwayatGpmMobile('semua')"
                >
                  Tampilkan Semua ({{ daftarRiwayatGPM.length }})
                </button>
              </div>

              <div v-else class="m-history-cards-wrap">
                <div v-for="acara in pagMobile('kelola-gpm-riwayat', daftarRiwayatGPMTerfilter, 4).items" :key="acara.id" class="m-history-event-card">
                  <div class="m-history-card-top">
                    <div style="display: flex; justify-content: space-between; align-items: center; gap: 6px; flex-wrap: wrap;">
                      <span class="m-history-tag-done">✓ Selesai</span>
                      <span :class="['m-crowd-badge', 'crowd-' + jadwalGPMMobileService.hitungStatusOperasional(acara, waktuSekarangGPMMs).kelasAntusiasme]">
                        {{ jadwalGPMMobileService.hitungStatusOperasional(acara, waktuSekarangGPMMs).labelAntusiasme }} ({{ jadwalGPMMobileService.hitungStatusOperasional(acara, waktuSekarangGPMMs).persenTerisi }}%)
                      </span>
                    </div>
                    <strong class="m-history-card-title">{{ acara.nama_acara }}</strong>
                    <span class="m-history-card-loc">📍 {{ acara.lokasi }} ({{ acara.kecamatan }})</span>
                    <span class="m-history-card-date">📅 {{ jadwalGPMMobileService.formatTanggalID(acara.tanggal) }} · {{ acara.jam_mulai }} - {{ acara.jam_selesai }} WITA</span>
                  </div>

                  <div class="m-history-card-stats m-history-3col">
                    <div>
                      <span class="lbl">Kuota</span>
                      <strong>{{ acara.kuota_maksimal ?? 0 }}</strong>
                    </div>
                    <div>
                      <span class="lbl">Mendaftar</span>
                      <strong>{{ acara.antrean_terisi ?? 0 }}</strong>
                    </div>
                    <div>
                      <span class="lbl">Hadir</span>
                      <strong>{{ acara.total_hadir ?? 0 }}</strong>
                    </div>
                  </div>

                  <div class="m-history-card-actions">
                    <button
                      type="button"
                      class="btn-m-hist-csv"
                      @click="unduhRekapRiwayatMobile(acara)"
                    >
                      📊 Excel (.xlsx)
                    </button>
                    <button
                      type="button"
                      class="btn-m-hist-view"
                      @click="toggleLihatRiwayatAntrean(acara)"
                    >
                      {{ riwayatTerbukaId === acara.id ? 'Tutup Antrean' : '👁️ Antrean' }}
                    </button>
                    <button
                      v-if="isKabid"
                      type="button"
                      class="btn-m-hist-del"
                      @click="hapusRiwayatMobile(acara)"
                    >
                      🗑️ Hapus
                    </button>
                  </div>

                  <!-- Accordion Detail Antrean untuk Riwayat Ini -->
                  <div v-if="riwayatTerbukaId === acara.id" class="m-history-detail-accordion">
                    <h4 style="font-size: 0.82rem; margin: 8px 0 6px 0; color: #334155;">Daftar Pendaftar Terarsip:</h4>
                    <div v-if="!detailRiwayatPendaftar[acara.id] || detailRiwayatPendaftar[acara.id].length === 0" style="font-size: 0.78rem; color: #94a3b8; font-style: italic;">
                      Tidak ada pendaftar tersimpan untuk kegiatan ini.
                    </div>
                    <div v-else class="m-history-queue-list">
                      <div v-for="p in detailRiwayatPendaftar[acara.id]" :key="p.id" class="m-hist-queue-row">
                        <span class="q-num">#{{ String(gpmMobileService.parseDataPendaftar(p).nomor_antrean || p.nomor_antrean).padStart(3, '0') }}</span>
                        <div class="q-info">
                          <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                            <strong>{{ gpmMobileService.parseDataPendaftar(p).nama_bersih }}</strong>
                            <span :class="['m-jalur-tag', gpmMobileService.parseDataPendaftar(p).jalur_pendaftaran === 'Langsung' ? 'jalur-langsung' : 'jalur-daring']">
                              {{ gpmMobileService.parseDataPendaftar(p).jalur_pendaftaran }}
                            </span>
                          </div>
                          <span style="font-size: 0.74rem; color: #64748b;">NIK: {{ gpmMobileService.parseDataPendaftar(p).nik || '-' }} · {{ gpmMobileService.parseDataPendaftar(p).nomor_telepon }} · <code>{{ gpmMobileService.parseDataPendaftar(p).kode_barcode }}</code></span>
                        </div>
                        <span :class="['m-status-tag', p.status_kehadiran === 'Hadir' ? 'hadir' : p.status_kehadiran === 'Hangus' ? 'hangus' : 'menunggu']">
                          {{ p.status_kehadiran === 'Hadir' ? '✓ Hadir' : p.status_kehadiran === 'Hangus' ? '✕ Hangus' : 'Menunggu' }}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
                <BarPaginasiMobile
                  :hasil-paginasi="pagMobile('kelola-gpm-riwayat', daftarRiwayatGPMTerfilter, 4)"
                  label-satuan="riwayat"
                  @ganti-halaman="aturHalMobile('kelola-gpm-riwayat', $event)"
                />
              </div>
            </div>
          </template>

          <!-- ═══════════════════════════════════════════════════════════════════
               MODE 2: RUANG KERJA ACARA (EVENT WORKSPACE — TERKUNCI KE 1 ACARA)
               ═══════════════════════════════════════════════════════════════════ -->
          <template v-else-if="modeKelolaGpmMobile === 'kelola-acara'">
            <div v-if="!acaraGPMDipilih" class="staff-form-panel">
              <div class="m-gpm-empty-card">
                <h4>Acara GPM Tidak Aktif</h4>
                <p>Acara ini sudah selesai atau belum dipilih.</p>
                <button type="button" class="m-gpm-btn-schedule" @click="kembaliKeDaftarGpmMobile('aktif')">
                  ← Kembali ke Daftar GPM
                </button>
              </div>
            </div>

            <template v-else>
              <!-- Banner Konteks Acara -->
              <div class="m-gpm-ws-banner">
                <div class="m-gpm-ws-banner-top">
                  <button type="button" class="m-gpm-btn-back" @click="kembaliKeDaftarGpmMobile()">
                    ← Daftar GPM
                  </button>
                  <span
                    v-if="statusAcaraDipilihMobile"
                    :class="['m-gpm-status-pill', 'st-' + statusAcaraDipilihMobile.kode.toLowerCase().replace(/\s+/g, '-')]"
                  >
                    {{ statusAcaraDipilihMobile.label }}
                  </span>
                </div>

                <h2 class="m-gpm-ws-banner-title">{{ acaraGPMDipilih.nama_acara }}</h2>
                <p class="m-gpm-ws-banner-sub">
                  📍 {{ acaraGPMDipilih.lokasi }} (Kec. {{ acaraGPMDipilih.kecamatan }})
                </p>
                <p class="m-gpm-ws-banner-sub">
                  📅 {{ jadwalGPMMobileService.formatTanggalID(acaraGPMDipilih.tanggal) }} · ⏰ {{ acaraGPMDipilih.jam_mulai }}–{{ acaraGPMDipilih.jam_selesai }} WITA
                </p>

                <div
                  v-if="statusAcaraDipilihMobile && acaraGPMDipilih.mode_pendaftaran !== 'langsung'"
                  :class="['m-gpm-batas-banner', statusAcaraDipilihMobile.lewatBatasHadir ? 'is-reallocated' : 'is-protected']"
                >
                  <div>
                    <template v-if="statusAcaraDipilihMobile.lewatBatasHadir">
                      🔄 <strong>Batas Hadir Daring ({{ statusAcaraDipilihMobile.batasHadir }} WITA) Terlewati:</strong> Pendaftaran daring ditutup. {{ ringkasanAntreanAcaraMobile.hangus }} tiket daring Hangus &amp; sisa <strong>{{ ringkasanAntreanAcaraMobile.sisa }}</strong> kuota kini terbuka untuk jalur Langsung.
                    </template>
                    <template v-else-if="statusAcaraDipilihMobile.punyaBatasDaringLebihAwal">
                      🛡️ <strong>Batas Hadir Daring: {{ statusAcaraDipilihMobile.batasHadir }} WITA.</strong> Lewat jam tersebut, tiket daring yang belum datang otomatis Hangus &amp; kuotanya dialihkan ke warga lokal di lokasi.
                    </template>
                    <template v-else>
                      🛡️ <strong>Pendaftaran &amp; Kehadiran Daring:</strong> Dibuka sampai acara selesai pukul {{ acaraGPMDipilih.jam_selesai }} WITA (tanpa pemotongan lebih awal).
                    </template>
                  </div>
                  <button
                    v-if="statusAcaraDipilihMobile.lewatBatasHadir"
                    type="button"
                    class="m-gpm-btn-alihkan"
                    :disabled="sedangAlihkanHangusMobile"
                    @click="alihkanKuotaHangusMobile(acaraGPMDipilih.id)"
                  >
                    {{ sedangAlihkanHangusMobile ? '⏳ Menyinkronkan...' : '🔄 Sinkron & Alihkan Hangus' }}
                  </button>
                </div>

                <div v-if="statusAcaraDipilihMobile" class="m-gpm-ac-metrics m-gpm-ac-metrics-auto" style="margin-top: 10px;">
                  <div class="m-gpm-ac-m">
                    <span>Kuota</span>
                    <strong>{{ statusAcaraDipilihMobile.kuotaMaks }}</strong>
                  </div>
                  <div class="m-gpm-ac-m">
                    <span>Aktif</span>
                    <strong style="color: #1d4ed8;">{{ ringkasanAntreanAcaraMobile.daftarAktif }}</strong>
                  </div>
                  <div class="m-gpm-ac-m">
                    <span>Hadir</span>
                    <strong style="color: #15803d;">{{ ringkasanAntreanAcaraMobile.hadir }}</strong>
                  </div>
                  <div class="m-gpm-ac-m">
                    <span>Menunggu</span>
                    <strong style="color: #b45309;">{{ ringkasanAntreanAcaraMobile.menunggu }}</strong>
                  </div>
                  <div class="m-gpm-ac-m">
                    <span>Hangus</span>
                    <strong style="color: #991b1b;">{{ ringkasanAntreanAcaraMobile.hangus }}</strong>
                  </div>
                </div>

                <div v-if="statusAcaraDipilihMobile" class="m-gpm-progress-track" style="margin-top: 8px;">
                  <div
                    class="m-gpm-progress-fill"
                    :class="{ full: ringkasanAntreanAcaraMobile.sisa <= 0 }"
                    :style="{ width: statusAcaraDipilihMobile.persenTerisi + '%' }"
                  ></div>
                </div>

                <div class="m-gpm-ws-quick-actions">
                  <button
                    type="button"
                    class="btn-m-tambah-manual"
                    :disabled="!statusAcaraDipilihMobile?.bisaDaftarLangsung || ringkasanAntreanAcaraMobile.sisa <= 0"
                    @click="bukaModalManualMobile(acaraGPMDipilih.id)"
                  >
                    {{ ringkasanAntreanAcaraMobile.sisa <= 0 ? '🚫 Penuh' : '➕ Daftar Manual' }}
                  </button>
                  <button
                    type="button"
                    class="btn-m-export-csv"
                    @click="unduhRekapAktifMobile"
                  >
                    📊 Excel (.xlsx)
                  </button>
                  <button
                    v-if="isKabid && !statusAcaraDipilihMobile?.sudahBerakhir"
                    type="button"
                    class="btn-m-ubah-kuota"
                    @click="bukaModalUbahKuotaMobile(acaraGPMDipilih)"
                  >
                    🔧 Atur Kuota &amp; Jadwal
                  </button>
                  <button
                    v-if="isKabid"
                    type="button"
                    class="btn-m-close-gpm"
                    :disabled="sedangSelesaikanAcaraMobile"
                    @click="selesaikanAcaraMobile(acaraGPMDipilih)"
                  >
                    {{ sedangSelesaikanAcaraMobile ? 'Memproses...' : '🔒 Selesaikan' }}
                  </button>
                </div>
              </div>

              <!-- 2 Inner Sub-Tab Fokus: Pindai QR & Rekap Antrean -->
              <div class="m-gpm-inner-two-tabs">
                <button
                  type="button"
                  :class="['m-gpm-ws-tab-btn', tabAcaraGpmMobile === 'scan' ? 'active' : '']"
                  @click="tabAcaraGpmMobile = 'scan'"
                >
                  📷 Pindai QR Tiket
                </button>
                <button
                  type="button"
                  :class="['m-gpm-ws-tab-btn', tabAcaraGpmMobile === 'antrean' ? 'active' : '']"
                  @click="tabAcaraGpmMobile = 'antrean'"
                >
                  👥 Rekap Antrean ({{ pendaftarGPMList.length }})
                </button>
              </div>

              <!-- SUB-TAB 2A: PINDAI QR TIKET (TERKUNCI KE ACARA INI) -->
              <div v-if="tabAcaraGpmMobile === 'scan'" class="staff-form-panel">
                <div class="panel-title-row">
                  <span class="plus-icon-red">📷</span>
                  <h3>Pindai QR — {{ acaraGPMDipilih.nama_acara }}</h3>
                </div>
                <p style="font-size: 0.78rem; color: #64748b; margin: 4px 0 12px 0;">
                  Cocokkan Nomor Antrean, Nama, dan NIK warga dengan KTP fisik. Tiket dari acara GPM lain otomatis ditolak.
                </p>

                <!-- Tombol Buka / Tutup Kamera Pemindai Mobile -->
                <div style="margin-bottom: 14px;">
                  <button
                    v-if="!kameraAktifMobile"
                    type="button"
                    @click="mulaiScanKameraMobile"
                    style="width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 13px; font-size: 0.92rem; font-weight: 700; background: #8b1e1e; color: #ffffff; border-radius: 10px; border: none; box-shadow: 0 4px 12px rgba(139,30,30,0.25); cursor: pointer;"
                  >
                    📷 Buka Kamera Pemindai QR
                  </button>
                  <button
                    v-else
                    type="button"
                    @click="hentikanScanKameraMobile"
                    style="width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 11px; font-weight: 700; background: #475569; color: #ffffff; border-radius: 10px; border: none; cursor: pointer;"
                  >
                    ✕ Tutup Kamera
                  </button>
                </div>

                <!-- Viewfinder Kamera Scanner Mobile -->
                <div v-if="kameraAktifMobile" style="margin-bottom: 16px; background: #0f172a; border-radius: 12px; overflow: hidden; padding: 8px; box-shadow: 0 4px 16px rgba(0,0,0,0.3);">
                  <div id="mobileQrReader" style="width: 100%; border-radius: 8px; overflow: hidden;"></div>
                  <p style="text-align: center; color: #cbd5e1; font-size: 0.74rem; margin: 6px 0 2px 0;">
                    Arahkan kamera ke layar HP warga atau gambar tiket QR
                  </p>
                </div>

                <!-- Pemisah Pilihan Manual -->
                <div style="display: flex; align-items: center; gap: 8px; margin: 12px 0;">
                  <div style="flex: 1; height: 1px; background: #e2e8f0;"></div>
                  <span style="font-size: 0.72rem; color: #94a3b8; font-weight: 600;">Atau Ketik Kode Manual</span>
                  <div style="flex: 1; height: 1px; background: #e2e8f0;"></div>
                </div>

                <form @submit.prevent="pindaiBarcodeMobile()" class="m-scan-input-wrap">
                  <input
                    type="text"
                    v-model="inputBarcodePetugas"
                    placeholder="Contoh: GPM-WEB-001-A9F2"
                    class="m-scan-input"
                  />
                  <button type="submit" class="btn-m-scan-action" :disabled="sedangScanBarcode">
                    {{ sedangScanBarcode ? '...' : 'Pindai' }}
                  </button>
                </form>

                <div v-if="pesanScanErrorPetugas" class="m-error-alert">
                  ⚠️ {{ pesanScanErrorPetugas }}
                </div>

                <!-- HASIL SCAN PROFIL PENDAFTAR (RINGKAS: NOMOR ANTREAN, NAMA, NIK + TOLAK SALAH ACARA / HANGUS) -->
                <div
                  v-if="hasilScanPetugas"
                  class="m-scan-profile-result"
                  :style="(isTiketSalahAcaraMobile || isTiketHangusMobile) ? { borderColor: '#dc2626' } : undefined"
                >
                  <div class="m-profile-header">
                    <span
                      :style="{
                        fontSize: '0.8rem',
                        fontWeight: 800,
                        color: (isTiketSalahAcaraMobile || isTiketHangusMobile) ? '#dc2626' : '#2e7d32'
                      }"
                    >
                      {{ isTiketSalahAcaraMobile
                        ? '⚠️ TIKET BUKAN UNTUK ACARA INI'
                        : isTiketHangusMobile
                          ? '⛔ TIKET HANGUS (MELEWATI BATAS HADIR)'
                          : '✓ DATA PENDAFTAR VALID' }}
                    </span>
                    <span class="m-badge-queue">
                      #{{ String(hasilScanPetugas.nomor_antrean).padStart(3, '0') }}
                    </span>
                  </div>

                  <!-- Blokir otomatis bila tiket milik acara GPM lain -->
                  <div v-if="isTiketSalahAcaraMobile" class="m-error-alert" style="margin: 8px 0;">
                    🚫 Tiket ini terdaftar untuk acara lain: <strong>{{ hasilScanPetugas.acara?.nama_acara || 'kegiatan GPM lain' }}</strong><span v-if="hasilScanPetugas.acara?.lokasi"> ({{ hasilScanPetugas.acara.lokasi }})</span>. Verifikasi dikunci agar tidak salah lokasi.
                  </div>

                  <!-- Blokir otomatis bila tiket sudah Hangus melewati batas hadir -->
                  <div v-else-if="isTiketHangusMobile" class="m-error-alert" style="margin: 8px 0;">
                    ⛔ Tiket antrean daring ini sudah <strong>HANGUS</strong> karena melewati batas hadir (<strong>{{ hasilScanPetugas.acara?.batas_hadir || statusAcaraDipilihMobile?.batasHadir || '-' }} WITA</strong>). Kuotanya telah dialihkan untuk antrean langsung warga lokal di lokasi.
                  </div>

                  <div class="m-profile-info-grid">
                    <div style="grid-column: 1 / -1;">
                      <span class="m-info-lbl">Nama Lengkap</span>
                      <strong class="m-info-val" style="font-size: 1rem;">{{ gpmMobileService.parseDataPendaftar(hasilScanPetugas).nama_bersih }}</strong>
                    </div>
                    <div style="grid-column: 1 / -1;">
                      <span class="m-info-lbl">NIK (16 Digit — Cocokkan dengan KTP)</span>
                      <strong class="m-info-val" style="font-family: monospace; font-size: 1.02rem; letter-spacing: 0.8px;">
                        {{ gpmMobileService.parseDataPendaftar(hasilScanPetugas).nik || '-' }}
                      </strong>
                    </div>
                    <div v-if="hasilScanPetugas.no_kk" style="grid-column: 1 / -1;">
                      <span class="m-info-lbl">No. Kartu Keluarga (Opsional)</span>
                      <strong class="m-info-val" style="font-family: monospace;">{{ hasilScanPetugas.no_kk }}</strong>
                    </div>
                    <div style="grid-column: 1 / -1;">
                      <span class="m-info-lbl">Status Kehadiran</span>
                      <span :class="['m-status-tag', hasilScanPetugas.status_kehadiran === 'Hadir' ? 'hadir' : isTiketHangusMobile ? 'hangus' : 'menunggu']">
                        {{ hasilScanPetugas.status_kehadiran === 'Hadir' ? '✓ Hadir / Terverifikasi' : isTiketHangusMobile ? '✕ Hangus (Dialihkan)' : '⏳ Menunggu Verifikasi' }}
                      </span>
                    </div>
                  </div>

                  <template v-if="!isTiketSalahAcaraMobile && !isTiketHangusMobile">
                    <div
                      v-if="hasilScanPetugas.acara?.terkunci_waktu || (hasilScanPetugas.acara?.status || '').toLowerCase() === 'selesai'"
                      class="m-gpm-locked-banner locked-ended"
                      style="margin-top: 10px;"
                    >
                      <span class="m-lock-ico">🔒</span>
                      <div>
                        <strong>Tiket QR Terkunci (Acara Telah Berakhir)</strong>
                        <p>Jadwal GPM telah melewati jam tutup ({{ hasilScanPetugas.acara?.jam_selesai || '-' }} WITA) atau berstatus Selesai.</p>
                      </div>
                    </div>
                    <div v-else-if="hasilScanPetugas.status_kehadiran === 'Hadir'" class="m-verified-box">
                      <div>
                        ✅ Pendaftar telah diverifikasi hadir ({{ hasilScanPetugas.status_pengambilan === 'Sudah Diambil' ? '📦 Pangan Sudah Diambil' : '⏳ Belum Mengambil Pangan' }}).
                      </div>
                      <div style="display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px;">
                        <button
                          v-if="hasilScanPetugas.status_pengambilan !== 'Sudah Diambil'"
                          type="button"
                          class="btn-m-verify-confirm"
                          style="background: #0369a1; flex: 1; padding: 8px 10px; font-size: 0.78rem;"
                          @click="konfirmasiPengambilanPanganMobile(hasilScanPetugas.id, true)"
                        >
                          📦 Konfirmasi Ambil Pangan
                        </button>
                        <button
                          type="button"
                          class="btn-m-cancel-hadir"
                          @click="verifikasiKehadiranMobile('Menunggu')"
                        >
                          ↩ Batalkan Kehadiran
                        </button>
                      </div>
                    </div>
                    <button
                      v-else
                      type="button"
                      class="btn-m-verify-confirm"
                      @click="verifikasiKehadiranMobile('Hadir')"
                    >
                      ✅ Konfirmasi Kehadiran &amp; Layani Antrean
                    </button>
                  </template>
                </div>
              </div>

              <!-- SUB-TAB 2B: REKAP ANTREAN & PENDAFTAR (KHUSUS ACARA INI) -->
              <div v-if="tabAcaraGpmMobile === 'antrean'" class="staff-form-panel">
                <div class="m-gpm-sec-head-row">
                  <div>
                    <h3 style="margin: 0; font-size: 0.96rem; font-weight: 800; color: #0f172a;">
                      👥 Rekap Antrean Warga
                    </h3>
                    <p style="margin: 2px 0 0 0; font-size: 0.75rem; color: #64748b;">
                      Total {{ pendaftarGPMList.length }} pendaftar pada acara ini.
                    </p>
                  </div>
                  <button
                    type="button"
                    class="m-gpm-refresh-chip"
                    @click="muatDataGPM()"
                  >
                    🔄 Segarkan
                  </button>
                </div>

                <div v-if="pendaftarGPMList.length === 0" class="m-gpm-empty-card" style="padding: 20px 14px;">
                  <p style="margin: 0;">Belum ada pendaftar nomor antrean untuk acara ini.</p>
                </div>
                <template v-else>
                  <div style="margin: 10px 0;">
                    <input
                      v-model="cariAntreanMobile"
                      type="text"
                      placeholder="🔍 Cari Nama, NIK, No. HP, atau Nomor Antrean..."
                      style="width: 100%; padding: 9px 12px; border-radius: 8px; border: 1px solid #cbd5e1; font-size: 0.85rem; box-sizing: border-box;"
                    />
                  </div>
                  <div class="m-queue-items-list">
                    <div
                      v-for="item in pagMobile('kelola-gpm-pendaftar', pendaftarGPMTerfilterMobile, 8).items"
                      :key="item.id"
                      class="m-queue-item-row"
                      :style="item.status_kehadiran === 'Hangus' ? { background: '#fff5f5', opacity: 0.82 } : undefined"
                    >
                      <div class="m-queue-number-badge" :style="item.status_kehadiran === 'Hangus' ? { background: '#94a3b8' } : undefined">
                        #{{ String(gpmMobileService.parseDataPendaftar(item).nomor_antrean || item.nomor_antrean).padStart(3, '0') }}
                      </div>
                      <div class="m-queue-meta">
                        <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                          <strong :style="item.status_kehadiran === 'Hangus' ? { textDecoration: 'line-through' } : undefined">{{ gpmMobileService.parseDataPendaftar(item).nama_bersih }}</strong>
                          <span :class="['m-jalur-tag', gpmMobileService.parseDataPendaftar(item).jalur_pendaftaran === 'Langsung' ? 'jalur-langsung' : 'jalur-daring']">
                            {{ gpmMobileService.parseDataPendaftar(item).jalur_pendaftaran === 'Langsung' ? '📍 Langsung' : '🌐 Daring' }}
                          </span>
                        </div>
                        <div style="font-size: 0.76rem; color: #64748b; margin-top: 2px;">
                          NIK: {{ gpmMobileService.parseDataPendaftar(item).nik || '-' }} · 📱 {{ gpmMobileService.parseDataPendaftar(item).nomor_telepon }}
                        </div>
                        <div style="font-size: 0.72rem; color: #94a3b8; margin-top: 2px;">
                          <code>{{ gpmMobileService.parseDataPendaftar(item).kode_barcode }}</code>
                        </div>
                      </div>
                      <div class="m-queue-right-col">
                        <span :class="['m-status-tag', item.status_kehadiran === 'Hadir' ? 'hadir' : item.status_kehadiran === 'Hangus' ? 'hangus' : 'menunggu']">
                          {{ item.status_kehadiran === 'Hadir' ? '✓ Hadir' : item.status_kehadiran === 'Hangus' ? '✕ Hangus' : 'Menunggu' }}
                        </span>
                        <span
                          v-if="item.status_kehadiran === 'Hangus'"
                          style="font-size: 0.68rem; font-weight: 700; color: #991b1b;"
                        >
                          🔄 Dialihkan
                        </span>
                        <span
                          v-else-if="item.status_kehadiran === 'Hadir'"
                          :style="{ fontSize: '0.68rem', fontWeight: 700, color: item.status_pengambilan === 'Sudah Diambil' ? '#15803d' : '#b45309' }"
                        >
                          {{ item.status_pengambilan === 'Sudah Diambil' ? '📦 Diambil' : '⏳ Belum Diambil' }}
                        </span>
                        <button
                          v-if="!statusAcaraDipilihMobile?.sudahBerakhir && item.status_kehadiran !== 'Hangus'"
                          type="button"
                          :class="['btn-m-toggle-hadir', item.status_kehadiran === 'Hadir' ? 'batal' : 'hadirkan']"
                          @click="ubahStatusPendaftarDiListMobile(item)"
                        >
                          {{ item.status_kehadiran === 'Hadir' ? '↩ Batal' : '✓ Hadirkan' }}
                        </button>
                        <button
                          v-if="!statusAcaraDipilihMobile?.sudahBerakhir && item.status_kehadiran === 'Hadir' && item.status_pengambilan !== 'Sudah Diambil'"
                          type="button"
                          class="btn-m-toggle-hadir"
                          style="background: #0369a1; color: #ffffff; border-color: #0369a1;"
                          @click="konfirmasiPengambilanPanganMobile(item.id, false)"
                        >
                          📦 Ambil Pangan
                        </button>
                      </div>
                    </div>
                    <BarPaginasiMobile
                      :hasil-paginasi="pagMobile('kelola-gpm-pendaftar', pendaftarGPMTerfilterMobile, 8)"
                      label-satuan="pendaftar"
                      @ganti-halaman="aturHalMobile('kelola-gpm-pendaftar', $event)"
                    />
                  </div>
                </template>
              </div>
            </template>
          </template>

          <!-- ═══════════════════════════════════════════════════════════════════
               MODE 3: FORM JADWALKAN ACARA GPM BARU
               ═══════════════════════════════════════════════════════════════════ -->
          <div v-else-if="modeKelolaGpmMobile === 'buat'" class="staff-form-panel">
            <div class="m-gpm-sec-head-row" style="margin-bottom: 12px;">
              <div class="panel-title-row" style="margin: 0;">
                <span class="plus-icon-red">📍</span>
                <h3 style="margin: 0;">Jadwalkan GPM Baru</h3>
              </div>
              <button type="button" class="m-gpm-btn-back" @click="kembaliKeDaftarGpmMobile()">
                ← Daftar GPM
              </button>
            </div>

            <form @submit.prevent="simpanAcaraGPMBaruMobile" class="staff-entry-form">
              <div class="s-field">
                <label>Nama Acara Gerakan Pangan Murah</label>
                <input type="text" v-model="formGPMBaru.nama_acara" required placeholder="Contoh: GPM Malalayang" />
              </div>
              <div class="s-field">
                <label>Lokasi / Alamat</label>
                <input type="text" v-model="formGPMBaru.lokasi" required placeholder="Contoh: Lapangan Bantik" />
              </div>
              <div class="s-field">
                <label>Kecamatan di Manado (Master Data)</label>
                <select v-model="formGPMBaru.kecamatan" class="s-select-market" required>
                  <option v-for="kec in daftarKecamatanPilihanFormGPM" :key="kec" :value="kec">
                    {{ kec }}
                  </option>
                </select>
              </div>
              <div class="s-row-two">
                <div class="s-field">
                  <label>Tanggal Pelaksanaan</label>
                  <input type="date" v-model="formGPMBaru.tanggal" required />
                </div>
                <div class="s-field">
                  <label>Kuota Antrean (Min. 1)</label>
                  <input type="number" min="1" v-model.number="formGPMBaru.kuota_maksimal" required />
                </div>
              </div>
              <div class="s-row-two">
                <div class="s-field">
                  <label>Jam Mulai (WITA)</label>
                  <input type="time" v-model="formGPMBaru.jam_mulai" @change="perbaruiBatasHadirOtomatisMobile" required />
                </div>
                <div class="s-field">
                  <label>Jam Selesai / Tutup Otomatis (WITA)</label>
                  <input type="time" v-model="formGPMBaru.jam_selesai" @change="perbaruiBatasHadirOtomatisMobile" required />
                </div>
              </div>
              <!-- // Modul: Pengaturan Batas Hadir Daring Mobile (100% Mengikuti Input Manual Petugas) -->
              <div
                v-if="formGPMBaru.mode_pendaftaran !== 'langsung'"
                class="s-field m-gpm-batas-card"
              >
                <label style="color: #92400e; font-weight: 800;">⏱️ Batas Hadir &amp; Tutup Pendaftaran Daring (WITA)</label>
                <input
                  type="time"
                  required
                  v-model="formGPMBaru.batas_hadir"
                  @input="batasHadirManualMobile = true"
                  @change="batasHadirManualMobile = true"
                  style="margin-top: 4px;"
                />
                <div class="m-batas-preset-row">
                  <button type="button" class="m-batas-preset-btn" @click="terapkanSaranBatasHadirMobile(60)">
                    1 Jam Sblm Tutup ({{ jadwalGPMMobileService.saranBatasHadirForm(formGPMBaru.jam_mulai, formGPMBaru.jam_selesai, 60) }})
                  </button>
                  <button type="button" class="m-batas-preset-btn" @click="terapkanSaranBatasHadirMobile(120)">
                    2 Jam Sblm Tutup ({{ jadwalGPMMobileService.saranBatasHadirForm(formGPMBaru.jam_mulai, formGPMBaru.jam_selesai, 120) }})
                  </button>
                  <button type="button" class="m-batas-preset-btn" @click="terapkanSaranBatasHadirMobile(0)">
                    Sampai Selesai ({{ jadwalGPMMobileService.normalisasiJam(formGPMBaru.jam_selesai, '15:00') }})
                  </button>
                </div>
                <small style="display: block; margin-top: 5px; font-size: 0.72rem; color: #78350f; line-height: 1.45;">
                  Sistem <strong>100% mengikuti jam manual yang Anda atur di atas</strong>; lewat jam tersebut, pendaftaran daring ditutup &amp; tiket daring yang belum hadir dialihkan ke lokasi.
                </small>
              </div>
              <div class="m-autoclose-hint">
                ⏱️ Acara otomatis terkunci &amp; berpindah ke Riwayat pada pukul <strong>{{ formGPMBaru.jam_selesai || '15:00' }} WITA</strong>.
              </div>

              <!-- // Modul: Peta Interaktif Pemilihan Titik Lokasi GPM Baru (Leaflet + Cari Alamat + GPS Android) -->
              <div class="m-gpm-picker-card">
                <div class="m-gpm-picker-head">
                  <strong>🗺️ Pilih Titik Lokasi GPM di Peta</strong>
                  <span>Ketuk peta, geser pin, cari alamat, atau pakai GPS</span>
                </div>
                <div class="m-gpm-picker-search-row">
                  <input
                    type="text"
                    v-model="kataCariPetaGpmMobile"
                    placeholder="Cari lapangan, kelurahan, atau jalan di Manado..."
                    @keyup.enter.prevent="cariLokasiPetaGpmMobile"
                  />
                  <button
                    type="button"
                    class="m-gpm-picker-btn"
                    :disabled="sedangCariPetaGpmMobile"
                    @click="cariLokasiPetaGpmMobile"
                  >
                    {{ sedangCariPetaGpmMobile ? '⏳' : '🔍 Cari' }}
                  </button>
                  <button
                    type="button"
                    class="m-gpm-picker-btn gps"
                    :disabled="sedangGpsGpmBaruMobile"
                    @click="gunakanGpsUntukGpmBaruMobile"
                  >
                    {{ sedangGpsGpmBaruMobile ? '⏳' : '📡 GPS' }}
                  </button>
                </div>
                <div v-if="hasilCariPetaGpmMobile.length > 0" class="m-gpm-picker-results">
                  <button
                    v-for="item in hasilCariPetaGpmMobile"
                    :key="item.id"
                    type="button"
                    class="m-gpm-picker-res-item"
                    @click="terapkanHasilCariPetaGpmMobile(item)"
                  >
                    <strong>📍 {{ item.nama }}</strong>
                    <span>{{ item.alamat }}</span>
                  </button>
                </div>
                <div id="petaPickerGpmMobile" class="m-gpm-picker-map"></div>
                <div v-if="infoGeocodeGpmMobile" class="m-gpm-picker-info">
                  {{ infoGeocodeGpmMobile }}
                </div>
              </div>

              <div class="s-row-two">
                <div class="s-field">
                  <label>Garis Lintang Peta</label>
                  <input
                    type="number"
                    step="0.000001"
                    v-model.number="formGPMBaru.latitude"
                    @change="sinkronPinPickerGpmDariInput"
                    required
                  />
                </div>
                <div class="s-field">
                  <label>Garis Bujur Peta</label>
                  <input
                    type="number"
                    step="0.000001"
                    v-model.number="formGPMBaru.longitude"
                    @change="sinkronPinPickerGpmDariInput"
                    required
                  />
                </div>
              </div>

              <!-- // Modul: Mode Pendaftaran & Mekanisme Penerima Mobile (3 Opsi Jelas & Masuk Akal) -->
              <div class="s-field">
                <label>Mode Pendaftaran Warga</label>
                <select
                  v-model="formGPMBaru.mode_pendaftaran"
                  class="s-select-market"
                  @change="onUbahModePendaftaranMobile"
                >
                  <option v-for="m in daftarModePendaftaranMobile" :key="m.kode" :value="m.kode">
                    {{ m.label }}
                  </option>
                </select>
                <small style="display: block; margin-top: 4px; font-size: 0.72rem; color: #64748b; line-height: 1.4;">
                  {{ jadwalGPMMobileService.ambilInfoModePendaftaran(formGPMBaru.mode_pendaftaran).deskripsi }}
                </small>
              </div>
              <div class="s-field">
                <label>Mekanisme Penerima</label>
                <select v-model="formGPMBaru.mode_penerima" class="s-select-market">
                  <option value="individu">👤 Per Individu (1 NIK = 1 Antrean)</option>
                  <option value="keluarga">👨‍👩‍👧‍👦 Per Keluarga (1 KK = 1 Antrean)</option>
                </select>
              </div>

              <!-- // Modul: Pemilih Komoditas Pangan GPM Terstruktur & Responsif Mobile APK -->
              <div class="s-field">
                <div class="m-kom-picker-card">
                  <div class="m-kom-picker-head">
                    <div>
                      <strong>🌾 Komoditas Pangan Disediakan</strong>
                      <span class="m-kom-count-pill">
                        {{ daftarKomoditasTerpilihGPMMobile.length }} / {{ daftarKomoditasPilihanGPMTerstruktur.length }} dipilih
                      </span>
                    </div>
                    <div class="m-kom-quick-acts">
                      <button type="button" class="m-kom-act is-staple" @click="pilihBahanPokokGPMMobile">⭐ Bahan Pokok</button>
                      <button type="button" class="m-kom-act is-all" @click="pilihSemuaKomoditasGPMMobile">✓ Semua</button>
                      <button
                        v-if="daftarKomoditasTerpilihGPMMobile.length > 0"
                        type="button"
                        class="m-kom-act is-clear"
                        @click="formGPMBaru.komoditas_tersedia = ''"
                      >
                        ✕ Kosongkan
                      </button>
                    </div>
                  </div>

                  <div v-if="daftarKomoditasTerpilihGPMMobile.length > 0" class="m-kom-selected-strip">
                    <span
                      v-for="(k, idx) in daftarKomoditasTerpilihGPMMobile"
                      :key="idx"
                      class="m-kom-selected-chip"
                    >
                      <span>✓ {{ k }}</span>
                      <button type="button" @click="toggleKomoditasGPM(k)">✕</button>
                    </span>
                  </div>

                  <input
                    v-model="cariKomoditasGPMMobile"
                    type="text"
                    class="m-kom-search-input"
                    placeholder="🔍 Cari komoditas (Beras SPHP, Minyakita, Telur, Cabai)..."
                  />

                  <div class="m-kom-cat-scroll">
                    <button
                      v-for="kat in daftarKategoriKomoditasGPMMobile"
                      :key="kat"
                      type="button"
                      :class="['m-kom-cat-pill', kategoriKomoditasGPMMobile === kat ? 'active' : '']"
                      @click="kategoriKomoditasGPMMobile = kat"
                    >
                      {{ kat }}
                    </button>
                  </div>

                  <div v-if="daftarKomoditasGPMMobileTersaring.length === 0" style="font-size: 0.78rem; color: #94a3b8; padding: 12px; text-align: center;">
                    Tidak ada komoditas yang cocok dengan pencarian.
                  </div>
                  <div v-else class="m-kom-check-grid">
                    <label
                      v-for="item in daftarKomoditasGPMMobileTersaring"
                      :key="item.label"
                      :class="['m-kom-check-item', daftarKomoditasTerpilihGPMMobile.includes(item.label) ? 'is-checked' : '']"
                    >
                      <input
                        type="checkbox"
                        :checked="daftarKomoditasTerpilihGPMMobile.includes(item.label)"
                        @change="toggleKomoditasGPM(item.label)"
                      />
                      <div class="m-kom-check-info">
                        <span class="m-kom-check-name">{{ item.nama }}</span>
                        <span class="m-kom-check-meta">{{ item.satuan }} · {{ item.kategori }}</span>
                      </div>
                    </label>
                  </div>
                </div>
              </div>

              <button type="submit" class="btn-publish-action" :disabled="sedangSimpanGPMBaru">
                <span>📍</span> {{ sedangSimpanGPMBaru ? 'Menyimpan ke basis data...' : 'Terbitkan Acara ke Peta' }}
              </button>
            </form>
          </div>
        </div>

        <!-- SUB-VIEW D: VERIFIKASI & PENETAPAN HARGA PANGAN (KHUSUS KABID — 3 SUB-TAB SERAGAM DENGAN STAF) -->
        <div v-if="menuPetugas === 'verif-harga'" class="staff-view-container">
          <div class="staff-heading-area">
            <h1 class="staff-view-title">{{ isSuperadmin ? 'Kelola & Verifikasi Harga' : 'Verifikasi & Penetapan Harga' }}</h1>
            <p class="staff-view-desc">
              {{ isSuperadmin
                ? 'Pusat kendali harga terpadu: setujui pengajuan staf, catat & terbitkan harga langsung, serta pantau seluruh harga terbit.'
                : 'Setujui paket harga dari staf sekaligus, atau catat & terbitkan langsung bila staf berhalangan' }}
            </p>
          </div>

          <div v-if="pesanSuksesMobile" class="staff-success-banner">
            {{ pesanSuksesMobile }}
          </div>

          <!-- 3 SUB-TAB KABID MOBILE -->
          <div class="m-verif-tabs" style="margin-bottom: 12px;">
            <button
              type="button"
              :class="['m-verif-tab', subTabVerifKabidMobile === 'antrean' ? 'active' : '']"
              @click="subTabVerifKabidMobile = 'antrean'"
            >
              📥 Antrean ({{ daftarPengajuanDiajukanMobile.length }})
            </button>
            <button
              type="button"
              :class="['m-verif-tab', subTabVerifKabidMobile === 'input' ? 'active' : '']"
              @click="bukaTabInputLangsungKabidMobile"
            >
              ⚡ Catat Langsung
            </button>
            <button
              type="button"
              :class="['m-verif-tab', subTabVerifKabidMobile === 'terbit' ? 'active' : '']"
              @click="subTabVerifKabidMobile = 'terbit'"
            >
              ✅ Terbit ({{ komoditasTerbit.length }})
            </button>
          </div>

          <!-- ─── TAB 1: ANTREAN VERIFIKASI + SETUJUI SEMUA SEKALIGUS (HANYA SAAT >= 2 PAKET) ─── -->
          <template v-if="subTabVerifKabidMobile === 'antrean'">
            <div v-if="daftarPengajuanDiajukanMobile.length > 1" class="m-kabid-bulk-box">
              <div>
                <strong>⚡ Verifikasi Cepat Sekaligus</strong>
                <small>{{ daftarPengajuanDiajukanMobile.length }} pengajuan harga pangan menunggu persetujuan</small>
              </div>
              <button
                type="button"
                class="m-kabid-btn-bulk"
                :disabled="sedangAjukanBatchMobile"
                @click="setujuiSemuaAntreanMobile"
              >
                {{ sedangAjukanBatchMobile ? '⏳ Memproses...' : `✓ Setujui Semua (${daftarPengajuanDiajukanMobile.length})` }}
              </button>
            </div>

            <!-- Pengajuan Harga Pangan -->
            <div class="m-staf-ops-section" style="margin-bottom: 14px;">
              <div class="m-staf-sec-head">
                <div>
                  <h3>📦 Pengajuan Harga Pangan ({{ daftarPengajuanDiajukanMobile.length }})</h3>
                  <small>Ketuk Tinjau untuk cek perubahan, Setujui untuk menerbitkan, atau Tolak dengan catatan</small>
                </div>
              </div>

              <div v-if="daftarPengajuanDiajukanMobile.length === 0" class="m-empty-box">
                Tidak ada pengajuan harga pangan yang tertunda saat ini.
              </div>
              <div v-else class="m-staf-market-list">
                <div v-for="p in pagMobile('kabid-antrean', daftarPengajuanDiajukanMobile, 4).items" :key="p.id" class="m-verif-batch-card">
                  <div class="m-staf-sub-top">
                    <strong>📍 {{ p.nama_pasar }}</strong>
                    <span class="m-staf-batch-pill st-diajukan">{{ p.items?.length || 0 }} komoditas</span>
                  </div>
                  <div class="m-staf-sub-meta">📅 {{ p.tanggal_tampil }} · 👤 {{ p.nama_petugas }}</div>
                  <div class="m-verif-batch-preview">
                    <div v-for="it in (p.items || []).slice(0, 4)" :key="it.id" class="m-vbp-row">
                      <div>
                        <span>{{ it.nama_komoditas }} ({{ it.satuan }})</span>
                        <div class="m-vbp-sub">
                          <template v-if="it.harga_lama !== null && it.harga_lama !== undefined">
                            Lama: {{ formatRupiah(it.harga_lama) }}
                            <span v-if="Number(it.harga) > Number(it.harga_lama)" class="m-vbp-diff up">▲ +{{ formatRupiah(Number(it.harga) - Number(it.harga_lama)) }}</span>
                            <span v-else-if="Number(it.harga) < Number(it.harga_lama)" class="m-vbp-diff down">▼ -{{ formatRupiah(Number(it.harga_lama) - Number(it.harga)) }}</span>
                            <span v-else class="m-vbp-diff same">Tetap</span>
                          </template>
                          <span v-else class="m-vbp-diff new">✨ Baru</span>
                        </div>
                      </div>
                      <strong>{{ formatRupiah(it.harga) }}</strong>
                    </div>
                    <div v-if="(p.items?.length || 0) > 4" style="font-size: 0.72rem; color: #64748b; margin-top: 4px;">
                      +{{ (p.items?.length || 0) - 4 }} komoditas lainnya (klik Tinjau)
                    </div>
                  </div>
                  <div class="m-verif-actions" style="margin-top: 8px;">
                    <button type="button" class="btn-m-approve" :disabled="sedangAjukanBatchMobile" @click="setujuiPengajuanBatchMobile(p)">
                      ✓ Setujui ({{ p.items?.length || 0 }})
                    </button>
                    <button type="button" class="btn-m-edit" @click="detailPengajuanBatchMobile = p">
                      👁️ Tinjau
                    </button>
                    <button
                      type="button"
                      class="btn-m-del"
                      :disabled="sedangAjukanBatchMobile"
                      @click="modalTolakBatchMobile = { buka: true, pengajuan: p, catatan: '' }"
                    >
                      ✕ Tolak
                    </button>
                  </div>
                </div>
                <BarPaginasiMobile
                  :hasil-paginasi="pagMobile('kabid-antrean', daftarPengajuanDiajukanMobile, 4)"
                  label-satuan="pengajuan"
                  @ganti-halaman="aturHalMobile('kabid-antrean', $event)"
                />
              </div>
            </div>
          </template>

          <!-- ─── TAB 2: INPUT & TERBITKAN LANGSUNG OLEH KABID (DARURAT) ─── -->
          <template v-else-if="subTabVerifKabidMobile === 'input'">
            <div class="m-kabid-direct-banner">
              ⚡ <strong>Wewenang Langsung Kabid:</strong> Gunakan bila staf berhalangan atau perlu koreksi cepat. Harga yang diterbitkan langsung tayang ke publik tanpa menunggu antrean.
            </div>

            <div class="m-staf-ops-section" style="margin-bottom: 14px;">
              <form @submit.prevent="tambahItemKeranjangKabidMobile" style="display: flex; flex-direction: column; gap: 10px;">
                <div class="m-kabid-filter-row">
                  <div class="s-field">
                    <label>Pilih Pasar *</label>
                    <select
                      v-model="formInputKabidMobile.nama_pasar"
                      class="m-role-select"
                      style="width: 100%;"
                      @change="keranjangInputKabidMobile = []"
                    >
                      <option value="">-- Pilih Pasar --</option>
                      <option v-for="p in daftarPasar" :key="p" :value="p">{{ p }}</option>
                    </select>
                  </div>
                  <div class="s-field">
                    <label>Tanggal *</label>
                    <input v-model="tanggalInputKabidMobile" type="date" />
                  </div>
                </div>

                <div class="s-field">
                  <label>Jenis Komoditas</label>
                  <select
                    v-model="jenisInputKabidMobile"
                    class="m-role-select"
                    style="width: 100%;"
                    @change="formInputKabidMobile.nama_komoditas = ''"
                  >
                    <option value="Semua">Semua Jenis Komoditas</option>
                    <option v-for="kat in daftarJenisKabidMobile" :key="kat" :value="kat">{{ kat }}</option>
                  </select>
                </div>

                <div class="s-field">
                  <label>Nama Komoditas *</label>
                  <select
                    class="m-role-select"
                    style="width: 100%;"
                    :value="formInputKabidMobile.nama_komoditas"
                    @change="pilihKomoditasInputKabidMobile(($event.target as HTMLSelectElement).value)"
                  >
                    <option value="">-- Pilih Nama Komoditas --</option>
                    <optgroup v-for="grup in grupKomoditasKabidMobile" :key="grup.kelompok" :label="`🌾 ${grup.kelompok}`">
                      <option v-for="k in grup.items" :key="k.nama_komoditas" :value="k.nama_komoditas">
                        {{ k.nama_komoditas }} ({{ formatSatuanTampil(k.satuan_bawaan) }})
                      </option>
                    </optgroup>
                  </select>
                </div>

                <div class="m-kabid-filter-row">
                  <div class="s-field">
                    <label>Satuan</label>
                    <select v-model="formInputKabidMobile.satuan" class="m-role-select" style="width: 100%;">
                      <option v-for="sat in Array.from(new Set([...daftarSatuan.map(s => formatSatuanTampil(s)), formatSatuanTampil(formInputKabidMobile.satuan)].filter(Boolean)))" :key="sat" :value="sat">
                        {{ sat }}
                      </option>
                    </select>
                  </div>
                  <div class="s-field">
                    <label>Harga (Rp) *</label>
                    <input
                      type="text"
                      inputmode="numeric"
                      placeholder="15000"
                      :value="formInputKabidMobile.harga"
                      @keydown="hanyaBolehAngka"
                      @input="formInputKabidMobile.harga = ($event.target as HTMLInputElement).value.replace(/[^0-9]/g, '')"
                    />
                  </div>
                </div>

                <div v-if="formInputKabidMobile.nama_komoditas && formInputKabidMobile.nama_pasar" class="m-pengajuan-ref-box">
                  <template v-if="hargaPatokanKabidMobile">
                    <span>Terbit saat ini: <strong>{{ formatRupiah(hargaPatokanKabidMobile.harga) }}</strong></span>
                    <button
                      type="button"
                      class="m-btn-hybrid-load"
                      @click="formInputKabidMobile.harga = String(Math.round(Number(hargaPatokanKabidMobile.harga) || 0))"
                    >
                      Pakai
                    </button>
                  </template>
                  <span v-else>✨ Belum ada harga terbit di pasar ini.</span>
                </div>

                <div class="m-kabid-export-btns">
                  <button type="submit" class="m-btn-p-tambah" :disabled="sedangAjukanBatchMobile">
                    ➕ Tambah
                  </button>
                  <button
                    type="button"
                    class="m-kabid-btn-bulk"
                    :disabled="sedangAjukanBatchMobile || itemValidKabidMobile.length === 0"
                    @click="terbitkanLangsungKabidMobile"
                  >
                    {{ sedangAjukanBatchMobile ? '⏳...' : `✓ Terbitkan (${itemValidKabidMobile.length})` }}
                  </button>
                </div>
              </form>
            </div>

            <!-- Keranjang Siap Terbit Langsung -->
            <div class="m-staf-ops-section">
              <div class="m-staf-sec-head">
                <div>
                  <h3>📋 Daftar Siap Terbit ({{ keranjangInputKabidMobile.length }})</h3>
                  <small>{{ formInputKabidMobile.nama_pasar || 'Pilih pasar di atas' }}</small>
                </div>
                <button
                  type="button"
                  class="m-btn-hybrid-load"
                  :disabled="!formInputKabidMobile.nama_pasar || sedangAjukanBatchMobile"
                  @click="muatHargaPasarKabidMobile"
                >
                  ⚡ Muat Harga Pasar
                </button>
              </div>

              <div v-if="keranjangInputKabidMobile.length === 0" class="m-empty-box">
                Belum ada komoditas di daftar. Klik <strong>➕ Tambah</strong> atau <strong>⚡ Muat Harga Pasar</strong>.
              </div>
              <div v-else class="m-staf-market-list">
                <div v-for="row in keranjangInputKabidMobile" :key="row.tempId" class="m-staf-sub-card">
                  <div class="m-staf-sub-top">
                    <strong>{{ row.nama_komoditas }}</strong>
                    <button
                      type="button"
                      class="m-btn-row-hapus"
                      @click="keranjangInputKabidMobile = keranjangInputKabidMobile.filter(r => r.tempId !== row.tempId)"
                    >
                      Hapus
                    </button>
                  </div>
                  <div class="m-staf-sub-meta">
                    {{ row.kategori }} · {{ row.satuan }}
                    <span v-if="row.harga_lama !== null"> · Lama: {{ formatRupiah(row.harga_lama) }}</span>
                  </div>
                  <div class="s-field" style="margin-top: 6px;">
                    <input
                      type="text"
                      inputmode="numeric"
                      :value="row.harga_usulan"
                      @keydown="hanyaBolehAngka"
                      @input="row.harga_usulan = ($event.target as HTMLInputElement).value.replace(/[^0-9]/g, '')"
                    />
                  </div>
                </div>
              </div>
            </div>
          </template>

          <!-- ─── TAB 3: HARGA TERBIT PUBLIK & RIWAYAT KEPUTUSAN ─── -->
          <template v-else>
            <div class="m-kabid-filter-box">
              <input
                v-model="cariVerifMobile"
                type="text"
                class="m-kabid-filter-input"
                placeholder="🔍 Cari komoditas terbit / pasar..."
              />
              <select v-model="filterPasarVerifMobile" class="m-kabid-filter-select">
                <option value="Semua">📍 Semua Pasar</option>
                <option v-for="p in daftarPasar" :key="p" :value="p">{{ p }}</option>
              </select>
            </div>

            <div v-if="komoditasTerbitTersaringMobile.length === 0" class="m-empty-box" style="margin-bottom: 14px;">
              Tidak ada komoditas terbit sesuai pencarian/filter saat ini.
            </div>
            <div v-else class="m-verif-cards-list" style="margin-bottom: 14px;">
              <div v-for="item in pagMobile('kabid-terbit', komoditasTerbitTersaringMobile, 8).items" :key="item.id" class="m-verif-card border-terbit">
                <div class="m-verif-top">
                  <span class="m-badge-status badge-terbit">✓ Terbit di Publik</span>
                  <span class="m-verif-date">📅 {{ item.tanggal_penetapan || '-' }}</span>
                </div>
                <div class="m-verif-main">
                  <h4 class="m-verif-name">{{ item.nama_komoditas }}</h4>
                  <div class="m-verif-detail-row">
                    <span>📦 {{ item.kategori || 'Bahan Pokok' }}</span>
                    <span>📍 {{ item.nama_pasar }}</span>
                    <span>⚖️ {{ formatSatuanTampil(item.satuan) }}</span>
                  </div>
                  <div class="m-verif-price">
                    {{ formatRupiah(item.harga) }} <small>/ {{ formatSatuanTampil(item.satuan) }}</small>
                  </div>
                </div>
                <div class="m-verif-actions">
                  <button type="button" class="btn-m-edit" @click="bukaModalEditKabid(item)">✏️ Ubah</button>
                  <button type="button" class="btn-m-del" @click="hapusItem(item)">🗑️ Hapus</button>
                </div>
              </div>
              <BarPaginasiMobile
                :hasil-paginasi="pagMobile('kabid-terbit', komoditasTerbitTersaringMobile, 8)"
                label-satuan="harga terbit"
                @ganti-halaman="aturHalMobile('kabid-terbit', $event)"
              />
            </div>

            <!-- Riwayat Keputusan Verifikasi -->
            <div class="m-staf-ops-section">
              <div class="m-staf-sec-head">
                <div>
                  <h3>🗂️ Riwayat Keputusan Verifikasi ({{ daftarKeputusanVerifMobile.length }})</h3>
                  <small>Pengajuan harga pangan disetujui, ditolak, atau terbit langsung Kabid</small>
                </div>
              </div>
              <div v-if="daftarKeputusanVerifMobile.length === 0" class="m-empty-box">
                Belum ada riwayat keputusan verifikasi pengajuan harga pangan.
              </div>
              <div v-else class="m-staf-market-list">
                <div v-for="p in pagMobile('kabid-riwayat-verif', daftarKeputusanVerifMobile, 4).items" :key="p.id" class="m-staf-sub-card">
                  <div class="m-staf-sub-top">
                    <strong>📍 {{ p.nama_pasar }}</strong>
                    <span :class="['m-staf-batch-pill', p.status === 'Diverifikasi' ? 'st-diverifikasi' : 'st-ditolak']">
                      {{ p.status === 'Diverifikasi' ? 'Disetujui' : 'Ditolak' }}
                    </span>
                  </div>
                  <div class="m-staf-sub-meta">
                    📅 {{ p.tanggal_tampil }} · 👤 {{ p.nama_petugas }} · {{ p.items?.length || 0 }} komoditas
                  </div>
                  <div v-if="p.catatan_verifikasi" class="m-staf-sub-meta is-clamped" style="color: #475569;">
                    Catatan: "{{ p.catatan_verifikasi }}"
                  </div>
                  <div style="margin-top: 6px;">
                    <button type="button" class="btn-m-edit" style="width: 100%;" @click="detailPengajuanBatchMobile = p">
                      👁️ Lihat Rincian Pengajuan
                    </button>
                  </div>
                </div>
                <BarPaginasiMobile
                  :hasil-paginasi="pagMobile('kabid-riwayat-verif', daftarKeputusanVerifMobile, 4)"
                  label-satuan="riwayat"
                  @ganti-halaman="aturHalMobile('kabid-riwayat-verif', $event)"
                />
              </div>
            </div>
          </template>
        </div>

        <!-- SUB-VIEW E: LAPORAN RESMI BIDANG PANGAN (KHUSUS KABID — HARGA & GPM, EXCEL .xlsx + PDF) -->
        <div v-if="menuPetugas === 'laporan'" class="staff-view-container">
          <div class="staff-heading-area">
            <h1 class="staff-view-title">Laporan Bidang Pangan</h1>
          </div>

          <!-- Sub-tab Harga Pangan vs Pelaksanaan GPM -->
          <div class="m-verif-tabs" style="margin-bottom: 12px;">
            <button
              type="button"
              :class="['m-verif-tab', subTabLaporanKabidMobile === 'harga' ? 'active' : '']"
              @click="subTabLaporanKabidMobile = 'harga'"
            >
              🏷️ Harga Pangan ({{ semuaKomoditas.length }})
            </button>
            <button
              type="button"
              :class="['m-verif-tab', subTabLaporanKabidMobile === 'gpm' ? 'active' : '']"
              @click="subTabLaporanKabidMobile = 'gpm'"
            >
              🎟️ Pelaksanaan GPM ({{ semuaAcaraGPM.length }})
            </button>
          </div>

          <!-- // Modul: TAB 1 LAPORAN HARGA PANGAN KABID & SUPERADMIN (FILTER BERTINGKAT PUBLIK + GENERATE ON-DEMAND) -->
          <template v-if="subTabLaporanKabidMobile === 'harga'">
            <div class="m-kabid-filter-box m-lap-cascade-box">
              <input
                v-model="filterLaporanHargaMobile.pencarian"
                type="text"
                class="m-kabid-filter-input"
                placeholder="🔍 Cari komoditas, varian, sinonim (beras, rica, goroho)..."
              />

              <div class="m-lap-section-lbl">🌾 Komoditas (Kategori → Kelompok → Jenis)</div>
              <select
                v-model="filterLaporanHargaMobile.kategori"
                class="m-kabid-filter-select"
                @change="filterLaporanHargaMobile.kelompok = 'Semua'; filterLaporanHargaMobile.varian = 'Semua'"
              >
                <option v-for="kat in daftarKategoriList" :key="kat.key" :value="kat.key">
                  {{ kat.key === 'Semua' ? 'Semua Kategori' : kat.label }} ({{ statistikKategoriLaporanKabidMobile[kat.key] ?? 0 }})
                </option>
              </select>
              <div class="m-kabid-filter-row">
                <select
                  v-model="filterLaporanHargaMobile.kelompok"
                  class="m-kabid-filter-select"
                  :disabled="daftarKelompokLaporanKabidMobile.length === 0"
                  @change="filterLaporanHargaMobile.varian = 'Semua'"
                >
                  <option value="Semua">Semua Kelompok ({{ daftarKelompokLaporanKabidMobile.length }})</option>
                  <option v-for="k in daftarKelompokLaporanKabidMobile" :key="k.kelompok" :value="k.kelompok">
                    {{ k.kelompok }} ({{ k.jumlahVarian }})
                  </option>
                </select>
                <select
                  v-model="filterLaporanHargaMobile.varian"
                  class="m-kabid-filter-select"
                  :disabled="daftarVarianLaporanKabidMobile.length === 0"
                >
                  <option value="Semua">Semua Jenis ({{ daftarVarianLaporanKabidMobile.length }})</option>
                  <option v-for="v in daftarVarianLaporanKabidMobile" :key="v.kunci" :value="v.kunci">
                    {{ v.nama_komoditas }}
                  </option>
                </select>
              </div>

              <div class="m-lap-section-lbl">📍 Wilayah (Kecamatan → Pasar) &amp; Status</div>
              <div class="m-kabid-filter-row">
                <select
                  v-model="filterLaporanHargaMobile.kecamatan"
                  class="m-kabid-filter-select"
                  @change="filterLaporanHargaMobile.pasarTerpilih = []"
                >
                  <option value="Semua">🏘️ Semua Kecamatan ({{ daftarKecamatanLaporanKabidMobile.length }})</option>
                  <option v-for="k in daftarKecamatanLaporanKabidMobile" :key="k.kecamatan" :value="k.kecamatan">
                    Kec. {{ k.kecamatan }} ({{ k.jumlahPasar }})
                  </option>
                </select>
                <select
                  :value="filterLaporanHargaMobile.pasarTerpilih[0] || 'Semua'"
                  class="m-kabid-filter-select"
                  @change="pilihPasarTunggalLaporanKabidMobile(($event.target as HTMLSelectElement).value)"
                >
                  <option value="Semua">🏪 Semua Pasar ({{ daftarPasarDiKecLaporanKabidMobile.length }})</option>
                  <option v-for="p in daftarPasarDiKecLaporanKabidMobile" :key="p.nama_pasar" :value="p.nama_pasar">
                    {{ p.nama_pasar }}
                  </option>
                </select>
              </div>
              <div class="m-kabid-filter-row">
                <select v-model="filterLaporanHargaMobile.status" class="m-kabid-filter-select">
                  <option value="Terbit">✅ Status: Terbit</option>
                  <option value="Draft">📝 Status: Draf</option>
                  <option value="Semua">🔖 Semua Status</option>
                </select>
                <select v-model="filterLaporanHargaMobile.urutkan" class="m-kabid-filter-select">
                  <option value="abjad">🔤 Komoditas (A–Z)</option>
                  <option value="termurah">⬇️ Termurah → Termahal</option>
                  <option value="termahal">⬆️ Termahal → Termurah</option>
                </select>
              </div>

              <div v-if="filterLaporanKabidBerubahMobile" class="m-lap-stale-note">
                ⚠️ Filter berubah ({{ kandidatLaporanHargaKabidMobile.length }} data cocok) — sentuh <strong>Perbarui Laporan</strong>.
              </div>

              <div class="m-lap-gen-actions">
                <button type="button" class="m-lap-btn-reset" @click="resetLaporanHargaKabidMobile">
                  ↺ Kosongkan
                </button>
                <button type="button" class="m-lap-btn-gen" @click="generateLaporanHargaKabidMobile">
                  {{ laporanHargaSudahGenerateMobile
                    ? `🔄 Perbarui (${kandidatLaporanHargaKabidMobile.length})`
                    : `⚡ Generate Laporan (${kandidatLaporanHargaKabidMobile.length})` }}
                </button>
              </div>
            </div>

            <div v-if="!laporanHargaSudahGenerateMobile" class="m-lap-empty-prompt">
              <div style="font-size: 2rem;">📑</div>
              <h4>Laporan Belum Digenerate</h4>
              <p>Pilih filter komoditas dan wilayah pasar di atas terlebih dahulu, lalu tekan <strong>⚡ Generate Laporan</strong> agar tampilan tidak penuh sekaligus.</p>
              <button type="button" class="m-lap-btn-gen" style="width: 100%;" @click="generateLaporanHargaKabidMobile">
                ⚡ Generate Laporan Sekarang ({{ kandidatLaporanHargaKabidMobile.length }} Data)
              </button>
            </div>

            <template v-else>
              <div class="staff-stats-grid">
                <div class="stat-box-card">
                  <div class="stat-val">{{ daftarLaporanHargaTerfilterMobile.length }}</div>
                  <div class="stat-lbl">Data Digenerate</div>
                  <div class="stat-sub">dari {{ semuaKomoditas.length }} total</div>
                </div>
                <div class="stat-box-card">
                  <div class="stat-val" style="color: #8b1e1e; font-size: 1.05rem;">{{ formatRupiah(rataHargaLaporanMobile) }}</div>
                  <div class="stat-lbl">Rata-Rata Harga</div>
                  <div class="stat-sub">komoditas terpilih</div>
                </div>
              </div>

              <div class="m-export-box">
                <div class="m-kabid-export-btns">
                  <button
                    type="button"
                    class="btn-m-export-csv"
                    :disabled="daftarLaporanHargaTerfilterMobile.length === 0"
                    @click="unduhLaporanPanganKabid"
                  >
                    📊 Unduh Excel (.xlsx)
                  </button>
                  <button
                    type="button"
                    class="btn-m-export-pdf"
                    :disabled="daftarLaporanHargaTerfilterMobile.length === 0"
                    @click="cetakLaporanPanganKabidMobile"
                  >
                    🖨️ Cetak / PDF
                  </button>
                </div>
                <p class="export-hint">Excel (.xlsx) berisi 2 lembar: Laporan Harga Pangan + Ringkasan per Pasar dengan format Rupiah asli.</p>
              </div>

              <div class="m-report-table-card">
                <h3 style="font-size: 0.9rem; margin: 0 0 10px 0; color: #1e293b;">
                  Pratinjau Data Laporan ({{ daftarLaporanHargaTerfilterMobile.length }}):
                </h3>
                <div v-if="daftarLaporanHargaTerfilterMobile.length === 0" class="m-empty-box">
                  Tidak ada data harga pangan sesuai filter yang dipilih.
                </div>
                <div v-else class="m-report-rows">
                  <div v-for="(item, idx) in pagMobile('kabid-lap-harga', daftarLaporanHargaTerfilterMobile, 10).items" :key="item.id || idx" class="m-report-row">
                    <div class="m-rep-num">{{ pagMobile('kabid-lap-harga', daftarLaporanHargaTerfilterMobile, 10).indeksMulai + idx }}</div>
                    <div class="m-rep-info">
                      <strong>{{ item.nama_komoditas }}</strong>
                      <span>{{ item.nama_pasar }} · {{ item.kategori }} · {{ item.tanggal_penetapan || '-' }}</span>
                      <span class="m-rep-badge" :class="(item.status || '').toLowerCase() === 'draft' ? 'draft' : 'terbit'">
                        {{ (item.status || '').toLowerCase() === 'draft' ? 'Draf' : (item.status || 'Terbit') }}
                      </span>
                    </div>
                    <div class="m-rep-price">
                      <strong>{{ formatRupiah(item.harga) }}</strong>
                      <span>/ {{ formatSatuanTampil(item.satuan) }}</span>
                    </div>
                  </div>
                  <BarPaginasiMobile
                    :hasil-paginasi="pagMobile('kabid-lap-harga', daftarLaporanHargaTerfilterMobile, 10)"
                    label-satuan="baris"
                    @ganti-halaman="aturHalMobile('kabid-lap-harga', $event)"
                  />
                </div>
              </div>
            </template>
          </template>

          <!-- TAB 2: LAPORAN PELAKSANAAN GPM -->
          <template v-else>
            <div class="m-kabid-filter-box">
              <div class="m-kabid-filter-row">
                <select v-model="filterLaporanGPMKabidMobile.periode" class="m-kabid-filter-select">
                  <option value="bulan_ini">📅 Bulan Ini</option>
                  <option value="tahun_ini">📆 Tahun {{ ringkasanBerandaKabidMobile.tahunBerjalan }}</option>
                  <option value="semua">🗂️ Semua Periode</option>
                </select>
                <select v-model="filterLaporanGPMKabidMobile.kecamatan" class="m-kabid-filter-select">
                  <option value="Semua">📍 Semua Kecamatan</option>
                  <option v-for="k in daftarKecamatanLaporanGPMMobile" :key="k" :value="k">{{ k }}</option>
                </select>
                <select v-model="filterLaporanGPMKabidMobile.status" class="m-kabid-filter-select">
                  <option value="Semua">🔖 Semua Status</option>
                  <option value="Aktif">Aktif</option>
                  <option value="Selesai">Selesai</option>
                </select>
              </div>
            </div>

            <div class="staff-stats-grid">
              <div class="stat-box-card">
                <div class="stat-val">{{ ringkasanLaporanGPMMobile.totalTitik }}</div>
                <div class="stat-lbl">Titik GPM</div>
                <div class="stat-sub">{{ berandaKabidMobileService.labelPeriode(filterLaporanGPMKabidMobile.periode) }}</div>
              </div>
              <div class="stat-box-card">
                <div class="stat-val" style="color: #166534;">{{ ringkasanLaporanGPMMobile.persenSerapan }}%</div>
                <div class="stat-lbl">Serapan Kuota</div>
                <div class="stat-sub">{{ ringkasanLaporanGPMMobile.totalHadir }}/{{ ringkasanLaporanGPMMobile.totalKuota }} hadir</div>
              </div>
            </div>

            <div class="m-export-box">
              <div class="m-kabid-export-btns">
                <button
                  type="button"
                  class="btn-m-export-csv"
                  :disabled="daftarLaporanGPMTerfilterMobile.length === 0"
                  @click="unduhLaporanGPMKabidMobile"
                >
                  📊 Excel GPM (.xlsx)
                </button>
                <button
                  type="button"
                  class="btn-m-export-pdf"
                  :disabled="daftarLaporanGPMTerfilterMobile.length === 0"
                  @click="cetakLaporanGPMKabidMobile"
                >
                  🖨️ Cetak PDF GPM
                </button>
              </div>
              <p class="export-hint">Excel (.xlsx) berisi 2 lembar: Rekap Pelaksanaan GPM + Ringkasan per Kecamatan.</p>
            </div>

            <div class="m-report-table-card">
              <h3 style="font-size: 0.9rem; margin: 0 0 10px 0; color: #1e293b;">
                Pratinjau Pelaksanaan GPM ({{ daftarLaporanGPMTerfilterMobile.length }}):
              </h3>
              <div v-if="daftarLaporanGPMTerfilterMobile.length === 0" class="m-empty-box">
                Tidak ada kegiatan GPM sesuai periode/filter yang dipilih.
              </div>
              <div v-else class="m-report-rows">
                <div v-for="(g, idx) in pagMobile('kabid-lap-gpm', daftarLaporanGPMTerfilterMobile, 5).items" :key="g.id || idx" class="m-report-row">
                  <div class="m-rep-num">{{ pagMobile('kabid-lap-gpm', daftarLaporanGPMTerfilterMobile, 5).indeksMulai + idx }}</div>
                  <div class="m-rep-info">
                    <strong>{{ g.nama_acara }}</strong>
                    <span>📍 {{ g.lokasi }} ({{ g.kecamatan }}) · 📅 {{ g.tanggal }}</span>
                    <span class="m-rep-badge" :class="String(g.status || '').toLowerCase() === 'selesai' ? 'terbit' : 'draft'">
                      {{ g.status }}
                    </span>
                  </div>
                  <div class="m-rep-price">
                    <strong>{{ g.terlayani }}/{{ g.target_kuota }}</strong>
                    <span>Hadir ({{ paginasiAdminMobileService.formatPersenRealisasi(g.terlayani, g.target_kuota) }})</span>
                  </div>
                </div>
                <BarPaginasiMobile
                  :hasil-paginasi="pagMobile('kabid-lap-gpm', daftarLaporanGPMTerfilterMobile, 5)"
                  label-satuan="kegiatan"
                  @ganti-halaman="aturHalMobile('kabid-lap-gpm', $event)"
                />
              </div>
            </div>
          </template>
        </div>

        <!-- SUB-VIEW F: SUPERVISI MENU CEK GPM (ADMIN — TAB AKTIF VS ARSIP JELAS + PAGINASI) -->
        <div v-if="menuPetugas === 'cek-gpm'" class="staff-view-container">
          <div class="staff-heading-area">
            <h1 class="staff-view-title">🔍 Cek GPM &amp; Arsip</h1>
            <p class="staff-view-desc">Pantau agenda GPM aktif dan arsip kegiatan selesai secara terpisah beserta data warga &amp; Excel (.xlsx)</p>
          </div>

          <!-- TAB PEMISAH AKTIF (BAWAAN) VS ARSIP -->
          <div class="m-verif-tabs" style="margin-bottom: 10px;">
            <button
              type="button"
              :class="['m-verif-tab', filterCekGpmMobile.status === 'Aktif' ? 'active' : '']"
              @click="filterCekGpmMobile.status = 'Aktif'; halamanCekGpmMobile = 1"
            >
              🟢 Sedang Aktif ({{ ringkasanGlobalCekGpmMobile.jumlahAktif }})
            </button>
            <button
              type="button"
              :class="['m-verif-tab', filterCekGpmMobile.status === 'Selesai' ? 'active' : '']"
              @click="filterCekGpmMobile.status = 'Selesai'; halamanCekGpmMobile = 1"
            >
              📦 Arsip Selesai ({{ ringkasanGlobalCekGpmMobile.jumlahArsip }})
            </button>
          </div>

          <div class="m-kabid-filter-box">
            <input
              v-model="filterCekGpmMobile.pencarian"
              type="text"
              class="m-kabid-filter-input"
              placeholder="🔍 Cari kegiatan, lokasi, atau kecamatan..."
              @input="halamanCekGpmMobile = 1"
            />
            <div class="m-kabid-filter-row">
              <select v-model="filterCekGpmMobile.kecamatan" class="m-kabid-filter-select" @change="halamanCekGpmMobile = 1">
                <option value="Semua">📍 Semua Kecamatan</option>
                <option v-for="k in daftarKecamatanGPMKadisMobile" :key="k" :value="k">{{ k }}</option>
              </select>
            </div>
            <!-- // Modul: Filter Rentang Waktu & Unduh Excel Massal (Admin Cek GPM Mobile) -->
            <div class="m-riwayat-presets" style="margin-top: 8px;">
              <button
                v-for="p in [
                  { key: 'semua', label: 'Semua' },
                  { key: '7hari', label: '7 Hari' },
                  { key: '30hari', label: '30 Hari' },
                  { key: 'bulan_ini', label: 'Bulan Ini' }
                ]"
                :key="p.key"
                type="button"
                :class="['m-riwayat-preset-btn', (filterCekGpmMobile.presetTanggal || 'semua') === p.key ? 'active' : '']"
                @click="pilihPresetCekGpmMobile(p.key as any)"
              >
                {{ p.label }}
              </button>
            </div>
            <div class="m-riwayat-date-row" style="margin-top: 6px;">
              <label class="m-riwayat-date-field">
                <span>Dari</span>
                <input
                  v-model="filterCekGpmMobile.tanggalMulai"
                  type="date"
                  @change="filterCekGpmMobile.presetTanggal = 'kustom'; halamanCekGpmMobile = 1"
                />
              </label>
              <label class="m-riwayat-date-field">
                <span>Sampai</span>
                <input
                  v-model="filterCekGpmMobile.tanggalAkhir"
                  type="date"
                  @change="filterCekGpmMobile.presetTanggal = 'kustom'; halamanCekGpmMobile = 1"
                />
              </label>
            </div>
            <div class="m-riwayat-batch-row" style="margin-top: 8px;">
              <button
                type="button"
                class="m-riwayat-batch-excel-btn"
                :disabled="sedangEksporBanyakCekGpmMobile || daftarCekGpmTerfilterMobile.length === 0"
                @click="unduhBanyakCekGpmMobile()"
              >
                {{ sedangEksporBanyakCekGpmMobile
                  ? '⏳ Menyiapkan Excel...'
                  : (filterCekGpmMobile.tanggalMulai || filterCekGpmMobile.tanggalAkhir)
                    ? `📥 Unduh Rentang Excel (.xlsx) (${daftarCekGpmTerfilterMobile.length})`
                    : `📥 Unduh Semua Excel (.xlsx) (${daftarCekGpmTerfilterMobile.length})` }}
              </button>
              <button
                v-if="filterCekGpmMobile.tanggalMulai || filterCekGpmMobile.tanggalAkhir"
                type="button"
                class="m-riwayat-reset-btn"
                @click="pilihPresetCekGpmMobile('semua')"
              >
                ✕
              </button>
            </div>
          </div>

          <div class="staff-stats-grid" style="margin-bottom: 10px;">
            <div class="stat-box-card">
              <div class="stat-val">{{ ringkasanCekGpmMobile.totalSemua }}</div>
              <div class="stat-lbl">Titik GPM</div>
              <div class="stat-sub">{{ ringkasanCekGpmMobile.jumlahAktif }} aktif · {{ ringkasanCekGpmMobile.jumlahArsip }} arsip</div>
            </div>
            <div class="stat-box-card">
              <div class="stat-val" style="color: #166534;">{{ ringkasanCekGpmMobile.totalHadir }}/{{ ringkasanCekGpmMobile.totalKuota }}</div>
              <div class="stat-lbl">Realisasi Hadir</div>
              <div class="stat-sub">kuota {{ ringkasanCekGpmMobile.labelPersenKuota }} · hadir {{ ringkasanCekGpmMobile.labelPersenDaftar }}</div>
            </div>
          </div>

          <div v-if="daftarCekGpmTerfilterMobile.length === 0" class="m-empty-box">
            <div>
              {{ filterCekGpmMobile.status === 'Aktif'
                ? 'Tidak ada kegiatan GPM aktif saat ini.'
                : 'Tidak ada arsip kegiatan GPM yang sesuai filter.' }}
            </div>
            <button
              v-if="filterCekGpmMobile.status === 'Aktif' && ringkasanGlobalCekGpmMobile.jumlahArsip > 0"
              type="button"
              class="btn-m-super-csv"
              style="margin-top: 10px; background: #8b1e1e; width: auto; padding: 8px 16px;"
              @click="filterCekGpmMobile.status = 'Selesai'; halamanCekGpmMobile = 1"
            >
              📦 Lihat Arsip Selesai ({{ ringkasanGlobalCekGpmMobile.jumlahArsip }})
            </button>
          </div>

          <div v-else class="m-supervisi-cards">
            <div
              v-for="acara in hasilPaginasiCekGpmMobile.items"
              :key="acara.id"
              :class="['m-supervisi-card', acara.status === 'Aktif' ? 'is-active-border' : 'is-archive-border']"
            >
              <div class="m-super-header">
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 6px; flex-wrap: wrap;">
                  <span class="m-super-badge">📍 {{ acara.kecamatan }}</span>
                  <span :class="['m-staf-batch-pill', acara.status === 'Selesai' ? 'st-diverifikasi' : 'st-diajukan']">
                    {{ acara.status === 'Selesai' ? '📦 Arsip Selesai' : '🟢 Aktif' }} · {{ paginasiAdminMobileService.formatPersenRealisasi(acara.terlayani, acara.target_kuota) }}
                  </span>
                </div>
                <h3>{{ acara.nama_acara }}</h3>
                <p class="m-super-loc">🏢 {{ acara.lokasi }}</p>
                <p class="m-super-time">📅 {{ jadwalGPMMobileService.formatTanggalID(acara.tanggal) }} · {{ acara.jam_mulai || '08:00' }}–{{ acara.jam_selesai || '14:00' }} WITA</p>
                <p class="m-super-time" style="color: #334155; font-weight: 700;">
                  {{ jadwalGPMMobileService.ambilInfoModePendaftaran(acara.mode_pendaftaran).labelRingkas }}
                  <template v-if="acara.mode_pendaftaran !== 'langsung' && acara.batas_hadir">
                    · <span style="color: #991b1b;">⏱️ Batas Daring: {{ acara.batas_hadir }} WITA</span>
                  </template>
                </p>
              </div>

              <div class="m-super-quota-section">
                <div class="quota-progress-labels">
                  <span>Hadir / Kuota: <strong>{{ acara.terlayani }} / {{ acara.target_kuota }} {{ acara.satuan_penerima }}</strong></span>
                  <span>{{ paginasiAdminMobileService.formatPersenRealisasi(acara.terlayani, acara.target_kuota) }}</span>
                </div>
                <div class="quota-progress-bar">
                  <div class="quota-progress-fill" :style="{ width: (acara.terlayani > 0 ? Math.max(4, acara.persenSerapan) : 0) + '%' }"></div>
                </div>
              </div>

              <div class="m-super-stats-row">
                <div class="super-stat-col">
                  <span class="lbl">Kuota ({{ acara.satuan_penerima }})</span>
                  <strong>{{ acara.target_kuota }}</strong>
                </div>
                <div class="super-stat-col">
                  <span class="lbl">Terdaftar</span>
                  <strong style="color: #1d4ed8;">{{ acara.terdaftar }}</strong>
                </div>
                <div class="super-stat-col">
                  <span class="lbl">Hadir</span>
                  <strong style="color: #166534;">{{ acara.terlayani }}</strong>
                </div>
                <div v-if="acara.total_hangus > 0" class="super-stat-col">
                  <span class="lbl">Hangus</span>
                  <strong style="color: #991b1b;">{{ acara.total_hangus }}</strong>
                </div>
              </div>

              <div class="m-super-actions" style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px;">
                <button type="button" class="btn-m-super-csv" style="background: #8b1e1e;" @click="bukaDetailWargaMobile(acara)">
                  👥 Warga ({{ acara.terdaftar }})
                </button>
                <button type="button" class="btn-m-super-csv" style="background: #166534;" @click="unduhRekapAcaraMobile(acara)">
                  📊 Excel (.xlsx)
                </button>
              </div>
            </div>

            <div v-if="hasilPaginasiCekGpmMobile.totalHalaman > 1" class="m-admin-pager-bar">
              <button
                type="button"
                class="m-admin-page-btn"
                :disabled="hasilPaginasiCekGpmMobile.halamanAman <= 1"
                @click="halamanCekGpmMobile = Math.max(1, hasilPaginasiCekGpmMobile.halamanAman - 1)"
              >
                ← Prev
              </button>
              <span>Hal {{ hasilPaginasiCekGpmMobile.halamanAman }} / {{ hasilPaginasiCekGpmMobile.totalHalaman }}</span>
              <button
                type="button"
                class="m-admin-page-btn"
                :disabled="hasilPaginasiCekGpmMobile.halamanAman >= hasilPaginasiCekGpmMobile.totalHalaman"
                @click="halamanCekGpmMobile = Math.min(hasilPaginasiCekGpmMobile.totalHalaman, hasilPaginasiCekGpmMobile.halamanAman + 1)"
              >
                Next →
              </button>
            </div>
          </div>
        </div>

        <!-- SUB-VIEW G1: MASTER KOMODITAS & SATUAN (KHUSUS ADMIN & SUPERADMIN) -->
        <div v-if="menuPetugas === 'master-komoditas'" class="staff-view-container">
          <div class="staff-heading-area">
            <h1 class="staff-view-title">🌾 Master Komoditas &amp; Satuan</h1>
            <p class="staff-view-desc">
              Kelola Komoditas Induk, Varian, Urutan Tampil Publik, Sinonim, dan Satuan per 1 unit. Otomatis tersinkron ke Staf, Kabid, Grafik Tren Kadis, &amp; Publik.
            </p>
          </div>

          <!-- Master Komoditas Resmi (Induk Fleksibel, Varian, Edit & Sinonim) -->
          <div
            id="form-master-komoditas-mobile"
            class="staff-form-panel"
            :style="{ marginBottom: '16px', border: komoditasMasterDieditMobile ? '2px solid #2563eb' : undefined }"
          >
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 6px;">
              <div class="panel-title-row" style="margin: 0;">
                <span class="plus-icon-red">{{ komoditasMasterDieditMobile ? '✏️' : '🌾' }}</span>
                <h3 style="margin: 0;">
                  {{ komoditasMasterDieditMobile ? `Ubah: ${komoditasMasterDieditMobile.nama_komoditas}` : `Master Komoditas Resmi (${daftarMasterKomoditas.length})` }}
                </h3>
              </div>
              <button
                v-if="komoditasMasterDieditMobile"
                type="button"
                class="m-gpm-btn-back"
                @click="batalEditMasterKomoditasMobile"
              >
                ✕ Batal Ubah
              </button>
            </div>

            <p style="font-size: 0.74rem; color: #64748b; margin: 0 0 10px 0;">
              {{
                komoditasMasterDieditMobile
                  ? 'Mengubah nama komoditas otomatis menyinkronkan harga pasar & riwayat grafik Kadis agar histori tetap utuh.'
                  : 'Pilih Komoditas Induk yang ada atau ketuk "+ Induk Baru" untuk menambahkan kelompok induk bebas.'
              }}
            </p>

            <div class="m-mk-form-grid">
              <div class="s-field">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                  <label style="margin: 0;">Komoditas Induk *</label>
                  <button
                    type="button"
                    style="background: none; border: none; color: #8b1e1e; font-size: 0.74rem; font-weight: 800; padding: 0; cursor: pointer;"
                    @click="modeIndukBaruMobile = !modeIndukBaruMobile; if (modeIndukBaruMobile) formKomoditasMasterMobile.kelompok_komoditas = ''"
                  >
                    {{ modeIndukBaruMobile ? '← Pilih Daftar' : '+ Induk Baru' }}
                  </button>
                </div>
                <input
                  v-if="modeIndukBaruMobile || daftarKelompokIndukMasterMobile.length === 0"
                  type="text"
                  v-model="formKomoditasMasterMobile.kelompok_komoditas"
                  placeholder="Ketik induk baru (misal: Sayur, Susu)"
                />
                <select
                  v-else
                  class="s-select-market"
                  :value="daftarKelompokIndukMasterMobile.includes(formKomoditasMasterMobile.kelompok_komoditas) ? formKomoditasMasterMobile.kelompok_komoditas : ''"
                  @change="($event.target as HTMLSelectElement).value === '__BARU__' ? (modeIndukBaruMobile = true, formKomoditasMasterMobile.kelompok_komoditas = '') : (formKomoditasMasterMobile.kelompok_komoditas = ($event.target as HTMLSelectElement).value)"
                >
                  <option value="">-- Pilih Komoditas Induk --</option>
                  <option v-for="kel in daftarKelompokIndukMasterMobile" :key="kel" :value="kel">{{ kel }}</option>
                  <option value="__BARU__">➕ Tambah Komoditas Induk Baru...</option>
                </select>
              </div>

              <div class="s-field">
                <label>Nama Varian Resmi *</label>
                <input
                  type="text"
                  v-model="formKomoditasMasterMobile.nama_komoditas"
                  placeholder="Contoh: Beras Superwin"
                />
              </div>

              <div class="s-row-two">
                <div class="s-field">
                  <label>Kategori Pangan</label>
                  <select v-model="formKomoditasMasterMobile.kategori" class="s-select-market">
                    <option value="Bahan Pokok">Bahan Pokok</option>
                    <option value="Hewani">Hewani</option>
                    <option value="Sayuran">Sayuran</option>
                    <option value="Buah">Buah</option>
                    <option value="Lainnya">Lainnya</option>
                  </select>
                </div>
                <div class="s-field">
                  <label>Satuan Bawaan</label>
                  <select v-model="formKomoditasMasterMobile.satuan_bawaan" class="s-select-market">
                    <option v-for="s in daftarSatuan" :key="s" :value="s">{{ s }}</option>
                  </select>
                </div>
              </div>

              <div class="s-field">
                <label>Urutan Tampil Publik</label>
                <select v-model.number="formKomoditasMasterMobile.prioritas_tampil" class="s-select-market">
                  <option v-for="opsi in OPSI_URUTAN_TAMPIL_PUBLIK" :key="opsi.nilai" :value="opsi.nilai">
                    {{ opsi.label }}
                  </option>
                </select>
              </div>

              <div class="s-field">
                <label>Sinonim Pencarian (pisahkan koma)</label>
                <input
                  type="text"
                  v-model="formKomoditasMasterMobile.kata_kunci"
                  placeholder="Contoh: beras biasa, beras bulog, rica"
                />
              </div>

              <button
                type="button"
                class="btn-m-add"
                :style="{ width: '100%', padding: '11px', background: komoditasMasterDieditMobile ? '#1d4ed8' : undefined }"
                @click="tambahMasterKomoditasBaru"
              >
                {{ komoditasMasterDieditMobile ? '💾 Simpan Perubahan Komoditas' : '➕ Tambah Master Komoditas' }}
              </button>
            </div>

            <input
              v-model="cariMasterKomoditasMobile"
              type="text"
              class="m-kabid-filter-input"
              style="margin: 12px 0 8px 0;"
              placeholder="🔍 Cari varian, kelompok induk, atau sinonim..."
              @input="halamanMasterKomMobile = 1"
            />

            <!-- Chip Filter Kategori Master Komoditas Mobile -->
            <div class="m-quick-cat-strip" style="margin-bottom: 10px;">
              <button
                v-for="kat in ['Semua', 'Bahan Pokok', 'Hewani', 'Sayuran', 'Buah', 'Lainnya']"
                :key="kat"
                type="button"
                :class="['m-quick-cat-pill', filterKategoriMasterKomMobile === kat ? 'active' : '']"
                @click="filterKategoriMasterKomMobile = kat; halamanMasterKomMobile = 1"
              >
                <span>{{ kat }}</span>
              </button>
            </div>

            <div class="m-mk-groups-list">
              <div v-for="grup in hasilPaginasiMasterKomMobile.items" :key="grup.kelompok" class="m-mk-group-card">
                <div class="m-mk-group-head">
                  <strong>🌾 {{ grup.kelompok }}</strong>
                  <span>{{ grup.items.length }} varian</span>
                </div>
                <div class="m-mk-items">
                  <div
                    v-for="k in grup.items"
                    :key="k.nama_komoditas"
                    class="m-mk-item-row"
                    :style="komoditasMasterDieditMobile?.nama_komoditas === k.nama_komoditas ? { background: '#eff6ff', borderColor: '#3b82f6' } : undefined"
                  >
                    <div style="min-width: 0; flex: 1;">
                      <div class="m-mk-item-name">{{ k.nama_komoditas }}</div>
                      <div class="m-mk-item-meta">
                        {{ k.kategori }} • {{ k.satuan_bawaan }} • {{ masterDataMobileService.ambilLabelUrutanTampil(k.prioritas_tampil) }}
                      </div>
                      <div v-if="k.kata_kunci" class="m-mk-item-syn">🔍 {{ k.kata_kunci }}</div>
                    </div>
                    <div style="display: flex; gap: 5px; flex-shrink: 0;">
                      <button
                        type="button"
                        class="btn-m-mk-edit"
                        @click="mulaiEditMasterKomoditasMobile(k)"
                      >
                        ✏️
                      </button>
                      <button
                        type="button"
                        class="btn-m-chip-del"
                        @click="hapusMasterKomoditas(k.nama_komoditas)"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div v-if="hasilPaginasiMasterKomMobile.totalHalaman > 1" class="m-admin-pager-bar">
                <button
                  type="button"
                  class="m-admin-page-btn"
                  :disabled="hasilPaginasiMasterKomMobile.halamanAman <= 1"
                  @click="halamanMasterKomMobile = Math.max(1, hasilPaginasiMasterKomMobile.halamanAman - 1)"
                >
                  ← Prev
                </button>
                <span>
                  Kelompok {{ hasilPaginasiMasterKomMobile.indeksMulai }}–{{ hasilPaginasiMasterKomMobile.indeksAkhir }} / {{ hasilPaginasiMasterKomMobile.totalItem }}
                </span>
                <button
                  type="button"
                  class="m-admin-page-btn"
                  :disabled="hasilPaginasiMasterKomMobile.halamanAman >= hasilPaginasiMasterKomMobile.totalHalaman"
                  @click="halamanMasterKomMobile = Math.min(hasilPaginasiMasterKomMobile.totalHalaman, hasilPaginasiMasterKomMobile.halamanAman + 1)"
                >
                  Next →
                </button>
              </div>
            </div>
          </div>

          <!-- Master Satuan Pangan (Terkunci per 1) -->
          <div class="staff-form-panel">
            <div class="panel-title-row">
              <span class="plus-icon-red">⚖️</span>
              <h3>Master Satuan Pangan — Per 1 Unit ({{ daftarSatuan.length }})</h3>
            </div>
            <p style="font-size: 0.74rem; color: #64748b; margin: 0 0 8px 0;">
              Ketik nama satuan saja (contoh: <strong>KG</strong>, <strong>Liter</strong>, <strong>Baki</strong>, <strong>Ikat</strong>). Sistem otomatis mengunci format per 1 unit.
            </p>
            <div class="m-inline-add-row">
              <input type="text" v-model="inputSatuanBaru" placeholder="Contoh: Liter, Baki, Ikat, Ekor..." @keyup.enter="tambahSatuanBaru" />
              <button type="button" class="btn-m-add" @click="tambahSatuanBaru">+ Tambah</button>
            </div>
            <div class="m-master-list">
              <div v-for="sat in daftarSatuan" :key="sat" class="m-master-chip">
                <span>⚖️ {{ sat }}</span>
                <button type="button" class="btn-m-chip-del" @click="hapusSatuan(sat)">✕</button>
              </div>
            </div>
          </div>
        </div>

        <!-- // Modul: Menu Penandatangan Laporan Resmi Mobile (Admin & Superadmin — Kadis & Kabid) -->
        <div v-if="menuPetugas === 'penandatangan' && isAdmin" class="staff-view-container">
          <div class="staff-heading-area">
            <h1 class="staff-view-title">🖋️ Penandatangan Laporan</h1>
            <p class="staff-view-desc">
              Atur nama lengkap beserta gelar dan NIP Kepala Dinas &amp; Kepala Bidang yang sedang menjabat agar otomatis tercetak pada seluruh laporan resmi.
            </p>
          </div>

          <div v-if="belumMigrasiPenandatanganMobile" class="m-ttd-migrasi-alert">
            <strong>⚠️ Tabel <code>pejabat_penandatangan</code> belum dibuat di Supabase.</strong>
            <p>Pastikan skema tabel <code>pejabat_penandatangan</code> dari <code>backend/database/setup_lengkap_supabase.sql</code> sudah diterapkan di Supabase SQL Editor.</p>
          </div>

          <div v-if="pesanPenandatanganMobile.teks" :class="['m-ttd-feedback', pesanPenandatanganMobile.tipe === 'error' ? 'is-error' : 'is-success']">
            {{ pesanPenandatanganMobile.teks }}
          </div>

          <div class="m-ttd-cards-stack">
            <form
              v-for="slot in ([
                { kode: 'Kadis' as const, judul: 'Kepala Dinas', ikon: '🏛️', sub: 'Tercetak pada Laporan Eksekutif Kepala Dinas (GPM, Harga Terbit, Grafik Tren).' },
                { kode: 'Kabid' as const, judul: 'Kepala Bidang', ikon: '📑', sub: 'Tercetak pada Laporan Bidang Cadangan & Distribusi Pangan serta Rekap GPM.' }
              ])"
              :key="slot.kode"
              class="m-ttd-card"
              @submit.prevent="simpanPenandatanganMobile(slot.kode)"
            >
              <div class="m-ttd-card-head">
                <div class="m-ttd-title-wrap">
                  <span class="m-ttd-ico">{{ slot.ikon }}</span>
                  <div>
                    <h3>{{ slot.judul }}</h3>
                    <small>{{ slot.sub }}</small>
                  </div>
                </div>
                <span :class="['m-ttd-pill', dataPenandatanganMobile[slot.kode]?.nama_lengkap_gelar ? 'is-ready' : 'is-empty']">
                  {{ dataPenandatanganMobile[slot.kode]?.nama_lengkap_gelar ? '✓ Terisi' : 'Kosong' }}
                </span>
              </div>

              <div class="s-field">
                <label>Nama Lengkap beserta Gelar</label>
                <input
                  type="text"
                  v-model="formPenandatanganMobile[slot.kode].nama_lengkap_gelar"
                  @input="penandatanganMobileDirty[slot.kode] = true"
                  placeholder="Contoh: Ir. Nama Pejabat, M.Si"
                />
              </div>

              <div class="s-field">
                <label>NIP Pejabat (18 Digit ASN)</label>
                <input
                  type="text"
                  inputmode="numeric"
                  :value="formPenandatanganMobile[slot.kode].nip"
                  placeholder="Contoh: 19750412 200003 1 004"
                  @input="penandatanganMobileDirty[slot.kode] = true; formPenandatanganMobile[slot.kode].nip = ($event.target as HTMLInputElement).value.replace(/[^0-9\s.-]/g, '').slice(0, 30)"
                />
              </div>

              <div class="s-field">
                <label>Label Jabatan Resmi (Opsional / Plt. / Plh.)</label>
                <input
                  type="text"
                  v-model="formPenandatanganMobile[slot.kode].nama_jabatan"
                  @input="penandatanganMobileDirty[slot.kode] = true"
                  :placeholder="slot.kode === 'Kadis' ? 'Kepala Dinas Pangan Kota Manado' : 'Kepala Bidang Cadangan dan Distribusi Pangan'"
                />
              </div>

              <div class="m-ttd-preview-box">
                <div class="m-ttd-preview-lbl">Pratinjau Kanan Bawah Laporan</div>
                <div class="m-ttd-preview-sheet">
                  <div>Manado, {{ tanggalHariIniIDMobile }}</div>
                  <div class="m-ttd-prev-jab">
                    {{ formPenandatanganMobile[slot.kode].nama_jabatan?.trim() || (slot.kode === 'Kadis' ? 'Kepala Dinas Pangan Kota Manado' : 'Kepala Bidang Cadangan dan Distribusi Pangan') }}
                  </div>
                  <div class="m-ttd-prev-space"></div>
                  <div class="m-ttd-prev-nama">
                    {{ formPenandatanganMobile[slot.kode].nama_lengkap_gelar?.trim() || '( ........................................ )' }}
                  </div>
                  <div class="m-ttd-prev-nip">
                    {{ pejabatPenandatanganMobileService.formatNipTampil(formPenandatanganMobile[slot.kode].nip)
                      ? `NIP. ${pejabatPenandatanganMobileService.formatNipTampil(formPenandatanganMobile[slot.kode].nip)}`
                      : 'NIP. ........................................' }}
                  </div>
                </div>
              </div>

              <button
                type="submit"
                class="m-ttd-save-btn"
                :disabled="sedangSimpanPenandatanganMobile === slot.kode"
              >
                {{ sedangSimpanPenandatanganMobile === slot.kode ? '⏳ Menyimpan...' : `💾 Simpan ${slot.judul}` }}
              </button>
            </form>
          </div>
        </div>

        <!-- SUB-VIEW G2: MASTER PASAR & WILAYAH KOTA MANADO (KHUSUS ADMIN & SUPERADMIN) -->
        <div v-if="menuPetugas === 'master-wilayah'" class="staff-view-container">
          <div class="staff-heading-area">
            <h1 class="staff-view-title">🗺️ Master Pasar &amp; Wilayah</h1>
            <p class="staff-view-desc">
              Kelola daftar pasar tradisional, titik lokasi peta publik, dan daftar kecamatan resmi Kota Manado
            </p>
          </div>

          <!-- Master Pasar Tradisional & Titik Peta Interaktif (Leaflet + Auto-Isi Alamat) -->
          <AdminMasterPasarMobile
            :daftar-pasar-lengkap="daftarPasarLengkap"
            :daftar-kecamatan="daftarKecamatan"
            @data-berubah="handleDataPasarBerubahMobile"
            @pesan-sukses="tampilkanPesanSuksesMobile"
          />

          <!-- Master Kecamatan -->
          <div class="staff-form-panel" style="margin-top: 16px;">
            <div class="panel-title-row">
              <span class="plus-icon-red">🏛️</span>
              <h3>Master Kecamatan Kota Manado ({{ daftarKecamatan.length }})</h3>
            </div>
            <p style="font-size: 0.74rem; color: #64748b; margin: 0 0 8px 0;">
              Acuan wilayah untuk Pasar Tradisional dan penjadwalan lokasi Gerakan Pangan Murah (GPM).
            </p>
            <div class="m-inline-add-row">
              <input type="text" v-model="inputKecamatanBaru" placeholder="Nama kecamatan baru..." @keyup.enter="tambahKecamatanBaru" />
              <button type="button" class="btn-m-add" @click="tambahKecamatanBaru">+ Tambah</button>
            </div>
            <div class="m-master-list">
              <div v-for="kec in daftarKecamatan" :key="kec" class="m-master-chip chip-kecamatan">
                <span>🏛️ {{ kec }}</span>
                <button type="button" class="btn-m-chip-del" @click="hapusKecamatan(kec)">✕</button>
              </div>
            </div>
          </div>
        </div>

        <!-- SUB-VIEW H: KELOLA PENGGUNA SISTEM (ADMIN & SUPERADMIN — RBAC KETAT) -->
        <div v-if="menuPetugas === 'kelola-user'" class="staff-view-container">
          <div class="staff-heading-area">
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap;">
              <div>
                <h1 class="staff-view-title">👥 Kelola Pengguna</h1>
                <p class="staff-view-desc">
                  {{ isSuperadmin ? 'Mode Superadmin: kendali penuh semua peran termasuk Superadmin' : 'Mode Admin: kelola akun Staf, Kabid, Kadis & Admin (Superadmin dilindungi)' }}
                </p>
              </div>
              <button type="button" class="btn-m-add-user" @click="modalTambahUserBuka = true">
                + Tambah Akun
              </button>
            </div>
          </div>

          <div class="m-kabid-filter-box">
            <input
              v-model="filterCariPenggunaMobile"
              type="text"
              class="m-kabid-filter-input"
              placeholder="🔍 Cari nama, nama pengguna, atau surel..."
            />
            <select v-model="filterPeranPenggunaMobile" class="m-kabid-filter-select">
              <option value="Semua">🔖 Semua Peran ({{ daftarSemuaPengguna.length }})</option>
              <option value="Superadmin">Superadmin</option>
              <option value="Admin">Admin</option>
              <option value="Kadis">Kepala Dinas</option>
              <option value="Kabid">Kepala Bidang</option>
              <option value="Staf">Staf</option>
            </select>
          </div>

          <div v-if="daftarPenggunaTerfilterMobile.length === 0" class="m-empty-box">
            Tidak ada akun pengguna yang sesuai pencarian/filter peran.
          </div>

          <div v-else class="m-user-cards-list">
            <div
              v-for="user in pagMobile('admin-users', daftarPenggunaTerfilterMobile, 4).items"
              :key="user.id"
              class="m-user-card"
              :style="user.peran === 'Superadmin' ? { borderColor: '#fcd34d' } : undefined"
            >
              <div class="m-user-card-head">
                <div class="m-user-avatar">
                  <img v-if="user.foto_profil" :src="user.foto_profil" alt="Avatar" class="avatar-fit-circle" />
                  <span v-else>{{ (user.nama ? user.nama.charAt(0) : 'U').toUpperCase() }}</span>
                </div>
                <div class="m-user-head-info">
                  <div class="m-user-title-row">
                    <h4>
                      {{ user.nama }}
                      <span v-if="String(userAktif?.id) === String(user.id)" class="m-self-chip">Anda</span>
                    </h4>
                    <span class="user-role-badge" :class="'role-' + (user.peran || 'Staf').toLowerCase()">
                      {{ user.peran === 'Superadmin' ? '👑 ' : '' }}{{ formatPeranLengkap(user.peran) }}
                    </span>
                  </div>
                  <span class="m-user-sub">{{ user.username }} · {{ user.email }}</span>
                  <span class="m-user-bidang">{{ user.bidang || 'Dinas Pangan Kota Manado' }}</span>
                </div>
              </div>

              <div v-if="user.peran === 'Superadmin' && !isSuperadmin" class="m-user-locked-note">
                🔒 Akun Superadmin dilindungi hierarki hak akses — hanya dapat dikelola oleh Superadmin.
              </div>

              <template v-else>
                <div class="m-user-role-selector-row">
                  <label>Peran:</label>
                  <select
                    :value="user.peran"
                    :disabled="String(userAktif?.id) === String(user.id)"
                    @change="eksekusiUbahPeran(user, ($event.target as any).value)"
                    class="m-role-select"
                  >
                    <option value="Staf">Staf (Petugas Pangan)</option>
                    <option value="Kabid">Kabid (Kepala Bidang)</option>
                    <option value="Kadis">Kadis (Kepala Dinas)</option>
                    <option value="Admin">Admin</option>
                    <option v-if="isSuperadmin" value="Superadmin">Superadmin</option>
                  </select>
                </div>

                <div class="m-user-card-actions">
                  <button type="button" class="btn-m-u-edit" @click="bukaModalUbahProfilUser(user)">
                    👤 Nama
                  </button>
                  <button type="button" class="btn-m-u-edit" @click="bukaModalUbahUsername(user)">
                    ✏️ Nama Pengguna
                  </button>
                  <button type="button" class="btn-m-u-edit" @click="bukaModalUbahEmail(user)">
                    ✉️ Surel
                  </button>
                  <button type="button" class="btn-m-u-pwd" @click="bukaModalResetSandi(user)">
                    🔑 Atur Ulang Sandi
                  </button>
                  <button
                    v-if="String(userAktif?.id) !== String(user.id)"
                    type="button"
                    class="btn-m-u-del"
                    @click="eksekusiHapusUser(user)"
                  >
                    🗑️ Hapus
                  </button>
                </div>
              </template>
            </div>
            <BarPaginasiMobile
              :hasil-paginasi="pagMobile('admin-users', daftarPenggunaTerfilterMobile, 4)"
              label-satuan="akun"
              @ganti-halaman="aturHalMobile('admin-users', $event)"
            />
          </div>
        </div>

        <!-- SUB-VIEW I: GRAFIK TREN PANGAN (KHUSUS KADIS — 100% DATA RIIL RIWAYAT SUPABASE) -->
        <div v-if="menuPetugas === 'grafik-pangan'" class="staff-view-container">
          <div class="staff-heading-area">
            <h1 class="staff-view-title">Grafik Tren Fluktuasi Harga</h1>
            <p class="staff-view-desc">Pemantauan visual pergerakan dan stabilitas harga komoditas pangan Kota Manado dari riwayat resmi basis data</p>
          </div>

          <!-- Filter Selector Kadis (Ketat Sesuai Komoditas, Satuan, Pasar & Periode) -->
          <div class="staff-form-panel">
            <div class="m-kadis-filter-grid">
              <div class="s-field">
                <label>Komoditas &amp; Satuan (Master Admin)</label>
                <select v-model="komoditasTren" @change="muatTrenKadis" :disabled="pilihanKomoditasKadisMobile.semuaNamaValid.length === 0">
                  <option v-if="pilihanKomoditasKadisMobile.semuaNamaValid.length === 0" value="">Belum ada komoditas di Master Admin</option>
                  <template v-else>
                    <optgroup
                      v-for="grup in pilihanKomoditasKadisMobile.grupMaster"
                      :key="grup.kelompok"
                      :label="'🌾 ' + grup.kelompok"
                    >
                      <option v-for="item in grup.items" :key="item.nama" :value="item.nama">
                        {{ item.punyaDataHarga ? `${item.nama} (${formatSatuanTampil(item.satuan)}) — ${item.jumlahPasar} pasar` : `${item.nama} (${formatSatuanTampil(item.satuan)}) — Belum ada harga` }}
                      </option>
                    </optgroup>
                    <optgroup
                      v-if="pilihanKomoditasKadisMobile.arsipDiLuarMaster.length > 0"
                      label="📂 Arsip (Di Luar Master Admin)"
                    >
                      <option
                        v-for="item in pilihanKomoditasKadisMobile.arsipDiLuarMaster"
                        :key="item.nama"
                        :value="item.nama"
                      >
                        {{ item.nama }} ({{ formatSatuanTampil(item.satuan) }}) — {{ item.jumlahPasar }} pasar
                      </option>
                    </optgroup>
                  </template>
                </select>
              </div>

              <div class="s-field">
                <label>Pasar Pantauan</label>
                <select v-model="pasarTren" @change="muatTrenKadis">
                  <option value="Semua">Semua Pasar</option>
                  <option v-for="p in daftarPasarTersediaKadis" :key="p" :value="p">{{ p }}</option>
                </select>
              </div>

              <div class="s-field">
                <label>Rentang Periode</label>
                <select v-model="periodeTren" @change="muatTrenKadis">
                  <option value="7hari">7 Hari Terakhir</option>
                  <option value="30hari">30 Hari Terakhir</option>
                  <option value="3bulan">3 Bulan Terakhir</option>
                </select>
              </div>
            </div>

            <div v-if="dataTren" style="display: flex; gap: 6px; flex-wrap: wrap; margin-top: 10px;">
              <span style="background: #fef2f2; color: #8b1e1e; border: 1px solid #fecaca; padding: 4px 9px; border-radius: 999px; font-size: 0.72rem; font-weight: 800;">
                ⚖️ Satuan: {{ formatSatuanTampil(dataTren.satuan) }}
              </span>
              <span style="background: #f8fafc; color: #334155; border: 1px solid #cbd5e1; padding: 4px 9px; border-radius: 999px; font-size: 0.72rem; font-weight: 700;">
                📅 {{ dataTren.labelRentangTanggal }}
              </span>
            </div>
          </div>

          <div v-if="sedangMuatTrenMobile" class="staff-form-panel" style="margin-top: 14px; text-align: center; color: #64748b; font-size: 0.85rem;">
            ⏳ Memuat riwayat fluktuasi harga dari basis data...
          </div>

          <div v-else-if="!dataTren || !dataTren.adaData" class="staff-form-panel" style="margin-top: 14px; text-align: center; color: #64748b;">
            <div style="font-size: 1.6rem; margin-bottom: 6px;">📉</div>
            <strong style="color: #1e293b; display: block; margin-bottom: 4px;">Belum Ada Data Resmi pada Filter Ini</strong>
            <p style="margin: 0 0 10px 0; font-size: 0.78rem; line-height: 1.5;">
              Tidak ditemukan catatan resmi untuk <strong>{{ komoditasTren || 'komoditas ini' }}</strong> ({{ formatSatuanTampil(dataTren?.satuan) }}) pada <strong>{{ pasarTren === 'Semua' ? 'Semua Pasar' : pasarTren }}</strong> selama <strong>{{ dataTren?.labelPeriode || periodeTren }}</strong> ({{ dataTren?.labelRentangTanggal || '-' }}).
            </p>
            <div style="display: flex; justify-content: center; gap: 6px; flex-wrap: wrap;">
              <button v-if="periodeTren !== '30hari'" type="button" class="btn-m-edit" @click="periodeTren = '30hari'; muatTrenKadis()">
                📅 Coba 30 Hari
              </button>
              <button v-if="periodeTren !== '3bulan'" type="button" class="btn-m-edit" @click="periodeTren = '3bulan'; muatTrenKadis()">
                📆 Coba 3 Bulan
              </button>
              <button v-if="pasarTren !== 'Semua'" type="button" class="btn-m-edit" @click="pasarTren = 'Semua'; muatTrenKadis()">
                🏪 Semua Pasar
              </button>
            </div>
          </div>

          <template v-else>
            <!-- Metric Cards dengan Satuan, Periode Filter, & Sumber Data Transparan -->
            <div class="staff-stats-grid" style="margin-top: 14px;">
              <div class="stat-box-card">
                <div class="stat-val" style="font-size: 1.05rem; color: #8b1e1e;">{{ formatRupiah(dataTren.hargaTerkini) }}</div>
                <div class="stat-lbl">Harga Terkini (/{{ formatSatuanTampil(dataTren.satuan) }})</div>
                <div class="stat-sub" style="line-height: 1.35;">
                  <div>{{ dataTren.titikTerkini ? `${dataTren.titikTerkini.tanggal} · ${dataTren.titikTerkini.pasar}` : 'catatan terbaru' }}</div>
                  <span :class="['m-trend-tag', 'trend-' + dataTren.statusTren.toLowerCase()]" style="margin-top: 4px; display: inline-block;">
                    {{ dataTren.statusTren === 'Naik' ? '▲' : dataTren.statusTren === 'Turun' ? '▼' : '●' }} {{ dataTren.persentase }}% ({{ dataTren.statusTren }})
                  </span>
                </div>
              </div>
              <div class="stat-box-card">
                <div class="stat-val" style="font-size: 1.05rem;">{{ formatRupiah(dataTren.rataRata) }}</div>
                <div class="stat-lbl">Rata-Rata ({{ dataTren.labelPeriode }})</div>
                <div class="stat-sub">per {{ formatSatuanTampil(dataTren.satuan) }} · {{ dataTren.titikData.length }} titik resmi</div>
              </div>
              <div class="stat-box-card">
                <div class="stat-val" style="font-size: 1.05rem;">{{ formatRupiah(dataTren.hargaTertinggi) }}</div>
                <div class="stat-lbl">Tertinggi (/{{ formatSatuanTampil(dataTren.satuan) }})</div>
                <div class="stat-sub">{{ dataTren.titikTertinggi?.tanggal || 'puncak' }} · Rentang {{ formatRupiah(dataTren.selisihFluktuasi || 0) }}</div>
              </div>
              <div class="stat-box-card">
                <div class="stat-val" style="font-size: 1.05rem;">{{ formatRupiah(dataTren.hargaTerendah) }}</div>
                <div class="stat-lbl">Terendah (/{{ formatSatuanTampil(dataTren.satuan) }})</div>
                <div class="stat-sub">{{ dataTren.titikTerendah?.tanggal || 'minimum' }} · Fluktuasi {{ dataTren.persenFluktuasi || '0' }}%</div>
              </div>
            </div>

            <!-- // Modul: Kartu Transparansi Sumber Data & Rumus Perhitungan Kadis Mobile -->
            <div v-if="dataTren.penjelasan" class="staff-form-panel" style="margin-top: 12px; background: #f8fafc; border-color: #cbd5e1; padding: 12px;">
              <div style="font-size: 0.78rem; font-weight: 800; color: #0f172a; margin-bottom: 6px;">
                ℹ️ Sumber Data &amp; Dasar Perhitungan ({{ formatSatuanTampil(dataTren.satuan) }})
              </div>
              <div style="display: flex; flex-direction: column; gap: 5px; font-size: 0.73rem; color: #334155; line-height: 1.45;">
                <div><strong>• Sumber:</strong> {{ dataTren.penjelasan.sumberData }}</div>
                <div><strong>• Harga Terkini:</strong> {{ dataTren.penjelasan.hargaTerkini }}</div>
                <div><strong>• Rata-Rata:</strong> {{ dataTren.penjelasan.rataRata }}</div>
                <div><strong>• Fluktuasi &amp; Tren:</strong> {{ dataTren.penjelasan.fluktuasi }} {{ dataTren.penjelasan.statusTren }}</div>
              </div>
            </div>

            <!-- Ekspor, Cetak, & Tombol Modal Rincian Riwayat (Waktu Tercatat Dipindah ke Modal) -->
            <div class="m-export-box" style="margin-top: 12px;">
              <div class="m-kabid-export-btns">
                <button
                  type="button"
                  class="btn-m-export-csv"
                  @click="unduhTrenHargaKadisMobile"
                >
                  📊 Excel Tren (.xlsx)
                </button>
                <button
                  type="button"
                  class="btn-m-export-pdf"
                  @click="cetakTrenHargaKadisMobile"
                >
                  🖨️ Cetak PDF Tren
                </button>
              </div>
              <button
                type="button"
                class="btn-m-edit"
                style="width: 100%; margin-top: 8px; padding: 9px 12px; font-weight: 800;"
                @click="aturHalMobile('kadis-tren-log', 1); modalRiwayatTrenKadisMobile = true"
              >
                📋 Lihat Rincian Riwayat Waktu Tercatat ({{ dataTren.titikData.length }} titik)
              </button>
              <p class="export-hint">Ekspor riwayat fluktuasi harga resmi lengkap dengan satuan &amp; pengesahan Kepala Dinas.</p>
            </div>

            <!-- SVG Interactive Line & Point Chart (100% Riil, Satuan Jelas, Tanpa Tabel Waktu Tercatat di Halaman Utama) -->
            <div class="staff-form-panel" style="margin-top: 14px;">
              <div class="panel-title-row" style="justify-content: space-between; flex-wrap: wrap; gap: 6px;">
                <div style="display: flex; align-items: center; gap: 6px;">
                  <span class="plus-icon-red">📈</span>
                  <div>
                    <h3 style="margin: 0;">{{ dataTren.namaKomoditas }} ({{ formatSatuanTampil(dataTren.satuan) }})</h3>
                    <small style="font-size: 0.7rem; color: #64748b; display: block;">
                      {{ dataTren.pasar === 'Semua' ? 'Semua Pasar' : dataTren.pasar }} · {{ dataTren.labelPeriode }} ({{ dataTren.labelRentangTanggal }})
                    </small>
                  </div>
                </div>
                <span :style="{
                  fontSize: '0.7rem',
                  fontWeight: '700',
                  padding: '3px 8px',
                  borderRadius: '6px',
                  background: dataTren.sumber === 'riwayat' ? '#dcfce7' : '#fef3c7',
                  color: dataTren.sumber === 'riwayat' ? '#166534' : '#92400e'
                }">
                  {{ dataTren.sumber === 'riwayat' ? `Riwayat Resmi (${dataTren.jumlahCatatan})` : `Harga Terbit (${dataTren.jumlahCatatan})` }}
                </span>
              </div>

              <p v-if="dataTren.titikData.length === 1" style="font-size: 0.76rem; color: #475569; background: #f8fafc; padding: 8px 10px; border-radius: 6px; margin: 6px 0 10px 0;">
                ℹ️ Baru terdapat 1 titik harga resmi pada rentang {{ dataTren.labelPeriode }}. Garis tren akan terbentuk otomatis saat ada pembaruan harga berikutnya.
              </p>

              <div class="m-svg-chart-container" style="overflow-x: auto; -webkit-overflow-scrolling: touch;">
                <svg
                  :viewBox="`0 0 ${lebarSvgTrenMobile(dataTren.titikData)} 225`"
                  class="m-svg-chart"
                  :style="{ minWidth: `${lebarSvgTrenMobile(dataTren.titikData)}px`, height: '225px' }"
                >
                  <text x="58" y="15" text-anchor="end" font-size="8.5" fill="#8b1e1e" font-weight="700">
                    Rp/{{ formatSatuanTampil(dataTren.satuan) }}
                  </text>
                  <line x1="64" y1="30" :x2="lebarSvgTrenMobile(dataTren.titikData) - 18" y2="30" stroke="#f1f5f9" stroke-width="1" />
                  <line x1="64" y1="105" :x2="lebarSvgTrenMobile(dataTren.titikData) - 18" y2="105" stroke="#f1f5f9" stroke-width="1" />
                  <line x1="64" y1="180" :x2="lebarSvgTrenMobile(dataTren.titikData) - 18" y2="180" stroke="#e2e8f0" stroke-width="1" />

                  <text x="58" y="34" text-anchor="end" font-size="9" fill="#64748b" font-weight="600">
                    {{ (dataTren.hargaTertinggi / 1000).toFixed(1).replace(/\.0$/, '') }}k
                  </text>
                  <text x="58" y="109" text-anchor="end" font-size="9" fill="#64748b" font-weight="600">
                    {{ (((dataTren.hargaTertinggi + dataTren.hargaTerendah) / 2) / 1000).toFixed(1).replace(/\.0$/, '') }}k
                  </text>
                  <text x="58" y="184" text-anchor="end" font-size="9" fill="#64748b" font-weight="600">
                    {{ (dataTren.hargaTerendah / 1000).toFixed(1).replace(/\.0$/, '') }}k
                  </text>

                  <polyline
                    v-if="dataTren.titikData.length >= 2"
                    fill="none"
                    stroke="#8b1e1e"
                    stroke-width="3.2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    :points="hitungTitikSVG(dataTren.titikData)"
                  />

                  <g v-for="(titik, idx) in hitungKoordinatTitik(dataTren.titikData)" :key="idx">
                    <circle :cx="titik.x" :cy="titik.y" r="5" fill="#8b1e1e" stroke="#ffffff" stroke-width="2" />
                    <text
                      v-if="dataTren.titikData.length <= 8 || idx === 0 || idx === dataTren.titikData.length - 1 || idx % Math.ceil(dataTren.titikData.length / 7) === 0"
                      :x="titik.x"
                      :y="titik.y - 10"
                      text-anchor="middle"
                      font-size="9.5"
                      font-weight="700"
                      fill="#1e293b"
                    >
                      {{ (titik.harga / 1000).toFixed(1).replace(/\.0$/, '') }}k
                    </text>
                    <text
                      v-if="dataTren.titikData.length <= 8 || idx === 0 || idx === dataTren.titikData.length - 1 || idx % Math.ceil(dataTren.titikData.length / 7) === 0"
                      :x="titik.x"
                      y="204"
                      text-anchor="middle"
                      font-size="9"
                      fill="#64748b"
                    >
                      {{ titik.tanggal }}
                    </text>
                  </g>
                </svg>
              </div>
              <p style="margin: 8px 0 0 0; font-size: 0.7rem; color: #64748b; text-align: center;">
                Geser grafik ke samping bila titik banyak · Ketuk tombol <strong>Lihat Rincian Riwayat</strong> di atas untuk melihat daftar lengkap waktu tercatat.
              </p>
            </div>
          </template>
        </div>

        <!-- SUB-VIEW J: LAPORAN EKSEKUTIF KEPALA DINAS (2 TAB: GPM & HARGA TERBIT, EXCEL .xlsx + PDF A4) -->
        <div v-if="menuPetugas === 'laporan-gpm'" class="staff-view-container">
          <div class="staff-heading-area">
            <h1 class="staff-view-title">Laporan Eksekutif Kepala Dinas</h1>
            <p class="staff-view-desc">Rekapitulasi pelaksanaan GPM dan harga pangan terbit resmi (Read-Only) siap ekspor Excel &amp; PDF A4</p>
          </div>

          <!-- Sub-tab Pelaksanaan GPM vs Ringkasan Harga Terbit -->
          <div class="m-verif-tabs" style="margin-bottom: 12px;">
            <button
              type="button"
              :class="['m-verif-tab', subTabLaporanKadisMobile === 'gpm' ? 'active' : '']"
              @click="subTabLaporanKadisMobile = 'gpm'"
            >
              🎟️ Pelaksanaan GPM ({{ daftarRekapGPMKadisReaktif.length }})
            </button>
            <button
              type="button"
              :class="['m-verif-tab', subTabLaporanKadisMobile === 'harga' ? 'active' : '']"
              @click="subTabLaporanKadisMobile = 'harga'"
            >
              🏷️ Harga Terbit ({{ komoditasTerbit.length }})
            </button>
          </div>

          <!-- TAB 1: LAPORAN PELAKSANAAN GPM -->
          <template v-if="subTabLaporanKadisMobile === 'gpm'">
            <div class="m-kabid-filter-box">
              <div class="m-kabid-filter-row">
                <select v-model="filterLaporanGPMKadisMobile.periode" class="m-kabid-filter-select">
                  <option value="bulan_ini">📅 Bulan Ini</option>
                  <option value="tahun_ini">📆 Tahun {{ ringkasanBerandaKadisMobile.tahunBerjalan }}</option>
                  <option value="semua">🗂️ Semua Periode</option>
                </select>
                <select v-model="filterLaporanGPMKadisMobile.kecamatan" class="m-kabid-filter-select">
                  <option value="Semua">📍 Semua Kecamatan</option>
                  <option v-for="k in daftarKecamatanGPMKadisMobile" :key="k" :value="k">{{ k }}</option>
                </select>
                <select v-model="filterLaporanGPMKadisMobile.status" class="m-kabid-filter-select">
                  <option value="Semua">🔖 Semua Status</option>
                  <option value="Selesai">Selesai</option>
                  <option value="Aktif">Aktif</option>
                </select>
              </div>
            </div>

            <div class="staff-stats-grid">
              <div class="stat-box-card">
                <div class="stat-val" style="color: #166534;">{{ ringkasanLaporanGPMKadisMobile.totalSelesai }}</div>
                <div class="stat-lbl">GPM Selesai</div>
                <div class="stat-sub">{{ ringkasanLaporanGPMKadisMobile.totalAktif }} aktif · {{ ringkasanLaporanGPMKadisMobile.totalTitik }} total</div>
              </div>
              <div class="stat-box-card">
                <div class="stat-val">{{ ringkasanLaporanGPMKadisMobile.totalKuota }}</div>
                <div class="stat-lbl">Target Kuota</div>
                <div class="stat-sub">{{ berandaKadisMobileService.labelPeriode(filterLaporanGPMKadisMobile.periode) }}</div>
              </div>
              <div class="stat-box-card">
                <div class="stat-val" style="color: #1d4ed8;">{{ ringkasanLaporanGPMKadisMobile.totalHadir }}</div>
                <div class="stat-lbl">Warga Terlayani</div>
                <div class="stat-sub">dari {{ ringkasanLaporanGPMKadisMobile.totalTerdaftar }} terdaftar</div>
              </div>
              <div class="stat-box-card">
                <div class="stat-val" style="color: #16a34a;">{{ ringkasanLaporanGPMKadisMobile.persenSerapan }}%</div>
                <div class="stat-lbl">Tingkat Serapan</div>
                <div class="stat-sub">realisasi kehadiran</div>
              </div>
            </div>

            <div class="m-export-box">
              <div class="m-kabid-export-btns">
                <button
                  type="button"
                  class="btn-m-export-csv"
                  :disabled="daftarLaporanGPMKadisTerfilterMobile.length === 0"
                  @click="unduhLaporanGPMKadisMobile"
                >
                  📊 Excel GPM (.xlsx)
                </button>
                <button
                  type="button"
                  class="btn-m-export-pdf"
                  :disabled="daftarLaporanGPMKadisTerfilterMobile.length === 0"
                  @click="cetakLaporanGPMKadisMobile"
                >
                  🖨️ Cetak PDF GPM
                </button>
              </div>
              <p class="export-hint">Excel (.xlsx) berisi 2 lembar (Rekap GPM + Ringkasan per Kecamatan) &amp; PDF A4 ditandatangani Kepala Dinas.</p>
            </div>

            <div v-if="daftarLaporanGPMKadisTerfilterMobile.length === 0" class="m-empty-box" style="margin-top: 12px;">
              Tidak ada kegiatan GPM yang sesuai filter periode, kecamatan, atau status.
            </div>

            <div v-else class="m-supervisi-cards" style="margin-top: 12px;">
              <div v-for="rekap in pagMobile('kadis-lap-gpm', daftarLaporanGPMKadisTerfilterMobile, 5).items" :key="rekap.id" class="m-supervisi-card">
                <div class="m-super-header">
                  <div style="display: flex; justify-content: space-between; align-items: center; gap: 6px; flex-wrap: wrap;">
                    <span class="m-super-badge">📍 {{ rekap.kecamatan }}</span>
                    <span :class="['m-staf-batch-pill', rekap.status === 'Selesai' ? 'st-diverifikasi' : 'st-diajukan']">
                      {{ rekap.status }} · Serapan {{ rekap.persenSerapan }}%
                    </span>
                  </div>
                  <h3>{{ rekap.nama_acara }}</h3>
                  <p class="m-super-loc">🏢 {{ rekap.lokasi }}</p>
                  <p class="m-super-time">📅 {{ jadwalGPMMobileService.formatTanggalID(rekap.tanggal) }}</p>
                </div>

                <div class="m-super-stats-row" style="margin-top: 10px;">
                  <div class="super-stat-col">
                    <span class="lbl">Kuota ({{ rekap.satuan_penerima }})</span>
                    <strong>{{ rekap.target_kuota }} {{ rekap.satuan_penerima }}</strong>
                  </div>
                  <div class="super-stat-col">
                    <span class="lbl">Terdaftar</span>
                    <strong style="color: #1d4ed8;">{{ rekap.terdaftar }} {{ rekap.satuan_penerima }}</strong>
                  </div>
                  <div class="super-stat-col">
                    <span class="lbl">Terlayani</span>
                    <strong style="color: #16a34a;">{{ rekap.terlayani }} {{ rekap.satuan_penerima }}</strong>
                  </div>
                </div>

                <!-- // Modul: Chip Komoditas Rapi & Expandable pada Kartu Laporan GPM Kadis Mobile -->
                <div v-if="jadwalGPMMobileService.uraiDaftarKomoditas(rekap.komoditas_tersedia).length > 0" style="margin-top: 10px; background: #fffaf0; border: 1px solid #fed7aa; padding: 10px; border-radius: 9px;">
                  <div class="m-pub-comm-head" style="margin-bottom: 6px;">
                    <strong>🌾 Komoditas ({{ jadwalGPMMobileService.uraiDaftarKomoditas(rekap.komoditas_tersedia).length }})</strong>
                    <button
                      v-if="jadwalGPMMobileService.uraiDaftarKomoditas(rekap.komoditas_tersedia).length > 5"
                      type="button"
                      class="m-pub-comm-inline-more"
                      @click="toggleKomoditasRekapKadisMobile(rekap.id)"
                    >
                      {{ komoditasRekapKadisTerbukaMobile[rekap.id] ? 'Ringkas ▴' : `+${jadwalGPMMobileService.uraiDaftarKomoditas(rekap.komoditas_tersedia).length - 5} lainnya ▾` }}
                    </button>
                  </div>
                  <div :class="['m-pub-comm-chips', komoditasRekapKadisTerbukaMobile[rekap.id] ? 'is-expanded' : '']">
                    <span
                      v-for="(itemK, idxK) in (komoditasRekapKadisTerbukaMobile[rekap.id]
                        ? jadwalGPMMobileService.uraiDaftarKomoditas(rekap.komoditas_tersedia)
                        : jadwalGPMMobileService.uraiDaftarKomoditas(rekap.komoditas_tersedia).slice(0, 5))"
                      :key="idxK"
                      class="m-pub-comm-chip is-compact"
                    >
                      <span class="m-pub-comm-name">{{ itemK.nama }}</span>
                      <span v-if="itemK.satuan" class="m-pub-comm-unit">{{ itemK.satuan }}</span>
                    </span>
                  </div>
                </div>

                <div class="m-super-actions" style="margin-top: 10px; display: flex; gap: 8px; flex-wrap: wrap;">
                  <button type="button" class="btn-m-super-csv" style="flex: 1; background: #8b1e1e;" @click="bukaDetailWargaMobile(rekap)">
                    👥 Data Warga ({{ rekap.terdaftar }})
                  </button>
                  <button type="button" class="btn-m-super-csv" style="flex: 1;" @click="unduhRekapAcaraMobile(rekap)">
                    📊 Excel Warga (.xlsx)
                  </button>
                </div>
              </div>
              <BarPaginasiMobile
                :hasil-paginasi="pagMobile('kadis-lap-gpm', daftarLaporanGPMKadisTerfilterMobile, 5)"
                label-satuan="kegiatan"
                @ganti-halaman="aturHalMobile('kadis-lap-gpm', $event)"
              />
            </div>
          </template>

          <!-- // Modul: TAB 2 KADIS & SUPERADMIN — RINGKASAN HARGA TERBIT (FILTER BERTINGKAT PUBLIK + GENERATE ON-DEMAND) -->
          <template v-else>
            <div class="m-kabid-filter-box m-lap-cascade-box">
              <input
                v-model="filterLaporanHargaKadisMobile.pencarian"
                type="text"
                class="m-kabid-filter-input"
                placeholder="🔍 Cari komoditas terbit, varian, sinonim..."
              />
              <div class="m-lap-section-lbl">🌾 Komoditas (Kategori → Kelompok → Jenis)</div>
              <select
                v-model="filterLaporanHargaKadisMobile.kategori"
                class="m-kabid-filter-select"
                @change="filterLaporanHargaKadisMobile.kelompok = 'Semua'; filterLaporanHargaKadisMobile.varian = 'Semua'"
              >
                <option v-for="kat in daftarKategoriList" :key="kat.key" :value="kat.key">
                  {{ kat.key === 'Semua' ? 'Semua Kategori' : kat.label }} ({{ statistikKategoriLaporanKadisMobile[kat.key] ?? 0 }})
                </option>
              </select>
              <div class="m-kabid-filter-row">
                <select
                  v-model="filterLaporanHargaKadisMobile.kelompok"
                  class="m-kabid-filter-select"
                  :disabled="daftarKelompokLaporanKadisMobile.length === 0"
                  @change="filterLaporanHargaKadisMobile.varian = 'Semua'"
                >
                  <option value="Semua">Semua Kelompok ({{ daftarKelompokLaporanKadisMobile.length }})</option>
                  <option v-for="k in daftarKelompokLaporanKadisMobile" :key="k.kelompok" :value="k.kelompok">
                    {{ k.kelompok }} ({{ k.jumlahVarian }})
                  </option>
                </select>
                <select
                  v-model="filterLaporanHargaKadisMobile.varian"
                  class="m-kabid-filter-select"
                  :disabled="daftarVarianLaporanKadisMobile.length === 0"
                >
                  <option value="Semua">Semua Jenis ({{ daftarVarianLaporanKadisMobile.length }})</option>
                  <option v-for="v in daftarVarianLaporanKadisMobile" :key="v.kunci" :value="v.kunci">
                    {{ v.nama_komoditas }}
                  </option>
                </select>
              </div>
              <div class="m-lap-section-lbl">📍 Wilayah (Kecamatan → Pasar) &amp; Urutan</div>
              <div class="m-kabid-filter-row">
                <select
                  v-model="filterLaporanHargaKadisMobile.kecamatan"
                  class="m-kabid-filter-select"
                  @change="filterLaporanHargaKadisMobile.pasarTerpilih = []"
                >
                  <option value="Semua">🏘️ Semua Kecamatan ({{ daftarKecamatanLaporanKadisMobile.length }})</option>
                  <option v-for="k in daftarKecamatanLaporanKadisMobile" :key="k.kecamatan" :value="k.kecamatan">
                    Kec. {{ k.kecamatan }} ({{ k.jumlahPasar }})
                  </option>
                </select>
                <select
                  :value="filterLaporanHargaKadisMobile.pasarTerpilih[0] || 'Semua'"
                  class="m-kabid-filter-select"
                  @change="pilihPasarTunggalLaporanKadisMobile(($event.target as HTMLSelectElement).value)"
                >
                  <option value="Semua">🏪 Semua Pasar ({{ daftarPasarDiKecLaporanKadisMobile.length }})</option>
                  <option v-for="p in daftarPasarDiKecLaporanKadisMobile" :key="p.nama_pasar" :value="p.nama_pasar">
                    {{ p.nama_pasar }}
                  </option>
                </select>
              </div>
              <select v-model="filterLaporanHargaKadisMobile.urutkan" class="m-kabid-filter-select">
                <option value="abjad">🔤 Urutkan: Komoditas (A–Z)</option>
                <option value="termurah">⬇️ Urutkan: Termurah → Termahal</option>
                <option value="termahal">⬆️ Urutkan: Termahal → Termurah</option>
              </select>

              <div v-if="filterLaporanKadisBerubahMobile" class="m-lap-stale-note">
                ⚠️ Filter berubah ({{ kandidatHargaKadisMobile.length }} data cocok) — sentuh <strong>Perbarui</strong>.
              </div>

              <div class="m-lap-gen-actions">
                <button type="button" class="m-lap-btn-reset" @click="resetLaporanHargaKadisMobile">
                  ↺ Kosongkan
                </button>
                <button type="button" class="m-lap-btn-gen" @click="generateLaporanHargaKadisMobile">
                  {{ laporanHargaKadisSudahGenerateMobile
                    ? `🔄 Perbarui (${kandidatHargaKadisMobile.length})`
                    : `⚡ Generate Laporan (${kandidatHargaKadisMobile.length})` }}
                </button>
              </div>
            </div>

            <div v-if="!laporanHargaKadisSudahGenerateMobile" class="m-lap-empty-prompt">
              <div style="font-size: 2rem;">📋</div>
              <h4>Laporan Harga Terbit Belum Digenerate</h4>
              <p>Tentukan filter komoditas dan wilayah pasar di atas lalu tekan <strong>⚡ Generate Laporan</strong> untuk menampilkan ringkasan eksekutif.</p>
              <button type="button" class="m-lap-btn-gen" style="width: 100%;" @click="generateLaporanHargaKadisMobile">
                ⚡ Generate Laporan Sekarang ({{ kandidatHargaKadisMobile.length }} Data)
              </button>
            </div>

            <template v-else>
              <div class="staff-stats-grid">
                <div class="stat-box-card">
                  <div class="stat-val">{{ daftarHargaTerbitKadisTerfilterMobile.length }}</div>
                  <div class="stat-lbl">Harga Terbit</div>
                  <div class="stat-sub">dari {{ komoditasTerbit.length }} terverifikasi</div>
                </div>
                <div class="stat-box-card">
                  <div class="stat-val" style="color: #8b1e1e; font-size: 1.05rem;">{{ formatRupiah(statistikHargaKadisMobile.rataRata) }}</div>
                  <div class="stat-lbl">Rata-Rata Harga</div>
                  <div class="stat-sub">Min {{ formatRupiah(statistikHargaKadisMobile.terendah) }} · Maks {{ formatRupiah(statistikHargaKadisMobile.tertinggi) }}</div>
                </div>
              </div>

              <div class="m-export-box">
                <div class="m-kabid-export-btns">
                  <button
                    type="button"
                    class="btn-m-export-csv"
                    :disabled="daftarHargaTerbitKadisTerfilterMobile.length === 0"
                    @click="unduhLaporanHargaKadisMobile"
                  >
                    📊 Excel Harga (.xlsx)
                  </button>
                  <button
                    type="button"
                    class="btn-m-export-pdf"
                    :disabled="daftarHargaTerbitKadisTerfilterMobile.length === 0"
                    @click="cetakLaporanHargaKadisMobile"
                  >
                    🖨️ Cetak PDF Harga
                  </button>
                </div>
                <p class="export-hint">Menampilkan khusus harga resmi berstatus Terbit hasil verifikasi Kepala Bidang (Read-Only).</p>
              </div>

              <div class="m-report-table-card">
                <h3 style="font-size: 0.9rem; margin: 0 0 10px 0; color: #1e293b;">
                  Daftar Harga Pangan Terbit ({{ daftarHargaTerbitKadisTerfilterMobile.length }}):
                </h3>
                <div v-if="daftarHargaTerbitKadisTerfilterMobile.length === 0" class="m-empty-box">
                  Tidak ada data harga terbit yang sesuai filter.
                </div>
                <div v-else class="m-report-rows">
                  <div v-for="(item, idx) in pagMobile('kadis-lap-harga', daftarHargaTerbitKadisTerfilterMobile, 10).items" :key="item.id || idx" class="m-report-row">
                    <div class="m-rep-num">{{ pagMobile('kadis-lap-harga', daftarHargaTerbitKadisTerfilterMobile, 10).indeksMulai + idx }}</div>
                    <div class="m-rep-info">
                      <strong>{{ item.nama_komoditas }}</strong>
                      <span>{{ item.nama_pasar }} · {{ item.kategori }} · {{ item.tanggal_penetapan || '-' }}</span>
                      <span class="m-rep-badge terbit">Terbit</span>
                    </div>
                    <div class="m-rep-price">
                      <strong>{{ formatRupiah(item.harga) }}</strong>
                      <span>/ {{ formatSatuanTampil(item.satuan) }}</span>
                    </div>
                  </div>
                  <BarPaginasiMobile
                    :hasil-paginasi="pagMobile('kadis-lap-harga', daftarHargaTerbitKadisTerfilterMobile, 10)"
                    label-satuan="baris"
                    @ganti-halaman="aturHalMobile('kadis-lap-harga', $event)"
                  />
                </div>
              </div>
            </template>
          </template>
        </div>

      </ion-content>

      <!-- // Modul: Navigasi Bawah Mengambang Ramah Jempol Petugas (Berbasis OOP 5 Peran RBAC) -->
      <nav class="m-floating-bottom-nav is-staff" aria-label="Navigasi Utama Petugas">
        <button
          v-for="menu in tataLetakNavBawahPetugas.tabUtama"
          :key="menu.id"
          type="button"
          :class="['m-bnav-item', menuPetugas === menu.id ? 'active' : '']"
          @click="gantiMenuPetugas(menu.id)"
        >
          <span class="m-bnav-icon">{{ menu.icon }}</span>
          <span class="m-bnav-label">{{ formatTampilanMobileService.ringkasLabelTab(menu.label) }}</span>
        </button>
        <button
          v-if="tataLetakNavBawahPetugas.punyaMenuLainnya"
          type="button"
          :class="['m-bnav-item', (adaMenuLainnyaAktif || drawerMenuPetugasBuka) ? 'active' : '']"
          @click="drawerMenuPetugasBuka = !drawerMenuPetugasBuka"
        >
          <span class="m-bnav-icon">☰</span>
          <span class="m-bnav-label">Menu</span>
          <span v-if="adaMenuLainnyaAktif" class="m-bnav-active-dot"></span>
        </button>
      </nav>

      <!-- // Modul: Bottom-Sheet Drawer Semua Menu Petugas (Admin & Superadmin — 100% Menu Terjangkau 1 Sentuhan) -->
      <div
        v-if="drawerMenuPetugasBuka"
        class="m-menu-drawer-overlay"
        @click.self="drawerMenuPetugasBuka = false"
      >
        <div class="m-menu-drawer-sheet">
          <div class="m-drawer-handle"></div>
          <div class="m-drawer-header">
            <div class="m-drawer-user">
              <div class="m-drawer-avatar">
                <img v-if="userAktif?.foto_profil" :src="userAktif.foto_profil" class="avatar-img-fit" alt="Avatar" />
                <span v-else>{{ (userAktif?.nama ? userAktif.nama.charAt(0) : 'P').toUpperCase() }}</span>
              </div>
              <div class="m-drawer-user-info">
                <strong>{{ userAktif?.nama || 'Petugas' }}</strong>
                <span>{{ formatPeranLengkap(peranAktif) }} · {{ daftarMenuTersedia.length }} Modul Resmi</span>
              </div>
            </div>
            <button type="button" class="m-drawer-close" @click="drawerMenuPetugasBuka = false" aria-label="Tutup Menu">✕</button>
          </div>
          <div class="m-drawer-grid">
            <button
              v-for="menu in daftarMenuTersedia"
              :key="menu.id"
              type="button"
              :class="['m-drawer-menu-card', menuPetugas === menu.id ? 'active' : '']"
              @click="pilihMenuDariDrawer(menu.id)"
            >
              <span class="m-drawer-card-ico">{{ menu.icon }}</span>
              <span class="m-drawer-card-lbl">{{ menu.label }}</span>
            </button>
          </div>
          <div class="m-drawer-footer-actions">
            <button type="button" class="m-drawer-foot-btn" @click="drawerMenuPetugasBuka = false; bukaModalProfil()">
              👤 Profil Akun
            </button>
            <button type="button" class="m-drawer-foot-btn" @click="drawerMenuPetugasBuka = false; muatData(); muatDataGPM()">
              🔄 Segarkan
            </button>
            <button type="button" class="m-drawer-foot-btn is-danger" @click="eksekusiLogout">
              🚪 Keluar
            </button>
          </div>
        </div>
      </div>
    </div>


    <!-- ===============================================================================
         MODE 3: TAMPILAN BERANDA PUBLIK MOBILE (SESUAI GAMBAR 2)
         =============================================================================== -->
    <div v-else class="mobile-public-screen">
      <!-- 1. Header Utama Mobile -->
      <ion-header :translucent="false" class="ion-no-border mobile-main-header">
        <div class="mobile-top-bar">
          <div class="brand-left">
            <div class="logo-box-maroon">
              <img src="/logodinaspangan.png" alt="LogoSIPATOKAAN" class="public-logo-img" />
            </div>
            <div class="brand-title-wrap">
              <h1 class="brand-name">SIPATOKAAN</h1>
              <p class="brand-agency">Dinas Pangan Kota Manado</p>
            </div>
          </div>

          <div class="header-actions-right">
            <!-- Indikator Status Koneksi 1 Titik (Hijau = Terhubung, Merah = Terputus) -->
            <button 
              type="button" 
              class="btn-server-status is-dot-only" 
              :class="statusKoneksi.online ? 'is-online' : 'is-offline'" 
              @click="bukaModalServer"
              :title="statusKoneksi.online ? 'Terhubung ke Peladen' : 'Tidak Terhubung ke Peladen'"
              :aria-label="statusKoneksi.online ? 'Status koneksi terhubung' : 'Status koneksi terputus'"
            >
              <span class="status-pulse-dot"></span>
            </button>

            <button class="btn-login-mobile" @click="bukaLoginMobile">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2">
                <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>
              </svg>
              <span>Masuk</span>
            </button>
          </div>
        </div>

        <!-- // Modul: Header Tunggal Frosted Glass Publik (Tab pindah ke Floating Bottom Navigation Bar) -->
      </ion-header>

      <!-- 3. Konten Utama Beranda Publik -->
      <ion-content :fullscreen="true" class="mobile-content-area">
        <ion-refresher slot="fixed" @ionRefresh="handleRefresh($event)">
          <ion-refresher-content pulling-text="Tarik ke bawah untuk memperbarui..." refreshing-spinner="crescent" refreshing-text="Menyinkronkan data dari web..."></ion-refresher-content>
        </ion-refresher>
        <!-- KONTEN A: HARGA PANGAN PUBLIK (100% DATA RIIL DB, MULTI-PASAR, SORTIR & RIWAYAT) -->
        <div v-if="tabAktif === 'harga'">
          <!-- HeroBanner Maroon -->
          <div class="mobile-hero-card">
            <div class="hero-badge-tag">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <path d="M18 20V10M12 20V4M6 20v-6"/>
              </svg>
              <span>Pemantauan Harga Pangan Terkini</span>
            </div>

            <h2 class="hero-title-text">Harga Pangan Kota Manado</h2>

            <p class="hero-desc-text">
              Bandingkan harga pangan antar pasar tradisional Kota Manado, temukan pasar termurah hingga termahal, dan lihat riwayat perubahan harga resmi dari Dinas Pangan.
            </p>

            <div class="hero-update-date">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                <line x1="16" y1="2" x2="16" y2="6"/>
                <line x1="8" y1="2" x2="8" y2="6"/>
                <line x1="3" y1="10" x2="21" y2="10"/>
              </svg>
              <span>Pembaruan: {{ infoPembaruanTerakhirPublik }}</span>
            </div>
          </div>

          <!-- 4. Panel Pencarian Cepat, Chip Kategori Instan, Filter Lengkap Lipat, Urutkan & Mode Tampilan -->
          <div class="mobile-search-section m-enhanced-controls">
            <div class="m-pub-search-row">
              <div class="mobile-search-box">
                <span class="m-search-ico">🔍</span>
                <input
                  type="text"
                  v-model="kataKunciPencarian"
                  placeholder="Cari beras, cabai, rica, ikan, goroho..."
                  class="mobile-search-input"
                />
                <button v-if="kataKunciPencarian" type="button" class="btn-clear-mobile" @click="resetPencarian">✕</button>
              </div>
              <button
                type="button"
                :class="['m-filter-toggle-btn', (filterLengkapPublikTerbuka || jumlahFilterLanjutanAktif > 0) ? 'is-active' : '']"
                @click="filterLengkapPublikTerbuka = !filterLengkapPublikTerbuka"
              >
                <span>🎛️</span>
                <span>Filter</span>
                <span v-if="jumlahFilterLanjutanAktif > 0" class="m-filter-count-badge">{{ jumlahFilterLanjutanAktif }}</span>
              </button>
            </div>

            <!-- // Modul: Bar Chip Kategori Instan 1 Sentuhan (Langsung Tampilkan Harga Tanpa Scroll Panjang) -->
            <div class="m-quick-cat-strip" role="tablist" aria-label="Kategori cepat komoditas">
              <button
                v-for="kat in daftarKategoriList"
                :key="kat.key"
                type="button"
                :class="['m-quick-cat-pill', kategoriAktif === kat.key ? 'active' : '']"
                @click="pilihKategori(kat.key)"
              >
                <span>{{ formatTampilanMobileService.ikonKategori(kat.key) }}</span>
                <span>{{ kat.label }}</span>
                <span class="m-quick-cat-num">{{ statistikPublikRiil[kat.key] ?? 0 }}</span>
              </button>
            </div>

            <!-- Panel Filter Lengkap Bertingkat (Lipat / Buka 1 Sentuhan — 100% Fitur Filter Tetap Utuh) -->
            <div v-if="filterLengkapPublikTerbuka" class="m-advanced-filter-drawer">
              <!-- Filter 3-Level Cascading Kategori: Kategori -> Kelompok -> Jenis/Varian -->
              <div class="m-cascade-box">
                <div class="m-cascade-head">🌾 Filter Komoditas Bertingkat (Kategori → Kelompok → Jenis)</div>
                <div class="m-cascade-stack">
                  <div class="m-cascade-field">
                    <label>1. Kategori</label>
                    <select
                      :value="kategoriAktif"
                      @change="pilihKategori(($event.target as HTMLSelectElement).value)"
                      class="m-sort-select"
                      aria-label="Filter kategori pangan"
                    >
                      <option v-for="kat in daftarKategoriList" :key="kat.key" :value="kat.key">
                        {{ kat.key === 'Semua' ? 'Semua Kategori' : kat.label }} ({{ statistikPublikRiil[kat.key] ?? 0 }})
                      </option>
                    </select>
                  </div>

                  <div class="m-cascade-row2">
                    <div class="m-cascade-field">
                      <label>2. Kelompok</label>
                      <select
                        :value="kelompokAktifPublik"
                        @change="pilihKelompokIndukPublik(($event.target as HTMLSelectElement).value)"
                        class="m-sort-select"
                        :disabled="daftarKelompokIndukPublik.length === 0"
                        aria-label="Filter kelompok pangan"
                      >
                        <option value="Semua">Semua Kelompok ({{ daftarKelompokIndukPublik.length }})</option>
                        <option v-for="k in daftarKelompokIndukPublik" :key="k.kelompok" :value="k.kelompok">
                          {{ k.kelompok }} ({{ k.jumlahVarian }})
                        </option>
                      </select>
                    </div>

                    <div class="m-cascade-field">
                      <label>3. Jenis / Varian</label>
                      <select
                        :value="varianAktifPublik"
                        @change="pilihVarianPublik(($event.target as HTMLSelectElement).value)"
                        class="m-sort-select"
                        :disabled="daftarSubVarianPublik.length === 0"
                        aria-label="Filter jenis varian komoditas"
                      >
                        <option value="Semua">Semua Jenis ({{ daftarSubVarianPublik.length }})</option>
                        <option v-for="v in daftarSubVarianPublik" :key="v.kunci" :value="v.kunci">
                          {{ v.nama_komoditas }} ({{ formatRupiah(v.hargaMin) }})
                        </option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Filter 2-Level Wilayah: Kecamatan DULU -> Pasar di Kecamatan Tsb. -->
              <div class="m-cascade-box" style="margin-top: 8px;">
                <div class="m-cascade-head">📍 Wilayah (Kecamatan → Pasar) &amp; Urutan</div>
                <div class="m-filter-row-2">
                  <select
                    :value="kecamatanAktifPublik"
                    @change="pilihKecamatanPublik(($event.target as HTMLSelectElement).value)"
                    class="m-sort-select"
                    aria-label="Filter kecamatan pasar"
                  >
                    <option value="Semua">🏘️ Semua Kecamatan ({{ daftarKecamatanAktifPublik.length }})</option>
                    <option v-for="k in daftarKecamatanAktifPublik" :key="k.kecamatan" :value="k.kecamatan">
                      Kec. {{ k.kecamatan }} ({{ k.jumlahPasar }})
                    </option>
                  </select>

                  <!-- Tombol Multi-Select Pasar (Hanya Pasar di Kecamatan Terpilih!) -->
                  <button
                    type="button"
                    :class="['m-multi-market-btn', pasarTerpilihPublik.length > 0 ? 'has-pick' : '']"
                    @click="modalPilihPasarBuka = true"
                  >
                    <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">🏪 {{ labelTombolPasarPublik }}</span>
                    <span class="m-chev">▼</span>
                  </button>
                </div>

                <!-- Dropdown Urutkan (DEFAULT: Termurah -> Termahal) -->
                <div style="margin-top: 8px;">
                  <select v-model="urutanPublik" class="m-sort-select" style="width: 100%;" aria-label="Urutkan harga">
                    <option value="termurah">⬇️ Harga Termurah → Termahal</option>
                    <option value="termahal">⬆️ Harga Termahal → Termurah</option>
                    <option value="terpopuler">🔥 Paling Banyak Dicari</option>
                    <option value="abjad">🔤 Nama Komoditas (A–Z)</option>
                  </select>
                </div>
              </div>
            </div>

            <!-- Info Algoritma saat mode Paling Banyak Dicari -->
            <div v-if="urutanPublik === 'terpopuler'" class="m-pop-algo-banner">
              🔥 <strong>Paling Banyak Dicari:</strong> Diurutkan otomatis berdasarkan jumlah klik/detail dibuka, pilihan varian &amp; pencarian masyarakat secara langsung.
            </div>

            <!-- Pill Filter Aktif (Kelompok, Varian, Wilayah, Urutan) -->
            <div
              v-if="kelompokAktifPublik !== 'Semua' || varianAktifPublik !== 'Semua' || kecamatanAktifPublik !== 'Semua' || pasarTerpilihPublik.length > 0 || urutanPublik !== 'termurah'"
              class="m-picked-markets-bar"
            >
              <span v-if="kelompokAktifPublik !== 'Semua'" class="m-picked-chip">
                🌾 {{ kelompokAktifPublik }}
                <button type="button" @click="pilihKelompokIndukPublik('Semua')">✕</button>
              </span>
              <span v-if="varianAktifPublik !== 'Semua'" class="m-picked-chip">
                🏷️ Varian terpilih
                <button type="button" @click="pilihVarianPublik('Semua')">✕</button>
              </span>
              <span v-if="kecamatanAktifPublik !== 'Semua'" class="m-picked-chip">
                🏘️ Kec. {{ kecamatanAktifPublik }}
                <button type="button" @click="pilihKecamatanPublik('Semua')">✕</button>
              </span>
              <span v-for="p in pasarTerpilihPublik" :key="p" class="m-picked-chip">
                📍 {{ p }}
                <button type="button" @click="togglePasarPublik(p)">✕</button>
              </span>
              <span v-if="urutanPublik !== 'termurah'" class="m-picked-chip">
                ↕️ {{ urutanPublik === 'termahal' ? 'Termahal' : urutanPublik === 'terpopuler' ? 'Terpopuler' : 'Abjad A–Z' }}
                <button type="button" @click="urutanPublik = 'termurah'">✕</button>
              </span>
              <button type="button" class="m-clear-picked-btn" @click="resetFilterPublik">
                Atur Ulang
              </button>
            </div>

            <!-- Mode Toggle: Ringkasan | Tabel Banding | Semua Pasar -->
            <div class="m-mode-toggle-row">
              <button
                type="button"
                :class="['m-mode-btn', modeTampilanPublik === 'ringkasan' ? 'active' : '']"
                @click="modeTampilanPublik = 'ringkasan'"
              >
                🧩 Ringkasan
              </button>
              <button
                type="button"
                :class="['m-mode-btn', modeTampilanPublik === 'matriks' ? 'active' : '']"
                @click="modeTampilanPublik = 'matriks'"
              >
                📊 Tabel Pasar
              </button>
              <button
                type="button"
                :class="['m-mode-btn', modeTampilanPublik === 'semua-pasar' ? 'active' : '']"
                @click="modeTampilanPublik = 'semua-pasar'"
              >
                🏪 Semua Pasar
              </button>
            </div>
          </div>

          <!-- 6. Subheader InfoRow -->
          <div class="mobile-info-summary-row">
            <span class="info-found-text">
              Menampilkan {{ totalTampilPublik }} {{ modeTampilanPublik === 'semua-pasar' ? 'catatan' : 'komoditas' }}
              {{ kecamatanAktifPublik !== 'Semua' ? `di Kec. ${kecamatanAktifPublik}` : '' }}
            </span>
          </div>

          <!-- 7. Status Loading / Error / Kosong / Daftar Kartu / Matriks -->
          <div v-if="sedangMemuatPublik && dataHargaPublikRiil.length === 0" class="m-pub-state-box">
            Memuat data harga pangan resmi dari basis data...
          </div>

          <div v-else-if="errorMuatPublik" class="m-pub-state-box is-err">
            <p>⚠️ {{ errorMuatPublik }}</p>
            <button type="button" class="m-pub-retry-btn" @click="muatData">🔄 Muat Ulang</button>
          </div>

          <div v-else-if="totalTampilPublik === 0" class="m-pub-state-box">
            <p>Tidak ada komoditas terverifikasi yang cocok dengan filter saat ini.</p>
            <button type="button" class="m-pub-retry-btn" @click="resetFilterPublik">Atur Ulang Filter</button>
          </div>

          <!-- MODE MATRIKS: TABEL PERBANDINGAN VARIAN × PASAR (SCALABLE 15+ PASAR) -->
          <div v-else-if="modeTampilanPublik === 'matriks'" class="m-matrix-wrap">
            <div class="m-matrix-card">
              <div class="m-matrix-legend">
                <span class="m-leg-count">🏪 {{ matriksPerbandinganPublik.daftarKolomPasar.length }} Pasar</span>
                <span class="m-leg-cheap">🟢 Termurah</span>
                <span class="m-leg-exp">🔴 Termahal</span>
                <span>↔ Geser kanan/kiri</span>
              </div>
              <div class="m-matrix-scroll">
                <table class="m-matrix-table">
                  <thead>
                    <tr>
                      <th class="m-mx-sticky">Komoditas / Varian</th>
                      <th v-for="pMeta in matriksPerbandinganPublik.daftarKolomPasarMeta" :key="pMeta.nama_pasar" class="m-mx-num">
                        <div>📍 {{ pMeta.nama_pasar }}</div>
                        <small v-if="pMeta.kecamatan" style="display: block; font-size: 0.62rem; font-weight: 500; opacity: 0.85;">
                          Kec. {{ pMeta.kecamatan }}
                        </small>
                      </th>
                      <th class="m-mx-num">Rata-rata</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(baris, idxB) in matriksPerbandinganPublik.daftarBarisMatriks" :key="baris.kunci">
                      <td class="m-mx-sticky" @click="bukaDetailKomoditasPublik(baris)">
                        <div class="m-mx-name">
                          <span v-if="urutanPublik === 'terpopuler' && idxB < 3" class="m-pop-rank">#{{ idxB + 1 }}</span>
                          {{ baris.nama_komoditas }}
                        </div>
                        <div class="m-mx-sub">{{ baris.kelompok }} • {{ baris.satuanUtama }} • 🔥 {{ baris.jumlahDicari }}x</div>
                        <div
                          v-if="baris.deltaTerbaru && baris.deltaTerbaru.selisih !== 0"
                          class="m-mx-sub"
                          :style="{ fontSize: '0.65rem', fontWeight: 700, color: baris.deltaTerbaru.selisih > 0 ? '#dc2626' : '#15803d' }"
                        >
                          {{ baris.deltaTerbaru.selisih > 0 ? '▲ +' : '▼ -' }}{{ formatRupiah(Math.abs(baris.deltaTerbaru.selisih)) }}
                        </div>
                      </td>
                      <td
                        v-for="pasar in matriksPerbandinganPublik.daftarKolomPasar"
                        :key="pasar"
                        :class="[
                          'm-mx-cell',
                          baris.selPerPasar[pasar]?.posisi === 'termurah' ? 'is-cheap' : '',
                          baris.selPerPasar[pasar]?.posisi === 'termahal' ? 'is-exp' : ''
                        ]"
                        @click="bukaDetailKomoditasPublik(baris)"
                      >
                        <template v-if="baris.selPerPasar[pasar]">
                          <div class="m-mx-val">{{ formatRupiah(baris.selPerPasar[pasar].harga) }}</div>
                          <span v-if="baris.selPerPasar[pasar].posisi === 'termurah'" class="m-mx-tag cheap">Termurah</span>
                          <span v-else-if="baris.selPerPasar[pasar].posisi === 'termahal'" class="m-mx-tag exp">Termahal</span>
                        </template>
                        <span v-else class="m-mx-empty">—</span>
                      </td>
                      <td class="m-mx-avg" @click="bukaDetailKomoditasPublik(baris)">
                        <div class="m-mx-avg-val">{{ formatRupiah(baris.hargaRataRata) }}</div>
                        <span class="m-mx-hist">Riwayat →</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <!-- MODE 1: KARTU KOMODITAS TERKELOMPOK (SMART CARDS — PAGINASI 12/HALAMAN) -->
          <div v-else-if="modeTampilanPublik === 'ringkasan'" class="m-smart-cards-stack">
            <div
              v-for="(grup, idxG) in pagMobile('pub-ringkasan', daftarRingkasanPublik, 12).items"
              :key="grup.kunci"
              class="m-smart-card"
              @click="bukaDetailKomoditasPublik(grup)"
            >
              <div class="m-sc-top">
                <span class="unit-label">{{ grup.satuanUtama }} • {{ grup.kategori }}</span>
                <div style="display: flex; align-items: center; gap: 5px;">
                  <span v-if="urutanPublik === 'terpopuler' && (pagMobile('pub-ringkasan', daftarRingkasanPublik, 12).indeksMulai + idxG) <= 3" class="m-pop-rank">#{{ pagMobile('pub-ringkasan', daftarRingkasanPublik, 12).indeksMulai + idxG }}</span>
                  <span
                    v-if="grup.deltaTerbaru && grup.deltaTerbaru.selisih > 0"
                    class="m-delta-pill up"
                  >
                    ▲ +{{ formatRupiah(grup.deltaTerbaru.selisih) }}
                  </span>
                  <span
                    v-else-if="grup.deltaTerbaru && grup.deltaTerbaru.selisih < 0"
                    class="m-delta-pill down"
                  >
                    ▼ -{{ formatRupiah(Math.abs(grup.deltaTerbaru.selisih)) }}
                  </span>
                  <span v-else class="m-delta-pill stable">• Stabil</span>
                </div>
              </div>

              <div class="m-sc-parent-lbl">{{ grup.kelompok }}</div>
              <h3 class="m-sc-title">{{ grup.nama_komoditas }}</h3>

              <div class="m-sc-price">
                <template v-if="grup.adaPerbedaanHarga">
                  {{ formatRupiah(grup.hargaMin) }} <span class="m-price-sep">–</span> {{ formatRupiah(grup.hargaMax) }}
                </template>
                <template v-else>
                  {{ formatRupiah(grup.hargaMin) }}
                </template>
              </div>

              <div class="m-sc-compare-box">
                <template v-if="grup.adaPerbedaanHarga">
                  <div class="m-sc-cmp-line cheap">
                    <span>🟢 Termurah</span>
                    <span class="m-sc-market-name">{{ grup.pasarTermurah.nama_pasar }}</span>
                    <strong>{{ formatRupiah(grup.pasarTermurah.harga) }}</strong>
                  </div>
                  <div class="m-sc-cmp-line exp">
                    <span>🔴 Termahal</span>
                    <span class="m-sc-market-name">{{ grup.pasarTermahal.nama_pasar }}</span>
                    <strong>{{ formatRupiah(grup.pasarTermahal.harga) }}</strong>
                  </div>
                </template>
                <div v-else-if="grup.jumlahPasar > 1" class="m-sc-single-info">
                  📍 Harga seragam di <strong>{{ grup.jumlahPasar }} pasar</strong>
                </div>
                <div v-else class="m-sc-single-info">
                  <span class="market-pill-tag">📍 {{ grup.pasarTermurah.nama_pasar }}</span>
                </div>
              </div>

              <div class="m-sc-footer">
                <span class="m-pop-chip">🔥 {{ grup.jumlahDicari }}x dicari</span>
                <span class="m-sc-cta">Bandingkan {{ grup.jumlahPasar }} Pasar →</span>
              </div>
            </div>
            <BarPaginasiMobile
              :hasil-paginasi="pagMobile('pub-ringkasan', daftarRingkasanPublik, 12)"
              label-satuan="komoditas"
              @ganti-halaman="aturHalMobile('pub-ringkasan', $event)"
            />
          </div>

          <!-- MODE 2: DAFTAR SEMUA PASAR (GRID 2 KOLOM — PAGINASI 16/HALAMAN) -->
          <div v-else>
            <div class="mobile-commodity-2col-grid">
              <div
                v-for="item in pagMobile('pub-semua-pasar', daftarSemuaPasarPublik, 16).items"
                :key="item.id"
              :class="[
                'mobile-item-card m-flat-clickable',
                item.posisiPasar === 'termurah' ? 'm-flat-cheap' : item.posisiPasar === 'termahal' ? 'm-flat-exp' : ''
              ]"
              @click="bukaDetailKomoditasPublik(item.grupKomoditas)"
            >
              <div class="item-header-row">
                <span class="unit-label">{{ item.satuan }}</span>
                <span class="market-pill-tag" :title="item.nama_pasar">
                  {{ item.nama_pasar }}
                </span>
              </div>

              <h3 class="item-name-heading">{{ item.nama_komoditas }}</h3>

              <div v-if="item.posisiPasar === 'termurah' || item.posisiPasar === 'termahal'" class="m-flat-pos-row">
                <span v-if="item.posisiPasar === 'termurah'" class="m-flat-badge-cheap">🏆 Termurah</span>
                <span v-else class="m-flat-badge-exp">⬆️ Termahal</span>
              </div>

              <div class="item-price-tag">
                {{ formatRupiah(item.harga) }}
              </div>

              <div class="item-footer-row" style="display: flex; justify-content: space-between; align-items: center; gap: 6px;">
                <span class="item-date-text">🔥 {{ item.jumlahDicari }}x</span>
                <span class="item-date-text" style="font-weight: 700; color: #8b1e1e;">Riwayat →</span>
              </div>
            </div>
            </div>
            <div style="padding: 0 14px;">
              <BarPaginasiMobile
                :hasil-paginasi="pagMobile('pub-semua-pasar', daftarSemuaPasarPublik, 16)"
                label-satuan="catatan harga"
                @ganti-halaman="aturHalMobile('pub-semua-pasar', $event)"
              />
            </div>
          </div>
        </div>

        <!-- KONTEN B: GERAKAN PANGAN MURAH (GPM) PUBLIK (TANPA LOGIN, 100% RIIL DB) -->
        <div v-else-if="tabAktif === 'gpm'" class="mobile-gpm-public-section">
          <!-- HeroBanner GPM Mobile -->
          <div class="mobile-hero-card gpm-hero-theme">
            <div class="hero-badge-tag">
              <span>🎟️</span>
              <span>Antrean Daring GPM Manado</span>
            </div>
            <h2 class="hero-title-text">Gerakan Pangan Murah</h2>
            <p class="hero-desc-text">
              Dapatkan komoditas pangan pokok berkualitas dengan harga terjangkau di Kota Manado. <strong>Cukup isi NIK 16 digit & nama tanpa perlu masuk akun.</strong>
            </p>
            <div class="hero-update-date" style="display: flex; gap: 10px; flex-wrap: wrap;">
              <span>📍 {{ semuaAcaraGPMAktif.length }} Jadwal Aktif</span>
              <span>•</span>
              <span>📜 {{ semuaRiwayatGPMPublik.length }} Riwayat Terlaksana</span>
            </div>
          </div>

          <!-- Sub-Tab Publik GPM: Jadwal Aktif vs Riwayat Terlaksana -->
          <div class="m-gpm-pub-tabs">
            <button
              type="button"
              :class="['m-gpm-pub-tab', subTabGPMPublik === 'aktif' ? 'active' : '']"
              @click="subTabGPMPublik = 'aktif'"
            >
              📍 Jadwal Aktif
              <span class="m-gpm-pub-count">{{ semuaAcaraGPMAktif.length }}</span>
            </button>
            <button
              type="button"
              :class="['m-gpm-pub-tab', subTabGPMPublik === 'riwayat' ? 'active' : '']"
              @click="subTabGPMPublik = 'riwayat'"
            >
              📜 Riwayat Terlaksana
              <span class="m-gpm-pub-count">{{ semuaRiwayatGPMPublik.length }}</span>
            </button>
          </div>

          <!-- ERROR MUAT DATA GPM RIIL -->
          <div v-if="errorMuatGPMPublik" class="m-error-alert" style="margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center; gap: 8px;">
            <span>⚠️ {{ errorMuatGPMPublik }}</span>
            <button type="button" class="m-btn-retry-small" @click="muatDataGPM">🔄 Ulangi</button>
          </div>

          <!-- ═══ SUB-TAB 1: JADWAL GPM AKTIF & AMBIL ANTREAN ═══ -->
          <template v-if="subTabGPMPublik === 'aktif'">
            <!-- TIKET ANTREAN HASIL JIKA SUDAH DAFTAR -->
            <div v-if="tiketGPMHasil" class="mobile-ticket-display-card">
              <div class="m-ticket-top">
                <h3 style="margin:0; font-size: 1.1rem; font-weight: 800;">TIKET ANTREAN RESMI GPM</h3>
                <p style="margin:2px 0 0 0; font-size: 0.8rem; opacity: 0.9;">Dinas Pangan Kota Manado</p>
              </div>
              <div class="m-ticket-body">
                <div class="m-ticket-queue-box">
                  <span class="m-ticket-queue-label">NOMOR ANTREAN ANDA</span>
                  <div class="m-ticket-queue-num">
                    #{{ String(tiketGPMHasil.tiket.nomor_antrean).padStart(3, '0') }}
                  </div>
                  <span class="m-ticket-badge-wait">⏳ Menunggu Verifikasi di Lokasi</span>
                </div>

                <!-- QR Code Resmi Mobile (Hanya token unik — NIK tidak di-encode) -->
                <BarcodeGenerator :value="tiketGPMHasil.tiket.kode_barcode" :size="160" />

                <div class="m-ticket-meta-box">
                  <p><span>Nama Pendaftar:</span> <strong>{{ gpmMobileService.parseDataPendaftar(tiketGPMHasil.tiket).nama_bersih || tiketGPMHasil.tiket.nama_pendaftar }}</strong></p>
                  <p><span>Lokasi GPM:</span> <strong>{{ tiketGPMHasil.acara.nama_acara }} — {{ tiketGPMHasil.acara.lokasi }}</strong></p>
                  <p><span>Waktu Pelaksanaan:</span> <strong>{{ tiketGPMHasil.acara.tanggal }} ({{ tiketGPMHasil.acara.jam }})</strong></p>
                  <p>
                    <span>Batas Hadir Daring:</span>
                    <strong style="color: #b91c1c;">
                      Sebelum {{ tiketGPMHasil.acara.batas_hadir || jadwalGPMMobileService.hitungBatasHadir(tiketGPMHasil.acara) }} WITA
                    </strong>
                  </p>
                </div>

                <div class="m-ticket-instruction">
                  📱 <strong>Petunjuk:</strong> Tunjukkan Kode QR ini bersama KTP fisik kepada petugas di lokasi GPM <strong>sebelum pukul {{ tiketGPMHasil.acara.batas_hadir || jadwalGPMMobileService.hitungBatasHadir(tiketGPMHasil.acara) }} WITA</strong>. Lewat batas waktu tersebut, tiket otomatis <strong>Hangus</strong> dan kuota dialihkan ke antrean langsung di lokasi.
                </div>

                <div class="m-ticket-actions-stack">
                  <button
                    type="button"
                    class="btn-m-download-ticket"
                    :disabled="sedangUnduhTiketMobile"
                    @click="unduhTiketGPMMobilePNG"
                  >
                    {{ sedangUnduhTiketMobile ? '⏳ Menyiapkan Tiket...' : '📥 Unduh Tiket (PNG)' }}
                  </button>
                  <button type="button" class="btn-m-take-new" @click="tiketGPMHasil = null">
                    ← Kembali ke Daftar Jadwal GPM
                  </button>
                </div>
              </div>
            </div>

            <!-- JIKA BELUM ADA TIKET: FILTER, PETA SEBARAN & FORM PENDAFTARAN -->
            <div v-else class="mobile-gpm-selection-flow">
              <!-- Bar Filter Kecamatan, Urutan Deterministik & GPS Terdekat -->
              <div class="m-gpm-filter-bar">
                <select v-model="kecamatanFilterGPMPublik" class="m-gpm-filter-select">
                  <option value="Semua">🏘️ Semua Kecamatan</option>
                  <option v-for="kec in daftarKecamatanGPMPublik" :key="kec" :value="kec">
                    Kec. {{ kec }}
                  </option>
                </select>
                <select v-model="modeUrutanGPMPublik" class="m-gpm-filter-select">
                  <option value="otomatis">⭐ Otomatis (Prioritas & Kuota)</option>
                  <option value="kuota-terbanyak">🎟️ Sisa Kuota Terbanyak</option>
                  <option value="terdekat">📍 Terdekat dari Lokasi Saya</option>
                </select>
                <button
                  type="button"
                  :class="['m-gpm-gps-btn', posisiUserGPM ? 'active' : '']"
                  :disabled="sedangCariLokasiGPM"
                  @click="cariLokasiUserGPM"
                >
                  {{ sedangCariLokasiGPM ? '📡 Mencari GPS...' : (posisiUserGPM ? '📍 GPS Aktif (Terdekat)' : '📍 Urutkan Terdekat (GPS)') }}
                </button>
              </div>

              <!-- Empty State jika 0 acara aktif (TIDAK ADA DATA DUMMY) -->
              <div v-if="daftarAcaraGPMPublikAktif.length === 0" class="m-gpm-empty-card">
                <div class="m-gpm-empty-ico">📭</div>
                <h4>Belum Ada Jadwal GPM Aktif</h4>
                <p v-if="kecamatanFilterGPMPublik !== 'Semua'">
                  Tidak ditemukan kegiatan GPM aktif di Kecamatan <strong>{{ kecamatanFilterGPMPublik }}</strong>.
                </p>
                <p v-else>
                  Saat ini belum ada kegiatan Gerakan Pangan Murah yang sedang dibuka pendaftarannya. Anda dapat melihat tingkat keramaian pada riwayat kegiatan sebelumnya.
                </p>
                <div style="display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; margin-top: 10px;">
                  <button
                    v-if="kecamatanFilterGPMPublik !== 'Semua'"
                    type="button"
                    class="m-gpm-empty-btn secondary"
                    @click="kecamatanFilterGPMPublik = 'Semua'"
                  >
                    Tampilkan Semua Kecamatan
                  </button>
                  <button
                    type="button"
                    class="m-gpm-empty-btn"
                    @click="subTabGPMPublik = 'riwayat'"
                  >
                    📜 Lihat Riwayat Terlaksana ({{ semuaRiwayatGPMPublik.length }})
                  </button>
                </div>
              </div>

              <template v-else>
                <!-- Peta Sebaran Lokasi GPM Visual Card -->
                <div class="m-map-visual-card">
                  <div class="m-map-header">
                    <span>🗺️ Titik Lokasi GPM Aktif ({{ daftarAcaraGPMPublikAktif.length }})</span>
                    <span style="font-size: 0.72rem; color: #8b1e1e; font-weight: 700;">Tutup Otomatis WITA</span>
                  </div>
                  
                  <!-- Peta Leaflet Interaktif (100% Data Riil DB) -->
                  <div id="petaGpmMobile" class="m-leaflet-map-box"></div>

                  <div class="m-map-body-graphic">
                    <div 
                      v-for="acara in daftarAcaraGPMPublikAktif" 
                      :key="acara.id" 
                      :class="[
                        'm-map-grid-pin',
                        acaraGPMDipilih?.id === acara.id ? 'active' : '',
                        acara.statusOperasional.kuotaPenuh ? 'is-full' : ''
                      ]"
                      @click="pilihAcaraGpm(acara)"
                    >
                      <div class="pin-top-row">
                        <span :class="['m-gpm-status-pill', 'st-' + acara.statusOperasional.kode.toLowerCase().replace(/\s+/g, '-')]">
                          {{ acara.statusOperasional.label }}
                        </span>
                        <span :class="['m-pin-quota-pill', acara.statusOperasional.kuotaPenuh ? 'full' : '']">
                          {{ acara.statusOperasional.kuotaPenuh ? 'HABIS' : `Sisa ${acara.statusOperasional.sisaKuota}/${acara.statusOperasional.kuotaMaks}` }}
                        </span>
                      </div>
                      <div class="pin-info-wrap">
                        <strong class="pin-name">{{ acara.nama_acara }}</strong>
                        <span class="pin-sub">📍 {{ acara.lokasi }} (Kec. {{ acara.kecamatan }})</span>
                        <span class="pin-time-sub">
                          📅 {{ jadwalGPMMobileService.formatTanggalID(acara.tanggal) }} · ⏰ {{ acara.jam_mulai }}–{{ acara.jam_selesai }} WITA
                          <template v-if="acara.mode_pendaftaran !== 'langsung'"> · ⏱️ Batas Daring {{ acara.statusOperasional.batasHadir }} WITA</template>
                          <template v-if="acara.jarakKm !== null && acara.jarakKm !== undefined"> · 🧭 {{ acara.jarakKm }} km</template>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Kartu Detail Acara GPM yang Dipilih -->
                <div v-if="acaraGPMDipilihTeranalisis" class="m-selected-event-card">
                  <div class="m-event-header">
                    <div>
                      <span :class="['m-gpm-status-pill', 'st-' + acaraGPMDipilihTeranalisis.statusOperasional.kode.toLowerCase().replace(/\s+/g, '-')]">
                        {{ acaraGPMDipilihTeranalisis.statusOperasional.label }}
                      </span>
                      <h3 class="m-event-title" style="margin-top: 6px;">{{ acaraGPMDipilihTeranalisis.nama_acara }}</h3>
                    </div>
                    <span :class="['m-event-quota', acaraGPMDipilihTeranalisis.statusOperasional.kuotaPenuh ? 'quota-habis' : '']">
                      {{ acaraGPMDipilihTeranalisis.statusOperasional.kuotaPenuh
                        ? 'Kuota Habis'
                        : `Sisa ${acaraGPMDipilihTeranalisis.statusOperasional.sisaKuota} / ${acaraGPMDipilihTeranalisis.statusOperasional.kuotaMaks}` }}
                    </span>
                  </div>

                  <div class="m-event-info">
                    <p>📍 {{ acaraGPMDipilihTeranalisis.lokasi }} (Kec. {{ acaraGPMDipilihTeranalisis.kecamatan }})</p>
                    <p>📅 {{ jadwalGPMMobileService.formatTanggalID(acaraGPMDipilihTeranalisis.tanggal) }} · ⏰ {{ acaraGPMDipilihTeranalisis.jam_mulai }} - {{ acaraGPMDipilihTeranalisis.jam_selesai }} WITA</p>
                    <p style="font-size: 0.76rem; color: #334155; font-weight: 700;">
                      📝 {{ acaraGPMDipilihTeranalisis.statusOperasional.infoModePendaftaran.label }}
                    </p>
                    <p
                      v-if="acaraGPMDipilihTeranalisis.mode_pendaftaran !== 'langsung'"
                      :style="{ fontSize: '0.77rem', fontWeight: 700, color: acaraGPMDipilihTeranalisis.statusOperasional.lewatBatasHadir ? '#b45309' : '#991b1b' }"
                    >
                      <template v-if="acaraGPMDipilihTeranalisis.statusOperasional.punyaBatasDaringLebihAwal">
                        ⏱️ Batas Hadir Daring: Sebelum {{ acaraGPMDipilihTeranalisis.statusOperasional.batasHadir }} WITA
                        {{ acaraGPMDipilihTeranalisis.statusOperasional.lewatBatasHadir
                          ? '(Terlewati — kuota dialihkan ke warga lokal di lokasi)'
                          : '(Lewat jam ini tiket daring Hangus & dialihkan ke lokasi)' }}
                      </template>
                      <template v-else>
                        ⏱️ Pendaftaran daring buka hingga acara selesai pukul {{ acaraGPMDipilihTeranalisis.jam_selesai }} WITA
                      </template>
                    </p>
                    <p style="font-size: 0.75rem; color: #64748b;">🕒 {{ acaraGPMDipilihTeranalisis.statusOperasional.keteranganWaktu }} · Otomatis ditutup pukul {{ acaraGPMDipilihTeranalisis.jam_selesai }} WITA</p>
                  </div>

                  <!-- Progress Kuota Riil -->
                  <div style="margin: 10px 0;">
                    <div style="display: flex; justify-content: space-between; font-size: 0.74rem; color: #475569; margin-bottom: 4px;">
                      <span>Antrean Terisi: <strong>{{ acaraGPMDipilihTeranalisis.statusOperasional.terisi }} / {{ acaraGPMDipilihTeranalisis.statusOperasional.kuotaMaks }}</strong></span>
                      <strong>{{ acaraGPMDipilihTeranalisis.statusOperasional.persenTerisi }}%</strong>
                    </div>
                    <div class="m-gpm-progress-track">
                      <div
                        class="m-gpm-progress-fill"
                        :class="{ full: acaraGPMDipilihTeranalisis.statusOperasional.kuotaPenuh }"
                        :style="{ width: acaraGPMDipilihTeranalisis.statusOperasional.persenTerisi + '%' }"
                      ></div>
                    </div>
                  </div>

                  <!-- // Modul: Kartu Komoditas GPM Publik Mobile (Chip Modern + Expandable) -->
                  <div
                    class="m-event-commodities"
                    v-if="daftarKomoditasAcaraDipilihPublik.length > 0"
                  >
                    <div class="m-pub-comm-head">
                      <strong>🌾 Komoditas Pangan Murah Tersedia</strong>
                      <span class="m-pub-comm-badge">{{ daftarKomoditasAcaraDipilihPublik.length }} Item</span>
                    </div>
                    <div :class="['m-pub-comm-chips', komoditasPublikTerbukaMobile ? 'is-expanded' : '']">
                      <span
                        v-for="(item, idxC) in (komoditasPublikTerbukaMobile ? daftarKomoditasAcaraDipilihPublik : daftarKomoditasAcaraDipilihPublik.slice(0, 6))"
                        :key="idxC"
                        class="m-pub-comm-chip"
                      >
                        <span class="m-pub-comm-dot"></span>
                        <span class="m-pub-comm-name">{{ item.nama }}</span>
                        <span v-if="item.satuan" class="m-pub-comm-unit">{{ item.satuan }}</span>
                      </span>
                    </div>
                    <button
                      v-if="daftarKomoditasAcaraDipilihPublik.length > 6"
                      type="button"
                      class="m-pub-comm-toggle"
                      @click="komoditasPublikTerbukaMobile = !komoditasPublikTerbukaMobile"
                    >
                      {{ komoditasPublikTerbukaMobile
                        ? '▲ Tampilkan lebih ringkas'
                        : `▾ Lihat ${daftarKomoditasAcaraDipilihPublik.length - 6} komoditas lainnya (${daftarKomoditasAcaraDipilihPublik.length} total)` }}
                    </button>
                  </div>

                  <!-- KONDISI 1: TERKUNCI OTOMATIS KARENA SUDAH LEWAT JAM WITA / SELESAI -->
                  <div v-if="acaraGPMDipilihTeranalisis.statusOperasional.sudahBerakhir" class="m-gpm-locked-banner locked-ended">
                    <span class="m-lock-ico">🔒</span>
                    <div>
                      <strong>Kegiatan GPM Telah Berakhir</strong>
                      <p>Pendaftaran antrean otomatis ditutup karena jadwal telah melewati pukul {{ acaraGPMDipilihTeranalisis.jam_selesai }} WITA.</p>
                      <button type="button" class="m-gpm-empty-btn" style="margin-top: 8px;" @click="subTabGPMPublik = 'riwayat'">
                        📜 Lihat Statistik di Riwayat
                      </button>
                    </div>
                  </div>

                  <!-- KONDISI 2: TERKUNCI OTOMATIS KARENA KUOTA HABIS -->
                  <div v-else-if="acaraGPMDipilihTeranalisis.statusOperasional.kuotaPenuh" class="m-gpm-locked-banner locked-full">
                    <span class="m-lock-ico">🚫</span>
                    <div>
                      <strong>Kuota Antrean Telah Habis</strong>
                      <p>Seluruh kuota antrean ({{ acaraGPMDipilihTeranalisis.statusOperasional.terisi }} / {{ acaraGPMDipilihTeranalisis.statusOperasional.kuotaMaks }}) telah terisi penuh. Silakan pilih lokasi GPM lain yang masih tersedia.</p>
                    </div>
                  </div>

                  <!-- KONDISI 2B: MODE DATANG LANGSUNG (TANPA PENDAFTARAN DARING) -->
                  <div v-else-if="acaraGPMDipilihTeranalisis.mode_pendaftaran === 'langsung'" class="m-gpm-locked-banner" style="background: #eff6ff; border-color: #bfdbfe; color: #1e3a8a;">
                    <span class="m-lock-ico">📍</span>
                    <div>
                      <strong>Datang Langsung ke Lokasi (Tanpa Daftar Daring)</strong>
                      <p>Kegiatan ini tidak memerlukan antrean daring. Silakan datang langsung ke <strong>{{ acaraGPMDipilihTeranalisis.lokasi }}</strong> dengan membawa KTP/KK pada jadwal yang tertera.</p>
                    </div>
                  </div>

                  <!-- KONDISI 2C: LEWAT BATAS HADIR DARING — KUOTA DIALIHKAN KE WARGA LOKAL DI LOKASI -->
                  <div v-else-if="acaraGPMDipilihTeranalisis.statusOperasional.lewatBatasHadir" class="m-gpm-locked-banner" style="background: #fffbeb; border-color: #fde68a; color: #92400e;">
                    <span class="m-lock-ico">⏱️</span>
                    <div>
                      <strong>Pendaftaran Daring Ditutup — Kuota Dialihkan ke Lokasi</strong>
                      <p>
                        Batas hadir tiket daring (<strong>{{ acaraGPMDipilihTeranalisis.statusOperasional.batasHadir }} WITA</strong>) telah terlewati. Tiket daring yang tidak datang otomatis <strong>Hangus</strong> dan sisa <strong>{{ acaraGPMDipilihTeranalisis.statusOperasional.sisaKuota }} kuota</strong> kini terbuka untuk warga yang datang langsung ke <strong>{{ acaraGPMDipilihTeranalisis.lokasi }}</strong> hingga pukul {{ acaraGPMDipilihTeranalisis.jam_selesai }} WITA (bawa KTP/KK).
                      </p>
                    </div>
                  </div>

                  <!-- KONDISI 3: FORMULIR AMBIL ANTREAN AKTIF (TANPA LOGIN) -->
                  <form v-else @submit.prevent="ambilNomorAntreanMobile" class="m-queue-form">
                    <h4 class="m-form-heading">🎟️ Formulir Ambil Nomor Antrean</h4>
                    <p class="m-form-subheading">
                      {{ acaraGPMDipilihTeranalisis.mode_penerima === 'keluarga'
                        ? 'Berbasis Keluarga: 1 Kartu Keluarga (16 digit) = 1 nomor antrean. '
                        : 'Masyarakat tidak perlu masuk akun, cukup isi NIK (16 digit) dan nama lengkap. ' }}
                      <strong style="color: #991b1b;">
                        {{ acaraGPMDipilihTeranalisis.statusOperasional.punyaBatasDaringLebihAwal
                          ? `Wajib hadir & pindai QR sebelum ${acaraGPMDipilihTeranalisis.statusOperasional.batasHadir} WITA agar tiket tidak hangus.`
                          : `Hadir & pindai QR sebelum acara berakhir pukul ${acaraGPMDipilihTeranalisis.jam_selesai} WITA.` }}
                      </strong>
                    </p>

                    <div v-if="pesanErrorGPM" class="m-error-alert">
                      ⚠️ {{ pesanErrorGPM }}
                    </div>

                    <div class="m-input-group-mobile">
                      <label>NOMOR INDUK KEPENDUDUKAN (NIK) <span style="color: #ef4444;">* (Wajib 16 Digit)</span></label>
                      <input 
                        type="text" 
                        required 
                        maxlength="16"
                        v-model="formAntreanGPM.nik" 
                        placeholder="Contoh: 7171012345678901"
                        class="m-input-text"
                        @input="formAntreanGPM.nik = formAntreanGPM.nik.replace(/[^0-9]/g, '').slice(0, 16)"
                      />
                      <small :style="{ color: formAntreanGPM.nik?.length === 16 ? '#16a34a' : '#64748b', fontSize: '0.74rem', marginTop: '3px', display: 'block' }">
                        {{ formAntreanGPM.nik?.length || 0 }}/16 digit {{ formAntreanGPM.nik?.length > 0 && formAntreanGPM.nik?.length < 16 ? `(Kurang ${16 - formAntreanGPM.nik.length} digit)` : '' }}
                      </small>
                    </div>

                    <template v-if="acaraGPMDipilihTeranalisis.mode_penerima === 'keluarga'">
                      <div class="m-input-group-mobile">
                        <label>NOMOR KARTU KELUARGA (KK) <span style="color: #ef4444;">* (Wajib 16 Digit)</span></label>
                        <input
                          type="text"
                          required
                          maxlength="16"
                          v-model="formAntreanGPM.no_kk"
                          placeholder="Contoh: 7171011234560001"
                          class="m-input-text"
                          @input="formAntreanGPM.no_kk = formAntreanGPM.no_kk.replace(/[^0-9]/g, '').slice(0, 16)"
                        />
                        <small :style="{ color: formAntreanGPM.no_kk?.length === 16 ? '#16a34a' : '#64748b', fontSize: '0.74rem', marginTop: '3px', display: 'block' }">
                          {{ formAntreanGPM.no_kk?.length || 0 }}/16 digit
                        </small>
                      </div>
                      <div class="m-input-group-mobile">
                        <label>JUMLAH ANGGOTA KELUARGA (ORANG)</label>
                        <input
                          type="number"
                          min="1"
                          max="20"
                          v-model.number="formAntreanGPM.jumlah_anggota"
                          class="m-input-text"
                        />
                      </div>
                    </template>

                    <div class="m-input-group-mobile">
                      <label>NAMA LENGKAP <span style="color: #ef4444;">*</span></label>
                      <input 
                        type="text" 
                        required 
                        v-model="formAntreanGPM.nama_lengkap" 
                        placeholder="Budi Santoso"
                        class="m-input-text"
                        @input="formAntreanGPM.nama_lengkap = formAntreanGPM.nama_lengkap.replace(/[^a-zA-Z\s'.]/g, '')"
                      />
                    </div>

                    <div class="m-input-group-mobile">
                      <label>NOMOR TELEPON / WHATSAPP <span style="color: #64748b; font-weight: normal;">(Opsional)</span></label>
                      <input 
                        type="tel" 
                        v-model="formAntreanGPM.nomor_telepon" 
                        placeholder="081234567890 (Boleh kosong)"
                        class="m-input-text"
                        @input="formAntreanGPM.nomor_telepon = formAntreanGPM.nomor_telepon.replace(/[^0-9]/g, '').slice(0, 15)"
                      />
                    </div>

                    <button type="submit" class="btn-m-get-queue" :disabled="sedangDaftarGPM">
                      {{ sedangDaftarGPM ? 'Memproses...' : '🎟️ Dapatkan Nomor Antrean & Kode QR' }}
                    </button>
                  </form>
                </div>
              </template>
            </div>
          </template>

          <!-- ═══ SUB-TAB 2: RIWAYAT GPM TERLAKSANA (STATISTIK AGREGAT PUBLIK, TANPA DATA PRIBADI) ═══ -->
          <div v-else class="m-gpm-pub-history-wrap">
            <!-- Filter Kecamatan Riwayat -->
            <div class="m-gpm-filter-bar" style="margin-bottom: 10px;">
              <select v-model="kecamatanFilterGPMPublik" class="m-gpm-filter-select" style="flex: 1;">
                <option value="Semua">🏘️ Semua Kecamatan</option>
                <option v-for="kec in daftarKecamatanGPMPublik" :key="kec" :value="kec">
                  Kec. {{ kec }}
                </option>
              </select>
            </div>

            <!-- Ringkasan KPI Agregat -->
            <div class="m-gpm-hist-kpi-grid">
              <div class="m-hist-kpi-box">
                <span class="lbl">Terlaksana</span>
                <strong>{{ ringkasanRiwayatGPMPublik.totalKegiatan }}</strong>
              </div>
              <div class="m-hist-kpi-box">
                <span class="lbl">Total Pendaftar</span>
                <strong>{{ ringkasanRiwayatGPMPublik.totalTerdaftar }}</strong>
              </div>
              <div class="m-hist-kpi-box">
                <span class="lbl">Hadir Terverif</span>
                <strong>{{ ringkasanRiwayatGPMPublik.totalHadir }}</strong>
              </div>
              <div class="m-hist-kpi-box">
                <span class="lbl">Rata Keramaian</span>
                <strong>{{ ringkasanRiwayatGPMPublik.rataKeramaian }}%</strong>
              </div>
            </div>

            <div class="m-gpm-privacy-strip">
              🛡️ Transparansi Publik: Menampilkan rekap statistik keramaian & antusiasme tiap lokasi GPM tanpa menampilkan data pribadi warga (UU PDP).
            </div>

            <div v-if="daftarRiwayatGPMPublik.length === 0" class="m-gpm-empty-card">
              <div class="m-gpm-empty-ico">📜</div>
              <h4>Belum Ada Riwayat GPM Terlaksana</h4>
              <p>Arsip kegiatan GPM yang telah selesai akan tampil otomatis di sini beserta indikator tingkat keramaiannya.</p>
            </div>

            <div v-else class="m-pub-hist-list">
              <div v-for="acara in pagMobile('pub-gpm-riwayat', daftarRiwayatGPMPublik, 5).items" :key="acara.id" class="m-pub-hist-card">
                <div class="m-pub-hist-top">
                  <span class="m-history-tag-done">✓ Terlaksana</span>
                  <span :class="['m-crowd-badge', 'crowd-' + acara.statusOperasional.kelasAntusiasme]">
                    {{ acara.statusOperasional.labelAntusiasme }}
                  </span>
                </div>
                <h4 class="m-pub-hist-title">{{ acara.nama_acara }}</h4>
                <p class="m-pub-hist-meta">📍 {{ acara.lokasi }} (Kec. {{ acara.kecamatan }})</p>
                <p class="m-pub-hist-meta">📅 {{ jadwalGPMMobileService.formatTanggalID(acara.tanggal) }} · ⏰ {{ acara.jam_mulai }}–{{ acara.jam_selesai }} WITA</p>

                <div style="margin: 8px 0;">
                  <div style="display: flex; justify-content: space-between; font-size: 0.72rem; color: #475569; margin-bottom: 4px;">
                    <span>Keterisian Antrean</span>
                    <strong>{{ acara.statusOperasional.terisi }} / {{ acara.statusOperasional.kuotaMaks }} ({{ acara.statusOperasional.persenTerisi }}%)</strong>
                  </div>
                  <div class="m-gpm-progress-track">
                    <div
                      class="m-gpm-progress-fill"
                      :class="{ full: acara.statusOperasional.persenTerisi >= 90 }"
                      :style="{ width: acara.statusOperasional.persenTerisi + '%' }"
                    ></div>
                  </div>
                </div>

                <div class="m-pub-hist-stats">
                  <div>
                    <span class="lbl">Kuota</span>
                    <strong>{{ acara.statusOperasional.kuotaMaks }}</strong>
                  </div>
                  <div>
                    <span class="lbl">Mendaftar</span>
                    <strong>{{ acara.statusOperasional.terisi }}</strong>
                  </div>
                  <div>
                    <span class="lbl">Hadir</span>
                    <strong>{{ acara.statusOperasional.totalHadir }}</strong>
                  </div>
                </div>

                <!-- // Modul: Chip Komoditas Rapi pada Kartu Riwayat GPM Publik Mobile -->
                <div v-if="jadwalGPMMobileService.uraiDaftarKomoditas(acara.komoditas_tersedia).length > 0" class="m-pub-hist-kom">
                  <div class="m-pub-comm-head" style="margin-bottom: 6px;">
                    <strong>🌾 Komoditas ({{ jadwalGPMMobileService.uraiDaftarKomoditas(acara.komoditas_tersedia).length }})</strong>
                    <button
                      v-if="jadwalGPMMobileService.uraiDaftarKomoditas(acara.komoditas_tersedia).length > 5"
                      type="button"
                      class="m-pub-comm-inline-more"
                      @click="toggleKomoditasRiwayatMobile(acara.id)"
                    >
                      {{ riwayatKomoditasTerbukaMobile[acara.id] ? 'Ringkas ▴' : `+${jadwalGPMMobileService.uraiDaftarKomoditas(acara.komoditas_tersedia).length - 5} lainnya ▾` }}
                    </button>
                  </div>
                  <div :class="['m-pub-comm-chips', riwayatKomoditasTerbukaMobile[acara.id] ? 'is-expanded' : '']">
                    <span
                      v-for="(item, idxR) in (riwayatKomoditasTerbukaMobile[acara.id]
                        ? jadwalGPMMobileService.uraiDaftarKomoditas(acara.komoditas_tersedia)
                        : jadwalGPMMobileService.uraiDaftarKomoditas(acara.komoditas_tersedia).slice(0, 5))"
                      :key="idxR"
                      class="m-pub-comm-chip is-compact"
                    >
                      <span class="m-pub-comm-name">{{ item.nama }}</span>
                      <span v-if="item.satuan" class="m-pub-comm-unit">{{ item.satuan }}</span>
                    </span>
                  </div>
                </div>
              </div>
              <BarPaginasiMobile
                :hasil-paginasi="pagMobile('pub-gpm-riwayat', daftarRiwayatGPMPublik, 5)"
                label-satuan="riwayat GPM"
                @ganti-halaman="aturHalMobile('pub-gpm-riwayat', $event)"
              />
            </div>
          </div>
        </div>

        <!-- KONTEN C: DAFTAR PASAR & PETA LOKASI PUBLIK (100% DATA RIIL ADMIN SUPABASE) -->
        <DaftarPasarMobile
          v-else-if="tabAktif === 'pasar'"
          :daftar-harga-terbit="dataHargaPublikRiil"
          @lihat-harga-pasar="lihatHargaDariDaftarPasarMobile"
        />

        <!-- KONTEN D: HALAMAN TENTANG PEMBUAT (UNIVERSITAS KATOLIK DE LA SALLE — KELOMPOK 14 MPPL) -->
        <div v-else-if="tabAktif === 'tentang'" class="m-tentang-page">
          <button
            type="button"
            class="m-tentang-back-btn"
            @click="tabAktif = tabSebelumTentangMobile || 'harga'"
          >
            ← {{ tabSebelumTentangMobile === 'gpm' ? 'Kembali ke GPM' : tabSebelumTentangMobile === 'pasar' ? 'Kembali ke Daftar Pasar' : 'Kembali ke Harga Pangan' }}
          </button>

          <div class="m-tentang-card">
            <div class="m-tentang-top-bar" aria-hidden="true"></div>
            <div class="m-tentang-logo-wrap">
              <img
                src="/logo-delasalle.png"
                alt="Logo Universitas Katolik De La Salle Manado"
                class="m-tentang-logo-img"
              />
            </div>
            <span class="m-tentang-eyebrow">Tentang Pengembang</span>
            <h2 class="m-tentang-title">Dibuat oleh Universitas Katolik De La Salle</h2>
            <div class="m-tentang-group-pill">Kelompok 14 MPPL</div>
            <div class="m-tentang-divider"></div>
            <p class="m-tentang-members-label">Anggota Tim</p>
            <div class="m-tentang-members-grid">
              <div
                v-for="anggota in [
                  { nama: 'Edrick', inisial: 'E' },
                  { nama: 'Effrend', inisial: 'E' },
                  { nama: 'Regina', inisial: 'R' },
                  { nama: 'Mareta', inisial: 'M' }
                ]"
                :key="anggota.nama"
                class="m-tentang-member-chip"
              >
                <span class="m-tentang-avatar">{{ anggota.inisial }}</span>
                <span class="m-tentang-name">{{ anggota.nama }}</span>
              </div>
            </div>
            <p class="m-tentang-footnote">
              SIPATOKAAN — Sistem Informasi Pangan Kota Manado • Dinas Pangan Pemerintah Kota Manado
            </p>
          </div>
        </div>

        <!-- 8. Footer Mobile -->
        <div class="mobile-source-footer">
          <p>Sumber Resmi: Dinas Pangan Pemerintah Kota Manado</p>
        </div>
      </ion-content>

      <!-- // Modul: Ikon Informasi Kecil Kanan Bawah pada Tampilan Umum (Harga, GPM, Daftar Pasar) -->
      <button
        v-if="tabAktif !== 'tentang'"
        type="button"
        class="m-public-info-fab"
        title="Tentang Pembuat Aplikasi"
        aria-label="Tentang Pembuat Aplikasi"
        @click="bukaTentangPembuatMobile"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
      </button>

      <!-- // Modul: Navigasi Bawah Mengambang Frosted Glass Publik (Ramah Jempol — Harga, GPM, Pasar, Masuk) -->
      <nav class="m-floating-bottom-nav is-public" aria-label="Navigasi Utama Publik">
        <button
          type="button"
          :class="['m-bnav-item', tabAktif === 'harga' ? 'active' : '']"
          @click="tabAktif = 'harga'"
        >
          <span class="m-bnav-icon">🏷️</span>
          <span class="m-bnav-label">Harga</span>
        </button>
        <button
          type="button"
          :class="['m-bnav-item', tabAktif === 'gpm' ? 'active' : '']"
          @click="tabAktif = 'gpm'"
        >
          <span class="m-bnav-icon">🎪</span>
          <span class="m-bnav-label">GPM</span>
        </button>
        <button
          type="button"
          :class="['m-bnav-item', tabAktif === 'pasar' ? 'active' : '']"
          @click="tabAktif = 'pasar'"
        >
          <span class="m-bnav-icon">🏪</span>
          <span class="m-bnav-label">Pasar</span>
        </button>
        <button
          type="button"
          class="m-bnav-item is-login-tab"
          @click="bukaLoginMobile"
        >
          <span class="m-bnav-icon">🔐</span>
          <span class="m-bnav-label">Masuk</span>
        </button>
      </nav>
    </div>

    <!-- ===============================================================================
         MODAL PENGATURAN KONEKSI SERVER & WEBSITE
         =============================================================================== -->
    <div v-if="tampilkanModalServer" class="server-config-modal-overlay" @click.self="tampilkanModalServer = false">
      <div class="server-config-modal-card">
        <div class="server-modal-header">
          <div class="server-modal-title-wrap">
            <span class="server-icon-pulse">🌐</span>
            <div>
              <h3 class="server-m-title">Koneksi Server & Web</h3>
              <p class="server-m-sub">Sinkronisasi data ponsel dan Situs Web Dinas Pangan</p>
            </div>
          </div>
          <button type="button" class="btn-close-server-modal" @click="tampilkanModalServer = false">✕</button>
        </div>

        <div class="server-modal-body">
          <!-- Status Banner -->
          <div :class="['server-status-banner', statusKoneksi.online ? 'is-online' : 'is-offline']">
            <div class="server-status-icon">
              {{ statusKoneksi.online ? '🟢' : '🔴' }}
            </div>
            <div class="server-status-details">
              <strong>
                {{ statusKoneksi.online
                  ? (modeServerPilihan === 'lokal' ? 'Terhubung ke Peladen Lokal (SSE)' : 'Terhubung ke Peladen Daring')
                  : 'Server Belum Terhubung' }}
              </strong>
              <p>{{ statusKoneksi.pesan }}</p>
              <div v-if="statusKoneksi.online" class="server-latency-text">
                Respon Peladen: {{ statusKoneksi.latency }}ms · Mode: {{ modeServerPilihan === 'lokal' ? 'Server Lokal' : 'Daring' }}
              </div>
            </div>
          </div>

          <!-- // Modul: Pengalih Dual-Mode Sumber Basis Data Mobile (Daring <-> Lokal LAN) -->
          <div class="server-mode-switch-grid">
            <button
              type="button"
              :class="['server-mode-choice', modeServerPilihan === 'supabase' ? 'active' : '']"
              @click="pilihModeServer('supabase')"
            >
              <span>🌐</span>
              <strong>Peladen Daring</strong>
              <small>Koneksi Internet Utama</small>
            </button>
            <button
              type="button"
              :class="['server-mode-choice', modeServerPilihan === 'lokal' ? 'active' : '']"
              @click="pilihModeServer('lokal')"
            >
              <span>🏠</span>
              <strong>Peladen Lokal</strong>
              <small>Jaringan LAN · Realtime SSE</small>
            </button>
          </div>

          <template v-if="modeServerPilihan === 'lokal'">
            <!-- Petunjuk Cepat -->
            <div class="server-hint-box">
              💡 <strong>Panduan Mode Lokal:</strong> Impor <code>setup_postgresql_mandiri.sql</code> ke PostgreSQL lalu nyalakan <code>npm --prefix backend start</code> di laptop/PC dan pastikan HP berada pada Wi-Fi yang sama.
            </div>

            <!-- Form Input Alamat IP Server Lokal -->
            <div class="server-form-group">
              <label>ALAMAT IP / URL PELADEN POSTGRESQL LOKAL</label>
              <div class="server-input-wrapper">
                <input 
                  type="text" 
                  v-model="inputUrlServer" 
                  placeholder="http://192.168.0.201:3000"
                  class="server-input-field"
                />
                <button 
                  type="button" 
                  class="btn-test-conn" 
                  :disabled="sedangUjiKoneksi"
                  @click="lakukanUjiKoneksi"
                >
                  {{ sedangUjiKoneksi ? 'Menguji...' : 'Uji Koneksi' }}
                </button>
              </div>
            </div>

            <!-- Pilihan Preset Cepat -->
            <div class="server-presets-section">
              <span class="presets-label">Pilihan Cepat Alamat Server Lokal:</span>
              <div class="presets-chips">
                <button 
                  type="button" 
                  class="btn-preset-chip" 
                  @click="pilihPreset(`http://${DEFAULT_HOST_LAN}:${DEFAULT_PORT}`)"
                >
                  💻 IP Laptop Ini ({{ DEFAULT_HOST_LAN }})
                </button>
                <button 
                  type="button" 
                  class="btn-preset-chip" 
                  @click="pilihPreset('http://10.0.2.2:3000')"
                >
                  📱 Emulator Android (10.0.2.2)
                </button>
                <button 
                  type="button" 
                  class="btn-preset-chip" 
                  @click="pilihPreset('http://localhost:3000')"
                >
                  🌐 Localhost (localhost:3000)
                </button>
              </div>
            </div>
          </template>

          <div v-else class="server-hint-box">
            🌐 <strong>Mode Peladen Daring:</strong> Terhubung langsung ke basis data daring utama dengan sinkronisasi otomatis realtime tanpa menyalakan server lokal.
            <div style="margin-top: 8px;">
              <button
                type="button"
                class="btn-test-conn"
                :disabled="sedangUjiKoneksi"
                @click="lakukanUjiKoneksi"
              >
                {{ sedangUjiKoneksi ? 'Menguji...' : '🔍 Uji Koneksi' }}
              </button>
            </div>
          </div>
        </div>

        <div class="server-modal-footer">
          <button type="button" class="btn-cancel-server" @click="tampilkanModalServer = false">
            Batal
          </button>
          <button type="button" class="btn-save-server" @click="simpanKonfigurasiServer" :disabled="sedangUjiKoneksi">
            💾 Simpan & Hubungkan
          </button>
        </div>
      </div>
    </div>

    <!-- ===============================================================================
         MODAL 1: PROFIL PETUGAS & GANTI KATA SANDI MANDIRI (SEMUA ROLE)
         =============================================================================== -->
    <div v-if="modalProfilBuka" class="server-config-modal-overlay" @click.self="modalProfilBuka = false">
      <div class="server-config-modal-card">
        <div class="server-modal-header">
          <div class="server-modal-title-wrap">
            <span class="server-icon-pulse">👤</span>
            <div>
              <h3 class="server-m-title">Profil Pengguna</h3>
              <p class="server-m-sub">{{ userAktif?.nama }} · {{ formatPeranLengkap(peranAktif) }}</p>
            </div>
          </div>
          <button type="button" class="btn-close-modal-icon" @click="modalProfilBuka = false">✕</button>
        </div>

        <div class="server-modal-body">
          <div class="m-profile-info-box">
            <div class="m-profile-avatar-large">
              <img v-if="userAktif?.foto_profil" :src="userAktif.foto_profil" alt="Avatar" class="avatar-fit-circle" />
              <span v-else>{{ (userAktif?.nama ? userAktif.nama.charAt(0) : 'P').toUpperCase() }}</span>
            </div>
            <div>
              <h4 style="margin: 0; font-size: 1rem; color: #1e293b;">{{ userAktif?.nama }}</h4>
              <p style="margin: 2px 0 0 0; font-size: 0.8rem; color: #64748b;">{{ userAktif?.username }} · {{ userAktif?.email }}</p>
              <span class="user-role-badge" :class="'role-' + peranAktif.toLowerCase()" style="margin-top: 4px; display: inline-block;">
                {{ formatPeranLengkap(peranAktif) }}
              </span>
            </div>
          </div>

          <div class="s-field" style="margin-top: 14px;">
            <label>Foto Profil Pengguna:</label>
            <input type="file" ref="inputFotoMobileRef" accept="image/*" style="display: none;" @change="handlePilihBerkasFotoMobile" />
            <div style="display: flex; gap: 8px; margin-bottom: 8px;">
              <button type="button" class="btn-m-add" style="flex: 1; background: #f1f5f9; color: #334155; border: 1px solid #cbd5e1;" @click="pilihFotoDariPerangkat">
                📁 Unggah Foto (Galeri)
              </button>
              <button type="button" class="btn-m-add" style="flex: 1; background: #8b1e1e; color: #fff;" @click="eksekusiGantiFotoProfil">
                Simpan Foto
              </button>
            </div>
            <input type="text" v-model="inputFotoProfilUrl" placeholder="Atau tempel URL gambar..." />
          </div>

          <div style="margin-top: 16px; border-top: 1px solid #e2e8f0; padding-top: 14px;">
            <h4 style="margin: 0 0 10px 0; font-size: 0.88rem; color: #1e293b;">🔑 Ganti Kata Sandi Pribadi</h4>
            <div class="s-field" style="margin-bottom: 8px;">
              <label>Kata Sandi Lama</label>
              <input type="password" v-model="formSandiMandiri.sandiLama" placeholder="Masukan kata sandi saat ini" />
            </div>
            <div class="s-field" style="margin-bottom: 8px;">
              <label>Kata Sandi Baru (Minimal 8 Karakter)</label>
              <input type="password" v-model="formSandiMandiri.sandiBaru" placeholder="Minimal 8 karakter" />
            </div>
            <div class="s-field">
              <label>Konfirmasi Kata Sandi Baru</label>
              <input type="password" v-model="formSandiMandiri.konfirmasi" placeholder="Ulangi kata sandi baru" />
            </div>
          </div>
        </div>

        <div class="server-modal-footer" style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap;">
          <button type="button" class="btn-cancel-server" style="background: #fee2e2; color: #991b1b; font-weight: 700; border: 1px solid #fecaca;" @click="modalProfilBuka = false; eksekusiLogout()">
            🚪 Keluar Akun
          </button>
          <div style="display: flex; gap: 8px;">
            <button type="button" class="btn-cancel-server" @click="modalProfilBuka = false">Tutup</button>
            <button type="button" class="btn-save-server" @click="eksekusiGantiSandiMandiri">
              💾 Simpan
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- ===============================================================================
         MODAL 2: TAMBAH PENGGUNA BARU (KHUSUS ADMIN)
         =============================================================================== -->
    <div v-if="modalTambahUserBuka" class="server-config-modal-overlay" @click.self="modalTambahUserBuka = false">
      <div class="server-config-modal-card">
        <div class="server-modal-header">
          <div class="server-modal-title-wrap">
            <span class="server-icon-pulse">➕</span>
            <div>
              <h3 class="server-m-title">Tambah Pengguna Baru</h3>
              <p class="server-m-sub">Daftarkan akun staf, kabid, kadis, atau admin baru</p>
            </div>
          </div>
          <button type="button" class="btn-close-modal-icon" @click="modalTambahUserBuka = false">✕</button>
        </div>

        <div class="server-modal-body">
          <div class="s-field" style="margin-bottom: 8px;">
            <label>Nama Lengkap</label>
            <input type="text" v-model="formPenggunaBaru.nama" placeholder="Contoh: Budi Santoso" />
          </div>
          <div class="s-field" style="margin-bottom: 8px;">
            <label>Nama Pengguna</label>
            <input type="text" v-model="formPenggunaBaru.username" placeholder="Contoh: budi" />
          </div>
          <div class="s-field" style="margin-bottom: 8px;">
            <label>Alamat Surel (Opsional)</label>
            <input type="email" v-model="formPenggunaBaru.email" placeholder="contoh@manado.go.id (Otomatis jika kosong)" />
          </div>
          <div class="s-field" style="margin-bottom: 8px;">
            <label>Peran Hak Akses</label>
            <select v-model="formPenggunaBaru.peran" class="m-role-select" style="width: 100%;">
              <option value="Staf">Staf (Petugas Pangan)</option>
              <option value="Kabid">Kabid (Kepala Bidang)</option>
              <option value="Kadis">Kadis (Kepala Dinas)</option>
              <option value="Admin">Admin</option>
              <option v-if="isSuperadmin" value="Superadmin">Superadmin (Akses Penuh)</option>
            </select>
          </div>
          <div class="s-field" style="margin-bottom: 8px;">
            <label>Bidang / Bagian Kedinasan</label>
            <input type="text" v-model="formPenggunaBaru.bidang" placeholder="Contoh: Bidang Distribusi & Cadangan" />
          </div>
          <div class="s-field">
            <label>Kata Sandi Awal (Minimal 8 Karakter)</label>
            <input type="password" v-model="formPenggunaBaru.kata_sandi" placeholder="Minimal 8 karakter" />
          </div>
        </div>

        <div class="server-modal-footer">
          <button type="button" class="btn-cancel-server" @click="modalTambahUserBuka = false">Batal</button>
          <button type="button" class="btn-save-server" @click="tambahPenggunaBaru">
            ✓ Daftarkan Pengguna
          </button>
        </div>
      </div>
    </div>

    <!-- ===============================================================================
         MODAL 3: HARD RESET SANDI OLEH ADMIN (KHUSUS ADMIN)
         =============================================================================== -->
    <div v-if="modalResetSandiBuka" class="server-config-modal-overlay" @click.self="modalResetSandiBuka = false">
      <div class="server-config-modal-card">
        <div class="server-modal-header">
          <div class="server-modal-title-wrap">
            <span class="server-icon-pulse">🔑</span>
            <div>
              <h3 class="server-m-title">Atur Ulang Kata Sandi Pengguna</h3>
              <p class="server-m-sub">Target: {{ targetResetUser?.nama }} ({{ targetResetUser?.username }})</p>
            </div>
          </div>
          <button type="button" class="btn-close-modal-icon" @click="modalResetSandiBuka = false">✕</button>
        </div>

        <div class="server-modal-body">
          <p style="font-size: 0.8rem; color: #64748b; margin: 0 0 10px 0;">
            Sebagai Administrator, Anda dapat mengatur ulang kata sandi pengguna tanpa perlu mengetahui kata sandi lama mereka.
          </p>
          <div class="s-field" style="margin-bottom: 8px;">
            <label>Kata Sandi Baru (Minimal 8 Karakter)</label>
            <input type="password" v-model="inputSandiResetBaru" placeholder="Minimal 8 karakter baru" />
          </div>
          <div class="s-field">
            <label>Konfirmasi Kata Sandi Baru</label>
            <input type="password" v-model="konfirmasiSandiResetBaru" placeholder="Ulangi kata sandi baru" />
          </div>
        </div>

        <div class="server-modal-footer">
          <button type="button" class="btn-cancel-server" @click="modalResetSandiBuka = false">Batal</button>
          <button type="button" class="btn-save-server" @click="eksekusiResetSandi">
            🔑 Simpan Kata Sandi Baru
          </button>
        </div>
      </div>
    </div>

    <!-- ===============================================================================
         MODAL 4: UBAH USERNAME OLEH ADMIN (KHUSUS ADMIN)
         =============================================================================== -->
    <div v-if="modalUbahUsernameBuka" class="server-config-modal-overlay" @click.self="modalUbahUsernameBuka = false">
      <div class="server-config-modal-card">
        <div class="server-modal-header">
          <div class="server-modal-title-wrap">
            <span class="server-icon-pulse">✏️</span>
            <div>
              <h3 class="server-m-title">Ubah Nama Pengguna</h3>
              <p class="server-m-sub">Target: {{ targetUbahUsername?.nama }}</p>
            </div>
          </div>
          <button type="button" class="btn-close-modal-icon" @click="modalUbahUsernameBuka = false">✕</button>
        </div>

        <div class="server-modal-body">
          <div class="s-field">
            <label>Nama Pengguna Baru</label>
            <input type="text" v-model="inputUsernameBaru" placeholder="Masukan nama pengguna baru (huruf kecil)" />
          </div>
        </div>

        <div class="server-modal-footer">
          <button type="button" class="btn-cancel-server" @click="modalUbahUsernameBuka = false">Batal</button>
          <button type="button" class="btn-save-server" @click="eksekusiUbahUsername">
            ✓ Simpan Nama Pengguna
          </button>
        </div>
      </div>
    </div>

    <!-- ===============================================================================
         MODAL 4B: UBAH EMAIL OLEH ADMIN (KHUSUS ADMIN)
         =============================================================================== -->
    <div v-if="modalUbahEmailBuka" class="server-config-modal-overlay" @click.self="modalUbahEmailBuka = false">
      <div class="server-config-modal-card">
        <div class="server-modal-header">
          <div class="server-modal-title-wrap">
            <span class="server-icon-pulse">✉️</span>
            <div>
              <h3 class="server-m-title">Ubah Surel Pengguna</h3>
              <p class="server-m-sub">Target: {{ targetUbahEmail?.nama }} ({{ targetUbahEmail?.username }})</p>
            </div>
          </div>
          <button type="button" class="btn-close-modal-icon" @click="modalUbahEmailBuka = false">✕</button>
        </div>

        <div class="server-modal-body">
          <div class="s-field">
            <label>Alamat Surel Baru</label>
            <input type="email" v-model="inputEmailBaru" placeholder="contoh@manado.go.id" />
          </div>
        </div>

        <div class="server-modal-footer">
          <button type="button" class="btn-cancel-server" @click="modalUbahEmailBuka = false">Batal</button>
          <button type="button" class="btn-save-server" @click="eksekusiUbahEmail">
            ✓ Simpan Surel
          </button>
        </div>
      </div>
    </div>

    <!-- ===============================================================================
         MODAL 4C: UBAH NAMA & BIDANG PENGGUNA OLEH ADMIN / SUPERADMIN
         =============================================================================== -->
    <div v-if="modalUbahProfilUserBuka" class="server-config-modal-overlay" @click.self="modalUbahProfilUserBuka = false">
      <div class="server-config-modal-card">
        <div class="server-modal-header">
          <div class="server-modal-title-wrap">
            <span class="server-icon-pulse">👤</span>
            <div>
              <h3 class="server-m-title">Ubah Nama &amp; Bidang</h3>
              <p class="server-m-sub">Akun: {{ targetUbahProfilUser?.username }} ({{ formatPeranLengkap(targetUbahProfilUser?.peran) }})</p>
            </div>
          </div>
          <button type="button" class="btn-close-modal-icon" @click="modalUbahProfilUserBuka = false">✕</button>
        </div>

        <div class="server-modal-body">
          <div class="s-field" style="margin-bottom: 8px;">
            <label>Nama Lengkap *</label>
            <input type="text" v-model="inputNamaProfilBaru" placeholder="Nama lengkap pegawai / pejabat" />
          </div>
          <div v-if="targetUbahProfilUser?.peran !== 'Admin' && targetUbahProfilUser?.peran !== 'Superadmin'" class="s-field">
            <label>Bidang / Unit Kerja</label>
            <input type="text" v-model="inputBidangProfilBaru" placeholder="Bidang Cadangan dan Distribusi Pangan" />
          </div>
        </div>

        <div class="server-modal-footer">
          <button type="button" class="btn-cancel-server" @click="modalUbahProfilUserBuka = false">Batal</button>
          <button type="button" class="btn-save-server" @click="eksekusiUbahProfilUser">
            ✓ Simpan Profil
          </button>
        </div>
      </div>
    </div>

    <!-- ===============================================================================
         MODAL 5: EDIT HARGA OLEH KABID (KHUSUS KABID)
         =============================================================================== -->
    <div v-if="modalEditKabidBuka" class="server-config-modal-overlay" @click.self="modalEditKabidBuka = false">
      <div class="server-config-modal-card">
        <div class="server-modal-header">
          <div class="server-modal-title-wrap">
            <span class="server-icon-pulse">✏️</span>
            <div>
              <h3 class="server-m-title">Penyesuaian Harga oleh Kabid</h3>
              <p class="server-m-sub">Ubah besaran harga atau komoditas sebelum diterbitkan</p>
            </div>
          </div>
          <button type="button" class="btn-close-modal-icon" @click="modalEditKabidBuka = false">✕</button>
        </div>

        <div class="server-modal-body">
          <div class="s-field" style="margin-bottom: 8px;">
            <label>Komoditas / Varian Resmi (Master Admin)</label>
            <select
              class="m-role-select"
              style="width: 100%;"
              :value="formEditKabid.nama_komoditas"
              @change="pilihKomoditasMasterKabid(($event.target as HTMLSelectElement).value)"
            >
              <option value="">-- Pilih Komoditas / Varian Resmi --</option>
              <optgroup
                v-for="grup in grupKomoditasDropdownMobile"
                :key="grup.kelompok"
                :label="`🌾 ${grup.kelompok}`"
              >
                <option v-for="k in grup.items" :key="k.nama_komoditas" :value="k.nama_komoditas">
                  {{ k.nama_komoditas }} ({{ k.satuan_bawaan }})
                </option>
              </optgroup>
              <optgroup
                v-if="formEditKabid.nama_komoditas && !daftarMasterKomoditas.some(k => k.nama_komoditas.toLowerCase() === formEditKabid.nama_komoditas.toLowerCase())"
                label="Data Sebelumnya"
              >
                <option :value="formEditKabid.nama_komoditas">{{ formEditKabid.nama_komoditas }}</option>
              </optgroup>
            </select>
          </div>
          <div class="s-field" style="margin-bottom: 8px;">
            <label>Kategori</label>
            <select v-model="formEditKabid.kategori" class="m-role-select" style="width: 100%;">
              <option value="Bahan Pokok">Bahan Pokok</option>
              <option value="Hewani">Hewani</option>
              <option value="Sayuran">Sayuran</option>
              <option value="Buah">Buah</option>
              <option value="Lainnya">Lainnya</option>
            </select>
          </div>
          <div class="s-field" style="margin-bottom: 8px;">
            <label>Satuan Resmi (Terkunci per 1 • Master Admin)</label>
            <select v-model="formEditKabid.satuan" class="m-role-select" style="width: 100%;">
              <option v-for="s in Array.from(new Set([...daftarSatuan, formEditKabid.satuan].filter(Boolean)))" :key="s" :value="s">
                {{ s }}
              </option>
            </select>
          </div>
          <div class="s-field" style="margin-bottom: 8px;">
            <label>Harga Acuan (Rp)</label>
            <input
              type="text"
              inputmode="numeric"
              :value="formEditKabid.harga"
              @keydown="hanyaBolehAngka"
              @input="formEditKabid.harga = ($event.target as HTMLInputElement).value.replace(/[^0-9]/g, '')"
            />
          </div>
          <div class="s-field" style="margin-bottom: 8px;">
            <label>Pasar Tradisional</label>
            <select v-model="formEditKabid.nama_pasar" class="m-role-select" style="width: 100%;">
              <option v-for="p in Array.from(new Set([...daftarPasar, formEditKabid.nama_pasar].filter(Boolean)))" :key="p" :value="p">{{ p }}</option>
            </select>
          </div>
          <div class="s-field">
            <label>Status Publikasi</label>
            <select v-model="formEditKabid.status" class="m-role-select" style="width: 100%;">
              <option value="Terbit">Terbitkan Langsung ke Publik</option>
              <option value="Draft">Simpan Sebagai Draf</option>
            </select>
          </div>
        </div>

        <div class="server-modal-footer">
          <button type="button" class="btn-cancel-server" @click="modalEditKabidBuka = false">Batal</button>
          <button type="button" class="btn-save-server" @click="simpanEditKabid">
            💾 Simpan Penyesuaian
          </button>
        </div>
      </div>
    </div>

    <!-- ===============================================================================
         MODAL TAMBAH PENDAFTAR MANUAL (DI TEMPAT / WALK-IN TANPA HP)
         =============================================================================== -->
    <div v-if="modalTambahManualMobile.buka" class="server-config-modal-overlay" @click.self="modalTambahManualMobile.buka = false">
      <div class="server-config-modal-card">
        <div class="server-modal-header">
          <div class="server-modal-title-wrap">
            <span class="server-icon-pulse">➕</span>
            <div>
              <h3 class="server-m-title">Pendaftaran Manual di Lokasi GPM</h3>
              <p class="server-m-sub">Warga yang hadir di lokasi tanpa membawa HP</p>
            </div>
          </div>
          <button type="button" class="btn-close-modal-icon" @click="modalTambahManualMobile.buka = false">✕</button>
        </div>

        <form @submit.prevent="simpanPendaftarManualMobile">
          <div class="server-modal-body">
            <div v-if="modalTambahManualMobile.pesanError" class="m-error-alert" style="margin-bottom: 12px;">
              ⚠️ {{ modalTambahManualMobile.pesanError }}
            </div>

            <div class="s-field" style="margin-bottom: 10px;">
              <label>Lokasi Acara GPM <span style="color: #ef4444;">*</span></label>
              <div
                v-if="modeKelolaGpmMobile === 'kelola-acara' && acaraGPMDipilih"
                style="padding: 10px 12px; border-radius: 8px; border: 1px solid #cbd5e1; background: #f8fafc; font-size: 0.84rem; font-weight: 700; color: #0f172a;"
              >
                🔒 {{ acaraGPMDipilih.nama_acara }} ({{ acaraGPMDipilih.lokasi }})
              </div>
              <select v-else v-model="modalTambahManualMobile.acaraId" class="m-role-select" style="width: 100%;" required>
                <option v-for="a in daftarAcaraGPM" :key="a.id" :value="a.id">
                  {{ a.nama_acara }} ({{ (a.sisa_kuota ?? 0) > 0 ? `Sisa ${a.sisa_kuota} kuota` : 'KUOTA HABIS' }})
                </option>
              </select>
              <small style="color: #64748b; font-size: 0.72rem; display: block; margin-top: 3px;">
                Pendaftaran langsung di lokasi tetap mengikuti batas kuota & jam tutup WITA. Jika kuota penuh, Kepala Bidang dapat menambah kuota.
              </small>
            </div>

            <div class="s-field" style="margin-bottom: 10px;">
              <label>NIK <span style="color: #ef4444;">* (Wajib 16 Digit)</span></label>
              <input 
                type="text" 
                maxlength="16" 
                required 
                v-model="modalTambahManualMobile.nik" 
                placeholder="Contoh: 7171012345678901" 
                @input="modalTambahManualMobile.nik = modalTambahManualMobile.nik.replace(/[^0-9]/g, '').slice(0, 16)"
              />
              <small :style="{ color: modalTambahManualMobile.nik.length === 16 ? '#16a34a' : '#64748b', fontSize: '0.72rem', display: 'block', marginTop: '2px' }">
                {{ modalTambahManualMobile.nik.length }}/16 digit {{ modalTambahManualMobile.nik.length > 0 && modalTambahManualMobile.nik.length < 16 ? `(Kurang ${16 - modalTambahManualMobile.nik.length} digit)` : '' }}
              </small>
            </div>

            <div class="s-field" style="margin-bottom: 10px;">
              <label>Nama Lengkap Warga <span style="color: #ef4444;">*</span></label>
              <input 
                type="text" 
                required 
                v-model="modalTambahManualMobile.nama" 
                placeholder="Masukkan nama lengkap warga"
                @input="modalTambahManualMobile.nama = modalTambahManualMobile.nama.replace(/[^a-zA-Z\s'.]/g, '')"
              />
            </div>

            <div class="s-field" style="margin-bottom: 12px;">
              <label>Nomor Telepon / WhatsApp <span style="color: #64748b; font-weight: normal;">(Opsional)</span></label>
              <input 
                type="tel" 
                v-model="modalTambahManualMobile.telepon" 
                placeholder="Contoh: 081234567890 (Boleh kosong)" 
                @input="modalTambahManualMobile.telepon = modalTambahManualMobile.telepon.replace(/[^0-9]/g, '').slice(0, 15)"
              />
            </div>

            <div
              v-if="acaraManualDipilihMobile && String(acaraManualDipilihMobile.mode_penerima || 'individu').toLowerCase() === 'keluarga'"
              style="background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; padding: 10px; margin-bottom: 12px;"
            >
              <div style="font-size: 0.76rem; font-weight: 800; color: #1e40af; margin-bottom: 8px;">
                👨‍👩‍👧‍👦 Mode Keluarga (1 KK = 1 Antrean)
              </div>
              <div class="s-field" style="margin-bottom: 8px;">
                <label>Nomor KK (16 Digit) <span style="font-weight: normal; color: #64748b;">(Opsional di lokasi)</span></label>
                <input
                  type="text"
                  inputmode="numeric"
                  maxlength="16"
                  v-model="modalTambahManualMobile.no_kk"
                  placeholder="16 digit Nomor KK"
                  @input="modalTambahManualMobile.no_kk = modalTambahManualMobile.no_kk.replace(/[^0-9]/g, '').slice(0, 16)"
                />
              </div>
              <div class="s-field">
                <label>Jumlah Anggota Keluarga</label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  v-model.number="modalTambahManualMobile.jumlah_anggota"
                />
              </div>
            </div>

            <div style="background: #f8fafc; padding: 10px; border-radius: 8px; border: 1px solid #e2e8f0;">
              <label style="display: flex; align-items: center; gap: 8px; font-size: 0.82rem; font-weight: 600; color: #334155; cursor: pointer;">
                <input type="checkbox" v-model="modalTambahManualMobile.langsungHadir" />
                <span>Langsung Tandai Hadir & Verifikasi</span>
              </label>
            </div>
          </div>

          <div class="server-modal-footer">
            <button type="button" class="btn-cancel-server" @click="modalTambahManualMobile.buka = false">
              Batal
            </button>
            <button type="submit" class="btn-save-server" :disabled="modalTambahManualMobile.sedangKirim" style="background: #059669;">
              {{ modalTambahManualMobile.sedangKirim ? 'Menyimpan...' : '💾 Simpan Warga' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- ===============================================================================
         MODAL ATUR / TAMBAH KUOTA ACARA GPM (KHUSUS KABID & SUPERADMIN)
         =============================================================================== -->
    <div v-if="modalUbahKuotaMobile.buka && modalUbahKuotaMobile.acara" class="server-config-modal-overlay" @click.self="modalUbahKuotaMobile.buka = false">
      <div class="server-config-modal-card">
        <div class="server-modal-header">
            <div class="server-modal-title-wrap">
              <span class="server-icon-pulse">🔧</span>
              <div>
                <h3 class="server-m-title">Atur Kuota &amp; Jadwal Daring GPM</h3>
                <p class="server-m-sub">{{ modalUbahKuotaMobile.acara.nama_acara }}</p>
              </div>
            </div>
            <button type="button" class="btn-close-modal-icon" @click="modalUbahKuotaMobile.buka = false">✕</button>
          </div>

          <form @submit.prevent="simpanUbahKuotaMobile">
            <div class="server-modal-body">
              <div v-if="modalUbahKuotaMobile.pesanError" class="m-error-alert" style="margin-bottom: 12px;">
                ⚠️ {{ modalUbahKuotaMobile.pesanError }}
              </div>

              <div class="m-kuota-info-box">
                <div><span>Kuota Saat Ini:</span> <strong>{{ modalUbahKuotaMobile.acara.kuota_maksimal }}</strong></div>
                <div><span>Sudah Terdaftar:</span> <strong>{{ modalUbahKuotaMobile.acara.antrean_terisi ?? 0 }}</strong></div>
                <div><span>Jam Acara:</span> <strong>{{ modalUbahKuotaMobile.acara.jam_mulai }}–{{ modalUbahKuotaMobile.acara.jam_selesai }}</strong></div>
              </div>

              <div class="s-field" style="margin-top: 12px;">
                <label>Tambah Cepat dari Kuota Saat Ini:</label>
                <div class="m-quick-add-kuota-row">
                  <button type="button" @click="tambahCepatKuotaMobile(25)">+25</button>
                  <button type="button" @click="tambahCepatKuotaMobile(50)">+50</button>
                  <button type="button" @click="tambahCepatKuotaMobile(100)">+100</button>
                  <button type="button" @click="tambahCepatKuotaMobile(200)">+200</button>
                </div>
              </div>

              <div class="s-field" style="margin-top: 10px;">
                <label>Total Kuota Maksimal Baru <span style="color: #ef4444;">*</span></label>
                <input
                  type="number"
                  required
                  :min="Math.max(1, modalUbahKuotaMobile.acara.antrean_terisi || 0)"
                  v-model="modalUbahKuotaMobile.kuotaBaru"
                  placeholder="Masukkan total kuota baru"
                />
                <small style="color: #64748b; font-size: 0.72rem; display: block; margin-top: 3px;">
                  Minimal {{ Math.max(1, modalUbahKuotaMobile.acara.antrean_terisi || 0) }} (tidak boleh kurang dari warga yang sudah terdaftar).
                </small>
              </div>

              <div class="s-field" style="margin-top: 10px;">
                <label>Mode Pendaftaran Warga</label>
                <select v-model="modalUbahKuotaMobile.modePendaftaranBaru" class="s-select-market">
                  <option v-for="m in daftarModePendaftaranMobile" :key="m.kode" :value="m.kode">
                    {{ m.label }}
                  </option>
                </select>
              </div>

              <div
                v-if="modalUbahKuotaMobile.modePendaftaranBaru !== 'langsung'"
                class="s-field m-gpm-batas-card"
                style="margin-top: 10px;"
              >
                <label style="color: #92400e; font-weight: 800;">⏱️ Batas Hadir &amp; Tutup Pendaftaran Daring (WITA)</label>
                <input
                  type="time"
                  required
                  v-model="modalUbahKuotaMobile.batasHadirBaru"
                  style="margin-top: 4px;"
                />
                <small style="display: block; margin-top: 4px; font-size: 0.72rem; color: #78350f;">
                  Isi antara <strong>{{ modalUbahKuotaMobile.acara.jam_mulai }}</strong> sampai maksimal <strong>{{ modalUbahKuotaMobile.acara.jam_selesai }} WITA</strong>.
                </small>
              </div>
            </div>

            <div class="server-modal-footer">
              <button type="button" class="btn-cancel-server" @click="modalUbahKuotaMobile.buka = false">
                Batal
              </button>
              <button type="submit" class="btn-save-server" :disabled="modalUbahKuotaMobile.sedangSimpan" style="background: #1d4ed8;">
                {{ modalUbahKuotaMobile.sedangSimpan ? 'Menyimpan...' : '💾 Simpan Pengaturan' }}
              </button>
            </div>
          </form>
      </div>
    </div>

    <!-- ===============================================================================
         MODAL DETAIL WARGA PENDAFTAR GPM (MOBILE)
         =============================================================================== -->
    <div v-if="modalDetailWargaMobile.buka && modalDetailWargaMobile.acara" class="server-config-modal-overlay" @click.self="modalDetailWargaMobile.buka = false">
      <div class="server-config-modal-card" style="max-height: 85vh; display: flex; flex-direction: column;">
        <div class="server-modal-header">
          <div class="server-modal-title-wrap">
            <span class="server-icon-pulse">👥</span>
            <div>
              <h3 class="server-m-title">Data Warga Pendaftar</h3>
              <p class="server-m-sub">{{ modalDetailWargaMobile.acara.nama_acara }}</p>
            </div>
          </div>
          <button type="button" class="btn-close-modal-icon" @click="modalDetailWargaMobile.buka = false">✕</button>
        </div>

        <div class="server-modal-body" style="overflow-y: auto; flex: 1;">
          <div style="background: #f8fafc; padding: 10px; border-radius: 8px; margin-bottom: 12px; font-size: 0.8rem; color: #475569;">
            <div>📍 {{ modalDetailWargaMobile.acara.lokasi }} ({{ modalDetailWargaMobile.acara.kecamatan }})</div>
            <div style="margin-top: 2px;">📅 {{ modalDetailWargaMobile.acara.tanggal }}</div>
            <div style="margin-top: 6px; display: flex; gap: 10px; flex-wrap: wrap; font-weight: 700;">
              <span style="color: #1e40af;">Aktif: {{ pendaftarAcaraMobileTersaring.filter(p => p.status_kehadiran !== 'Hangus').length }}</span>
              <span style="color: #166534;">Hadir: {{ pendaftarAcaraMobileTersaring.filter(p => p.status_kehadiran === 'Hadir').length }}</span>
              <span style="color: #991b1b;">Hangus: {{ pendaftarAcaraMobileTersaring.filter(p => p.status_kehadiran === 'Hangus').length }}</span>
            </div>
          </div>

          <div class="s-field" style="margin-bottom: 12px;">
            <input 
              type="text" 
              v-model="modalDetailWargaMobile.pencarian" 
              placeholder="🔍 Cari Nama atau NIK 16 digit..." 
            />
          </div>

          <div v-if="pendaftarAcaraMobileTersaring.length === 0" style="padding: 20px; text-align: center; color: #94a3b8; font-size: 0.82rem;">
            Tidak ditemukan data warga pendaftar.
          </div>

          <div v-else style="display: flex; flex-direction: column; gap: 8px;">
            <div 
              v-for="(w, idx) in pendaftarAcaraMobileTersaring" 
              :key="w.id || idx" 
              style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px;"
            >
              <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                <div>
                  <strong style="color: #1e293b; font-size: 0.88rem;">{{ w.nama_pendaftar || w.nama_bersih || '-' }}</strong>
                  <div style="font-size: 0.76rem; color: #64748b; font-family: monospace; margin-top: 1px;">
                    NIK: <strong>{{ w.nik || '-' }}</strong>
                  </div>
                  <div style="font-size: 0.74rem; color: #64748b; margin-top: 2px;">
                    📞 {{ w.nomor_telepon || '-' }} · Antrean: <strong>#{{ String(w.nomor_antrean || idx + 1).padStart(3, '0') }}</strong>
                  </div>
                </div>
                <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 4px;">
                  <span 
                    style="padding: 2px 6px; border-radius: 4px; font-size: 0.7rem; font-weight: 700;"
                    :style="w.status_kehadiran === 'Hadir' ? 'background: #dcfce7; color: #166534;' : w.status_kehadiran === 'Hangus' ? 'background: #fee2e2; color: #991b1b;' : 'background: #fef3c7; color: #92400e;'"
                  >
                    {{ w.status_kehadiran === 'Hadir' ? 'Hadir' : w.status_kehadiran === 'Hangus' ? '✕ Hangus' : 'Menunggu' }}
                  </span>
                  <span 
                    style="padding: 1px 5px; border-radius: 3px; font-size: 0.68rem; font-weight: 600;"
                    :style="(w.jalur_pendaftaran || '').toLowerCase() === 'langsung' ? 'background: #f0fdf4; color: #166534;' : 'background: #eff6ff; color: #1e40af;'"
                  >
                    {{ w.jalur_pendaftaran || 'Daring' }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="server-modal-footer" style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button type="button" class="btn-cancel-server" style="flex: 1 1 80px;" @click="modalDetailWargaMobile.buka = false">
            Tutup
          </button>
          <button
            type="button"
            class="btn-save-server"
            style="flex: 1 1 110px; background: #166534;"
            @click="unduhRekapAcaraMobile(modalDetailWargaMobile.acara)"
          >
            📊 Excel (.xlsx)
          </button>
          <button
            type="button"
            class="btn-save-server"
            style="flex: 1 1 110px; background: #8b1e1e;"
            @click="cetakPendaftarAcaraMobile(modalDetailWargaMobile.acara)"
          >
            🖨️ Cetak PDF
          </button>
        </div>
      </div>
    </div>

    <!-- ===============================================================================
         MODAL MENU STATUS PEMBARUAN PASAR HARI INI (KABID & STAF — RAPI UNTUK 15+ PASAR)
         =============================================================================== -->
    <div v-if="modalStatusPasarMobile.buka" class="server-config-modal-overlay" @click.self="modalStatusPasarMobile.buka = false">
      <div class="server-config-modal-card" style="max-height: 86vh; display: flex; flex-direction: column;">
        <div class="server-modal-header">
          <div class="server-m-title-box">
            <span class="server-m-icon">🏪</span>
            <div>
              <h3 class="server-m-title">
                {{ modalStatusPasarMobile.mode === 'staf' ? 'Daftar Survei Pasar' : 'Status Pembaruan Pasar' }}
              </h3>
              <p class="server-m-sub">
                {{ daftarPasarModalSumberMobile.filter(m => m.kodeStatus === 'terbaru').length }} dari {{ daftarPasarModalSumberMobile.length }} pasar sudah diperbarui hari ini
              </p>
            </div>
          </div>
          <button type="button" class="btn-close-modal-icon" @click="modalStatusPasarMobile.buka = false">✕</button>
        </div>

        <div class="server-modal-body" style="overflow-y: auto; flex: 1;">
          <div class="s-field" style="margin-bottom: 10px;">
            <input
              type="text"
              v-model="modalStatusPasarMobile.pencarian"
              placeholder="🔍 Cari nama pasar atau kecamatan..."
            />
          </div>

          <div class="m-market-filter-pills">
            <button
              type="button"
              :class="['m-market-filter-pill', modalStatusPasarMobile.filterStatus === 'semua' ? 'active' : '']"
              @click="modalStatusPasarMobile.filterStatus = 'semua'"
            >
              Semua ({{ daftarPasarModalSumberMobile.length }})
            </button>
            <button
              type="button"
              :class="['m-market-filter-pill', modalStatusPasarMobile.filterStatus === 'belum' ? 'active' : '']"
              @click="modalStatusPasarMobile.filterStatus = 'belum'"
            >
              📌 Belum ({{ daftarPasarModalSumberMobile.filter(m => m.kodeStatus === 'perlu_update' || m.kodeStatus === 'kosong').length }})
            </button>
            <button
              type="button"
              :class="['m-market-filter-pill', modalStatusPasarMobile.filterStatus === 'menunggu' ? 'active' : '']"
              @click="modalStatusPasarMobile.filterStatus = 'menunggu'"
            >
              ⏳ Tunggu/Draf ({{ daftarPasarModalSumberMobile.filter(m => m.kodeStatus === 'menunggu' || m.kodeStatus === 'draft').length }})
            </button>
            <button
              v-if="modalStatusPasarMobile.mode === 'staf'"
              type="button"
              :class="['m-market-filter-pill', modalStatusPasarMobile.filterStatus === 'revisi' ? 'active' : '']"
              @click="modalStatusPasarMobile.filterStatus = 'revisi'"
            >
              ⚠️ Revisi ({{ daftarPasarModalSumberMobile.filter(m => m.kodeStatus === 'revisi').length }})
            </button>
            <button
              type="button"
              :class="['m-market-filter-pill', modalStatusPasarMobile.filterStatus === 'sudah' ? 'active' : '']"
              @click="modalStatusPasarMobile.filterStatus = 'sudah'"
            >
              ✅ Sudah ({{ daftarPasarModalSumberMobile.filter(m => m.kodeStatus === 'terbaru').length }})
            </button>
          </div>

          <div v-if="daftarPasarModalTersaringMobile.length === 0" class="m-empty-box" style="margin-top: 10px;">
            Tidak ada pasar yang cocok dengan pencarian atau penyaring ini.
          </div>

          <div v-else class="m-staf-market-list" style="margin-top: 10px;">
            <div
              v-for="m in daftarPasarModalTersaringMobile"
              :key="m.nama_pasar"
              :class="['m-staf-market-card', 'st-' + m.kodeStatus]"
            >
              <div class="m-staf-mc-top">
                <strong>📍 {{ m.nama_pasar }}</strong>
                <span :class="['m-staf-status-tag', 'st-' + m.kodeStatus]">{{ m.labelStatus }}</span>
              </div>
              <div class="m-staf-mc-meta">
                <template v-if="m.kecamatan">Kec. {{ m.kecamatan }} · </template>
                {{ m.jumlahTerbit }} komoditas terbit
                <template v-if="modalStatusPasarMobile.mode === 'staf'"> · Terakhir: {{ m.tanggalTerakhir }}</template>
                <template v-if="m.jumlahPengajuanMenunggu > 0"> · {{ m.jumlahPengajuanMenunggu }} menunggu</template>
              </div>
              <div v-if="modalStatusPasarMobile.mode === 'staf' && m.catatanPenolakanTerbaru" class="m-staf-sub-note is-reject">
                💬 Catatan Kabid: {{ m.catatanPenolakanTerbaru }}
              </div>
              <button
                v-if="modalStatusPasarMobile.mode === 'staf'"
                type="button"
                :class="['m-staf-mc-btn', m.kodeStatus === 'revisi' ? 'is-urgent' : '']"
                @click="modalStatusPasarMobile.buka = false; bukaInputCepatPasarMobile(m.nama_pasar)"
              >
                {{ m.kodeStatus === 'revisi' ? '🔄 Perbaiki Harga Pasar →' : m.jumlahTerbit === 0 ? '➕ Isi Harga Pasar →' : '✏️ Ubah Harga Pasar →' }}
              </button>
            </div>
          </div>
        </div>

        <div class="server-modal-footer">
          <button type="button" class="btn-cancel-server" style="width: 100%;" @click="modalStatusPasarMobile.buka = false">
            Tutup
          </button>
        </div>
      </div>
    </div>

    <!-- ===============================================================================
         MODAL NOTIFIKASI DINAMIS SISTEM (MOBILE)
         =============================================================================== -->
    <div v-if="modalNotifMobileBuka" class="server-config-modal-overlay" @click.self="modalNotifMobileBuka = false">
      <div class="server-config-modal-card" style="max-height: 80vh; display: flex; flex-direction: column;">
        <div class="server-modal-header">
          <div class="server-modal-title-wrap">
            <span class="server-icon-pulse">🔔</span>
            <div>
              <h3 class="server-m-title">Pemberitahuan Sistem</h3>
              <p class="server-m-sub">Respon aktivitas riil basis data sesuai peran Anda</p>
            </div>
          </div>
          <button type="button" class="btn-close-modal-icon" @click="modalNotifMobileBuka = false">✕</button>
        </div>

        <div class="server-modal-body" style="overflow-y: auto; flex: 1;">
          <div v-if="daftarNotifMobile.length === 0" style="padding: 24px; text-align: center; color: #94a3b8; font-size: 0.85rem;">
            Belum ada pemberitahuan baru
          </div>

          <div v-else style="display: flex; flex-direction: column; gap: 10px;">
            <div 
              v-for="notif in daftarNotifMobile" 
              :key="notif.id"
              @click="bukaNotifTarget(notif.target)"
              style="padding: 12px; background: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0; cursor: pointer;"
            >
              <div style="font-weight: 700; font-size: 0.86rem; color: #1e293b;">{{ notif.judul }}</div>
              <div style="font-size: 0.78rem; color: #475569; margin-top: 3px; line-height: 1.35;">{{ notif.pesan }}</div>
              <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 6px;">
                <span style="font-size: 0.7rem; color: #94a3b8;">{{ notif.waktu }}</span>
                <span v-if="notif.target" style="font-size: 0.72rem; color: #8b1e1e; font-weight: 700;">Buka Modul →</span>
              </div>
            </div>
          </div>
        </div>

        <div class="server-modal-footer">
          <button type="button" class="btn-cancel-server" style="width: 100%;" @click="modalNotifMobileBuka = false">
            Tutup
          </button>
        </div>
      </div>
    </div>

    <!-- ===============================================================================
         // Modul: MODAL RINCIAN RIWAYAT WAKTU TERCATAT GRAFIK KADIS (MOBILE)
         =============================================================================== -->
    <div v-if="modalRiwayatTrenKadisMobile && dataTren" class="server-config-modal-overlay" @click.self="modalRiwayatTrenKadisMobile = false">
      <div class="server-config-modal-card" style="max-height: 84vh; display: flex; flex-direction: column;">
        <div class="server-modal-header">
          <div class="server-modal-title-wrap">
            <span class="server-icon-pulse">📋</span>
            <div>
              <h3 class="server-m-title">Rincian Riwayat: {{ dataTren.namaKomoditas }} ({{ formatSatuanTampil(dataTren.satuan) }})</h3>
              <p class="server-m-sub">{{ dataTren.pasar === 'Semua' ? 'Semua Pasar' : dataTren.pasar }} · {{ dataTren.labelPeriode }} ({{ dataTren.labelRentangTanggal }})</p>
            </div>
          </div>
          <button type="button" class="btn-close-modal-icon" @click="modalRiwayatTrenKadisMobile = false">✕</button>
        </div>

        <div class="server-modal-body" style="overflow-y: auto; flex: 1;">
          <div style="display: flex; flex-direction: column; gap: 7px;">
            <div
              v-for="(t, i) in pagMobile('kadis-tren-log', [...dataTren.titikData].reverse(), 8).items"
              :key="i"
              style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; padding: 9px 11px; background: #f8fafc; border-radius: 9px; border: 1px solid #e2e8f0; font-size: 0.78rem;"
            >
              <div style="min-width: 0; flex: 1;">
                <strong style="color: #0f172a; display: block;">{{ t.pasar }}</strong>
                <span style="color: #475569; font-size: 0.72rem; display: block;">🕒 {{ t.tanggalLengkap }}</span>
                <span v-if="t.keterangan" style="color: #64748b; font-size: 0.69rem; display: block; margin-top: 2px;">{{ t.keterangan }}</span>
              </div>
              <div style="text-align: right; flex-shrink: 0;">
                <strong style="color: #8b1e1e; display: block;">{{ formatRupiah(t.harga) }} / {{ formatSatuanTampil(dataTren.satuan) }}</strong>
                <span :style="{ fontSize: '0.7rem', fontWeight: '700', color: t.selisih > 0 ? '#dc2626' : t.selisih < 0 ? '#166534' : '#64748b' }">
                  {{ t.selisih > 0 ? `▲ +${formatRupiah(t.selisih)}` : t.selisih < 0 ? `▼ ${formatRupiah(t.selisih)}` : '▬ Tetap / Awal' }}
                </span>
              </div>
            </div>
            <BarPaginasiMobile
              :hasil-paginasi="pagMobile('kadis-tren-log', [...dataTren.titikData].reverse(), 8)"
              label-satuan="catatan"
              @ganti-halaman="aturHalMobile('kadis-tren-log', $event)"
            />
          </div>
        </div>

        <div class="server-modal-footer">
          <button type="button" class="btn-cancel-server" style="width: 100%;" @click="modalRiwayatTrenKadisMobile = false">
            Tutup
          </button>
        </div>
      </div>
    </div>

    <!-- MODAL MULTI-SELECT WILAYAH PASAR (PUBLIK MOBILE — TERSARING KECAMATAN) -->
    <div v-if="modalPilihPasarBuka" class="m-market-picker-overlay" @click.self="modalPilihPasarBuka = false">
      <div class="m-market-picker-sheet">
        <div class="m-mp-header">
          <div>
            <h4>
              📍 {{ kecamatanAktifPublik === 'Semua' ? 'Pilih Pasar di Kota Manado' : `Pasar di Kec. ${kecamatanAktifPublik}` }}
            </h4>
            <p>Centang 1 pasar untuk fokus atau 2+ pasar untuk perbandingan</p>
          </div>
          <button type="button" class="m-mp-close" @click="modalPilihPasarBuka = false">✕</button>
        </div>

        <div class="m-mp-quick-row">
          <button type="button" @click="pasarTerpilihPublik = daftarPasarDiKecamatanPublik.map((p) => p.nama_pasar)">Pilih Semua</button>
          <button type="button" @click="pasarTerpilihPublik = []">Atur Ulang</button>
        </div>

        <div v-if="daftarPasarDiKecamatanPublik.length > 5" style="padding: 8px 16px 0 16px;">
          <input
            type="text"
            v-model="cariPasarModalMobile"
            placeholder="🔍 Cari nama pasar..."
            style="width: 100%; padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 0.82rem; box-sizing: border-box;"
          />
        </div>

        <div class="m-mp-list">
          <div v-if="daftarPasarModalMobileTampil.length === 0" class="m-mp-empty">
            Tidak ada pasar terverifikasi pada kecamatan atau pencarian ini.
          </div>
          <label
            v-for="p in daftarPasarModalMobileTampil"
            :key="p.nama_pasar"
            :class="['m-mp-item', pasarTerpilihPublik.includes(p.nama_pasar) ? 'checked' : '']"
          >
            <input
              type="checkbox"
              :checked="pasarTerpilihPublik.includes(p.nama_pasar)"
              @change="togglePasarPublik(p.nama_pasar)"
            />
            <span style="display: flex; flex-direction: column;">
              <span>{{ p.nama_pasar }}</span>
              <small v-if="kecamatanAktifPublik === 'Semua' && p.kecamatan" style="font-size: 0.7rem; color: #64748b; font-weight: 500;">
                Kec. {{ p.kecamatan }}
              </small>
            </span>
          </label>
        </div>

        <div class="m-mp-footer">
          <button type="button" class="m-mp-apply-btn" @click="modalPilihPasarBuka = false">
            ✓ Terapkan ({{ labelTombolPasarPublik }})
          </button>
        </div>
      </div>
    </div>

    <!-- // Modul: Modal Rincian Pengajuan Harga Pangan (Tinjau Kabid & Lihat Staf — Overlay Fixed z-22000) -->
    <div v-if="detailPengajuanBatchMobile" class="m-market-picker-overlay m-mp-backdrop" @click.self="detailPengajuanBatchMobile = null">
      <div class="m-market-picker-sheet m-mp-sheet" @click.stop>
        <div class="m-mp-header">
          <div>
            <h4>📋 Rincian Pengajuan Harga Pangan</h4>
            <p>📍 {{ detailPengajuanBatchMobile.nama_pasar }} · 📅 {{ detailPengajuanBatchMobile.tanggal_tampil }}</p>
          </div>
          <button type="button" class="m-mp-close" @click="detailPengajuanBatchMobile = null">✕</button>
        </div>

        <div style="padding: 12px 16px; max-height: 60vh; overflow-y: auto; flex: 1; min-height: 0;">
          <div
            v-if="detailPengajuanBatchMobile.catatan_verifikasi"
            :class="['m-staf-sub-note', detailPengajuanBatchMobile.status === 'Ditolak' ? 'is-reject' : '']"
            style="margin-bottom: 10px;"
          >
            💬 <strong>Catatan Kabid ({{ pengajuanHargaMobileService.formatLabelStatus(detailPengajuanBatchMobile.status) }}):</strong> {{ detailPengajuanBatchMobile.catatan_verifikasi }}
          </div>
          <div v-for="it in (detailPengajuanBatchMobile.items || [])" :key="it.id" class="m-vbp-row" style="padding: 8px 0; border-bottom: 1px solid #f1f5f9;">
            <div>
              <strong style="display: block; font-size: 0.84rem; color: #0f172a;">{{ it.nama_komoditas }}</strong>
              <small style="color: #64748b;">{{ it.satuan }} · Sebelumnya: {{ it.harga_lama !== null && it.harga_lama !== undefined ? formatRupiah(it.harga_lama) : 'Baru' }}</small>
            </div>
            <strong style="color: #8b1e1e; font-size: 0.9rem;">{{ formatRupiah(it.harga) }}</strong>
          </div>
        </div>

        <div class="m-mp-footer" v-if="isKabid && detailPengajuanBatchMobile.status === 'Diajukan'" style="display: grid; grid-template-columns: 1fr 1.3fr; gap: 8px;">
          <button
            type="button"
            class="btn-m-del"
            style="padding: 11px 8px;"
            :disabled="sedangAjukanBatchMobile"
            @click="modalTolakBatchMobile = { buka: true, pengajuan: detailPengajuanBatchMobile, catatan: '' }; detailPengajuanBatchMobile = null"
          >
            ✕ Tolak
          </button>
          <button
            type="button"
            class="m-kabid-btn-bulk"
            :disabled="sedangAjukanBatchMobile"
            @click="setujuiPengajuanBatchMobile(detailPengajuanBatchMobile)"
          >
            ✓ Setujui &amp; Terbitkan
          </button>
        </div>

        <div class="m-mp-footer" v-else-if="peranAktif === 'Staf'">
          <button
            v-if="detailPengajuanBatchMobile.status === 'Diverifikasi'"
            type="button"
            class="m-mp-apply-btn"
            @click="bukaDokumenUntukUbahMobile(detailPengajuanBatchMobile, true)"
          >
            📋 Salin ke Pengajuan Baru
          </button>
          <button
            v-else
            type="button"
            class="m-mp-apply-btn"
            @click="bukaDokumenUntukUbahMobile(detailPengajuanBatchMobile)"
          >
            {{ detailPengajuanBatchMobile.status === 'Ditolak' ? '🔄 Muat ke Form untuk Revisi' : '✏️ Buka di Form untuk Diubah' }}
          </button>
        </div>

        <div class="m-mp-footer" v-else>
          <button type="button" class="m-mp-apply-btn" style="background: #475569;" @click="detailPengajuanBatchMobile = null">
            Tutup
          </button>
        </div>
      </div>
    </div>

    <!-- // Modul: Modal Tolak Pengajuan Harga Pangan dengan Catatan (Kabid — Overlay Fixed z-22000) -->
    <div v-if="modalTolakBatchMobile.buka && modalTolakBatchMobile.pengajuan" class="m-market-picker-overlay m-mp-backdrop" @click.self="modalTolakBatchMobile = { buka: false, pengajuan: null, catatan: '' }">
      <div class="m-market-picker-sheet m-mp-sheet" @click.stop>
        <div class="m-mp-header">
          <div>
            <h4>✕ Tolak Pengajuan Harga Pangan</h4>
            <p>{{ modalTolakBatchMobile.pengajuan.nama_pasar }} · {{ modalTolakBatchMobile.pengajuan.tanggal_tampil }}</p>
          </div>
          <button type="button" class="m-mp-close" @click="modalTolakBatchMobile = { buka: false, pengajuan: null, catatan: '' }">✕</button>
        </div>
        <form @submit.prevent="eksekusiTolakBatchMobile" style="padding: 14px 16px max(22px, env(safe-area-inset-bottom, 18px)) 16px; overflow-y: auto;">
          <label style="display: block; font-size: 0.8rem; font-weight: 700; margin-bottom: 6px; color: #334155;">
            Catatan / Alasan Revisi untuk Staf *
          </label>
          <textarea
            v-model="modalTolakBatchMobile.catatan"
            rows="3"
            required
            placeholder="Contoh: Mohon verifikasi ulang harga cabai rawit..."
            style="width: 100%; border: 1.5px solid #cbd5e1; border-radius: 8px; padding: 10px; font-size: 0.85rem; box-sizing: border-box;"
          ></textarea>
          <button
            type="submit"
            class="m-mp-apply-btn"
            style="margin-top: 12px; background: #dc2626;"
            :disabled="sedangAjukanBatchMobile"
          >
            {{ sedangAjukanBatchMobile ? 'Memproses...' : 'Kirim Penolakan & Catatan' }}
          </button>
        </form>
      </div>
    </div>

    <!-- MODAL DETAIL KOMODITAS: PERBANDINGAN PASAR & GRAFIK RIWAYAT RIIL -->
    <ModalDetailHargaMobile
      :grup-komoditas="grupDetailAktif"
      :pasar-terpilih-awal="pasarTerpilihPublik"
      :sudah-catat-lihat="true"
      @tutup="grupDetailDipilih = null"
    />

  </ion-page>
</template>

<script setup lang="ts">
// ===================================================================================
// LOGIKA SCRIPT (VUE 3 COMPOSITION API & OOP SERVICE MOBILE)
// ===================================================================================

import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue';
import L from 'leaflet';
import { Html5Qrcode } from 'html5-qrcode';
import { IonPage, IonHeader, IonContent, IonRefresher, IonRefresherContent } from '@ionic/vue';
import { 
  getServerBaseUrl, 
  getServerMode,
  konfigurasiServerMobileService,
  ujiKoneksiBackend, 
  DEFAULT_HOST_LAN, 
  DEFAULT_PORT,
  type ModeServerMobile
} from '../services/ServerConfig';
import { 
  hargaPanganMobileService, 
  ItemHargaPangan, 
  StatistikKategori,
  StatistikDashboardMobile
} from '../services/HargaPanganService';
import BarcodeGenerator from '../components/BarcodeGenerator.vue';
import ModalDetailHargaMobile from '../components/ModalDetailHargaMobile.vue';
import DaftarPasarMobile from '../components/DaftarPasarMobile.vue';
import AdminMasterPasarMobile from '../components/AdminMasterPasarMobile.vue';
// // Modul: Komponen Bar Paginasi Ringkas Mobile (Anti-Daftar Memanjang)
import BarPaginasiMobile from '../components/BarPaginasiMobile.vue';
import {
  analisisHargaMobileService,
  type GrupKomoditasAnalisis,
  type JenisUrutanHarga,
  type ModeTampilanHarga
} from '../services/AnalisisHargaService';
import {
  pelacakPopularitasMobileService,
  type JenisInteraksiPopularitas
} from '../services/PelacakPopularitasService';
import {
  riwayatHargaMobileService,
  type CatatanRiwayatHarga
} from '../services/RiwayatHargaService';
import {
  masterDataMobileService,
  OPSI_URUTAN_TAMPIL_PUBLIK,
  type ItemMasterKomoditas,
  type ItemMasterPasar
} from '../services/MasterDataService';
// // Modul: Layanan Paginasi & Ringkasan Arsip Admin Mobile (OOP)
import { paginasiAdminMobileService } from '../services/PaginasiAdminService';
import { 
  gpmMobileService, 
  ItemAcaraGPM, 
  ItemPendaftarGPM, 
  HasilTiketGPM
} from '../services/GPMService';
import {
  jadwalGPMMobileService,
  type AcaraGPMTeranalisis,
  type ModeUrutanGPM
} from '../services/JadwalGPMService';
// // Modul: Layanan Sinkronisasi Data Otomatis Anti-F5 (OOP - Mobile & Android)
import { sinkronisasiRealtimeService } from '../services/SinkronisasiRealtimeService';
// // Modul: Layanan Format Tampilan & Navigasi UX Modern Mobile (OOP)
import { formatTampilanMobileService } from '../services/FormatTampilanMobileService';
import { 
  penggunaMobileService, 
  PeranPengguna, 
  AkunPengguna, 
  MenuItemResmi 
} from '../services/PenggunaService';
import { 
  laporanMobileService, 
  DataTrenKomoditas, 
  ItemRekapGPM 
} from '../services/LaporanService';
import {
  pengajuanHargaMobileService,
  type BarisInputCepatPasar,
  type DokumenPengajuanHarga
} from '../services/PengajuanHargaService';
import { berandaStafMobileService } from '../services/BerandaStafService';
import {
  berandaKabidMobileService,
  type PeriodeLaporanKabid
} from '../services/BerandaKabidService';
import { berandaKadisMobileService } from '../services/BerandaKadisService';
import { berandaAdminMobileService } from '../services/BerandaAdminService';
import { tiketGPMMobileService } from '../services/TiketGPMService';
// // Modul: Layanan GPS Native Android & Peramban (OOP - Mobile)
import { layananGpsMobileService } from '../services/LayananGpsMobileService';
// // Modul: Layanan Peta Leaflet Multi-Provider & Geocoding Manado (OOP - Mobile)
import { layananPetaLeafletService } from '../services/LayananPetaLeafletService';
import { geocodingMobileService, type KandidatLokasiPeta } from '../services/GeocodingService';
// // Modul: Layanan Pejabat Penandatangan Resmi Laporan Mobile (OOP — Supabase)
import {
  pejabatPenandatanganMobileService,
  type KodeJabatanPenandatangan,
  type PetaPejabatPenandatangan
} from '../services/PejabatPenandatanganService';


// ─── LEAFLET MAP MOBILE GPM (100% DATA RIIL DB, TANPA PIN DUMMY) ──
let mapInstance: L.Map | null = null;
let markers: L.Marker[] = [];
let bersihkanResizePetaGpm: (() => void) | null = null;

// ─── LEAFLET MAP PICKER FORM JADWALKAN GPM BARU (PETUGAS / ADMIN) ──
let mapPickerGpm: L.Map | null = null;
let markerPickerGpm: L.Marker | null = null;
let bersihkanResizePickerGpm: (() => void) | null = null;
const kataCariPetaGpmMobile = ref('');
const sedangCariPetaGpmMobile = ref(false);
const sedangGpsGpmBaruMobile = ref(false);
const hasilCariPetaGpmMobile = ref<KandidatLokasiPeta[]>([]);
const infoGeocodeGpmMobile = ref('Ketuk titik lokasi GPM pada peta untuk mengisi alamat & koordinat otomatis.');

const pasangPinPickerGpmMobile = (lat: number, lng: number, pusatkan: boolean = true) => {
  if (!mapPickerGpm) return;
  const ikonMerah = L.divIcon({
    className: 'gpm-pin-wrap',
    html: '<div style="background:#b91c1c;color:#ffffff;border-radius:20px;padding:4px 10px;font-size:11px;font-weight:800;box-shadow:0 3px 10px rgba(185,28,28,0.45);border:2px solid #ffffff;white-space:nowrap;">📍 Titik GPM</div>',
    iconSize: [112, 28],
    iconAnchor: [56, 14]
  });
  if (markerPickerGpm) {
    markerPickerGpm.setLatLng([lat, lng]);
  } else {
    markerPickerGpm = L.marker([lat, lng], { icon: ikonMerah, draggable: true }).addTo(mapPickerGpm);
    markerPickerGpm.on('dragend', () => {
      if (!markerPickerGpm) return;
      const pos = markerPickerGpm.getLatLng();
      pilihTitikPickerGpmMobile(pos.lat, pos.lng);
    });
  }
  if (pusatkan) {
    try {
      mapPickerGpm.setView([lat, lng], Math.max(mapPickerGpm.getZoom(), 15), { animate: true });
    } catch { /* abaikan */ }
  }
};

const pilihTitikPickerGpmMobile = async (lat: number, lng: number) => {
  formGPMBaru.value.latitude = Number(Number(lat).toFixed(6));
  formGPMBaru.value.longitude = Number(Number(lng).toFixed(6));
  pasangPinPickerGpmMobile(lat, lng, false);
  hasilCariPetaGpmMobile.value = [];

  infoGeocodeGpmMobile.value = '⏳ Mengambil alamat & kecamatan otomatis dari titik peta...';
  const res = await geocodingMobileService.reverseGeocode(lat, lng, daftarKecamatanPilihanFormGPM.value);
  if (res.sukses) {
    if (res.alamat) formGPMBaru.value.lokasi = res.alamat;
    if (res.kecamatan) formGPMBaru.value.kecamatan = res.kecamatan;
    infoGeocodeGpmMobile.value = `✅ Titik terkunci (${lat.toFixed(5)}, ${lng.toFixed(5)}) — alamat otomatis terisi.`;
  } else {
    infoGeocodeGpmMobile.value = `📍 Titik terkunci (${lat.toFixed(5)}, ${lng.toFixed(5)}). Silakan isi/sesuaikan alamat manual.`;
  }
};

const sinkronPinPickerGpmDariInput = () => {
  const lat = Number(formGPMBaru.value.latitude);
  const lng = Number(formGPMBaru.value.longitude);
  if (geocodingMobileService.punyaKoordinatValid(lat, lng)) {
    pasangPinPickerGpmMobile(lat, lng, true);
  }
};

const cariLokasiPetaGpmMobile = async () => {
  const q = kataCariPetaGpmMobile.value.trim() || formGPMBaru.value.lokasi.trim();
  if (q.length < 2) {
    infoGeocodeGpmMobile.value = 'Ketik minimal 2 huruf nama lapangan, kelurahan, atau jalan di Manado.';
    return;
  }
  sedangCariPetaGpmMobile.value = true;
  infoGeocodeGpmMobile.value = '🔍 Mencari titik lokasi di Kota Manado...';
  try {
    const kandidat = await geocodingMobileService.cariLokasiDiManado(q, daftarKecamatanPilihanFormGPM.value);
    hasilCariPetaGpmMobile.value = kandidat;
    infoGeocodeGpmMobile.value = kandidat.length > 0
      ? `Ditemukan ${kandidat.length} lokasi — ketuk salah satu untuk pasang pin.`
      : 'Lokasi tidak ditemukan — ketuk langsung posisi titik GPM pada peta.';
  } finally {
    sedangCariPetaGpmMobile.value = false;
  }
};

const terapkanHasilCariPetaGpmMobile = (item: KandidatLokasiPeta) => {
  formGPMBaru.value.latitude = Number(Number(item.latitude).toFixed(6));
  formGPMBaru.value.longitude = Number(Number(item.longitude).toFixed(6));
  if (item.alamat) formGPMBaru.value.lokasi = item.alamat;
  if (item.kecamatan) formGPMBaru.value.kecamatan = item.kecamatan;
  hasilCariPetaGpmMobile.value = [];
  pasangPinPickerGpmMobile(item.latitude, item.longitude, true);
  infoGeocodeGpmMobile.value = `✅ Titik dipindahkan ke "${item.nama}" (${item.latitude.toFixed(5)}, ${item.longitude.toFixed(5)}).`;
};

const gunakanGpsUntukGpmBaruMobile = async () => {
  if (sedangGpsGpmBaruMobile.value) return;
  sedangGpsGpmBaruMobile.value = true;
  infoGeocodeGpmMobile.value = '📡 Membaca posisi GPS perangkat...';
  try {
    const pos = await layananGpsMobileService.ambilPosisiSaatIni(14000);
    await pilihTitikPickerGpmMobile(pos.latitude, pos.longitude);
    pasangPinPickerGpmMobile(pos.latitude, pos.longitude, true);
  } catch (err: any) {
    infoGeocodeGpmMobile.value = '⚠️ ' + (err?.message || 'Gagal membaca GPS. Pastikan GPS & izin lokasi aktif.');
  } finally {
    sedangGpsGpmBaruMobile.value = false;
  }
};

const bersihkanPetaPickerGpmMobile = () => {
  if (bersihkanResizePickerGpm) {
    bersihkanResizePickerGpm();
    bersihkanResizePickerGpm = null;
  }
  if (mapPickerGpm) {
    try { mapPickerGpm.remove(); } catch { /* abaikan */ }
    mapPickerGpm = null;
    markerPickerGpm = null;
  }
};

const inisialisasiPetaPickerGpmMobile = (percobaan: number = 0) => {
  nextTick(() => {
    const el = document.getElementById('petaPickerGpmMobile');
    if (!el) return;
    if ((el.offsetWidth === 0 || el.offsetHeight === 0) && percobaan < 6) {
      setTimeout(() => inisialisasiPetaPickerGpmMobile(percobaan + 1), 160);
      return;
    }

    bersihkanPetaPickerGpmMobile();
    if ((el as any)._leaflet_id) {
      delete (el as any)._leaflet_id;
    }

    try {
      const latAwal = geocodingMobileService.punyaKoordinatValid(formGPMBaru.value.latitude, formGPMBaru.value.longitude)
        ? Number(formGPMBaru.value.latitude)
        : geocodingMobileService.pusatManado.lat;
      const lngAwal = geocodingMobileService.punyaKoordinatValid(formGPMBaru.value.latitude, formGPMBaru.value.longitude)
        ? Number(formGPMBaru.value.longitude)
        : geocodingMobileService.pusatManado.lng;

      mapPickerGpm = L.map(el, {
        zoomControl: true,
        scrollWheelZoom: false,
        attributionControl: false
      }).setView([latAwal, lngAwal], 14);

      layananPetaLeafletService.pasangLayerPetaAndal(mapPickerGpm, { maxZoom: 19 });
      pasangPinPickerGpmMobile(latAwal, lngAwal, false);

      mapPickerGpm.on('click', (e: L.LeafletMouseEvent) => {
        pilihTitikPickerGpmMobile(e.latlng.lat, e.latlng.lng);
      });

      bersihkanResizePickerGpm = layananPetaLeafletService.jadwalkanPerbaikanUkuran(mapPickerGpm, el);
    } catch (e) {
      console.warn('Gagal memuat peta picker GPM baru mobile:', e);
    }
  });
};

const bersihkanPetaGpmPublik = () => {
  if (bersihkanResizePetaGpm) {
    bersihkanResizePetaGpm();
    bersihkanResizePetaGpm = null;
  }
  if (mapInstance) {
    try {
      mapInstance.remove();
    } catch { /* abaikan */ }
    mapInstance = null;
  }
};

const inisialisasiPetaGpm = (percobaan: number = 0) => {
  nextTick(() => {
    const el = document.getElementById('petaGpmMobile');
    const dataAcara = daftarAcaraGPMPublikAktif.value;
    if (!el || !dataAcara || dataAcara.length === 0) return;

    // Tunggu kontainer Ionic selesai transisi agar tidak terinisialisasi pada ukuran 0x0
    if ((el.offsetWidth === 0 || el.offsetHeight === 0) && percobaan < 8) {
      setTimeout(() => inisialisasiPetaGpm(percobaan + 1), 160);
      return;
    }

    bersihkanPetaGpmPublik();

    // Bersihkan _leaflet_id agar Leaflet tidak memicu error container already initialized
    if ((el as any)._leaflet_id) {
      delete (el as any)._leaflet_id;
    }

    try {
      const pusatAwal = acaraGPMDipilih.value && dataAcara.some(a => a.id === acaraGPMDipilih.value?.id)
        ? acaraGPMDipilih.value
        : dataAcara[0];
      const centerLat = Number(pusatAwal?.latitude) || 1.482;
      const centerLng = Number(pusatAwal?.longitude) || 124.842;

      mapInstance = L.map(el, {
        zoomControl: true,
        scrollWheelZoom: false,
        attributionControl: false
      }).setView([centerLat, centerLng], 13);

      layananPetaLeafletService.pasangLayerPetaAndal(mapInstance, { maxZoom: 19 });

      markers = [];
      dataAcara.forEach((acara) => {
        const lat = Number(acara.latitude) || 1.4883;
        const lng = Number(acara.longitude) || 124.8436;
        const st = acara.statusOperasional;
        const warnaBg = st.kuotaPenuh ? '#64748b' : (st.sedangBerlangsung ? '#15803d' : '#8b1e1e');
        const labelRingkas = acara.nama_acara.replace(/^GPM\s+/i, '').slice(0, 18);

        const customPin = L.divIcon({
          className: 'gpm-pin-wrap',
          html: `<div style="background:${warnaBg};color:#ffffff;border-radius:20px;padding:4px 9px;font-size:11px;font-weight:700;display:inline-flex;align-items:center;gap:4px;box-shadow:0 3px 8px rgba(0,0,0,0.3);border:2px solid #ffffff;white-space:nowrap;">📍 ${labelRingkas} (${st.sisaKuota})</div>`,
          iconSize: [148, 30],
          iconAnchor: [74, 15]
        });

        const marker = L.marker([lat, lng], { icon: customPin }).addTo(mapInstance!);
        marker.bindPopup(
          `<b>${acara.nama_acara}</b><br>${acara.lokasi} (Kec. ${acara.kecamatan})<br>` +
          `<b>${st.label}</b> · Sisa ${st.sisaKuota}/${st.kuotaMaks}<br>` +
          `⏰ ${acara.jam_mulai}–${acara.jam_selesai} WITA` +
          (acara.mode_pendaftaran !== 'langsung' ? `<br>⏱️ Batas Daring: <b>${st.batasHadir} WITA</b>` : '')
        );
        marker.on('click', () => {
          pilihAcaraGpm(acara);
        });
        markers.push(marker);
      });

      sidikPetaGpmTerakhir = dataAcara
        .map((a) => `${a.id}|${a.latitude}|${a.longitude}|${a.kuota_maksimal}|${a.antrean_terisi}|${a.status}`)
        .join(';');

      bersihkanResizePetaGpm = layananPetaLeafletService.jadwalkanPerbaikanUkuran(mapInstance, el);
    } catch (e) {
      console.warn('Gagal memuat peta Leaflet mobile:', e);
    }
  });
};

const pilihAcaraGpm = async (acara: ItemAcaraGPM) => {
  acaraGPMDipilih.value = acara;
  pesanErrorGPM.value = '';
  try {
    const res = await gpmMobileService.ambilPendaftarAcara(acara.id);
    pendaftarGPMList.value = res.data || [];
  } catch { /* abaikan */ }
  if (mapInstance) {
    const lat = Number(acara.latitude) || 1.4883;
    const lng = Number(acara.longitude) || 124.8436;
    try {
      mapInstance.setView([lat, lng], 14, { animate: true });
    } catch { /* abaikan */ }
  }
};

const _pilihAcaraGpmById = async (id: string) => {
  const target = daftarAcaraGPM.value.find(a => String(a.id) === String(id));
  if (target) {
    await pilihAcaraGpm(target);
  }
};

// Mode Tampilan Mobile: 'publik', 'login', 'petugas'
const tampilanMode = ref<'publik' | 'login' | 'petugas'>('publik');
const userAktif = ref<AkunPengguna | null>(penggunaMobileService.ambilUserSesi() || (hargaPanganMobileService.ambilUser() as any));

// Tab Navigasi Publik ('harga' | 'gpm' | 'pasar' | 'tentang')
const tabAktif = ref('harga');
const tabSebelumTentangMobile = ref('harga');
const bukaTentangPembuatMobile = () => {
  if (tabAktif.value !== 'tentang') {
    tabSebelumTentangMobile.value = tabAktif.value || 'harga';
  }
  tabAktif.value = 'tentang';
};

// Konfigurasi Koneksi Server Dual-Mode (Cloud Supabase <-> PostgreSQL Lokal Realtime SSE)
const tampilkanModalServer = ref(false);
const modeServerPilihan = ref<ModeServerMobile>(getServerMode());
const inputUrlServer = ref(getServerBaseUrl());
const sedangUjiKoneksi = ref(false);
const statusKoneksi = ref({
  online: false,
  pesan: 'Memeriksa koneksi ke peladen...',
  url: getServerBaseUrl(),
  latency: 0
});

const cekKoneksiServer = async (tampilkanToast = false) => {
  const hasil = await ujiKoneksiBackend();
  statusKoneksi.value = {
    online: hasil.sukses,
    pesan: hasil.pesan,
    url: hasil.mode === 'lokal' ? getServerBaseUrl() : 'Peladen Daring',
    latency: hasil.latencyMs || 0
  };
  if (tampilkanToast && hasil.sukses) {
    alert(`✅ ${hasil.pesan}`);
  }
};

const bukaModalServer = () => {
  modeServerPilihan.value = getServerMode();
  inputUrlServer.value = getServerBaseUrl();
  tampilkanModalServer.value = true;
  cekKoneksiServer(false);
};

const pilihModeServer = (mode: ModeServerMobile) => {
  modeServerPilihan.value = mode;
};

const pilihPreset = (url: string) => {
  modeServerPilihan.value = 'lokal';
  inputUrlServer.value = url;
};

const lakukanUjiKoneksi = async () => {
  sedangUjiKoneksi.value = true;
  try {
    const hasil = await ujiKoneksiBackend(
      modeServerPilihan.value === 'lokal' ? inputUrlServer.value.trim() : undefined,
      modeServerPilihan.value
    );
    statusKoneksi.value = {
      online: hasil.sukses,
      pesan: hasil.pesan,
      url: modeServerPilihan.value === 'lokal' ? inputUrlServer.value.trim() : 'Peladen Daring',
      latency: hasil.latencyMs || 0
    };
  } finally {
    sedangUjiKoneksi.value = false;
  }
};

const simpanKonfigurasiServer = async () => {
  if (modeServerPilihan.value === 'lokal' && !inputUrlServer.value.trim()) return;
  sedangUjiKoneksi.value = true;
  try {
    konfigurasiServerMobileService.aturKonfigurasi(
      modeServerPilihan.value,
      modeServerPilihan.value === 'lokal' ? inputUrlServer.value.trim() : undefined
    );
    await cekKoneksiServer(false);
    await muatData();
    await muatStatsDashboard();
    await muatDataGPM();
    if (userAktif.value) {
      await muatSemuaPengguna();
      await muatPenandatanganMobile();
    }
    tampilkanModalServer.value = false;
    alert(statusKoneksi.value.online
      ? (modeServerPilihan.value === 'lokal'
          ? '✅ Berhasil beralih ke PostgreSQL Lokal! Pembaruan realtime SSE kini aktif.'
          : '✅ Berhasil beralih ke Peladen Daring! Data kini tersinkronisasi langsung.')
      : '⚠️ Konfigurasi disimpan, namun server belum merespon. Pastikan layanan basis data & backend aktif.');
  } finally {
    sedangUjiKoneksi.value = false;
  }
};

const handleRefresh = async (event: any) => {
  await cekKoneksiServer(false);
  await Promise.all([
    muatData(),
    muatStatsDashboard(),
    muatDataGPM()
  ]);
  if (event && event.target && typeof event.target.complete === 'function') {
    event.target.complete();
  }
};

// State GPM Mobile (Publik & Petugas — 100% Data Riil Supabase + Realtime Tutup Otomatis WITA)
const semuaAcaraGPM = ref<ItemAcaraGPM[]>([]);
const daftarAcaraGPM = ref<ItemAcaraGPM[]>([]);
const acaraGPMDipilih = ref<ItemAcaraGPM | null>(null);
const subTabGPMPublik = ref<'aktif' | 'riwayat'>('aktif');
const kecamatanFilterGPMPublik = ref('Semua');
const modeUrutanGPMPublik = ref<ModeUrutanGPM>('otomatis');
const posisiUserGPM = ref<{ lat: number; lng: number } | null>(null);
const sedangCariLokasiGPM = ref(false);
const waktuSekarangGPMMs = ref(Date.now());
const errorMuatGPMPublik = ref('');
const formAntreanGPM = ref({
  nik: '',
  no_kk: '',
  jumlah_anggota: 1,
  nama_lengkap: '',
  nomor_telepon: ''
});
const sedangDaftarGPM = ref(false);
const pesanErrorGPM = ref('');
const tiketGPMHasil = ref<HasilTiketGPM | null>(null);

// Modal Tambah Pendaftar Manual Mobile (Di Tempat / Walk-In Tanpa HP — Tunduk Kuota, KK & WITA)
const modalTambahManualMobile = ref({
  buka: false,
  acaraId: '',
  nama: '',
  nik: '',
  telepon: '',
  no_kk: '',
  jumlah_anggota: 1,
  langsungHadir: true,
  sedangKirim: false,
  pesanError: ''
});

const acaraManualDipilihMobile = computed(() =>
  daftarAcaraGPM.value.find((a) => String(a.id) === String(modalTambahManualMobile.value.acaraId)) || null
);

// // Modul: Modal Atur Kuota, Mode Pendaftaran & Batas Hadir Acara GPM (Khusus Kepala Bidang & Superadmin)
const modalUbahKuotaMobile = ref<{
  buka: boolean;
  acara: ItemAcaraGPM | null;
  kuotaBaru: string;
  batasHadirBaru: string;
  modePendaftaranBaru: 'online' | 'keduanya' | 'langsung';
  sedangSimpan: boolean;
  pesanError: string;
}>({
  buka: false,
  acara: null,
  kuotaBaru: '',
  batasHadirBaru: '',
  modePendaftaranBaru: 'keduanya',
  sedangSimpan: false,
  pesanError: ''
});

// // Modul: State Tampilan Komoditas Chip Expandable pada GPM Publik & Petugas Mobile
const komoditasPublikTerbukaMobile = ref(false);
const riwayatKomoditasTerbukaMobile = ref<Record<string, boolean>>({});
const komoditasAcaraTerbukaMobile = ref<Record<string, boolean>>({});
const komoditasRekapKadisTerbukaMobile = ref<Record<string, boolean>>({});
const toggleKomoditasRiwayatMobile = (acaraId: string) => {
  riwayatKomoditasTerbukaMobile.value = {
    ...riwayatKomoditasTerbukaMobile.value,
    [acaraId]: !riwayatKomoditasTerbukaMobile.value[acaraId]
  };
};
const toggleKomoditasAcaraMobile = (acaraId: string) => {
  komoditasAcaraTerbukaMobile.value = {
    ...komoditasAcaraTerbukaMobile.value,
    [acaraId]: !komoditasAcaraTerbukaMobile.value[acaraId]
  };
};
const toggleKomoditasRekapKadisMobile = (acaraId: string) => {
  komoditasRekapKadisTerbukaMobile.value = {
    ...komoditasRekapKadisTerbukaMobile.value,
    [acaraId]: !komoditasRekapKadisTerbukaMobile.value[acaraId]
  };
};

// // Modul: State & Operasi Menu Penandatangan Laporan Resmi Mobile (Admin & Superadmin)
const dataPenandatanganMobile = ref<PetaPejabatPenandatangan>(pejabatPenandatanganMobileService.buatPetaKosong());
const belumMigrasiPenandatanganMobile = ref(false);
const formPenandatanganMobile = ref<{
  Kadis: { nama_lengkap_gelar: string; nip: string; nama_jabatan: string };
  Kabid: { nama_lengkap_gelar: string; nip: string; nama_jabatan: string };
}>({
  Kadis: {
    nama_lengkap_gelar: '',
    nip: '',
    nama_jabatan: 'Kepala Dinas Pangan Kota Manado'
  },
  Kabid: {
    nama_lengkap_gelar: '',
    nip: '',
    nama_jabatan: 'Kepala Bidang Cadangan dan Distribusi Pangan'
  }
});
const sedangSimpanPenandatanganMobile = ref<'' | KodeJabatanPenandatangan>('');
const pesanPenandatanganMobile = ref<{ tipe: string; teks: string }>({ tipe: '', teks: '' });
const tanggalHariIniIDMobile = computed(() =>
  new Date().toLocaleDateString('id-ID', {
    timeZone: 'Asia/Makassar',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })
);

const penandatanganMobileDirty: Record<KodeJabatanPenandatangan, boolean> = {
  Kadis: false,
  Kabid: false
};

const muatPenandatanganMobile = async (senyap: boolean = false) => {
  const res = await pejabatPenandatanganMobileService.ambilSemua();
  belumMigrasiPenandatanganMobile.value = Boolean(res.belumMigrasi);
  if (sinkronisasiRealtimeService.apakahDataBerubah(dataPenandatanganMobile.value, res.data)) {
    dataPenandatanganMobile.value = res.data;
  }
  const nextKadis =
    !senyap || !penandatanganMobileDirty.Kadis
      ? {
          nama_lengkap_gelar: res.data.Kadis?.nama_lengkap_gelar || '',
          nip: res.data.Kadis?.nip || '',
          nama_jabatan: res.data.Kadis?.nama_jabatan || 'Kepala Dinas Pangan Kota Manado'
        }
      : formPenandatanganMobile.value.Kadis;
  const nextKabid =
    !senyap || !penandatanganMobileDirty.Kabid
      ? {
          nama_lengkap_gelar: res.data.Kabid?.nama_lengkap_gelar || '',
          nip: res.data.Kabid?.nip || '',
          nama_jabatan: res.data.Kabid?.nama_jabatan || 'Kepala Bidang Cadangan dan Distribusi Pangan'
        }
      : formPenandatanganMobile.value.Kabid;
  const formBaru = { Kadis: nextKadis, Kabid: nextKabid };
  if (sinkronisasiRealtimeService.apakahDataBerubah(formPenandatanganMobile.value, formBaru)) {
    formPenandatanganMobile.value = formBaru;
  }
};

const simpanPenandatanganMobile = async (kodeJabatan: KodeJabatanPenandatangan) => {
  if (!isAdmin.value) return;
  sedangSimpanPenandatanganMobile.value = kodeJabatan;
  pesanPenandatanganMobile.value = { tipe: '', teks: '' };
  try {
    const tersimpan = await pejabatPenandatanganMobileService.simpan(
      kodeJabatan,
      formPenandatanganMobile.value[kodeJabatan],
      userAktif.value?.nama || userAktif.value?.username || 'Admin'
    );
    dataPenandatanganMobile.value = {
      ...dataPenandatanganMobile.value,
      [kodeJabatan]: tersimpan
    };
    formPenandatanganMobile.value[kodeJabatan] = {
      nama_lengkap_gelar: tersimpan.nama_lengkap_gelar || '',
      nip: tersimpan.nip || '',
      nama_jabatan: tersimpan.nama_jabatan || formPenandatanganMobile.value[kodeJabatan].nama_jabatan
    };
    penandatanganMobileDirty[kodeJabatan] = false;
    belumMigrasiPenandatanganMobile.value = false;
    pesanPenandatanganMobile.value = {
      tipe: 'sukses',
      teks: `✅ Data penandatangan ${kodeJabatan === 'Kadis' ? 'Kepala Dinas' : 'Kepala Bidang'} berhasil disimpan dan otomatis sinkron ke seluruh laporan.`
    };
  } catch (err: any) {
    pesanPenandatanganMobile.value = {
      tipe: 'error',
      teks: `⚠️ ${err?.message || 'Gagal menyimpan data penandatangan.'}`
    };
  } finally {
    sedangSimpanPenandatanganMobile.value = '';
  }
};

// Computed GPM Publik & Operasional Deterministik (via JadwalGPMMobileService OOP)
const semuaAcaraGPMAktif = computed<AcaraGPMTeranalisis[]>(() =>
  jadwalGPMMobileService.urutkanAcaraAktif(semuaAcaraGPM.value, {
    modeUrutan: 'otomatis',
    kecamatan: 'Semua',
    posisiUser: posisiUserGPM.value,
    waktuSekarangMs: waktuSekarangGPMMs.value
  })
);

const daftarAcaraGPMPublikAktif = computed<AcaraGPMTeranalisis[]>(() =>
  jadwalGPMMobileService.urutkanAcaraAktif(semuaAcaraGPM.value, {
    modeUrutan: modeUrutanGPMPublik.value,
    kecamatan: kecamatanFilterGPMPublik.value,
    posisiUser: posisiUserGPM.value,
    waktuSekarangMs: waktuSekarangGPMMs.value
  })
);

const semuaRiwayatGPMPublik = computed<AcaraGPMTeranalisis[]>(() =>
  jadwalGPMMobileService.urutkanRiwayatSelesai(semuaAcaraGPM.value, {
    kecamatan: 'Semua',
    waktuSekarangMs: waktuSekarangGPMMs.value
  })
);

const daftarRiwayatGPMPublik = computed<AcaraGPMTeranalisis[]>(() =>
  jadwalGPMMobileService.urutkanRiwayatSelesai(semuaAcaraGPM.value, {
    kecamatan: kecamatanFilterGPMPublik.value,
    waktuSekarangMs: waktuSekarangGPMMs.value
  })
);

const daftarKecamatanGPMPublik = computed<string[]>(() =>
  jadwalGPMMobileService.ekstrakKecamatanUnik(semuaAcaraGPM.value)
);

const ringkasanRiwayatGPMPublik = computed(() => {
  const list = daftarRiwayatGPMPublik.value;
  const totalKegiatan = list.length;
  const totalTerdaftar = list.reduce((acc, a) => acc + a.statusOperasional.terisi, 0);
  const totalHadir = list.reduce((acc, a) => acc + a.statusOperasional.totalHadir, 0);
  const rataKeramaian = totalKegiatan > 0
    ? Math.round(list.reduce((acc, a) => acc + a.statusOperasional.persenTerisi, 0) / totalKegiatan)
    : 0;
  return { totalKegiatan, totalTerdaftar, totalHadir, rataKeramaian };
});

const acaraGPMDipilihTeranalisis = computed<AcaraGPMTeranalisis | null>(() => {
  const kandidat = acaraGPMDipilih.value;
  if (!kandidat) {
    return daftarAcaraGPMPublikAktif.value[0] || null;
  }
  const segar = semuaAcaraGPM.value.find(a => String(a.id) === String(kandidat.id)) || kandidat;
  return {
    ...segar,
    statusOperasional: jadwalGPMMobileService.hitungStatusOperasional(segar, waktuSekarangGPMMs.value),
    jarakKm: posisiUserGPM.value
      ? jadwalGPMMobileService.hitungJarakKm(posisiUserGPM.value.lat, posisiUserGPM.value.lng, segar.latitude, segar.longitude)
      : null
  };
});

const statusAcaraDipilihMobile = computed(() =>
  acaraGPMDipilih.value
    ? jadwalGPMMobileService.hitungStatusOperasional(acaraGPMDipilih.value, waktuSekarangGPMMs.value)
    : null
);

// // Modul: Daftar Komoditas Terurai pada Kartu Detail GPM Publik Mobile
const daftarKomoditasAcaraDipilihPublik = computed(() =>
  jadwalGPMMobileService.uraiDaftarKomoditas(acaraGPMDipilihTeranalisis.value?.komoditas_tersedia || '')
);

watch(() => acaraGPMDipilihTeranalisis.value?.id, () => {
  komoditasPublikTerbukaMobile.value = false;
});

// State Petugas GPM (Master-Detail Event Workspace)
const modeKelolaGpmMobile = ref<'daftar' | 'kelola-acara' | 'buat'>('daftar');
const tabDaftarGpmMobile = ref<'aktif' | 'riwayat'>('aktif');
const tabAcaraGpmMobile = ref<'scan' | 'antrean'>('scan');
const sedangUnduhTiketMobile = ref(false);
const daftarRiwayatGPM = ref<ItemAcaraGPM[]>([]);
const filterRiwayatMulaiMobile = ref('');
const filterRiwayatAkhirMobile = ref('');
const presetRiwayatGpmMobile = ref<'semua' | '7hari' | '30hari' | 'bulan_ini' | 'kustom'>('semua');
const sedangEksporBanyakRiwayatMobile = ref(false);
const daftarRiwayatGPMTerfilter = computed(() =>
  gpmMobileService.saringAcaraRentangTanggal(
    daftarRiwayatGPM.value,
    filterRiwayatMulaiMobile.value,
    filterRiwayatAkhirMobile.value
  )
);
const pilihPresetRiwayatGpmMobile = (preset: 'semua' | '7hari' | '30hari' | 'bulan_ini') => {
  presetRiwayatGpmMobile.value = preset;
  const { tanggalMulai, tanggalAkhir } = gpmMobileService.hitungRentangPresetWITA(preset);
  filterRiwayatMulaiMobile.value = tanggalMulai;
  filterRiwayatAkhirMobile.value = tanggalAkhir;
  aturHalMobile('kelola-gpm-riwayat', 1);
};
const detailRiwayatPendaftar = ref<{ [key: string]: any[] }>({});
const riwayatTerbukaId = ref<string | null>(null);
const sedangSelesaikanAcaraMobile = ref(false);

const isTiketSalahAcaraMobile = computed(() => {
  if (!hasilScanPetugas.value || !acaraGPMDipilih.value) return false;
  const idAcaraScan = hasilScanPetugas.value.acara_id || hasilScanPetugas.value.acara?.id || '';
  return Boolean(idAcaraScan && String(idAcaraScan) !== String(acaraGPMDipilih.value.id));
});

const isTiketHangusMobile = computed(() =>
  String(hasilScanPetugas.value?.status_kehadiran || '').toLowerCase() === 'hangus'
);

const ringkasanAntreanAcaraMobile = computed(() => {
  const st = statusAcaraDipilihMobile.value;
  const daftar = pendaftarGPMList.value;
  const hadir = Math.max(
    daftar.filter((p) => String(p.status_kehadiran || '').toLowerCase() === 'hadir').length,
    st?.totalHadir || 0
  );
  const hangus = Math.max(
    daftar.filter((p) => String(p.status_kehadiran || '').toLowerCase() === 'hangus').length,
    st?.totalHangus || 0
  );
  const daftarAktif = daftar.length > 0
    ? daftar.filter((p) => String(p.status_kehadiran || '').toLowerCase() !== 'hangus').length
    : (st?.terisi || 0);
  const menunggu = Math.max(0, daftarAktif - hadir);
  const kuotaMaks = st?.kuotaMaks || 0;
  const sisa = Math.max(0, kuotaMaks - daftarAktif);
  return { daftarAktif, hadir, menunggu, hangus, sisa };
});

const unduhTiketGPMMobilePNG = async () => {
  if (!tiketGPMHasil.value) return;
  sedangUnduhTiketMobile.value = true;
  try {
    await tiketGPMMobileService.unduhTiketPNG(tiketGPMHasil.value);
  } catch (err: any) {
    alert(err?.message || 'Gagal mengunduh gambar tiket.');
  } finally {
    sedangUnduhTiketMobile.value = false;
  }
};
// ─── KAMERA SCANNER QR MOBILE (Capacitor Android & Safari iOS) ──────
const kameraAktifMobile = ref(false);
let html5QrMobileScanner: Html5Qrcode | null = null;

const mulaiScanKameraMobile = async () => {
  pesanScanErrorPetugas.value = '';
  try {
    await layananGpsMobileService.mintaIzinKameraAndroid(15000);
  } catch (err: any) {
    pesanScanErrorPetugas.value = err?.message || 'Izin kamera ditolak. Aktifkan izin Kamera di Pengaturan HP.';
    kameraAktifMobile.value = false;
    return;
  }

  kameraAktifMobile.value = true;
  setTimeout(async () => {
    try {
      const el = document.getElementById('mobileQrReader');
      if (!el) return;
      html5QrMobileScanner = new Html5Qrcode("mobileQrReader");
      await html5QrMobileScanner.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 220, height: 220 }
        },
        (decodedText: string) => {
          hentikanScanKameraMobile();
          inputBarcodePetugas.value = decodedText;
          pindaiBarcodeMobile(decodedText);
        },
        () => {}
      );
    } catch (err: any) {
      pesanScanErrorPetugas.value = "Gagal mengakses kamera: " + (err.message || 'Pastikan izin akses kamera diberikan.');
      kameraAktifMobile.value = false;
    }
  }, 300);
};

const hentikanScanKameraMobile = async () => {
  if (html5QrMobileScanner) {
    try {
      await html5QrMobileScanner.stop();
      html5QrMobileScanner.clear();
    } catch { /* abaikan */ }
    html5QrMobileScanner = null;
  }
  kameraAktifMobile.value = false;
};

const inputBarcodePetugas = ref('');
const sedangScanBarcode = ref(false);
const hasilScanPetugas = ref<ItemPendaftarGPM | null>(null);
const pesanScanErrorPetugas = ref('');
const pendaftarGPMList = ref<ItemPendaftarGPM[]>([]);
const formGPMBaru = ref({
  nama_acara: '',
  lokasi: '',
  kecamatan: '',
  tanggal: new Date().toISOString().split('T')[0],
  jam_mulai: '08:00',
  jam_selesai: '15:00',
  batas_hadir: '14:00',
  latitude: 1.4878,
  longitude: 124.8427,
  kuota_maksimal: 250,
  komoditas_tersedia: '',
  deskripsi: '',
  mode_pendaftaran: 'keduanya' as 'online' | 'keduanya' | 'langsung',
  mode_penerima: 'individu' as 'individu' | 'keluarga'
});
const batasHadirManualMobile = ref(false);
const sedangAlihkanHangusMobile = ref(false);
const sedangSimpanGPMBaru = ref(false);

// // Modul: Pilihan Mode Pendaftaran & Sinkronisasi Batas Hadir Manual Form GPM Mobile (OOP)
const daftarModePendaftaranMobile = jadwalGPMMobileService.ambilDaftarModePendaftaran();

const perbaruiBatasHadirOtomatisMobile = () => {
  const tglRef = formGPMBaru.value.tanggal || '2026-01-01';
  const mulaiMs = jadwalGPMMobileService.parseWaktuWITA(tglRef, formGPMBaru.value.jam_mulai, '08:00');
  const selesaiMs = jadwalGPMMobileService.parseWaktuWITA(tglRef, formGPMBaru.value.jam_selesai, '15:00');
  if (batasHadirManualMobile.value && formGPMBaru.value.batas_hadir) {
    const batasMs = jadwalGPMMobileService.parseWaktuWITA(tglRef, formGPMBaru.value.batas_hadir, '');
    if (batasMs && mulaiMs && selesaiMs && batasMs > mulaiMs && batasMs <= selesaiMs) {
      return;
    }
  }
  formGPMBaru.value.batas_hadir = jadwalGPMMobileService.saranBatasHadirForm(
    formGPMBaru.value.jam_mulai,
    formGPMBaru.value.jam_selesai,
    60
  );
};

const terapkanSaranBatasHadirMobile = (jedaMenit: number) => {
  batasHadirManualMobile.value = true;
  if (jedaMenit <= 0) {
    formGPMBaru.value.batas_hadir = jadwalGPMMobileService.normalisasiJam(formGPMBaru.value.jam_selesai, '15:00');
  } else {
    formGPMBaru.value.batas_hadir = jadwalGPMMobileService.saranBatasHadirForm(
      formGPMBaru.value.jam_mulai,
      formGPMBaru.value.jam_selesai,
      jedaMenit
    );
  }
};

const onUbahModePendaftaranMobile = () => {
  if (formGPMBaru.value.mode_pendaftaran !== 'langsung' && !formGPMBaru.value.batas_hadir) {
    formGPMBaru.value.batas_hadir = jadwalGPMMobileService.saranBatasHadirForm(
      formGPMBaru.value.jam_mulai,
      formGPMBaru.value.jam_selesai,
      60
    );
  }
};

const cariAntreanMobile = ref('');

// // Modul: State & Computed Pemilih Komoditas Terstruktur Form GPM Mobile (Search + Kategori + Quick Actions)
const cariKomoditasGPMMobile = ref('');
const kategoriKomoditasGPMMobile = ref('Semua');

const daftarKecamatanPilihanFormGPM = computed<string[]>(() => {
  return daftarKecamatan.value;
});

const daftarKomoditasPilihanGPMTerstruktur = computed(() => {
  const petaUnik = new Map<string, { label: string; nama: string; satuan: string; kategori: string; kelompok: string }>();
  (daftarMasterKomoditas.value || []).forEach((k) => {
    const nama = String(k?.nama_komoditas || '').trim();
    if (!nama) return;
    const satuan = String(k?.satuan_bawaan || '1 KG').trim();
    const label = `${nama} (${satuan})`;
    const key = label.toLowerCase();
    if (!petaUnik.has(key)) {
      petaUnik.set(key, {
        label,
        nama,
        satuan,
        kategori: String(k?.kategori || 'Bahan Pokok').trim() || 'Bahan Pokok',
        kelompok: String(k?.kelompok_komoditas || '').trim()
      });
    }
  });
  (semuaKomoditas.value || []).forEach((k) => {
    const nama = String(k?.nama_komoditas || '').trim();
    if (!nama) return;
    const satuan = String(k?.satuan || '1 KG').trim();
    const label = `${nama} (${satuan})`;
    const key = label.toLowerCase();
    if (!petaUnik.has(key)) {
      petaUnik.set(key, {
        label,
        nama,
        satuan,
        kategori: String(k?.kategori || 'Bahan Pokok').trim() || 'Bahan Pokok',
        kelompok: ''
      });
    }
  });
  return Array.from(petaUnik.values()).sort((a, b) => a.nama.localeCompare(b.nama, 'id-ID'));
});

const daftarKomoditasTerpilihGPMMobile = computed<string[]>(() =>
  formGPMBaru.value.komoditas_tersedia
    ? formGPMBaru.value.komoditas_tersedia.split(',').map(s => s.trim()).filter(Boolean)
    : []
);

const daftarKategoriKomoditasGPMMobile = computed<string[]>(() => [
  'Semua',
  ...Array.from(new Set(daftarKomoditasPilihanGPMTerstruktur.value.map(k => k.kategori).filter(Boolean)))
]);

const daftarKomoditasGPMMobileTersaring = computed(() => {
  const kat = kategoriKomoditasGPMMobile.value;
  const q = cariKomoditasGPMMobile.value.trim().toLowerCase();
  return daftarKomoditasPilihanGPMTerstruktur.value.filter((item) => {
    if (kat !== 'Semua' && item.kategori !== kat) return false;
    if (!q) return true;
    return `${item.nama} ${item.satuan} ${item.kategori} ${item.kelompok}`.toLowerCase().includes(q);
  });
});

const toggleKomoditasGPM = (nama: string) => {
  const list = [...daftarKomoditasTerpilihGPMMobile.value];
  const idx = list.indexOf(nama);
  if (idx > -1) {
    list.splice(idx, 1);
  } else {
    list.push(nama);
  }
  formGPMBaru.value.komoditas_tersedia = list.join(', ');
};

const pilihBahanPokokGPMMobile = () => {
  const pokok = daftarKomoditasPilihanGPMTerstruktur.value
    .filter((k) => k.kategori.toLowerCase() === 'bahan pokok')
    .map((k) => k.label);
  const gabungan = Array.from(new Set([...daftarKomoditasTerpilihGPMMobile.value, ...pokok]));
  formGPMBaru.value.komoditas_tersedia = gabungan.join(', ');
};

const pilihSemuaKomoditasGPMMobile = () => {
  const sumber = daftarKomoditasGPMMobileTersaring.value.length > 0
    ? daftarKomoditasGPMMobileTersaring.value
    : daftarKomoditasPilihanGPMTerstruktur.value;
  const gabungan = Array.from(new Set([...daftarKomoditasTerpilihGPMMobile.value, ...sumber.map(k => k.label)]));
  formGPMBaru.value.komoditas_tersedia = gabungan.join(', ');
};

// State Filter 3-Level Kategori, 2-Level Wilayah (Kecamatan -> Pasar), Urutan & Mode Tampilan
const kategoriAktif = ref('Semua');
const kelompokAktifPublik = ref('Semua');
const varianAktifPublik = ref('Semua');
const kecamatanAktifPublik = ref('Semua');
const pasarAktif = ref('Semua');
const kataKunciPencarian = ref('');
const pasarTerpilihPublik = ref<string[]>([]);
const cariPasarModalMobile = ref('');
const modalPilihPasarBuka = ref(false);
const urutanPublik = ref<JenisUrutanHarga>('termurah'); // DEFAULT: Termurah -> Termahal
const modeTampilanPublik = ref<ModeTampilanHarga>('ringkasan');
const grupDetailDipilih = ref<GrupKomoditasAnalisis | null>(null);

// State Data Riil Portal Publik (100% dari DB, bebas dummy) + Master Komoditas
const dataHargaPublikRiil = ref<ItemHargaPangan[]>([]);
const riwayatPublikTerbaru = ref<CatatanRiwayatHarga[]>([]);
const daftarMasterKomoditas = ref<ItemMasterKomoditas[]>([]);
const sedangMemuatPublik = ref(false);
const errorMuatPublik = ref('');

// State Data dari Backend / Supabase (untuk modul petugas)
const semuaKomoditas = ref<ItemHargaPangan[]>([]);
const daftarPasar = ref<string[]>([]);
const daftarPasarLengkap = ref<ItemMasterPasar[]>([]);
const statistik = ref<StatistikKategori>({
  Semua: 0,
  'Bahan Pokok': 0,
  Hewani: 0,
  Sayuran: 0,
  Buah: 0,
  Lainnya: 0
});

const petaMasterKomoditas = computed(() =>
  analisisHargaMobileService.buatPetaMasterKomoditas(daftarMasterKomoditas.value)
);

const grupKomoditasDropdownMobile = computed(() =>
  masterDataMobileService.kelompokkanKomoditasUntukDropdown(daftarMasterKomoditas.value)
);

const daftarIndukKomoditasMobile = ref<string[]>([]);
const modeIndukBaruMobile = ref(false);
const komoditasMasterDieditMobile = ref<{ id?: string; nama_komoditas: string } | null>(null);

const daftarKelompokIndukMasterMobile = computed(() =>
  Array.from(
    new Set([
      ...daftarIndukKomoditasMobile.value,
      ...daftarMasterKomoditas.value.map((k) => k.kelompok_komoditas).filter(Boolean)
    ])
  ).sort((a, b) => a.localeCompare(b, 'id-ID'))
);

const daftarPasarPublikDB = computed(() =>
  analisisHargaMobileService.ekstrakDaftarPasarUnik(dataHargaPublikRiil.value)
);

const infoPembaruanTerakhirPublik = computed(() =>
  analisisHargaMobileService.ambilPembaruanTerakhir(dataHargaPublikRiil.value)
);

const petaDeltaPublik = computed(() =>
  analisisHargaMobileService.buatPetaDeltaTerbaru(riwayatPublikTerbaru.value)
);

const petaPasarKecamatanPublik = computed(() =>
  analisisHargaMobileService.buatPetaPasarKeKecamatan(daftarPasarLengkap.value)
);

const daftarKecamatanAktifPublik = computed(() =>
  analisisHargaMobileService.ekstrakDaftarKecamatanAktif(dataHargaPublikRiil.value, daftarPasarLengkap.value)
);

const daftarPasarDiKecamatanPublik = computed(() =>
  analisisHargaMobileService.ekstrakPasarDiKecamatan(
    dataHargaPublikRiil.value,
    daftarPasarLengkap.value,
    kecamatanAktifPublik.value
  )
);

const daftarPasarModalMobileTampil = computed(() => {
  const q = cariPasarModalMobile.value.trim().toLowerCase();
  if (!q) return daftarPasarDiKecamatanPublik.value;
  return daftarPasarDiKecamatanPublik.value.filter(
    (p) => p.nama_pasar.toLowerCase().includes(q) || p.kecamatan.toLowerCase().includes(q)
  );
});

const catatInteraksiPopulerMobile = (namaKomoditas: string, jenis: JenisInteraksiPopularitas = 'klik_detail') => {
  const tercatat = pelacakPopularitasMobileService.catatInteraksi(namaKomoditas, jenis);
  if (tercatat) {
    dataHargaPublikRiil.value = pelacakPopularitasMobileService.terapkanIncrementOptimistik(
      dataHargaPublikRiil.value,
      namaKomoditas
    );
  }
  return tercatat;
};

const bukaDetailKomoditasPublik = (grup: GrupKomoditasAnalisis | null) => {
  if (!grup) return;
  const tercatat = catatInteraksiPopulerMobile(grup.nama_komoditas, 'klik_detail');
  grupDetailDipilih.value = tercatat
    ? { ...grup, jumlahDicari: (Number(grup.jumlahDicari) || 0) + 1 }
    : grup;
};

const pilihKecamatanPublik = (kec: string) => {
  kecamatanAktifPublik.value = kec;
  pasarTerpilihPublik.value = [];
  cariPasarModalMobile.value = '';
};

const statistikPublikRiil = computed(() =>
  analisisHargaMobileService.hitungStatistikKategori(
    dataHargaPublikRiil.value,
    pasarTerpilihPublik.value,
    modeTampilanPublik.value,
    kecamatanAktifPublik.value,
    petaPasarKecamatanPublik.value
  )
);

const daftarKelompokIndukPublik = computed(() =>
  analisisHargaMobileService.ekstrakKelompokInduk(dataHargaPublikRiil.value, {
    kategori: kategoriAktif.value,
    kecamatanAktif: kecamatanAktifPublik.value,
    pasarTerpilih: pasarTerpilihPublik.value,
    petaMaster: petaMasterKomoditas.value,
    petaPasarKecamatan: petaPasarKecamatanPublik.value
  })
);

const daftarSubVarianPublik = computed(() =>
  analisisHargaMobileService.ekstrakSubVarian(dataHargaPublikRiil.value, {
    kategori: kategoriAktif.value,
    kecamatanAktif: kecamatanAktifPublik.value,
    pasarTerpilih: pasarTerpilihPublik.value,
    kelompokAktif: kelompokAktifPublik.value,
    petaMaster: petaMasterKomoditas.value,
    petaPasarKecamatan: petaPasarKecamatanPublik.value
  })
);

const daftarRingkasanPublik = computed(() =>
  analisisHargaMobileService.kelompokkanPerKomoditas(dataHargaPublikRiil.value, {
    kategori: kategoriAktif.value,
    pencarian: kataKunciPencarian.value,
    kecamatanAktif: kecamatanAktifPublik.value,
    pasarTerpilih: pasarTerpilihPublik.value,
    kelompokAktif: kelompokAktifPublik.value,
    varianAktif: varianAktifPublik.value,
    urutkan: urutanPublik.value,
    petaDelta: petaDeltaPublik.value,
    petaMaster: petaMasterKomoditas.value,
    petaPasarKecamatan: petaPasarKecamatanPublik.value
  })
);

// Jaga data modal detail komoditas tetap segar otomatis jika ada pembaruan harga
const grupDetailAktif = computed<GrupKomoditasAnalisis | null>(() => {
  if (!grupDetailDipilih.value) return null;
  const namaDicari = String(grupDetailDipilih.value.nama_komoditas || '').toLowerCase();
  const segar = daftarRingkasanPublik.value.find(
    (g) => String(g.nama_komoditas || '').toLowerCase() === namaDicari
  );
  return segar || grupDetailDipilih.value;
});

const matriksPerbandinganPublik = computed(() =>
  analisisHargaMobileService.susunMatriksPerbandinganPasar(dataHargaPublikRiil.value, {
    kategori: kategoriAktif.value,
    pencarian: kataKunciPencarian.value,
    kecamatanAktif: kecamatanAktifPublik.value,
    pasarTerpilih: pasarTerpilihPublik.value,
    kelompokAktif: kelompokAktifPublik.value,
    varianAktif: varianAktifPublik.value,
    urutkan: urutanPublik.value,
    petaDelta: petaDeltaPublik.value,
    petaMaster: petaMasterKomoditas.value,
    petaPasarKecamatan: petaPasarKecamatanPublik.value
  })
);

const daftarSemuaPasarPublik = computed(() =>
  analisisHargaMobileService.susunDaftarSemuaPasar(dataHargaPublikRiil.value, {
    kategori: kategoriAktif.value,
    pencarian: kataKunciPencarian.value,
    kecamatanAktif: kecamatanAktifPublik.value,
    pasarTerpilih: pasarTerpilihPublik.value,
    kelompokAktif: kelompokAktifPublik.value,
    varianAktif: varianAktifPublik.value,
    urutkan: urutanPublik.value,
    petaDelta: petaDeltaPublik.value,
    petaMaster: petaMasterKomoditas.value,
    petaPasarKecamatan: petaPasarKecamatanPublik.value
  })
);

let timerLacakCariMobile: ReturnType<typeof setTimeout> | null = null;
watch(kataKunciPencarian, (val) => {
  if (timerLacakCariMobile) clearTimeout(timerLacakCariMobile);
  const q = String(val || '').trim();
  if (q.length < 3) return;
  timerLacakCariMobile = setTimeout(() => {
    if (daftarRingkasanPublik.value.length >= 1 && daftarRingkasanPublik.value.length <= 3) {
      catatInteraksiPopulerMobile(daftarRingkasanPublik.value[0].nama_komoditas, 'pencarian');
    }
  }, 900);
});

const totalTampilPublik = computed(() => {
  if (modeTampilanPublik.value === 'semua-pasar') return daftarSemuaPasarPublik.value.length;
  if (modeTampilanPublik.value === 'matriks') return matriksPerbandinganPublik.value.daftarBarisMatriks.length;
  return daftarRingkasanPublik.value.length;
});

const labelTombolPasarPublik = computed(() => {
  if (pasarTerpilihPublik.value.length === 0) {
    return kecamatanAktifPublik.value === 'Semua'
      ? `Semua Pasar (${daftarPasarDiKecamatanPublik.value.length})`
      : `Semua di ${kecamatanAktifPublik.value} (${daftarPasarDiKecamatanPublik.value.length})`;
  }
  if (pasarTerpilihPublik.value.length === 1) return pasarTerpilihPublik.value[0];
  return `${pasarTerpilihPublik.value.length} Pasar Dipilih`;
});

const togglePasarPublik = (namaPasar: string) => {
  if (pasarTerpilihPublik.value.includes(namaPasar)) {
    pasarTerpilihPublik.value = pasarTerpilihPublik.value.filter((p) => p !== namaPasar);
  } else {
    pasarTerpilihPublik.value = [...pasarTerpilihPublik.value, namaPasar];
  }
};

const pilihKelompokIndukPublik = (kelompok: string) => {
  kelompokAktifPublik.value = kelompok;
  varianAktifPublik.value = 'Semua';
};

const pilihVarianPublik = (kunciVarian: string) => {
  varianAktifPublik.value = kunciVarian;
  if (kunciVarian !== 'Semua') {
    const cocok = daftarSubVarianPublik.value.find((v) => v.kunci === kunciVarian);
    if (cocok?.nama_komoditas) {
      catatInteraksiPopulerMobile(cocok.nama_komoditas, 'pilih_varian');
    }
  }
};

const resetFilterPublik = () => {
  kategoriAktif.value = 'Semua';
  kelompokAktifPublik.value = 'Semua';
  varianAktifPublik.value = 'Semua';
  kecamatanAktifPublik.value = 'Semua';
  kataKunciPencarian.value = '';
  pasarTerpilihPublik.value = [];
  cariPasarModalMobile.value = '';
  urutanPublik.value = 'termurah';
};

// ─── ROLE-BASED ACCESS CONTROL (RBAC) & MULTI-USER STATE MOBILE ───
const peranAktif = computed<PeranPengguna>(() => {
  return penggunaMobileService.normalisasiPeran(userAktif.value?.peran);
});

const isSuperadmin = computed(() => peranAktif.value === 'Superadmin');
const isAdmin = computed(() => peranAktif.value === 'Admin' || isSuperadmin.value);
const isKabid = computed(() => peranAktif.value === 'Kabid' || isSuperadmin.value);
const isStaf = computed(() => peranAktif.value === 'Staf' || isSuperadmin.value);
const isKadis = computed(() => peranAktif.value === 'Kadis' || isSuperadmin.value);

const formatPeranLengkap = (peran?: string | null) => {
  const p = penggunaMobileService.normalisasiPeran(peran);
  if (p === 'Superadmin') return 'Superadmin';
  if (p === 'Admin') return 'Admin';
  if (p === 'Kabid') return 'Kepala Bidang';
  if (p === 'Kadis') return 'Kepala Dinas';
  return 'Staf Pangan';
};

const daftarMenuTersedia = computed<MenuItemResmi[]>(() => {
  return penggunaMobileService.ambilDaftarMenu(peranAktif.value);
});

// Menu Petugas yang sedang aktif (default: 'dashboard')
const menuPetugas = ref<string>('dashboard');

// // Modul: State Navigasi Bawah Modern, Drawer Menu Petugas & Panel Filter Lipat Publik (OOP)
const drawerMenuPetugasBuka = ref(false);
const filterLengkapPublikTerbuka = ref(false);
const sapaanWaktuWITA = computed(() => formatTampilanMobileService.ambilSapaanWaktuWITA());
const tataLetakNavBawahPetugas = computed(() =>
  formatTampilanMobileService.susunNavigasiBawahPetugas(daftarMenuTersedia.value)
);
const menuPetugasAktifMeta = computed(() =>
  daftarMenuTersedia.value.find((m) => m.id === menuPetugas.value) ||
  daftarMenuTersedia.value[0] || { id: 'dashboard', label: 'Beranda', icon: '📊' }
);
const adaMenuLainnyaAktif = computed(() =>
  tataLetakNavBawahPetugas.value.menuLainnya.some((m) => m.id === menuPetugas.value)
);
const jumlahFilterLanjutanAktif = computed(() =>
  formatTampilanMobileService.hitungFilterPublikAktif({
    kelompok: kelompokAktifPublik.value,
    varian: varianAktifPublik.value,
    kecamatan: kecamatanAktifPublik.value,
    jumlahPasar: pasarTerpilihPublik.value.length,
    urutan: urutanPublik.value
  })
);

const pilihMenuDariDrawer = (idMenu: string) => {
  drawerMenuPetugasBuka.value = false;
  gantiMenuPetugas(idMenu);
};

const gantiMenuPetugas = (idMenu: string) => {
  drawerMenuPetugasBuka.value = false;
  menuPetugas.value = idMenu;
  if (idMenu === 'kelola-user' || idMenu === 'master-komoditas' || idMenu === 'master-wilayah') {
    muatSemuaPengguna();
  }
  if (idMenu === 'penandatangan' || idMenu === 'laporan' || idMenu === 'laporan-gpm') {
    muatPenandatanganMobile();
  }
  if (idMenu === 'grafik-pangan') {
    muatTrenKadis();
  }
  if (idMenu === 'laporan-gpm') {
    muatRekapGPMKadis();
  }
};

const statsDashboard = ref<StatistikDashboardMobile>({
  harga_ditetapkan: 0,
  draft_harga: 0,
  gpm_terjadwal: 0,
  gpm_selesai: 0
});
const pesanSuksesMobile = ref('');

// ID Komoditas sedang diedit
const idDiedit = ref<string | null>(null);

// Form Penetapan Harga Petugas Mobile (Komoditas & Satuan terkunci dari Master Admin — tanpa pasar hardcoded)
const formPenetapan = ref({
  nama_komoditas: '',
  kategori: 'Bahan Pokok',
  satuan: '1 KG',
  harga: '',
  nama_pasar: '',
  status: 'Draft',
  prioritas_tampil: 50
});

// State Pengajuan Harga Hybrid Per Pasar (Master-Detail + Draft + Timpa Cerdas) & Beranda Staf
const daftarPengajuanHargaMobile = ref<DokumenPengajuanHarga[]>([]);
const belumMigrasiPengajuanMobile = ref(false);
const tanggalPengambilanMobile = ref(berandaStafMobileService.ambilTanggalHariIniISO());
const subTabPengajuanStafMobile = ref<'baru' | 'daftar' | 'terbit'>('baru');
const filterStatusPengajuanStafMobile = ref<'semua' | 'Draft' | 'Diajukan' | 'Diverifikasi' | 'Ditolak'>('semua');
const jenisKomoditasTerpilihMobile = ref<string>('Semua');
const keranjangPengajuanMobile = ref<BarisInputCepatPasar[]>([]);
const cariKeranjangStafMobile = ref('');
const adaPerubahanBelumDisimpanMobile = ref(false);
const dokumenPengajuanDieditMobile = ref<{
  id: string | null;
  status: string;
  nama_pasar: string;
  tanggal_pengambilan: string;
  catatan_verifikasi?: string;
} | null>(null);
const sedangAjukanBatchMobile = ref(false);
const detailPengajuanBatchMobile = ref<DokumenPengajuanHarga | null>(null);
const modalTolakBatchMobile = ref<{ buka: boolean; pengajuan: DokumenPengajuanHarga | null; catatan: string }>({
  buka: false,
  pengajuan: null,
  catatan: ''
});

// ─── ADMIN: KELOLA PENGGUNA & MASTER DATA ──────────────────────────
const daftarSemuaPengguna = ref<AkunPengguna[]>([]);
const modalTambahUserBuka = ref(false);
const formPenggunaBaru = ref({
  nama: '',
  username: '',
  email: '',
  kata_sandi: '',
  peran: 'Staf' as PeranPengguna,
  bidang: 'Bidang Cadangan dan Distribusi Pangan'
});

const modalResetSandiBuka = ref(false);
const targetResetUser = ref<AkunPengguna | null>(null);
const inputSandiResetBaru = ref('');
const konfirmasiSandiResetBaru = ref('');

const modalUbahUsernameBuka = ref(false);
const targetUbahUsername = ref<AkunPengguna | null>(null);
const inputUsernameBaru = ref('');

const modalUbahEmailBuka = ref(false);
const targetUbahEmail = ref<AkunPengguna | null>(null);
const inputEmailBaru = ref('');

const modalUbahProfilUserBuka = ref(false);
const targetUbahProfilUser = ref<AkunPengguna | null>(null);
const inputNamaProfilBaru = ref('');
const inputBidangProfilBaru = ref('');

const filterCariPenggunaMobile = ref('');
const filterPeranPenggunaMobile = ref('Semua');
const cariMasterKomoditasMobile = ref('');
const filterCekGpmMobile = ref({
  pencarian: '',
  kecamatan: 'Semua',
  status: 'Aktif',
  tanggalMulai: '',
  tanggalAkhir: '',
  presetTanggal: 'semua'
});
const sedangEksporBanyakCekGpmMobile = ref(false);
const pilihPresetCekGpmMobile = (preset: 'semua' | '7hari' | '30hari' | 'bulan_ini') => {
  const { tanggalMulai, tanggalAkhir } = gpmMobileService.hitungRentangPresetWITA(preset);
  filterCekGpmMobile.value.presetTanggal = preset;
  filterCekGpmMobile.value.tanggalMulai = tanggalMulai;
  filterCekGpmMobile.value.tanggalAkhir = tanggalAkhir;
  halamanCekGpmMobile.value = 1;
};

const formKomoditasMasterMobile = ref({
  kelompok_komoditas: '',
  nama_komoditas: '',
  kategori: 'Bahan Pokok',
  satuan_bawaan: '1 KG',
  kata_kunci: '',
  prioritas_tampil: 50
});
const inputSatuanBaru = ref('');
const daftarSatuan = ref<string[]>(['1 KG', '1 Liter']);
const _inputPasarBaru = ref('');
const inputKecamatanBaru = ref('');
const daftarKecamatan = ref<string[]>([]);

// ─── KABID: VERIFIKASI HARGA & LAPORAN ────────────────────────────
const filterStatusVerif = ref<'Semua' | 'Draft' | 'Terbit'>('Draft');
const modalEditKabidBuka = ref(false);
const formEditKabid = ref({
  id: '',
  nama_komoditas: '',
  kategori: 'Bahan Pokok',
  satuan: '1 KG',
  harga: '',
  nama_pasar: '',
  status: 'Terbit',
  prioritas_tampil: 50
});

// ─── KADIS: BERANDA EKSEKUTIF, GRAFIK PANGAN & LAPORAN RESMI (100% DATA RIIL) ──
const periodeBerandaKadisMobile = ref<PeriodeLaporanKabid>('tahun_ini');
const subTabLaporanKadisMobile = ref<'gpm' | 'harga'>('gpm');
const filterLaporanGPMKadisMobile = ref<{
  periode: PeriodeLaporanKabid;
  kecamatan: string;
  status: string;
}>({
  periode: 'tahun_ini',
  kecamatan: 'Semua',
  status: 'Semua'
});
// // Modul: Filter Bertingkat Publik & Generate On-Demand Laporan Harga Kadis Mobile
const filterLaporanHargaKadisMobile = ref({
  pencarian: '',
  kategori: 'Semua',
  kelompok: 'Semua',
  varian: 'Semua',
  kecamatan: 'Semua',
  pasarTerpilih: [] as string[],
  urutkan: 'abjad'
});
const laporanHargaKadisSudahGenerateMobile = ref(false);
const snapshotFilterLaporanHargaKadisMobile = ref<{
  pencarian: string;
  kategori: string;
  kelompok: string;
  varian: string;
  labelVarian?: string;
  kecamatan: string;
  pasarTerpilih: string[];
  urutkan: string;
  status: string;
} | null>(null);
const komoditasTren = ref('');
const periodeTren = ref('7hari');
const pasarTren = ref('Semua');
const dataTren = ref<DataTrenKomoditas | null>(null);
const sedangMuatTrenMobile = ref(false);
const modalRiwayatTrenKadisMobile = ref(false);
const daftarRekapGPMKadis = ref<ItemRekapGPM[]>([]);

// State Modal Detail Pendaftar Warga (Mobile)
const modalDetailWargaMobile = ref<{ buka: boolean; acara: any; pencarian: string }>({
  buka: false,
  acara: null,
  pencarian: ''
});
const modalNotifMobileBuka = ref(false);
const inputFotoMobileRef = ref<HTMLInputElement | null>(null);

interface NotifMobileItem {
  id: string;
  judul: string;
  pesan: string;
  waktu: string;
  target?: string;
}
const daftarNotifMobile = ref<NotifMobileItem[]>([]);

// Computed Komoditas & Pasar untuk Grafik Kadis & Superadmin — 100% Sinkron dengan Master Komoditas Admin
const pilihanKomoditasKadisMobile = computed(() =>
  masterDataMobileService.susunPilihanKomoditasKadis(daftarMasterKomoditas.value, semuaKomoditas.value)
);
const _daftarKomoditasTersediaKadis = computed(() => pilihanKomoditasKadisMobile.value.semuaNamaValid);
const daftarPasarTersediaKadis = computed(() => {
  return Array.from(new Set([
    ...daftarPasar.value,
    ...semuaKomoditas.value
      .filter((i: any) => String(i?.status || '').toLowerCase() === 'terbit')
      .map((i: any) => i.nama_pasar)
      .filter(Boolean)
  ])).sort((a, b) => a.localeCompare(b, 'id-ID'));
});

// Ringkasan Eksekutif Beranda Kepala Dinas (100% Reaktif & Data Riil)
const ringkasanBerandaKadisMobile = computed(() =>
  berandaKadisMobileService.hitungRingkasanKadis({
    daftarHarga: semuaKomoditas.value,
    daftarPasarLengkap: daftarPasarLengkap.value,
    daftarKecamatanMaster: daftarKecamatan.value,
    daftarAcaraGPM: semuaAcaraGPM.value,
    periode: periodeBerandaKadisMobile.value,
    waktuSekarangMs: waktuSekarangGPMMs.value
  })
);

const modalStatusPasarMobile = ref<{
  buka: boolean;
  mode: 'kabid' | 'staf';
  filterStatus: 'semua' | 'belum' | 'menunggu' | 'revisi' | 'sudah';
  pencarian: string;
}>({
  buka: false,
  mode: 'kabid',
  filterStatus: 'semua',
  pencarian: ''
});

const bukaModalStatusPasarMobile = (mode: 'kabid' | 'staf') => {
  modalStatusPasarMobile.value = {
    buka: true,
    mode,
    filterStatus: 'semua',
    pencarian: ''
  };
};

const daftarPasarModalSumberMobile = computed(() =>
  modalStatusPasarMobile.value.mode === 'staf'
    ? ringkasanBerandaStafMobile.value.statusPerPasar
    : ringkasanBerandaKabidMobile.value.kepatuhanPerPasar
);

const daftarPasarModalTersaringMobile = computed(() => {
  const f = modalStatusPasarMobile.value.filterStatus;
  const q = modalStatusPasarMobile.value.pencarian.trim().toLowerCase();
  return daftarPasarModalSumberMobile.value.filter((m) => {
    if (f === 'sudah' && m.kodeStatus !== 'terbaru') return false;
    if (f === 'menunggu' && m.kodeStatus !== 'menunggu' && m.kodeStatus !== 'draft') return false;
    if (f === 'revisi' && m.kodeStatus !== 'revisi') return false;
    if (f === 'belum' && m.kodeStatus !== 'perlu_update' && m.kodeStatus !== 'kosong') return false;
    if (q && !`${m.nama_pasar} ${m.kecamatan || ''}`.toLowerCase().includes(q)) return false;
    return true;
  });
});

// Rekap GPM Reaktif untuk Kadis & Admin (membedakan Selesai vs Aktif + Opsi A Batas Hadir & Hangus)
const daftarRekapGPMKadisReaktif = computed(() =>
  semuaAcaraGPM.value
    .map((a) => {
      const st = jadwalGPMMobileService.hitungStatusOperasional(a, waktuSekarangGPMMs.value);
      const satuan = String(a.mode_penerima || 'individu').toLowerCase() === 'keluarga' ? 'KK' : 'Warga';
      const persenSerapan = st.kuotaMaks > 0 ? Math.min(100, Math.round((st.totalHadir / st.kuotaMaks) * 100)) : 0;
      return {
        id: String(a.id),
        nama_acara: a.nama_acara,
        lokasi: a.lokasi,
        kecamatan: a.kecamatan || '-',
        tanggal: a.tanggal,
        jam_mulai: a.jam_mulai,
        jam_selesai: a.jam_selesai,
        batas_hadir: a.batas_hadir || st.batasHadir,
        mode_pendaftaran: a.mode_pendaftaran || 'online',
        target_kuota: st.kuotaMaks,
        terdaftar: st.terisi,
        terlayani: st.totalHadir,
        total_hangus: st.totalHangus,
        status: st.sudahBerakhir ? 'Selesai' : 'Aktif',
        mode_penerima: a.mode_penerima || 'individu',
        satuan_penerima: satuan,
        persenSerapan,
        komoditas_tersedia: a.komoditas_tersedia || '-'
      };
    })
    .sort((a, b) => String(b.tanggal || '').localeCompare(String(a.tanggal || '')))
);

const daftarKecamatanGPMKadisMobile = computed<string[]>(() =>
  Array.from(new Set(daftarRekapGPMKadisReaktif.value.map((g) => g.kecamatan).filter((k) => k && k !== '-'))).sort((a, b) =>
    a.localeCompare(b, 'id-ID')
  )
);

const daftarLaporanGPMKadisTerfilterMobile = computed(() => {
  const f = filterLaporanGPMKadisMobile.value;
  return daftarRekapGPMKadisReaktif.value.filter((g) => {
    if (!berandaKadisMobileService.apakahAcaraMasukPeriode(g, f.periode)) return false;
    if (f.kecamatan !== 'Semua' && g.kecamatan !== f.kecamatan) return false;
    if (f.status !== 'Semua' && String(g.status || '').toLowerCase() !== f.status.toLowerCase()) return false;
    return true;
  });
});

const ringkasanLaporanGPMKadisMobile = computed(() => {
  const list = daftarLaporanGPMKadisTerfilterMobile.value;
  const totalTitik = list.length;
  const totalSelesai = list.filter((g) => g.status === 'Selesai').length;
  const totalAktif = totalTitik - totalSelesai;
  const totalKuota = list.reduce((acc, g) => acc + (Number(g.target_kuota) || 0), 0);
  const totalTerdaftar = list.reduce((acc, g) => acc + (Number(g.terdaftar) || 0), 0);
  const totalHadir = list.reduce((acc, g) => acc + (Number(g.terlayani) || 0), 0);
  const persenSerapan = totalKuota > 0 ? Math.min(100, Math.round((totalHadir / totalKuota) * 100)) : 0;
  return { totalTitik, totalSelesai, totalAktif, totalKuota, totalTerdaftar, totalHadir, persenSerapan };
});

// // Modul: Computed Filter Bertingkat Publik & Pratinjau On-Demand Laporan Harga Kadis Mobile
const statistikKategoriLaporanKadisMobile = computed(() =>
  analisisHargaMobileService.hitungStatistikKategori(
    komoditasTerbit.value,
    filterLaporanHargaKadisMobile.value.pasarTerpilih,
    'semua-pasar',
    filterLaporanHargaKadisMobile.value.kecamatan,
    petaPasarKecamatanPublik.value
  )
);

const daftarKelompokLaporanKadisMobile = computed(() =>
  analisisHargaMobileService.ekstrakKelompokInduk(komoditasTerbit.value, {
    kategori: filterLaporanHargaKadisMobile.value.kategori,
    kecamatanAktif: filterLaporanHargaKadisMobile.value.kecamatan,
    pasarTerpilih: filterLaporanHargaKadisMobile.value.pasarTerpilih,
    petaMaster: petaMasterKomoditas.value,
    petaPasarKecamatan: petaPasarKecamatanPublik.value
  })
);

const daftarVarianLaporanKadisMobile = computed(() =>
  analisisHargaMobileService.ekstrakSubVarian(komoditasTerbit.value, {
    kategori: filterLaporanHargaKadisMobile.value.kategori,
    kecamatanAktif: filterLaporanHargaKadisMobile.value.kecamatan,
    pasarTerpilih: filterLaporanHargaKadisMobile.value.pasarTerpilih,
    kelompokAktif: filterLaporanHargaKadisMobile.value.kelompok,
    petaMaster: petaMasterKomoditas.value,
    petaPasarKecamatan: petaPasarKecamatanPublik.value
  })
);

const daftarKecamatanLaporanKadisMobile = computed(() =>
  analisisHargaMobileService.ekstrakDaftarKecamatanAktif(komoditasTerbit.value, daftarPasarLengkap.value)
);

const daftarPasarDiKecLaporanKadisMobile = computed(() =>
  analisisHargaMobileService.ekstrakPasarDiKecamatan(
    komoditasTerbit.value,
    daftarPasarLengkap.value,
    filterLaporanHargaKadisMobile.value.kecamatan
  )
);

const kandidatHargaKadisMobile = computed(() =>
  laporanMobileService.saringDanUrutkanLaporanHarga(
    komoditasTerbit.value,
    { ...filterLaporanHargaKadisMobile.value, status: 'Terbit' },
    { petaMaster: petaMasterKomoditas.value, petaPasarKecamatan: petaPasarKecamatanPublik.value }
  )
);

const daftarHargaTerbitKadisTerfilterMobile = computed(() => {
  if (!laporanHargaKadisSudahGenerateMobile.value || !snapshotFilterLaporanHargaKadisMobile.value) {
    return [];
  }
  return laporanMobileService.saringDanUrutkanLaporanHarga(
    komoditasTerbit.value,
    snapshotFilterLaporanHargaKadisMobile.value,
    { petaMaster: petaMasterKomoditas.value, petaPasarKecamatan: petaPasarKecamatanPublik.value }
  );
});

const filterLaporanKadisBerubahMobile = computed(() => {
  if (!laporanHargaKadisSudahGenerateMobile.value || !snapshotFilterLaporanHargaKadisMobile.value) {
    return false;
  }
  const s = snapshotFilterLaporanHargaKadisMobile.value;
  const f = filterLaporanHargaKadisMobile.value;
  return (
    s.pencarian !== f.pencarian ||
    s.kategori !== f.kategori ||
    s.kelompok !== f.kelompok ||
    s.varian !== f.varian ||
    s.kecamatan !== f.kecamatan ||
    s.urutkan !== f.urutkan ||
    JSON.stringify(s.pasarTerpilih || []) !== JSON.stringify(f.pasarTerpilih || [])
  );
});

const pilihPasarTunggalLaporanKadisMobile = (val: string) => {
  filterLaporanHargaKadisMobile.value.pasarTerpilih = !val || val === 'Semua' ? [] : [val];
};

const generateLaporanHargaKadisMobile = () => {
  const f = filterLaporanHargaKadisMobile.value;
  const varianCocok = f.varian !== 'Semua'
    ? daftarVarianLaporanKadisMobile.value.find((v) => v.kunci === f.varian)
    : null;
  snapshotFilterLaporanHargaKadisMobile.value = {
    pencarian: f.pencarian,
    kategori: f.kategori,
    kelompok: f.kelompok,
    varian: f.varian,
    labelVarian: varianCocok?.nama_komoditas || '',
    kecamatan: f.kecamatan,
    pasarTerpilih: [...f.pasarTerpilih],
    urutkan: f.urutkan,
    status: 'Terbit'
  };
  laporanHargaKadisSudahGenerateMobile.value = true;
};

const resetLaporanHargaKadisMobile = () => {
  filterLaporanHargaKadisMobile.value = {
    pencarian: '',
    kategori: 'Semua',
    kelompok: 'Semua',
    varian: 'Semua',
    kecamatan: 'Semua',
    pasarTerpilih: [],
    urutkan: 'abjad'
  };
  laporanHargaKadisSudahGenerateMobile.value = false;
  snapshotFilterLaporanHargaKadisMobile.value = null;
};

const statistikHargaKadisMobile = computed(() => {
  const valid = daftarHargaTerbitKadisTerfilterMobile.value.map((h) => Number(h.harga) || 0).filter((v) => v > 0);
  if (valid.length === 0) return { rataRata: 0, terendah: 0, tertinggi: 0 };
  return {
    rataRata: Math.round(valid.reduce((a, b) => a + b, 0) / valid.length),
    terendah: Math.min(...valid),
    tertinggi: Math.max(...valid)
  };
});

// Computed Pendaftar Tersaring untuk Modal Detail Warga Mobile
const pendaftarAcaraMobileTersaring = computed(() => {
  if (!modalDetailWargaMobile.value.acara) return [];
  const acaraId = String(modalDetailWargaMobile.value.acara.id);
  const list = detailRiwayatPendaftar.value[acaraId]
    ? detailRiwayatPendaftar.value[acaraId]
    : pendaftarGPMList.value.filter(p => String(p.acara_id) === acaraId);
  const q = modalDetailWargaMobile.value.pencarian.trim().toLowerCase();
  if (!q) return list;
  return list.filter(p => {
    const parsed = gpmMobileService.parseDataPendaftar(p);
    const nama = (parsed.nama_bersih || p.nama_pendaftar || '').toLowerCase();
    const nik = (parsed.nik || '').toLowerCase();
    const telp = (parsed.nomor_telepon || '').toLowerCase();
    return nama.includes(q) || nik.includes(q) || telp.includes(q);
  });
});

// Computed Statistik Ringkasan Eksekutif GPM Kadis (kompatibilitas)
const _totalKuotaGPMKadis = computed(() => ringkasanLaporanGPMKadisMobile.value.totalKuota);
const _totalTerlayaniGPMKadis = computed(() => ringkasanLaporanGPMKadisMobile.value.totalHadir);
const _persentaseSerapanKadis = computed(() => String(ringkasanLaporanGPMKadisMobile.value.persenSerapan));

// ─── PROFIL MANDIRI & GANTI KATA SANDI PRIBADI (SEMUA ROLE) ────────
const modalProfilBuka = ref(false);
const formSandiMandiri = ref({
  sandiLama: '',
  sandiBaru: '',
  konfirmasi: ''
});
const inputFotoProfilUrl = ref('');

// State Login Mobile (Gambar 4 — Tanpa Pre-Fill / Hint Akun Default)
const loginInput = ref({
  email: '',
  password: '',
  ingatSaya: false // Default: Centang MATI sesuai instruksi pimpinan
});
const lihatPassword = ref(false);
const sedangLogin = ref(false);

// [CEK-06 FIX] Brute-force protection — maks 5 percobaan, lockout 5 menit
const MAKS_PERCOBAAN_LOGIN = 5;
const DURASI_LOCKOUT_LOGIN_MS = 5 * 60 * 1000;
const KUNCI_LOCKOUT_MOBILE = 'sipatokaan_mobile_lockout';
const sisaWaktuLockoutMobile = ref(0);
let timerLockoutMobile: ReturnType<typeof setInterval> | null = null;

const bacaStatusLockoutMobile = () => {
  try {
    const raw = sessionStorage.getItem(KUNCI_LOCKOUT_MOBILE);
    if (!raw) return { percobaan: 0, lockoutSampai: null as number | null };
    return JSON.parse(raw);
  } catch { return { percobaan: 0, lockoutSampai: null as number | null }; }
};
const simpanStatusLockoutMobile = (data: { percobaan: number; lockoutSampai: number | null }) => {
  sessionStorage.setItem(KUNCI_LOCKOUT_MOBILE, JSON.stringify(data));
};
const mulaiHitungMundurLockout = (sampai: number) => {
  if (timerLockoutMobile) clearInterval(timerLockoutMobile);
  timerLockoutMobile = setInterval(() => {
    const sisa = Math.ceil((sampai - Date.now()) / 1000);
    if (sisa <= 0) {
      sisaWaktuLockoutMobile.value = 0;
      simpanStatusLockoutMobile({ percobaan: 0, lockoutSampai: null });
      if (timerLockoutMobile) clearInterval(timerLockoutMobile);
    } else {
      sisaWaktuLockoutMobile.value = sisa;
    }
  }, 1000);
};

// Daftar Kategori Filter
const daftarKategoriList = [
  { key: 'Semua', label: 'Semua', icon: '' },
  { key: 'Bahan Pokok', label: 'Bahan Pokok', icon: '' },
  { key: 'Hewani', label: 'Hewani', icon: '' },
  { key: 'Sayuran', label: 'Sayuran', icon: '🥬' },
  { key: 'Buah', label: 'Buah', icon: '🍊' },
  { key: 'Lainnya', label: 'Lainnya', icon: '' }
];

// Lifecycle: Ambil data saat awal dibuka & jalankan sinkronisasi otomatis OOP anti-F5

let sidikPetaGpmTerakhir = '';

watch([tabAktif, subTabGPMPublik, tiketGPMHasil, userAktif], ([tab, sub, tiket, usr]) => {
  if (!usr && tab === 'gpm' && sub === 'aktif' && !tiket) {
    sidikPetaGpmTerakhir = '';
    setTimeout(() => inisialisasiPetaGpm(0), 220);
  } else {
    bersihkanPetaGpmPublik();
    sidikPetaGpmTerakhir = '';
  }
  if (tab === 'harga') sinkronisasiRealtimeService.picuSinkronMenu('harga');
  else if (tab === 'gpm') sinkronisasiRealtimeService.picuSinkronMenu('gpm');
  else if (tab === 'pasar') sinkronisasiRealtimeService.picuSinkronMenu('master');
});

watch([menuPetugas, modeKelolaGpmMobile, userAktif], ([menu, mode, usr]) => {
  if (usr && menu === 'kelola-gpm' && mode === 'buat') {
    setTimeout(() => inisialisasiPetaPickerGpmMobile(0), 220);
  } else {
    bersihkanPetaPickerGpmMobile();
  }
});

watch(menuPetugas, () => {
  if (userAktif.value) {
    sinkronisasiRealtimeService.picuSinkronMenu('semua');
  }
});

watch(daftarAcaraGPMPublikAktif, (daftarBaru) => {
  if (daftarBaru.length > 0 && (!acaraGPMDipilih.value || !daftarBaru.some(a => a.id === acaraGPMDipilih.value?.id))) {
    acaraGPMDipilih.value = daftarBaru[0];
  }
  if (!userAktif.value && tabAktif.value === 'gpm' && subTabGPMPublik.value === 'aktif' && !tiketGPMHasil.value) {
    const sidikBaru = daftarBaru
      .map((a) => `${a.id}|${a.latitude}|${a.longitude}|${a.kuota_maksimal}|${a.antrean_terisi}|${a.status}`)
      .join(';');
    if (daftarBaru.length === 0) {
      bersihkanPetaGpmPublik();
      sidikPetaGpmTerakhir = '';
    } else if (!mapInstance || sidikBaru !== sidikPetaGpmTerakhir) {
      inisialisasiPetaGpm(0);
    }
  }
});

let berhentiSinkronMobile: (() => void) | null = null;
let timerJamGpmMobile: ReturnType<typeof setInterval> | null = null;

onMounted(async () => {
  await cekKoneksiServer(false);
  await muatData();
  await muatDataGPM();
  await muatStatsDashboard();

  if (userAktif.value) {
    const menus = penggunaMobileService.ambilDaftarMenu(userAktif.value.peran);
    if (!menus.some(m => m.id === menuPetugas.value)) {
      menuPetugas.value = menus[0]?.id || 'dashboard';
    }
    muatSemuaPengguna();
    muatPenandatanganMobile();
    muatTrenKadis();
    muatRekapGPMKadis();
    muatNotifikasiDinamisMobile();
  }

  if (tabAktif.value === 'gpm' && subTabGPMPublik.value === 'aktif') {
    setTimeout(inisialisasiPetaGpm, 300);
  }

  // // Modul: Sinkronisasi Realtime OOP Anti-F5 (Mutasi Lokal + WebSocket Cloud / SSE Lokal + Resume APK + Polling 4,5 Detik)
  berhentiSinkronMobile = sinkronisasiRealtimeService.mulaiSinkronisasiOtomatis({
    id: 'mobile-homepage-utama',
    topik: ['semua'],
    intervalMs: 4500,
    onSinkron: async (meta) => {
      waktuSekarangGPMMs.value = Date.now();
      const topik = String(meta?.topik || 'semua').toLowerCase();
      const tugas: Array<Promise<unknown>> = [];

      if (topik === 'semua' || topik === 'harga' || topik === 'master') {
        tugas.push(muatData(true));
      }
      if (topik === 'semua' || topik === 'gpm' || topik === 'master') {
        tugas.push(muatDataGPM(true));
      }
      if (userAktif.value) {
        if (topik === 'semua' || topik === 'pengguna') {
          tugas.push(muatSemuaPengguna());
        }
        if (topik === 'semua' || topik === 'penandatangan') {
          tugas.push(muatPenandatanganMobile(true));
        }
      }

      await Promise.all(tugas);
      await muatStatsDashboard();
      if (userAktif.value) {
        muatNotifikasiDinamisMobile();
      }
    }
  });

  // Perbarui penanda waktu WITA untuk status auto-close GPM tanpa memicu fetch ganda
  timerJamGpmMobile = setInterval(() => {
    waktuSekarangGPMMs.value = Date.now();
  }, 15000);
});

onUnmounted(() => {
  if (berhentiSinkronMobile) {
    berhentiSinkronMobile();
    berhentiSinkronMobile = null;
  }
  if (timerJamGpmMobile) {
    clearInterval(timerJamGpmMobile);
    timerJamGpmMobile = null;
  }
  hentikanScanKameraMobile();
  if (bersihkanResizePetaGpm) {
    bersihkanResizePetaGpm();
    bersihkanResizePetaGpm = null;
  }
  if (mapInstance) {
    try { mapInstance.remove(); } catch { /* abaikan */ }
    mapInstance = null;
  }
  bersihkanPetaPickerGpmMobile();
});

// ===================== METHOD GPM MOBILE =====================
const muatDataGPM = async (senyap: boolean | Event = false) => {
  const modeSenyap = senyap === true;
  if (!modeSenyap) {
    errorMuatGPMPublik.value = '';
  }
  try {
    const semuaData = await gpmMobileService.ambilSemuaAcara('Semua');
    const listSemua = Array.isArray(semuaData) ? semuaData : [];
    if (sinkronisasiRealtimeService.apakahDataBerubah(semuaAcaraGPM.value, listSemua)) {
      semuaAcaraGPM.value = listSemua;
    }
    waktuSekarangGPMMs.value = Date.now();

    const dataAktif = jadwalGPMMobileService.urutkanAcaraAktif(semuaAcaraGPM.value, {
      modeUrutan: 'otomatis',
      kecamatan: 'Semua',
      posisiUser: posisiUserGPM.value,
      waktuSekarangMs: waktuSekarangGPMMs.value
    });
    const dataRiwayat = jadwalGPMMobileService.urutkanRiwayatSelesai(semuaAcaraGPM.value, {
      kecamatan: 'Semua',
      waktuSekarangMs: waktuSekarangGPMMs.value
    });

    if (sinkronisasiRealtimeService.apakahDataBerubah(daftarAcaraGPM.value, dataAktif)) {
      daftarAcaraGPM.value = dataAktif;
    }
    if (sinkronisasiRealtimeService.apakahDataBerubah(daftarRiwayatGPM.value, dataRiwayat)) {
      daftarRiwayatGPM.value = dataRiwayat;
    }

    if (dataAktif.length > 0) {
      const idSebelumnya = acaraGPMDipilih.value?.id;
      const cocok = idSebelumnya ? dataAktif.find(a => String(a.id) === String(idSebelumnya)) : null;
      const targetAcara = cocok || dataAktif[0];
      if (sinkronisasiRealtimeService.apakahDataBerubah(acaraGPMDipilih.value, targetAcara)) {
        acaraGPMDipilih.value = targetAcara;
      }

      const res = await gpmMobileService.ambilPendaftarAcara(targetAcara.id);
      const listPendaftar = Array.isArray(res?.data) ? res.data : [];
      if (sinkronisasiRealtimeService.apakahDataBerubah(pendaftarGPMList.value, listPendaftar)) {
        pendaftarGPMList.value = listPendaftar;
      }
    } else {
      acaraGPMDipilih.value = null;
      if (pendaftarGPMList.value.length > 0) pendaftarGPMList.value = [];
    }

    muatStatsDashboard();
    if (userAktif.value) {
      muatRekapGPMKadis();
      muatNotifikasiDinamisMobile();
    }
  } catch (err: any) {
    if (!modeSenyap) {
      console.error('Error muat GPM:', err);
      errorMuatGPMPublik.value = err?.message || 'Gagal memuat jadwal GPM dari basis data.';
    }
  }
};

// Deteksi GPS Lokasi Pengguna untuk Urutan "Terdekat" (Native Android Bridge + Fallback Web)
const cariLokasiUserGPM = async () => {
  if (sedangCariLokasiGPM.value) return;
  sedangCariLokasiGPM.value = true;
  try {
    const pos = await layananGpsMobileService.ambilPosisiSaatIni(14000);
    posisiUserGPM.value = { lat: pos.latitude, lng: pos.longitude };
    modeUrutanGPMPublik.value = 'terdekat';
  } catch (err: any) {
    alert('Gagal mengakses lokasi GPS: ' + (err?.message || 'Pastikan GPS & izin lokasi diaktifkan.'));
  } finally {
    sedangCariLokasiGPM.value = false;
  }
};

// // Modul: Buka & Simpan Modal Atur Kuota, Mode Pendaftaran & Batas Hadir GPM (Khusus Kabid & Superadmin)
const bukaModalUbahKuotaMobile = (acara: ItemAcaraGPM) => {
  if (!isKabid.value) {
    alert('Hanya Kepala Bidang / Superadmin yang berhak mengubah pengaturan kegiatan GPM.');
    return;
  }
  const modeNorm = jadwalGPMMobileService.ambilInfoModePendaftaran(acara.mode_pendaftaran).kode;
  const batasSaatIni = acara.batas_hadir
    ? jadwalGPMMobileService.normalisasiJam(acara.batas_hadir, acara.jam_selesai || '15:00')
    : jadwalGPMMobileService.hitungBatasHadir(acara);
  modalUbahKuotaMobile.value = {
    buka: true,
    acara,
    kuotaBaru: String(acara.kuota_maksimal || 1),
    batasHadirBaru: batasSaatIni,
    modePendaftaranBaru: modeNorm,
    sedangSimpan: false,
    pesanError: ''
  };
};

const tambahCepatKuotaMobile = (tambahan: number) => {
  const dasar = parseInt(modalUbahKuotaMobile.value.kuotaBaru || String(modalUbahKuotaMobile.value.acara?.kuota_maksimal || 0), 10) || 0;
  modalUbahKuotaMobile.value.kuotaBaru = String(dasar + tambahan);
};

const simpanUbahKuotaMobile = async () => {
  const m = modalUbahKuotaMobile.value;
  if (!m.acara) return;
  const angka = parseInt(String(m.kuotaBaru || 0), 10);
  const minimal = Math.max(1, Number(m.acara.antrean_terisi) || 0);
  if (!Number.isFinite(angka) || angka < minimal) {
    m.pesanError = `Kuota baru minimal ${minimal} (tidak boleh lebih kecil dari pendaftar saat ini).`;
    return;
  }
  const batasKirim = m.modePendaftaranBaru === 'langsung' ? null : (m.batasHadirBaru || m.acara.jam_selesai || '15:00');

  m.sedangSimpan = true;
  m.pesanError = '';
  try {
    const validasi = jadwalGPMMobileService.validasiPengaturanAcara(m.acara, {
      kuota_maksimal: angka,
      batas_hadir: batasKirim,
      mode_pendaftaran: m.modePendaftaranBaru
    });
    await gpmMobileService.perbaruiPengaturanAcara(m.acara.id, validasi);
    const nama = m.acara.nama_acara;
    const infoMode = jadwalGPMMobileService.ambilInfoModePendaftaran(validasi.mode_pendaftaran).labelRingkas;
    m.buka = false;
    pesanSuksesMobile.value = `✅ Pengaturan "${nama}" diperbarui: Kuota ${validasi.kuota_maksimal}, ${infoMode}${validasi.batas_hadir ? `, Batas Daring ${validasi.batas_hadir} WITA` : ''}.`;
    setTimeout(() => { pesanSuksesMobile.value = ''; }, 4500);
    await muatDataGPM();
  } catch (err: any) {
    m.pesanError = err?.message || 'Gagal memperbarui pengaturan acara GPM.';
  } finally {
    m.sedangSimpan = false;
  }
};

// Selesaikan Lebih Awal Kegiatan GPM (Khusus Kepala Bidang & Superadmin)
const selesaikanAcaraMobile = async (acaraOverride?: ItemAcaraGPM) => {
  if (!isKabid.value) {
    alert('Hanya Kepala Bidang yang memiliki hak akses untuk menyelesaikan kegiatan GPM.');
    return;
  }
  const targetAcara = acaraOverride && typeof acaraOverride === 'object' && 'id' in acaraOverride
    ? acaraOverride
    : acaraGPMDipilih.value;
  if (!targetAcara) return;
  const nama = targetAcara.nama_acara;
  const ok = confirm(
    `Konfirmasi Selesaikan Lebih Awal:\n\nApakah Anda yakin ingin menutup "${nama}" sebelum jam selesai WITA?\n\n- Kegiatan akan diarsipkan ke Riwayat GPM (Publik & Petugas).\n- Pendaftaran dan verifikasi tiket QR otomatis dikunci.`
  );
  if (!ok) return;

  sedangSelesaikanAcaraMobile.value = true;
  try {
    await gpmMobileService.selesaikanAcara(targetAcara.id);
    alert(`✅ Kegiatan "${nama}" resmi diselesaikan dan diarsipkan ke menu Riwayat GPM.`);
    await muatDataGPM();
    kembaliKeDaftarGpmMobile('riwayat');
  } catch (err: any) {
    alert('Gagal menyelesaikan kegiatan: ' + (err.message || 'Terjadi kesalahan'));
  } finally {
    sedangSelesaikanAcaraMobile.value = false;
  }
};

// Hapus Riwayat GPM (Khusus Kepala Bidang & Superadmin)
const hapusRiwayatMobile = async (acara: ItemAcaraGPM) => {
  if (!isKabid.value) {
    alert('Hanya Kepala Bidang yang berhak menghapus riwayat kegiatan GPM.');
    return;
  }
  const ok = confirm(
    `Hapus Riwayat Kegiatan GPM:\n\nApakah Anda yakin ingin menghapus data riwayat "${acara.nama_acara}" beserta seluruh antreannya?\n\nTindakan ini tidak dapat dibatalkan.`
  );
  if (!ok) return;

  try {
    await gpmMobileService.hapusAcara(acara.id);
    alert(`🗑️ Riwayat kegiatan "${acara.nama_acara}" berhasil dihapus.`);
    await muatDataGPM();
  } catch (err: any) {
    alert('Gagal menghapus riwayat: ' + (err.message || 'Terjadi kesalahan'));
  }
};

// Unduh Rekap Data Kegiatan Aktif ke Excel Resmi (.xlsx)
const unduhRekapAktifMobile = () => {
  if (!acaraGPMDipilih.value) return;
  gpmMobileService.eksporKeExcel(acaraGPMDipilih.value, pendaftarGPMList.value, ambilInfoPenandatanganMobile('Kabid'));
};

// Unduh Rekap Data Kegiatan Riwayat ke Excel Resmi (.xlsx) — 1 Acara
const unduhRekapRiwayatMobile = async (acara: ItemAcaraGPM) => {
  try {
    let pendaftar = detailRiwayatPendaftar.value[acara.id];
    if (!pendaftar) {
      const res = await gpmMobileService.ambilPendaftarAcara(acara.id);
      pendaftar = res.data || [];
      detailRiwayatPendaftar.value[acara.id] = pendaftar;
    }
    gpmMobileService.eksporKeExcel(acara, pendaftar, ambilInfoPenandatanganMobile('Kabid'));
  } catch (err: any) {
    alert('Gagal mengunduh berkas Excel: ' + err.message);
  }
};

// Unduh Rekap Massal / Rentang Waktu Riwayat GPM ke 1 File Excel (.xlsx) Multi-Sheet
const unduhBanyakRiwayatMobile = async () => {
  const target = daftarRiwayatGPMTerfilter.value;
  if (target.length === 0) {
    alert('Tidak ada data riwayat GPM pada rentang waktu ini untuk diunduh.');
    return;
  }
  sedangEksporBanyakRiwayatMobile.value = true;
  try {
    const petaPendaftar: Record<string, any[]> = {};
    await Promise.all(
      target.map(async (acara) => {
        let list = detailRiwayatPendaftar.value[acara.id];
        if (!list) {
          try {
            const res = await gpmMobileService.ambilPendaftarAcara(acara.id);
            list = res.data || [];
            detailRiwayatPendaftar.value[acara.id] = list;
          } catch {
            list = [];
          }
        }
        petaPendaftar[String(acara.id)] = list;
      })
    );
    gpmMobileService.eksporBanyakAcaraKeExcel(target, petaPendaftar, {
      penandatangan: ambilInfoPenandatanganMobile('Kabid'),
      tanggalMulai: filterRiwayatMulaiMobile.value,
      tanggalAkhir: filterRiwayatAkhirMobile.value,
      judulDokumen: 'REKAPITULASI RIWAYAT KEGIATAN GERAKAN PANGAN MURAH (GPM)'
    });
  } catch (err: any) {
    alert('Gagal mengunduh rekap Excel massal: ' + (err?.message || 'Terjadi kesalahan'));
  } finally {
    sedangEksporBanyakRiwayatMobile.value = false;
  }
};

// Buka/Tutup Accordion Antrean Riwayat
const toggleLihatRiwayatAntrean = async (acara: ItemAcaraGPM) => {
  if (riwayatTerbukaId.value === acara.id) {
    riwayatTerbukaId.value = null;
    return;
  }
  riwayatTerbukaId.value = acara.id;
  if (!detailRiwayatPendaftar.value[acara.id]) {
    try {
      const res = await gpmMobileService.ambilPendaftarAcara(acara.id);
      detailRiwayatPendaftar.value[acara.id] = res.data || [];
    } catch { /* abaikan */ }
  }
};

watch(menuPetugas, async (baru) => {
  if (baru !== 'gpm' && baru !== 'kelola-gpm' && kameraAktifMobile.value) {
    await hentikanScanKameraMobile();
  }
  if (baru === 'gpm' || baru === 'kelola-gpm' || baru === 'cek-gpm') {
    await muatDataGPM();
  }
  if (baru === 'verif-harga' || baru === 'dashboard' || baru === 'input-harga' || baru === 'laporan') {
    await muatData(true);
    await muatStatsDashboard();
  }
});

const bukaMenuKelolaGpmMobile = async (tujuan: 'aktif' | 'riwayat' | 'buat' = 'aktif') => {
  if (kameraAktifMobile.value) {
    await hentikanScanKameraMobile();
  }
  menuPetugas.value = 'kelola-gpm';
  if (tujuan === 'buat') {
    modeKelolaGpmMobile.value = 'buat';
  } else {
    modeKelolaGpmMobile.value = 'daftar';
    tabDaftarGpmMobile.value = tujuan;
  }
};

const bukaKelolaAcaraMobile = async (acara: ItemAcaraGPM, tab: 'scan' | 'antrean' = 'scan') => {
  if (!acara) return;
  if (kameraAktifMobile.value) {
    await hentikanScanKameraMobile();
  }
  await pilihAcaraGpm(acara);
  hasilScanPetugas.value = null;
  pesanScanErrorPetugas.value = '';
  inputBarcodePetugas.value = '';
  cariAntreanMobile.value = '';
  tabAcaraGpmMobile.value = tab;
  modeKelolaGpmMobile.value = 'kelola-acara';
};

const kembaliKeDaftarGpmMobile = async (tab?: 'aktif' | 'riwayat') => {
  if (kameraAktifMobile.value) {
    await hentikanScanKameraMobile();
  }
  hasilScanPetugas.value = null;
  pesanScanErrorPetugas.value = '';
  if (tab) tabDaftarGpmMobile.value = tab;
  modeKelolaGpmMobile.value = 'daftar';
};

watch([modeKelolaGpmMobile, tabAcaraGpmMobile], async ([mode, tabAcara]) => {
  if ((mode !== 'kelola-acara' || tabAcara !== 'scan') && kameraAktifMobile.value) {
    await hentikanScanKameraMobile();
  }
});

const ambilNomorAntreanMobile = async () => {
  const targetAcara = acaraGPMDipilihTeranalisis.value;
  if (!targetAcara) return;

  if (targetAcara.statusOperasional.sudahBerakhir) {
    pesanErrorGPM.value = `Pendaftaran ditutup: Kegiatan GPM telah berakhir pada pukul ${targetAcara.jam_selesai} WITA.`;
    return;
  }
  if (targetAcara.statusOperasional.lewatBatasHadir) {
    pesanErrorGPM.value = `Pendaftaran daring sudah ditutup karena melewati batas hadir (${targetAcara.statusOperasional.batasHadir} WITA). Sisa kuota kini dialihkan untuk warga yang datang langsung ke lokasi.`;
    return;
  }
  if (targetAcara.statusOperasional.kuotaPenuh) {
    pesanErrorGPM.value = `Kuota antrean telah habis (${targetAcara.statusOperasional.terisi}/${targetAcara.statusOperasional.kuotaMaks}).`;
    return;
  }

  // 1. Validasi NIK 16 Digit (Wajib)
  const nik = (formAntreanGPM.value.nik || '').replace(/[^0-9]/g, '').trim();
  if (!nik) {
    pesanErrorGPM.value = 'Nomor Induk Kependudukan (NIK) wajib diisi!';
    return;
  }
  if (nik.length !== 16) {
    pesanErrorGPM.value = `NIK harus tepat 16 digit angka! (Saat ini: ${nik.length} digit)`;
    return;
  }

  // 1B. Validasi No. KK jika mode penerima berbasis keluarga
  const isModeKeluarga = String(targetAcara.mode_penerima || 'individu').toLowerCase() === 'keluarga';
  const noKkBersih = String(formAntreanGPM.value.no_kk || '').replace(/[^0-9]/g, '').trim();
  if (isModeKeluarga && noKkBersih.length !== 16) {
    pesanErrorGPM.value = `Nomor Kartu Keluarga (KK) wajib tepat 16 digit untuk kegiatan berbasis Keluarga! (Saat ini: ${noKkBersih.length} digit)`;
    return;
  }

  // 2. Validasi Nama Lengkap: Hanya huruf dan spasi, min 3 karakter
  const nama = formAntreanGPM.value.nama_lengkap.trim();
  if (!nama) {
    pesanErrorGPM.value = 'Nama lengkap wajib diisi!';
    return;
  }
  const regexNama = /^[a-zA-Z\s'.]+$/;
  if (!regexNama.test(nama)) {
    pesanErrorGPM.value = 'Nama lengkap hanya boleh berisi huruf dan spasi (tanpa angka atau simbol)!';
    return;
  }
  if (nama.length < 3) {
    pesanErrorGPM.value = 'Nama lengkap minimal 3 karakter!';
    return;
  }

  // 3. Validasi Nomor Telepon (Opsional)
  const telp = formAntreanGPM.value.nomor_telepon.trim();
  if (telp) {
    const regexTelp = /^[0-9]+$/;
    if (!regexTelp.test(telp)) {
      pesanErrorGPM.value = 'Nomor telepon hanya boleh berisi angka!';
      return;
    }
    if (telp.length < 10 || telp.length > 15) {
      pesanErrorGPM.value = 'Nomor telepon harus antara 10-15 digit jika diisi!';
      return;
    }
  }

  sedangDaftarGPM.value = true;
  pesanErrorGPM.value = '';
  try {
    const hasil = await gpmMobileService.ambilNomorAntrean(
      targetAcara.id,
      nama,
      telp || '-',
      nik,
      'Daring',
      false,
      isModeKeluarga
        ? {
            no_kk: noKkBersih,
            nama_kepala_keluarga: nama,
            jumlah_anggota: Math.max(1, Number(formAntreanGPM.value.jumlah_anggota) || 1)
          }
        : null
    );
    tiketGPMHasil.value = hasil;
    formAntreanGPM.value.nik = '';
    formAntreanGPM.value.no_kk = '';
    formAntreanGPM.value.jumlah_anggota = 1;
    formAntreanGPM.value.nama_lengkap = '';
    formAntreanGPM.value.nomor_telepon = '';
    await muatDataGPM();
  } catch (err: any) {
    pesanErrorGPM.value = err.message || 'Gagal mendaftar antrean';
    await muatDataGPM();
  } finally {
    sedangDaftarGPM.value = false;
  }
};

// Handlers Pendaftaran Manual di Lokasi GPM untuk Petugas (Walk-In Tanpa HP — Tunduk Kuota, KK & WITA)
const bukaModalManualMobile = (acaraOverrideId?: string) => {
  if (daftarAcaraGPM.value.length === 0) {
    alert('Tidak ada kegiatan GPM aktif yang dapat menerima pendaftaran manual saat ini.');
    return;
  }
  const targetId = typeof acaraOverrideId === 'string' && acaraOverrideId
    ? acaraOverrideId
    : (acaraGPMDipilih.value?.id || (daftarAcaraGPM.value[0]?.id ? String(daftarAcaraGPM.value[0].id) : ''));
  modalTambahManualMobile.value = {
    buka: true,
    acaraId: targetId,
    nama: '',
    nik: '',
    telepon: '',
    no_kk: '',
    jumlah_anggota: 1,
    langsungHadir: true,
    sedangKirim: false,
    pesanError: ''
  };
};

const simpanPendaftarManualMobile = async () => {
  const m = modalTambahManualMobile.value;
  if (!m.acaraId) {
    m.pesanError = 'Silakan pilih kegiatan GPM!';
    return;
  }
  const nik = (m.nik || '').replace(/[^0-9]/g, '').trim();
  if (!nik) {
    m.pesanError = 'Nomor Induk Kependudukan (NIK) wajib diisi!';
    return;
  }
  if (nik.length !== 16) {
    m.pesanError = `NIK harus tepat 16 digit angka! (Saat ini: ${nik.length} digit)`;
    return;
  }
  const nama = (m.nama || '').trim();
  if (!nama || nama.length < 3) {
    m.pesanError = 'Nama lengkap wajib diisi minimal 3 karakter!';
    return;
  }
  if (!/^[a-zA-Z\s'.]+$/.test(nama)) {
    m.pesanError = 'Nama hanya boleh berupa huruf dan spasi!';
    return;
  }
  const telp = (m.telepon || '').trim();
  if (telp) {
    if (!/^[0-9]+$/.test(telp) || telp.length < 10 || telp.length > 15) {
      m.pesanError = 'Nomor telepon harus antara 10-15 digit jika diisi!';
      return;
    }
  }
  const acaraTarget = daftarAcaraGPM.value.find((a) => String(a.id) === String(m.acaraId));
  const isModeKeluarga = String(acaraTarget?.mode_penerima || 'individu').toLowerCase() === 'keluarga';
  const noKkBersih = (m.no_kk || '').replace(/[^0-9]/g, '').trim();
  if (isModeKeluarga && noKkBersih && noKkBersih.length !== 16) {
    m.pesanError = `Nomor Kartu Keluarga (KK) harus tepat 16 digit angka! (Saat ini: ${noKkBersih.length} digit)`;
    return;
  }

  m.sedangKirim = true;
  m.pesanError = '';
  try {
    const opsiKeluarga = isModeKeluarga
      ? {
          no_kk: noKkBersih || null,
          nama_kepala_keluarga: nama,
          jumlah_anggota: Math.max(1, parseInt(String(m.jumlah_anggota), 10) || 1)
        }
      : null;
    const res = await gpmMobileService.tambahPendaftarManual(
      m.acaraId,
      nama,
      telp || '-',
      nik,
      m.langsungHadir,
      opsiKeluarga
    );
    m.buka = false;
    pesanSuksesMobile.value = `Warga "${nama}" berhasil didaftarkan langsung (Antrean #${res.tiket.nomor_antrean})${m.langsungHadir ? ' dan otomatis diverifikasi Hadir!' : '!'}`;
    setTimeout(() => { pesanSuksesMobile.value = ''; }, 4500);
    await muatDataGPM();
  } catch (err: any) {
    m.pesanError = err.message || 'Gagal mendaftarkan warga secara manual.';
  } finally {
    m.sedangKirim = false;
  }
};

const pindaiBarcodeMobile = async (barcodeOverride?: string) => {
  const code = barcodeOverride || inputBarcodePetugas.value;
  if (!code.trim()) {
    pesanScanErrorPetugas.value = 'Silakan masukan kode tiket!';
    return;
  }
  sedangScanBarcode.value = true;
  pesanScanErrorPetugas.value = '';
  hasilScanPetugas.value = null;
  try {
    const data = await gpmMobileService.scanBarcode(code);
    hasilScanPetugas.value = data;
  } catch (err: any) {
    pesanScanErrorPetugas.value = err.message || 'Kode tiket tidak ditemukan';
  } finally {
    sedangScanBarcode.value = false;
  }
};

const verifikasiKehadiranMobile = async (statusTarget: 'Hadir' | 'Menunggu' = 'Hadir') => {
  if (!hasilScanPetugas.value) return;
  if (modeKelolaGpmMobile.value === 'kelola-acara' && isTiketSalahAcaraMobile.value) {
    alert('Tiket ini milik kegiatan GPM lain! Silakan buka kegiatan GPM yang sesuai terlebih dahulu.');
    return;
  }
  if (isTiketHangusMobile.value) {
    alert('Tiket ini sudah Hangus karena melewati batas hadir daring. Kuotanya telah dialihkan untuk warga lokal di lokasi.');
    return;
  }
  try {
    await gpmMobileService.verifikasiKehadiran(hasilScanPetugas.value.kode_barcode, statusTarget, userAktif.value?.id || null);
    hasilScanPetugas.value.status_kehadiran = statusTarget;
    await muatDataGPM();
  } catch (err: any) {
    alert('Gagal verifikasi: ' + (err.message || 'Terjadi kesalahan'));
  }
};

const ubahStatusPendaftarDiListMobile = async (item: ItemPendaftarGPM) => {
  if (String(item.status_kehadiran || '').toLowerCase() === 'hangus') {
    alert('Tiket ini sudah Hangus karena melewati batas hadir daring. Kuotanya telah dialihkan untuk warga lokal di lokasi.');
    return;
  }
  const statusTarget: 'Hadir' | 'Menunggu' = item.status_kehadiran === 'Hadir' ? 'Menunggu' : 'Hadir';
  try {
    await gpmMobileService.verifikasiKehadiran(item.kode_barcode, statusTarget, userAktif.value?.id || null);
    await muatDataGPM();
  } catch (err: any) {
    alert('Gagal mengubah status kehadiran: ' + (err.message || 'Terjadi kesalahan'));
  }
};

const alihkanKuotaHangusMobile = async (acaraId: string) => {
  if (!acaraId || sedangAlihkanHangusMobile.value) return;
  sedangAlihkanHangusMobile.value = true;
  try {
    const jumlahDialihkan = await gpmMobileService.alihkanKuotaHangus(acaraId);
    const jml = Number(jumlahDialihkan || 0);
    pesanSuksesMobile.value = jml > 0
      ? `🔄 Berhasil mengalihkan ${jml} tiket daring yang melewati batas hadir menjadi Hangus. Kuota kini terbuka untuk jalur Langsung!`
      : 'ℹ️ Sinkronisasi selesai: seluruh tiket daring yang melewati batas hadir sudah berstatus Hangus/teralihkan.';
    setTimeout(() => { pesanSuksesMobile.value = ''; }, 5000);
    await muatDataGPM();
  } catch (err: any) {
    alert('Gagal mengalihkan kuota hangus: ' + (err?.message || 'Terjadi kesalahan'));
  } finally {
    sedangAlihkanHangusMobile.value = false;
  }
};

const konfirmasiPengambilanPanganMobile = async (pendaftarId: string, dariHasilScan = false) => {
  if (!pendaftarId) return;
  try {
    await gpmMobileService.konfirmasiPengambilanPangan(pendaftarId, userAktif.value?.id || null);
    if (dariHasilScan && hasilScanPetugas.value) {
      hasilScanPetugas.value = {
        ...hasilScanPetugas.value,
        status_pengambilan: 'Sudah Diambil',
        waktu_pengambilan: new Date().toISOString()
      };
    }
    pesanSuksesMobile.value = '📦 Pengambilan bahan pangan oleh warga berhasil dikonfirmasi!';
    setTimeout(() => { pesanSuksesMobile.value = ''; }, 3500);
    await muatDataGPM();
  } catch (err: any) {
    alert('Gagal konfirmasi pengambilan: ' + (err?.message || 'Terjadi kesalahan'));
  }
};

const simpanAcaraGPMBaruMobile = async () => {
  if (!formGPMBaru.value.nama_acara.trim() || !formGPMBaru.value.lokasi.trim()) {
    alert('Nama acara dan lokasi wajib diisi!');
    return;
  }
  sedangSimpanGPMBaru.value = true;
  try {
    await gpmMobileService.tambahAcara(formGPMBaru.value);
    alert('✅ Acara GPM baru berhasil diterbitkan ke Peta Publik!');
    formGPMBaru.value = {
      nama_acara: '',
      lokasi: '',
      kecamatan: daftarKecamatanPilihanFormGPM.value[0] || '',
      tanggal: new Date().toISOString().split('T')[0],
      jam_mulai: '08:00',
      jam_selesai: '15:00',
      batas_hadir: '14:00',
      latitude: 1.4878,
      longitude: 124.8427,
      kuota_maksimal: 250,
      komoditas_tersedia: '',
      deskripsi: '',
      mode_pendaftaran: 'keduanya',
      mode_penerima: 'individu'
    };
    batasHadirManualMobile.value = false;
    cariKomoditasGPMMobile.value = '';
    kategoriKomoditasGPMMobile.value = 'Semua';
    await muatDataGPM();
    modeKelolaGpmMobile.value = 'daftar';
    tabDaftarGpmMobile.value = 'aktif';
  } catch (err: any) {
    alert('Gagal menambah acara: ' + (err.message || 'Periksa kembali jadwal & kuota.'));
  } finally {
    sedangSimpanGPMBaru.value = false;
  }
};

const muatData = async (diam: boolean | Event = false) => {
  const modeDiam = diam === true;
  if (!modeDiam) {
    sedangMemuatPublik.value = true;
    errorMuatPublik.value = '';
  }
  try {
    // 1. Muat data publik TERBIT 100% riil dari basis data (tanpa data dummy) + ringkasan riwayat
    try {
      const [publikTerbit, hasilRiwayat] = await Promise.all([
        hargaPanganMobileService.ambilPublikTerbit(),
        riwayatHargaMobileService.ambilRiwayatPublikTerbaru(400)
      ]);
      const listPublik = Array.isArray(publikTerbit) ? publikTerbit : [];
      const listRiwayat = Array.isArray(hasilRiwayat?.data) ? hasilRiwayat.data : [];
      if (sinkronisasiRealtimeService.apakahDataBerubah(dataHargaPublikRiil.value, listPublik)) {
        dataHargaPublikRiil.value = listPublik;
      }
      if (sinkronisasiRealtimeService.apakahDataBerubah(riwayatPublikTerbaru.value, listRiwayat)) {
        riwayatPublikTerbaru.value = listRiwayat;
      }
      if (!modeDiam) errorMuatPublik.value = '';
    } catch (errPub: any) {
      if (!modeDiam) {
        errorMuatPublik.value = errPub?.message || 'Gagal terhubung ke basis data harga pangan.';
        dataHargaPublikRiil.value = [];
      }
    }

    // 2. Ambil seluruh data komoditas pangan (Terbit + Draft) & dokumen pengajuan harga batch
    const [data, pengajuanRes] = await Promise.all([
      hargaPanganMobileService.ambilSemua(),
      pengajuanHargaMobileService.ambilSemuaPengajuan().catch(() => ({ belumMigrasi: false, data: [] }))
    ]);
    const listSemua = Array.isArray(data) ? data : [];
    const listPengajuan = Array.isArray(pengajuanRes?.data) ? pengajuanRes.data : [];
    if (sinkronisasiRealtimeService.apakahDataBerubah(semuaKomoditas.value, listSemua)) {
      semuaKomoditas.value = listSemua;
    }
    if (sinkronisasiRealtimeService.apakahDataBerubah(daftarPengajuanHargaMobile.value, listPengajuan)) {
      daftarPengajuanHargaMobile.value = listPengajuan;
    }
    belumMigrasiPengajuanMobile.value = Boolean(pengajuanRes?.belumMigrasi);

    statistik.value = statistikPublikRiil.value;

    // 3. Muat Master Data (Komoditas Terstruktur, Satuan terkunci per 1, Pasar lengkap + titik peta, Kecamatan) langsung dari Supabase
    const [komoditasMaster, satuanMaster, pasarLengkapMaster, kecMaster] = await Promise.all([
      masterDataMobileService.ambilDaftarKomoditas().catch(() => []),
      masterDataMobileService.ambilDaftarSatuan(),
      masterDataMobileService.ambilDaftarPasarLengkap().catch(() => []),
      masterDataMobileService.ambilDaftarKecamatan()
    ]);
    const listMasterKom = Array.isArray(komoditasMaster) ? komoditasMaster : [];
    if (sinkronisasiRealtimeService.apakahDataBerubah(daftarMasterKomoditas.value, listMasterKom)) {
      daftarMasterKomoditas.value = listMasterKom;
    }
    const listInduk = await masterDataMobileService.ambilDaftarIndukKomoditas(daftarMasterKomoditas.value);
    if (sinkronisasiRealtimeService.apakahDataBerubah(daftarIndukKomoditasMobile.value, listInduk)) {
      daftarIndukKomoditasMobile.value = listInduk;
    }
    if (sinkronisasiRealtimeService.apakahDataBerubah(daftarSatuan.value, satuanMaster)) {
      daftarSatuan.value = satuanMaster;
    }
    const listPasarLengkap = Array.isArray(pasarLengkapMaster) ? pasarLengkapMaster : [];
    if (sinkronisasiRealtimeService.apakahDataBerubah(daftarPasarLengkap.value, listPasarLengkap)) {
      daftarPasarLengkap.value = listPasarLengkap;
    }
    const namaPasarMaster = listPasarLengkap.map((p) => p.nama_pasar);
    const listNamaPasar = namaPasarMaster.length > 0 ? namaPasarMaster : daftarPasarPublikDB.value;
    if (sinkronisasiRealtimeService.apakahDataBerubah(daftarPasar.value, listNamaPasar)) {
      daftarPasar.value = listNamaPasar;
    }
    if (sinkronisasiRealtimeService.apakahDataBerubah(daftarKecamatan.value, kecMaster)) {
      daftarKecamatan.value = kecMaster;
    }
    if (satuanMaster.length > 0 && !formPenetapan.value.satuan) {
      formPenetapan.value.satuan = satuanMaster[0];
    }
    if (daftarPasar.value.length > 0 && !daftarPasar.value.includes(formPenetapan.value.nama_pasar)) {
      formPenetapan.value.nama_pasar = daftarPasar.value[0];
    }
    if (daftarKecamatan.value.length > 0 && !daftarKecamatan.value.includes(formGPMBaru.value.kecamatan)) {
      formGPMBaru.value.kecamatan = daftarKecamatan.value[0];
    }
  } catch (error) {
    if (!modeDiam) console.error('Error saat muat data mobile:', error);
  } finally {
    if (!modeDiam) sedangMemuatPublik.value = false;
  }
};

const muatStatsDashboard = async () => {
  try {
    const list = semuaKomoditas.value || [];
    const terbit = list.filter(i => (i.status || 'Terbit').toLowerCase() === 'terbit').length;
    const draft = list.filter(i => (i.status || '').toLowerCase() === 'draft').length;

    statsDashboard.value = {
      harga_ditetapkan: terbit,
      draft_harga: draft,
      gpm_terjadwal: semuaAcaraGPMAktif.value.length,
      gpm_selesai: semuaRiwayatGPMPublik.value.length
    };
  } catch (e) {
    console.error(e);
  }
};

const pilihKategori = (kategori: string) => {
  kategoriAktif.value = kategori;
  kelompokAktifPublik.value = 'Semua';
  varianAktifPublik.value = 'Semua';
};

const resetPencarian = () => {
  kataKunciPencarian.value = '';
  varianAktifPublik.value = 'Semua';
};

const _filterDataLokal = () => {
  // Tersaring otomatis & reaktif via _komoditasTerfilter
};

// Filter data komoditas publik (hanya yang berstatus Terbit dan cocok dengan filter pencarian/kategori warga)
const _komoditasTerfilter = computed(() => {
  let list = semuaKomoditas.value.filter(item => (item.status || 'Terbit').toLowerCase() !== 'draft');
  if (kategoriAktif.value && kategoriAktif.value !== 'Semua') {
    list = list.filter(item => (item.kategori || '').toLowerCase() === kategoriAktif.value.toLowerCase());
  }
  if (pasarAktif.value && pasarAktif.value !== 'Semua') {
    list = list.filter(item => (item.nama_pasar || '').toLowerCase() === pasarAktif.value.toLowerCase());
  }
  if (kataKunciPencarian.value && kataKunciPencarian.value.trim() !== '') {
    const k = kataKunciPencarian.value.toLowerCase().trim();
    list = list.filter(item =>
      (item.nama_komoditas || '').toLowerCase().includes(k) ||
      (item.nama_pasar || '').toLowerCase().includes(k)
    );
  }
  return list;
});

// Format Rupiah
const formatRupiah = (nominal: number) => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(nominal).replace('IDR', 'Rp');
};

// -------------------------------------------------------------
// OPERASI LOGIN & LOGOUT MOBILE
// -------------------------------------------------------------
const bukaLoginMobile = () => {
  if (userAktif.value) {
    tampilanMode.value = 'petugas';
  } else {
    tampilanMode.value = 'login';
  }
};

const eksekusiLogin = async () => {
  // [CEK-06] Cek lockout sebelum proses login
  const statusLockout = bacaStatusLockoutMobile();
  if (statusLockout.lockoutSampai && Date.now() < statusLockout.lockoutSampai) {
    const sisa = Math.ceil((statusLockout.lockoutSampai - Date.now()) / 1000);
    sisaWaktuLockoutMobile.value = sisa;
    mulaiHitungMundurLockout(statusLockout.lockoutSampai);
    alert(`🔒 Terlalu banyak percobaan gagal. Coba lagi dalam ${Math.ceil(sisa / 60)} menit.`);
    return;
  }

  sedangLogin.value = true;
  berhasilLoginMobile.value = false;
  try {
    const hasil = await hargaPanganMobileService.login(loginInput.value.email, loginInput.value.password, loginInput.value.ingatSaya);
    // Reset lockout saat berhasil
    simpanStatusLockoutMobile({ percobaan: 0, lockoutSampai: null });
    sisaWaktuLockoutMobile.value = 0;
    berhasilLoginMobile.value = true;
    await new Promise((resolve) => setTimeout(resolve, 420));
    userAktif.value = hasil.pengguna;
    tampilanMode.value = 'petugas';
    berhasilLoginMobile.value = false;

    // Arahkan ke menu default pertama sesuai hak akses peran pengguna
    const menus = penggunaMobileService.ambilDaftarMenu(hasil.pengguna?.peran);
    menuPetugas.value = menus[0]?.id || 'dashboard';

    await muatData();
    await muatStatsDashboard();
    await muatDataGPM();
    muatSemuaPengguna();
    muatPenandatanganMobile();
    muatTrenKadis();
    muatRekapGPMKadis();
    muatNotifikasiDinamisMobile();
  } catch (err: any) {
    // [CEK-06] Tambah hitungan percobaan gagal
    const st = bacaStatusLockoutMobile();
    const percobaan = (st.percobaan || 0) + 1;
    if (percobaan >= MAKS_PERCOBAAN_LOGIN) {
      const lockoutSampai = Date.now() + DURASI_LOCKOUT_LOGIN_MS;
      simpanStatusLockoutMobile({ percobaan, lockoutSampai });
      sisaWaktuLockoutMobile.value = Math.ceil(DURASI_LOCKOUT_LOGIN_MS / 1000);
      mulaiHitungMundurLockout(lockoutSampai);
      alert(`🔒 Akun dikunci sementara karena terlalu banyak percobaan gagal. Coba lagi dalam 5 menit.`);
    } else {
      simpanStatusLockoutMobile({ percobaan, lockoutSampai: null });
      const sisa = MAKS_PERCOBAAN_LOGIN - percobaan;
      alert('Gagal masuk: ' + (err.message || 'Terjadi kesalahan') + `\n(${sisa} percobaan tersisa)`);
    }
  } finally {
    sedangLogin.value = false;
  }
};

const eksekusiLogout = () => {
  drawerMenuPetugasBuka.value = false;
  hentikanScanKameraMobile();
  keranjangPengajuanMobile.value = [];
  dokumenPengajuanDieditMobile.value = null;
  adaPerubahanBelumDisimpanMobile.value = false;
  detailPengajuanBatchMobile.value = null;
  daftarPengajuanHargaMobile.value = [];
  hargaPanganMobileService.keluar();
  penggunaMobileService.logout();
  userAktif.value = null;
  tampilanMode.value = 'publik';
};

const alertLupaPassword = () => {
  alert('Silakan hubungi administrator Dinas Pangan Kota Manado');
};

// -------------------------------------------------------------
// OPERASI PETUGAS MOBILE (TETAPKAN HARGA)
// -------------------------------------------------------------

// Format tampilan satuan terkunci per 1 unit (1 KG, 1 Liter, 1 Baki, dst.)
const formatSatuanTampil = (satuan?: string) => analisisHargaMobileService.normalisasiSatuan(satuan);

// Memastikan input hanya menerima angka bulat positif (0-9) dan navigasi keyboard
const hanyaBolehAngka = (e: KeyboardEvent) => {
  if ([
    'Backspace', 'Delete', 'Tab', 'Escape', 'Enter',
    'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
    'Home', 'End'
  ].includes(e.key)) {
    return;
  }
  if ((e.ctrlKey || e.metaKey) && ['a', 'c', 'v', 'x'].includes(e.key.toLowerCase())) {
    return;
  }
  if (!/^[0-9]$/.test(e.key)) {
    e.preventDefault();
  }
};

// Auto-isi kategori, satuan bawaan & prioritas saat memilih varian dari Master Komoditas Admin
const pilihKomoditasMasterStaf = (namaKomoditas: string) => {
  const master = daftarMasterKomoditas.value.find(
    (k) => k.nama_komoditas.toLowerCase() === String(namaKomoditas || '').toLowerCase()
  );
  if (master) {
    formPenetapan.value.nama_komoditas = master.nama_komoditas;
    formPenetapan.value.kategori = master.kategori || 'Bahan Pokok';
    formPenetapan.value.satuan = formatSatuanTampil(master.satuan_bawaan) || daftarSatuan.value[0] || '1 KG';
    formPenetapan.value.prioritas_tampil = Number(master.prioritas_tampil) || 50;
  } else {
    formPenetapan.value.nama_komoditas = namaKomoditas;
  }
};

const pilihKomoditasMasterKabid = (namaKomoditas: string) => {
  const master = daftarMasterKomoditas.value.find(
    (k) => k.nama_komoditas.toLowerCase() === String(namaKomoditas || '').toLowerCase()
  );
  if (master) {
    formEditKabid.value.nama_komoditas = master.nama_komoditas;
    formEditKabid.value.kategori = master.kategori || formEditKabid.value.kategori;
    formEditKabid.value.satuan = formatSatuanTampil(master.satuan_bawaan) || formEditKabid.value.satuan;
    formEditKabid.value.prioritas_tampil = Number(master.prioritas_tampil) || 50;
  } else {
    formEditKabid.value.nama_komoditas = namaKomoditas;
  }
};

const _mulaiEditItem = (item: ItemHargaPangan) => {
  idDiedit.value = item.id || null;
  formPenetapan.value = {
    nama_komoditas: item.nama_komoditas,
    kategori: item.kategori || 'Bahan Pokok',
    satuan: formatSatuanTampil(item.satuan) || daftarSatuan.value[0] || '1 KG',
    harga: String(item.harga ? Math.round(item.harga) : '').replace(/[^0-9]/g, ''),
    nama_pasar: item.nama_pasar,
    status: item.status || 'Terbit',
    prioritas_tampil: Number(item.prioritas_tampil) || 50
  };
  const el = document.getElementById('formPenetapanPanel');
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};

const batalEditItem = () => {
  idDiedit.value = null;
  formPenetapan.value = {
    nama_komoditas: '',
    kategori: 'Bahan Pokok',
    satuan: daftarSatuan.value[0] || '1 KG',
    harga: '',
    nama_pasar: formPenetapan.value.nama_pasar || daftarPasar.value[0] || '',
    status: 'Draft',
    prioritas_tampil: 50
  };
};

// ─────────────────────────────────────────────────────────────
// OPERASI PENGAJUAN HARGA HYBRID PER PASAR + BERANDA STAF (OOP)
// ─────────────────────────────────────────────────────────────
const pengajuanAktifPasarIniMobile = computed<DokumenPengajuanHarga | null>(() =>
  pengajuanHargaMobileService.cariPengajuanAktifPasar(
    daftarPengajuanHargaMobile.value,
    formPenetapan.value.nama_pasar,
    tanggalPengambilanMobile.value,
    'Diajukan'
  )
);

const draftAktifPasarIniMobile = computed<DokumenPengajuanHarga | null>(() =>
  pengajuanHargaMobileService.cariPengajuanAktifPasar(
    daftarPengajuanHargaMobile.value,
    formPenetapan.value.nama_pasar,
    tanggalPengambilanMobile.value,
    'Draft'
  )
);

const sedangMenimpaDiajukanMobile = computed<boolean>(() =>
  Boolean(
    (dokumenPengajuanDieditMobile.value && dokumenPengajuanDieditMobile.value.status === 'Diajukan') ||
      (!dokumenPengajuanDieditMobile.value && pengajuanAktifPasarIniMobile.value)
  )
);

const daftarJenisKomoditasMobile = computed<string[]>(() =>
  pengajuanHargaMobileService.ambilDaftarJenisKomoditas(daftarMasterKomoditas.value, semuaKomoditas.value)
);

const grupKomoditasTerfilterJenisMobile = computed(() => {
  const sumber =
    jenisKomoditasTerpilihMobile.value === 'Semua'
      ? daftarMasterKomoditas.value
      : daftarMasterKomoditas.value.filter(
          (k) => String(k.kategori || 'Bahan Pokok').trim().toLowerCase() === jenisKomoditasTerpilihMobile.value.toLowerCase()
        );
  return masterDataMobileService.kelompokkanKomoditasUntukDropdown(sumber);
});

const hargaTerbitKomoditasDipilihMobile = computed(() =>
  pengajuanHargaMobileService.cariHargaTerbitPasar(
    formPenetapan.value.nama_pasar,
    formPenetapan.value.nama_komoditas,
    semuaKomoditas.value
  )
);

const pilihKomoditasMasterStafHybrid = (namaKomoditas: string) => {
  pilihKomoditasMasterStaf(namaKomoditas);
  const master = daftarMasterKomoditas.value.find(
    (k) => k.nama_komoditas.toLowerCase() === String(namaKomoditas || '').toLowerCase()
  );
  if (master?.kategori) {
    jenisKomoditasTerpilihMobile.value = master.kategori;
  }
};

const sinkronkanRuangKerjaPasarMobile = (pasarTujuan: string, tanggalTujuan: string) => {
  const draftTujuan = pengajuanHargaMobileService.cariPengajuanAktifPasar(
    daftarPengajuanHargaMobile.value,
    pasarTujuan,
    tanggalTujuan,
    'Draft'
  );
  const diajukanTujuan = pengajuanHargaMobileService.cariPengajuanAktifPasar(
    daftarPengajuanHargaMobile.value,
    pasarTujuan,
    tanggalTujuan,
    'Diajukan'
  );
  const paketDitemukan = draftTujuan || diajukanTujuan || null;
  if (paketDitemukan) {
    keranjangPengajuanMobile.value = pengajuanHargaMobileService.bangunKeranjangDariDokumen(paketDitemukan, semuaKomoditas.value);
    dokumenPengajuanDieditMobile.value = {
      id: paketDitemukan.id,
      status: paketDitemukan.status,
      nama_pasar: paketDitemukan.nama_pasar,
      tanggal_pengambilan: paketDitemukan.tanggal_pengambilan,
      catatan_verifikasi: paketDitemukan.catatan_verifikasi
    };
  } else {
    keranjangPengajuanMobile.value = [];
    dokumenPengajuanDieditMobile.value = null;
  }
  adaPerubahanBelumDisimpanMobile.value = false;
  cariKeranjangStafMobile.value = '';
};

const gantiPasarPengajuanMobile = (pasarBaru: string, elSelect?: HTMLSelectElement) => {
  if (String(pasarBaru || '').toLowerCase() === String(formPenetapan.value.nama_pasar || '').toLowerCase()) {
    return;
  }
  if (adaPerubahanBelumDisimpanMobile.value && keranjangPengajuanMobile.value.length > 0 && formPenetapan.value.nama_pasar) {
    const lanjut = confirm(
      `Daftar Harga Pangan untuk "${formPenetapan.value.nama_pasar}" (${keranjangPengajuanMobile.value.length} komoditas) belum disimpan ke Draft.\n\nTekan OK untuk pindah ke "${pasarBaru || 'pasar lain'}", atau Batal lalu tekan 💾 Simpan terlebih dahulu.`
    );
    if (!lanjut) {
      if (elSelect) elSelect.value = formPenetapan.value.nama_pasar;
      return;
    }
  }
  formPenetapan.value.nama_pasar = pasarBaru;
  formPenetapan.value.nama_komoditas = '';
  formPenetapan.value.harga = '';
  sinkronkanRuangKerjaPasarMobile(pasarBaru, tanggalPengambilanMobile.value);
};

const gantiTanggalPengajuanMobile = (tanggalBaru: string, elInput?: HTMLInputElement) => {
  if (!tanggalBaru || tanggalBaru === tanggalPengambilanMobile.value) return;
  if (adaPerubahanBelumDisimpanMobile.value && keranjangPengajuanMobile.value.length > 0 && formPenetapan.value.nama_pasar) {
    const lanjut = confirm(
      `Ada ${keranjangPengajuanMobile.value.length} komoditas untuk "${formPenetapan.value.nama_pasar}" yang belum disimpan ke Draft.\n\nTekan OK untuk ganti tanggal, atau Batal lalu tekan 💾 Simpan terlebih dahulu.`
    );
    if (!lanjut) {
      if (elInput) elInput.value = tanggalPengambilanMobile.value;
      return;
    }
  }
  tanggalPengambilanMobile.value = tanggalBaru;
  if (formPenetapan.value.nama_pasar) {
    sinkronkanRuangKerjaPasarMobile(formPenetapan.value.nama_pasar, tanggalBaru);
  }
};

const mulaiPengajuanBaruKosongMobile = () => {
  dokumenPengajuanDieditMobile.value = null;
  keranjangPengajuanMobile.value = [];
  adaPerubahanBelumDisimpanMobile.value = false;
  cariKeranjangStafMobile.value = '';
  tanggalPengambilanMobile.value = berandaStafMobileService.ambilTanggalHariIniISO();
  formPenetapan.value.nama_komoditas = '';
  formPenetapan.value.harga = '';
  formPenetapan.value.satuan = daftarSatuan.value[0] || '1 KG';
  subTabPengajuanStafMobile.value = 'baru';
};

const muatSemuaHargaPasarKeKeranjangMobile = () => {
  if (!formPenetapan.value.nama_pasar) {
    alert('Pilih Pasar terlebih dahulu!');
    return;
  }
  const paketAktif =
    dokumenPengajuanDieditMobile.value?.id &&
    (dokumenPengajuanDieditMobile.value.status === 'Draft' || dokumenPengajuanDieditMobile.value.status === 'Diajukan')
      ? daftarPengajuanHargaMobile.value.find((p) => p.id === dokumenPengajuanDieditMobile.value?.id) || null
      : (pengajuanAktifPasarIniMobile.value || draftAktifPasarIniMobile.value || null);
  const daftar = pengajuanHargaMobileService.bangunDaftarInputCepatPasar(
    formPenetapan.value.nama_pasar,
    daftarMasterKomoditas.value,
    semuaKomoditas.value,
    paketAktif
  );
  keranjangPengajuanMobile.value = daftar;
  adaPerubahanBelumDisimpanMobile.value = true;
  cariKeranjangStafMobile.value = '';
  pesanSuksesMobile.value = `⚡ ${daftar.length} komoditas pasar dimuat ke Daftar Harga Pangan.`;
  setTimeout(() => { pesanSuksesMobile.value = ''; }, 3000);
};

const saringHanyaBerubahKeranjangMobile = () => {
  const tersaring = keranjangPengajuanMobile.value.filter((row) => cekBarisBerubahMobile(row));
  if (tersaring.length === 0) {
    alert('Belum ada komoditas yang harganya diubah atau baru diisi.');
    return;
  }
  keranjangPengajuanMobile.value = tersaring;
  adaPerubahanBelumDisimpanMobile.value = true;
  pesanSuksesMobile.value = `✂️ Daftar diringkas menjadi ${tersaring.length} komoditas yang berubah / baru.`;
  setTimeout(() => { pesanSuksesMobile.value = ''; }, 3000);
};

const kosongkanKeranjangMobile = () => {
  if (!confirm('Kosongkan seluruh isi Daftar Harga Pangan di keranjang ini?')) return;
  keranjangPengajuanMobile.value = [];
  adaPerubahanBelumDisimpanMobile.value = true;
};

const bukaDokumenUntukUbahMobile = (pengajuan: DokumenPengajuanHarga, modeSalin = false) => {
  if (!pengajuan) return;
  const isDisetujui = pengajuan.status === 'Diverifikasi';
  if (isDisetujui && !modeSalin) {
    detailPengajuanBatchMobile.value = pengajuan;
    return;
  }

  formPenetapan.value.nama_pasar = pengajuan.nama_pasar;
  formPenetapan.value.nama_komoditas = '';
  formPenetapan.value.harga = '';
  tanggalPengambilanMobile.value = modeSalin
    ? berandaStafMobileService.ambilTanggalHariIniISO()
    : (pengajuan.tanggal_pengambilan || berandaStafMobileService.ambilTanggalHariIniISO());
  const itemsKeranjang = pengajuanHargaMobileService.bangunKeranjangDariDokumen(pengajuan, semuaKomoditas.value);
  keranjangPengajuanMobile.value = itemsKeranjang;
  adaPerubahanBelumDisimpanMobile.value = modeSalin || pengajuan.status === 'Ditolak';
  cariKeranjangStafMobile.value = '';

  if (modeSalin || isDisetujui) {
    dokumenPengajuanDieditMobile.value = null;
  } else if (pengajuan.status === 'Ditolak') {
    dokumenPengajuanDieditMobile.value = {
      id: pengajuan.id,
      status: 'Revisi',
      nama_pasar: pengajuan.nama_pasar,
      tanggal_pengambilan: pengajuan.tanggal_pengambilan,
      catatan_verifikasi: pengajuan.catatan_verifikasi
    };
  } else {
    dokumenPengajuanDieditMobile.value = {
      id: pengajuan.id,
      status: pengajuan.status,
      nama_pasar: pengajuan.nama_pasar,
      tanggal_pengambilan: pengajuan.tanggal_pengambilan,
      catatan_verifikasi: pengajuan.catatan_verifikasi
    };
  }

  detailPengajuanBatchMobile.value = null;
  menuPetugas.value = 'input-harga';
  subTabPengajuanStafMobile.value = 'baru';
  pesanSuksesMobile.value = modeSalin
    ? `📋 ${itemsKeranjang.length} komoditas disalin ke Pengajuan Baru.`
    : pengajuan.status === 'Ditolak'
      ? `🔄 Pengajuan "${pengajuan.nama_pasar}" dimuat untuk revisi.`
      : `✏️ Dokumen ${pengajuanHargaMobileService.formatLabelStatus(pengajuan.status)} "${pengajuan.nama_pasar}" dimuat.`;
  setTimeout(() => { pesanSuksesMobile.value = ''; }, 3500);
};

const batalkanPengajuanBatchMobile = async (pengajuan: DokumenPengajuanHarga) => {
  if (!pengajuan || (pengajuan.status !== 'Diajukan' && pengajuan.status !== 'Draft')) return;
  const isDraft = pengajuan.status === 'Draft';
  const pesanTanya = isDraft
    ? `Hapus Draft pengajuan harga untuk "${pengajuan.nama_pasar}" (${pengajuan.tanggal_tampil})?`
    : `Batalkan pengajuan harga untuk "${pengajuan.nama_pasar}" (${pengajuan.tanggal_tampil})?`;
  if (!confirm(pesanTanya)) return;

  sedangAjukanBatchMobile.value = true;
  try {
    await pengajuanHargaMobileService.hapusPengajuanBatch(pengajuan.id);
    if (dokumenPengajuanDieditMobile.value?.id === pengajuan.id) {
      dokumenPengajuanDieditMobile.value = null;
      keranjangPengajuanMobile.value = [];
    }
    detailPengajuanBatchMobile.value = null;
    pesanSuksesMobile.value = isDraft
      ? `🗑️ Draft "${pengajuan.nama_pasar}" berhasil dihapus.`
      : `🗑️ Pengajuan "${pengajuan.nama_pasar}" (${pengajuan.tanggal_tampil}) berhasil dibatalkan.`;
    setTimeout(() => { pesanSuksesMobile.value = ''; }, 3500);
    await muatData();
    await muatStatsDashboard();
    muatNotifikasiDinamisMobile();
  } catch (err: any) {
    alert('Gagal menghapus/membatalkan pengajuan: ' + (err?.message || 'Terjadi kesalahan'));
  } finally {
    sedangAjukanBatchMobile.value = false;
  }
};

const periodeBerandaKabidMobile = ref<PeriodeLaporanKabid>('tahun_ini');
const subTabLaporanKabidMobile = ref<'harga' | 'gpm'>('harga');
const subTabVerifKabidMobile = ref<'antrean' | 'input' | 'terbit'>('antrean');
const cariVerifMobile = ref('');
const filterPasarVerifMobile = ref('Semua');
const formInputKabidMobile = ref({
  nama_pasar: '',
  nama_komoditas: '',
  kategori: 'Bahan Pokok',
  satuan: '1 KG',
  harga: '',
  prioritas_tampil: 50
});
const tanggalInputKabidMobile = ref(berandaStafMobileService.ambilTanggalHariIniISO());
const jenisInputKabidMobile = ref('Semua');
const keranjangInputKabidMobile = ref<BarisInputCepatPasar[]>([]);

const daftarJenisKabidMobile = computed<string[]>(() =>
  pengajuanHargaMobileService.ambilDaftarJenisKomoditas(daftarMasterKomoditas.value, semuaKomoditas.value)
);

const grupKomoditasKabidMobile = computed(() =>
  grupKomoditasDropdownMobile.value
    .map((g) => ({
      ...g,
      items: g.items.filter(
        (k) =>
          jenisInputKabidMobile.value === 'Semua' ||
          String(k.kategori || '').toLowerCase() === jenisInputKabidMobile.value.toLowerCase()
      )
    }))
    .filter((g) => g.items.length > 0)
);

const hargaPatokanKabidMobile = computed(() =>
  formInputKabidMobile.value.nama_komoditas && formInputKabidMobile.value.nama_pasar
    ? pengajuanHargaMobileService.cariHargaTerbitPasar(
        formInputKabidMobile.value.nama_pasar,
        formInputKabidMobile.value.nama_komoditas,
        semuaKomoditas.value
      )
    : null
);

const itemValidKabidMobile = computed(() =>
  keranjangInputKabidMobile.value.filter(
    (r) => (parseInt(String(r.harga_usulan || '').replace(/[^0-9]/g, ''), 10) || 0) > 0
  )
);

const komoditasTerbitTersaringMobile = computed(() => {
  const kata = cariVerifMobile.value.trim().toLowerCase();
  return komoditasTerbit.value.filter((k) => {
    if (filterPasarVerifMobile.value !== 'Semua' && k.nama_pasar !== filterPasarVerifMobile.value) return false;
    if (kata && !`${k.nama_komoditas || ''} ${k.nama_pasar || ''} ${k.kategori || ''}`.toLowerCase().includes(kata)) {
      return false;
    }
    return true;
  });
});

const bukaTabInputLangsungKabidMobile = () => {
  if (!formInputKabidMobile.value.nama_pasar && daftarPasar.value[0]) {
    formInputKabidMobile.value.nama_pasar = daftarPasar.value[0];
  }
  subTabVerifKabidMobile.value = 'input';
  menuPetugas.value = 'verif-harga';
};

const pilihKomoditasInputKabidMobile = (namaKom: string) => {
  const master = daftarMasterKomoditas.value.find(
    (k) => k.nama_komoditas.toLowerCase() === String(namaKom || '').toLowerCase()
  );
  if (master) {
    formInputKabidMobile.value.nama_komoditas = master.nama_komoditas;
    formInputKabidMobile.value.kategori = master.kategori || 'Bahan Pokok';
    formInputKabidMobile.value.satuan = formatSatuanTampil(master.satuan_bawaan) || daftarSatuan.value[0] || '1 KG';
    formInputKabidMobile.value.prioritas_tampil = Number(master.prioritas_tampil) || 50;
    if (master.kategori) jenisInputKabidMobile.value = master.kategori;
  } else {
    formInputKabidMobile.value.nama_komoditas = namaKom;
  }
};

const tambahItemKeranjangKabidMobile = () => {
  const pasarDipilih = formInputKabidMobile.value.nama_pasar || daftarPasar.value[0] || '';
  if (!pasarDipilih) {
    alert('Pilih Pasar terlebih dahulu!');
    return;
  }
  if (!formInputKabidMobile.value.nama_komoditas.trim()) {
    alert('Pilih Nama Komoditas terlebih dahulu!');
    return;
  }
  const hargaAngka = parseInt(String(formInputKabidMobile.value.harga).replace(/[^0-9]/g, ''), 10);
  if (!hargaAngka || hargaAngka <= 0) {
    alert('Masukkan nominal Harga Pangan (Rp) yang valid (> 0)!');
    return;
  }
  const namaTrim = formInputKabidMobile.value.nama_komoditas.trim();
  const kunci = namaTrim.toLowerCase();
  const satuanGabungan = formatSatuanTampil(formInputKabidMobile.value.satuan || daftarSatuan.value[0] || '1 KG');
  const masterCocok = daftarMasterKomoditas.value.find((k) => k.nama_komoditas.toLowerCase() === kunci);
  const hargaTerbit = pengajuanHargaMobileService.cariHargaTerbitPasar(pasarDipilih, namaTrim, semuaKomoditas.value);
  const kategoriItem =
    (jenisInputKabidMobile.value !== 'Semua' ? jenisInputKabidMobile.value : '') ||
    masterCocok?.kategori ||
    formInputKabidMobile.value.kategori ||
    hargaTerbit?.kategori ||
    'Bahan Pokok';

  formInputKabidMobile.value.nama_pasar = pasarDipilih;
  const idxAda = keranjangInputKabidMobile.value.findIndex((r) => r.nama_komoditas.toLowerCase() === kunci);
  if (idxAda >= 0) {
    keranjangInputKabidMobile.value[idxAda] = {
      ...keranjangInputKabidMobile.value[idxAda],
      kategori: kategoriItem,
      satuan: satuanGabungan,
      harga_usulan: String(hargaAngka)
    };
  } else {
    keranjangInputKabidMobile.value.unshift({
      tempId: `kabid-${kunci}-${Date.now()}`,
      komoditas_id: masterCocok?.id || null,
      nama_komoditas: namaTrim,
      kelompok_komoditas: masterCocok?.kelompok_komoditas || '',
      kategori: kategoriItem,
      satuan: satuanGabungan,
      prioritas_tampil: Number(masterCocok?.prioritas_tampil || formInputKabidMobile.value.prioritas_tampil) || 50,
      harga_lama: hargaTerbit ? Math.round(Number(hargaTerbit.harga) || 0) : null,
      tanggal_terakhir: hargaTerbit?.tanggal_penetapan || '-',
      harga_usulan: String(hargaAngka)
    });
  }
  formInputKabidMobile.value.nama_komoditas = '';
  formInputKabidMobile.value.harga = '';
  pesanSuksesMobile.value = `✅ "${namaTrim}" ditambahkan ke daftar siap terbit.`;
  setTimeout(() => { pesanSuksesMobile.value = ''; }, 3000);
};

const muatHargaPasarKabidMobile = () => {
  const pasarDipilih = formInputKabidMobile.value.nama_pasar || daftarPasar.value[0] || '';
  if (!pasarDipilih) {
    alert('Pilih Pasar terlebih dahulu!');
    return;
  }
  formInputKabidMobile.value.nama_pasar = pasarDipilih;
  keranjangInputKabidMobile.value = pengajuanHargaMobileService.bangunDaftarInputCepatPasar(
    pasarDipilih,
    daftarMasterKomoditas.value,
    semuaKomoditas.value,
    null
  );
  pesanSuksesMobile.value = `⚡ ${keranjangInputKabidMobile.value.length} komoditas di ${pasarDipilih} dimuat.`;
  setTimeout(() => { pesanSuksesMobile.value = ''; }, 3000);
};

const terbitkanLangsungKabidMobile = async () => {
  const pasarDipilih = formInputKabidMobile.value.nama_pasar || daftarPasar.value[0] || '';
  const items = itemValidKabidMobile.value;
  if (!pasarDipilih || items.length === 0) {
    alert('Pilih pasar dan tambahkan minimal 1 komoditas (harga > 0) terlebih dahulu!');
    return;
  }
  if (!confirm(`Terbitkan langsung ${items.length} harga untuk ${pasarDipilih} ke halaman publik?`)) return;

  sedangAjukanBatchMobile.value = true;
  try {
    const pasarObj = daftarPasarLengkap.value.find(
      (p) => String(p.nama_pasar || '').toLowerCase() === pasarDipilih.toLowerCase()
    );
    const hasil = await pengajuanHargaMobileService.terbitkanLangsungOlehKabid({
      namaPasar: pasarDipilih,
      pasarId: pasarObj?.id || null,
      tanggalPengambilan: tanggalInputKabidMobile.value,
      petugasId: userAktif.value?.id || null,
      namaPetugas: userAktif.value?.nama || 'Kepala Bidang',
      items,
      daftarHargaAktif: semuaKomoditas.value
    });
    keranjangInputKabidMobile.value = [];
    subTabVerifKabidMobile.value = 'terbit';
    pesanSuksesMobile.value = `✅ ${hasil.jumlahItem} komoditas untuk ${hasil.namaPasar} berhasil diterbitkan langsung!`;
    setTimeout(() => { pesanSuksesMobile.value = ''; }, 4000);
    await muatData();
    await muatStatsDashboard();
    muatNotifikasiDinamisMobile();
  } catch (err: any) {
    alert('Gagal menerbitkan langsung: ' + (err?.message || 'Terjadi kesalahan'));
  } finally {
    sedangAjukanBatchMobile.value = false;
  }
};
// // Modul: Filter Bertingkat Publik & Generate On-Demand Laporan Harga Kabid & Superadmin Mobile
const filterLaporanHargaMobile = ref({
  pencarian: '',
  kategori: 'Semua',
  kelompok: 'Semua',
  varian: 'Semua',
  kecamatan: 'Semua',
  pasarTerpilih: [] as string[],
  status: 'Terbit',
  urutkan: 'abjad'
});
const laporanHargaSudahGenerateMobile = ref(false);
const snapshotFilterLaporanHargaMobile = ref<{
  pencarian: string;
  kategori: string;
  kelompok: string;
  varian: string;
  labelVarian?: string;
  kecamatan: string;
  pasarTerpilih: string[];
  status: string;
  urutkan: string;
} | null>(null);
const filterLaporanGPMKabidMobile = ref<{
  periode: PeriodeLaporanKabid;
  kecamatan: string;
  status: string;
}>({
  periode: 'tahun_ini',
  kecamatan: 'Semua',
  status: 'Semua'
});

const ringkasanBerandaKabidMobile = computed(() =>
  berandaKabidMobileService.hitungRingkasanKabid({
    daftarPasarLengkap: daftarPasarLengkap.value,
    daftarHarga: semuaKomoditas.value,
    daftarMasterKomoditas: daftarMasterKomoditas.value,
    daftarPengajuan: daftarPengajuanHargaMobile.value,
    daftarAcaraGPM: semuaAcaraGPM.value,
    periode: periodeBerandaKabidMobile.value
  })
);

const daftarKeputusanVerifMobile = computed(() =>
  daftarPengajuanHargaMobile.value.filter(
    (p) => p && (p.status === 'Diverifikasi' || p.status === 'Ditolak')
  )
);

const sumberStatusLaporanKabidMobile = computed(() => {
  const st = filterLaporanHargaMobile.value.status;
  if (st === 'Semua') return semuaKomoditas.value;
  return semuaKomoditas.value.filter(
    (h) => String(h.status || 'Terbit').toLowerCase() === st.toLowerCase()
  );
});

const statistikKategoriLaporanKabidMobile = computed(() =>
  analisisHargaMobileService.hitungStatistikKategori(
    sumberStatusLaporanKabidMobile.value,
    filterLaporanHargaMobile.value.pasarTerpilih,
    'semua-pasar',
    filterLaporanHargaMobile.value.kecamatan,
    petaPasarKecamatanPublik.value
  )
);

const daftarKelompokLaporanKabidMobile = computed(() =>
  analisisHargaMobileService.ekstrakKelompokInduk(sumberStatusLaporanKabidMobile.value, {
    kategori: filterLaporanHargaMobile.value.kategori,
    kecamatanAktif: filterLaporanHargaMobile.value.kecamatan,
    pasarTerpilih: filterLaporanHargaMobile.value.pasarTerpilih,
    petaMaster: petaMasterKomoditas.value,
    petaPasarKecamatan: petaPasarKecamatanPublik.value
  })
);

const daftarVarianLaporanKabidMobile = computed(() =>
  analisisHargaMobileService.ekstrakSubVarian(sumberStatusLaporanKabidMobile.value, {
    kategori: filterLaporanHargaMobile.value.kategori,
    kecamatanAktif: filterLaporanHargaMobile.value.kecamatan,
    pasarTerpilih: filterLaporanHargaMobile.value.pasarTerpilih,
    kelompokAktif: filterLaporanHargaMobile.value.kelompok,
    petaMaster: petaMasterKomoditas.value,
    petaPasarKecamatan: petaPasarKecamatanPublik.value
  })
);

const daftarKecamatanLaporanKabidMobile = computed(() =>
  analisisHargaMobileService.ekstrakDaftarKecamatanAktif(sumberStatusLaporanKabidMobile.value, daftarPasarLengkap.value)
);

const daftarPasarDiKecLaporanKabidMobile = computed(() =>
  analisisHargaMobileService.ekstrakPasarDiKecamatan(
    sumberStatusLaporanKabidMobile.value,
    daftarPasarLengkap.value,
    filterLaporanHargaMobile.value.kecamatan
  )
);

const kandidatLaporanHargaKabidMobile = computed(() =>
  laporanMobileService.saringDanUrutkanLaporanHarga(
    semuaKomoditas.value,
    filterLaporanHargaMobile.value,
    { petaMaster: petaMasterKomoditas.value, petaPasarKecamatan: petaPasarKecamatanPublik.value }
  )
);

const daftarLaporanHargaTerfilterMobile = computed(() => {
  if (!laporanHargaSudahGenerateMobile.value || !snapshotFilterLaporanHargaMobile.value) {
    return [];
  }
  return laporanMobileService.saringDanUrutkanLaporanHarga(
    semuaKomoditas.value,
    snapshotFilterLaporanHargaMobile.value,
    { petaMaster: petaMasterKomoditas.value, petaPasarKecamatan: petaPasarKecamatanPublik.value }
  );
});

const filterLaporanKabidBerubahMobile = computed(() => {
  if (!laporanHargaSudahGenerateMobile.value || !snapshotFilterLaporanHargaMobile.value) {
    return false;
  }
  const s = snapshotFilterLaporanHargaMobile.value;
  const f = filterLaporanHargaMobile.value;
  return (
    s.pencarian !== f.pencarian ||
    s.kategori !== f.kategori ||
    s.kelompok !== f.kelompok ||
    s.varian !== f.varian ||
    s.kecamatan !== f.kecamatan ||
    s.status !== f.status ||
    s.urutkan !== f.urutkan ||
    JSON.stringify(s.pasarTerpilih || []) !== JSON.stringify(f.pasarTerpilih || [])
  );
});

const pilihPasarTunggalLaporanKabidMobile = (val: string) => {
  filterLaporanHargaMobile.value.pasarTerpilih = !val || val === 'Semua' ? [] : [val];
};

const generateLaporanHargaKabidMobile = () => {
  const f = filterLaporanHargaMobile.value;
  const varianCocok = f.varian !== 'Semua'
    ? daftarVarianLaporanKabidMobile.value.find((v) => v.kunci === f.varian)
    : null;
  snapshotFilterLaporanHargaMobile.value = {
    pencarian: f.pencarian,
    kategori: f.kategori,
    kelompok: f.kelompok,
    varian: f.varian,
    labelVarian: varianCocok?.nama_komoditas || '',
    kecamatan: f.kecamatan,
    pasarTerpilih: [...f.pasarTerpilih],
    status: f.status,
    urutkan: f.urutkan
  };
  laporanHargaSudahGenerateMobile.value = true;
};

const resetLaporanHargaKabidMobile = () => {
  filterLaporanHargaMobile.value = {
    pencarian: '',
    kategori: 'Semua',
    kelompok: 'Semua',
    varian: 'Semua',
    kecamatan: 'Semua',
    pasarTerpilih: [],
    status: 'Terbit',
    urutkan: 'abjad'
  };
  laporanHargaSudahGenerateMobile.value = false;
  snapshotFilterLaporanHargaMobile.value = null;
};

const rataHargaLaporanMobile = computed(() => {
  const valid = daftarLaporanHargaTerfilterMobile.value.map((h) => Number(h.harga) || 0).filter((v) => v > 0);
  if (valid.length === 0) return 0;
  return Math.round(valid.reduce((a, b) => a + b, 0) / valid.length);
});

const daftarRekapGPMKabidMobile = computed(() =>
  semuaAcaraGPM.value.map((a) => {
    const st = jadwalGPMMobileService.hitungStatusOperasional(a, waktuSekarangGPMMs.value);
    return {
      id: String(a.id),
      nama_acara: a.nama_acara,
      lokasi: a.lokasi,
      kecamatan: a.kecamatan || '-',
      tanggal: a.tanggal,
      jam_mulai: a.jam_mulai,
      jam_selesai: a.jam_selesai,
      target_kuota: st.kuotaMaks,
      terdaftar: st.terisi,
      terlayani: st.totalHadir,
      status: st.sudahBerakhir ? 'Selesai' : 'Aktif',
      komoditas_tersedia: a.komoditas_tersedia || '-'
    };
  })
);

const daftarKecamatanLaporanGPMMobile = computed<string[]>(() =>
  Array.from(new Set(daftarRekapGPMKabidMobile.value.map((g) => g.kecamatan).filter(Boolean))).sort()
);

const daftarLaporanGPMTerfilterMobile = computed(() => {
  const f = filterLaporanGPMKabidMobile.value;
  return daftarRekapGPMKabidMobile.value.filter((g) => {
    if (!berandaKabidMobileService.apakahAcaraMasukPeriode(g, f.periode)) return false;
    if (f.kecamatan !== 'Semua' && g.kecamatan !== f.kecamatan) return false;
    if (f.status !== 'Semua' && String(g.status || '').toLowerCase() !== f.status.toLowerCase()) return false;
    return true;
  });
});

const ringkasanLaporanGPMMobile = computed(() => {
  const list = daftarLaporanGPMTerfilterMobile.value;
  const totalTitik = list.length;
  const totalKuota = list.reduce((acc, g) => acc + (Number(g.target_kuota) || 0), 0);
  const totalTerdaftar = list.reduce((acc, g) => acc + (Number(g.terdaftar) || 0), 0);
  const totalHadir = list.reduce((acc, g) => acc + (Number(g.terlayani) || 0), 0);
  const persenSerapan = totalKuota > 0 ? Math.min(100, Math.round((totalHadir / totalKuota) * 100)) : 0;
  return { totalTitik, totalKuota, totalTerdaftar, totalHadir, persenSerapan };
});

const ringkasanBerandaStafMobile = computed(() =>
  berandaStafMobileService.hitungRingkasanOperasional({
    daftarPasarLengkap: daftarPasarLengkap.value,
    daftarHarga: semuaKomoditas.value,
    daftarMasterKomoditas: daftarMasterKomoditas.value,
    daftarPengajuan: daftarPengajuanHargaMobile.value,
    daftarAcaraGPM: semuaAcaraGPM.value
  })
);

const daftarPengajuanDiajukanMobile = computed(() =>
  daftarPengajuanHargaMobile.value.filter((p) => p && p.status === 'Diajukan')
);

const daftarPengajuanAktifTampilMobile = computed(() =>
  daftarPengajuanHargaMobile.value.filter(
    (p) => p.status !== 'Ditolak' || !berandaStafMobileService.apakahDitolakSudahTertangani(p, daftarPengajuanHargaMobile.value)
  )
);

const daftarPengajuanTerfilterMobile = computed(() => {
  if (filterStatusPengajuanStafMobile.value === 'semua') return daftarPengajuanAktifTampilMobile.value;
  return daftarPengajuanAktifTampilMobile.value.filter(
    (p) => String(p.status || '').toLowerCase() === filterStatusPengajuanStafMobile.value.toLowerCase()
  );
});

const hargaAktifPasarDipilihMobile = computed(() =>
  semuaKomoditas.value.filter(
    (h) =>
      String(h.nama_pasar || '').toLowerCase() === String(formPenetapan.value.nama_pasar || '').toLowerCase() &&
      String(h.status || '').toLowerCase() === 'terbit'
  )
);

// // Modul: Filter Pencarian & Kategori pada Tab Harga Terbit Staf Mobile
const cariHargaTerbitStafMobile = ref('');
const filterKategoriHargaTerbitStafMobile = ref('Semua');

const daftarKategoriTerbitStafMobile = computed<string[]>(() =>
  Array.from(
    new Set(hargaAktifPasarDipilihMobile.value.map((h) => String(h.kategori || 'Bahan Pokok').trim()).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b, 'id-ID'))
);

const hargaAktifPasarTerfilterMobile = computed(() => {
  const q = cariHargaTerbitStafMobile.value.trim().toLowerCase();
  const kat = filterKategoriHargaTerbitStafMobile.value;
  return hargaAktifPasarDipilihMobile.value.filter((item) => {
    if (kat !== 'Semua' && String(item.kategori || 'Bahan Pokok') !== kat) return false;
    if (!q) return true;
    return `${item.nama_komoditas || ''} ${item.kategori || ''} ${item.satuan || ''}`
      .toLowerCase()
      .includes(q);
  });
});

const cekBarisBerubahMobile = (row: BarisInputCepatPasar): boolean => {
  const angka = parseInt(String(row.harga_usulan || '').replace(/[^0-9]/g, ''), 10) || 0;
  return angka > 0 && (row.harga_lama === null || angka !== Number(row.harga_lama));
};

const hitungBadgeSelisihMobile = (row: BarisInputCepatPasar): { teks: string; kelas: string } => {
  const angka = parseInt(String(row.harga_usulan || '').replace(/[^0-9]/g, ''), 10) || 0;
  if (angka <= 0) return { teks: '—', kelas: 'is-idle' };
  if (row.harga_lama === null) return { teks: '✨ Baru', kelas: 'is-new' };
  const diff = angka - Number(row.harga_lama);
  if (diff > 0) return { teks: `▲ +${formatRupiah(diff)}`, kelas: 'is-up' };
  if (diff < 0) return { teks: `▼ -${formatRupiah(Math.abs(diff))}`, kelas: 'is-down' };
  return { teks: 'Tetap', kelas: 'is-same' };
};

const ringkasanKeranjangMobile = computed(() => {
  const valid: (BarisInputCepatPasar & { hargaAngka: number })[] = [];
  const berubah: (BarisInputCepatPasar & { hargaAngka: number })[] = [];
  keranjangPengajuanMobile.value.forEach((r) => {
    const angka = parseInt(String(r.harga_usulan || '').replace(/[^0-9]/g, ''), 10) || 0;
    if (angka > 0) {
      valid.push({ ...r, hargaAngka: angka });
      if (r.harga_lama === null || angka !== Number(r.harga_lama)) {
        berubah.push({ ...r, hargaAngka: angka });
      }
    }
  });
  return { valid, berubah };
});

const keranjangTerfilterMobile = computed(() => {
  const q = cariKeranjangStafMobile.value.trim().toLowerCase();
  if (!q) return keranjangPengajuanMobile.value;
  return keranjangPengajuanMobile.value.filter((row) =>
    `${row.nama_komoditas} ${row.kategori} ${row.satuan}`.toLowerCase().includes(q)
  );
});

const ubahHargaItemKeranjangMobile = (tempId: string, nilaiMentah: string) => {
  const bersih = String(nilaiMentah || '').replace(/[^0-9]/g, '');
  keranjangPengajuanMobile.value = keranjangPengajuanMobile.value.map((r) =>
    r.tempId === tempId ? { ...r, harga_usulan: bersih } : r
  );
  adaPerubahanBelumDisimpanMobile.value = true;
};

const hapusItemKeranjangMobile = (tempId: string) => {
  keranjangPengajuanMobile.value = keranjangPengajuanMobile.value.filter((r) => r.tempId !== tempId);
  adaPerubahanBelumDisimpanMobile.value = true;
};

const bukaInputCepatPasarMobile = (namaPasar: string) => {
  if (namaPasar) {
    const hariIni = berandaStafMobileService.ambilTanggalHariIniISO();
    const pasarKey = namaPasar.trim().toLowerCase();
    const ditolak = berandaStafMobileService.ambilDitolakAktif(daftarPengajuanHargaMobile.value).find(
      (p) => String(p.nama_pasar || '').trim().toLowerCase() === pasarKey
    );
    const diajukan = pengajuanHargaMobileService.cariPengajuanAktifPasar(daftarPengajuanHargaMobile.value, namaPasar, hariIni, 'Diajukan');
    const draft = pengajuanHargaMobileService.cariPengajuanAktifPasar(daftarPengajuanHargaMobile.value, namaPasar, hariIni, 'Draft');

    if (ditolak && !diajukan) {
      bukaDokumenUntukUbahMobile(ditolak);
      return;
    }
    if (draft) {
      bukaDokumenUntukUbahMobile(draft);
      return;
    }
    if (diajukan) {
      bukaDokumenUntukUbahMobile(diajukan);
      return;
    }

    formPenetapan.value.nama_pasar = namaPasar;
    formPenetapan.value.nama_komoditas = '';
    formPenetapan.value.harga = '';
    tanggalPengambilanMobile.value = hariIni;
    dokumenPengajuanDieditMobile.value = null;
    keranjangPengajuanMobile.value = [];
  }
  menuPetugas.value = 'input-harga';
  subTabPengajuanStafMobile.value = 'baru';
};

const tambahItemKeKeranjangMobile = () => {
  if (!formPenetapan.value.nama_pasar) {
    alert('Pilih pasar terlebih dahulu!');
    return;
  }
  const namaTrim = formPenetapan.value.nama_komoditas.trim();
  const hargaAngka = parseInt(String(formPenetapan.value.harga).replace(/[^0-9]/g, ''), 10);
  if (!namaTrim || !hargaAngka || hargaAngka <= 0) {
    alert('Pilih Nama Komoditas dan masukkan Harga Pangan > 0!');
    return;
  }
  const kunci = namaTrim.toLowerCase();
  const satuanGabungan = formatSatuanTampil(formPenetapan.value.satuan || daftarSatuan.value[0] || '1 KG');
  const masterCocok = daftarMasterKomoditas.value.find((k) => k.nama_komoditas.toLowerCase() === kunci);
  const hargaTerbit = pengajuanHargaMobileService.cariHargaTerbitPasar(
    formPenetapan.value.nama_pasar,
    namaTrim,
    semuaKomoditas.value
  );
  const kategoriItem =
    (jenisKomoditasTerpilihMobile.value !== 'Semua' ? jenisKomoditasTerpilihMobile.value : '') ||
    masterCocok?.kategori ||
    formPenetapan.value.kategori ||
    hargaTerbit?.kategori ||
    'Bahan Pokok';

  const ada = keranjangPengajuanMobile.value.some((r) => r.nama_komoditas.toLowerCase() === kunci);
  if (ada) {
    keranjangPengajuanMobile.value = keranjangPengajuanMobile.value.map((r) =>
      r.nama_komoditas.toLowerCase() === kunci
        ? { ...r, kategori: kategoriItem, satuan: satuanGabungan, harga_usulan: String(hargaAngka) }
        : r
    );
  } else {
    keranjangPengajuanMobile.value = [
      {
        tempId: `cart-${kunci}-${Date.now()}`,
        komoditas_id: masterCocok?.id || null,
        nama_komoditas: namaTrim,
        kelompok_komoditas: masterCocok?.kelompok_komoditas || '',
        kategori: kategoriItem,
        satuan: satuanGabungan,
        prioritas_tampil: Number(masterCocok?.prioritas_tampil || formPenetapan.value.prioritas_tampil) || 50,
        harga_lama: hargaTerbit ? Math.round(Number(hargaTerbit.harga) || 0) : null,
        tanggal_terakhir: hargaTerbit?.tanggal_penetapan || '-',
        harga_usulan: String(hargaAngka),
        sedang_diajukan: false
      },
      ...keranjangPengajuanMobile.value
    ];
  }
  adaPerubahanBelumDisimpanMobile.value = true;
  formPenetapan.value.nama_komoditas = '';
  formPenetapan.value.harga = '';
  pesanSuksesMobile.value = `✅ "${namaTrim}" (${formatRupiah(hargaAngka)}) ditambahkan ke Daftar Harga Pangan.`;
  setTimeout(() => { pesanSuksesMobile.value = ''; }, 2500);
};

const simpanAtauAjukanPengajuanMobile = async (statusTarget: 'Draft' | 'Diajukan' = 'Diajukan') => {
  if (!formPenetapan.value.nama_pasar || !tanggalPengambilanMobile.value) {
    alert('Pasar dan tanggal pengajuan wajib diisi!');
    return;
  }
  const daftarKirim = ringkasanKeranjangMobile.value.valid;
  if (daftarKirim.length === 0) {
    alert(
      statusTarget === 'Draft'
        ? 'Tambahkan minimal 1 komoditas ke Daftar Harga Pangan sebelum menyimpan Draf!'
        : 'Tambahkan minimal 1 komoditas ke Daftar Harga Pangan sebelum mengajukan ke Kepala Bidang!'
    );
    return;
  }

  const pasarObj = daftarPasarLengkap.value.find(
    (p) => (p.nama_pasar || '').toLowerCase() === formPenetapan.value.nama_pasar.toLowerCase()
  );
  const idEdit =
    dokumenPengajuanDieditMobile.value?.id &&
    (dokumenPengajuanDieditMobile.value.status === 'Draft' ||
      dokumenPengajuanDieditMobile.value.status === 'Diajukan' ||
      dokumenPengajuanDieditMobile.value.status === 'Revisi')
      ? dokumenPengajuanDieditMobile.value.id
      : null;

  sedangAjukanBatchMobile.value = true;
  try {
    const payload = {
      namaPasar: formPenetapan.value.nama_pasar,
      pasarId: pasarObj?.id || null,
      tanggalPengambilan: tanggalPengambilanMobile.value,
      petugasId: userAktif.value?.id || null,
      namaPetugas: userAktif.value?.nama || userAktif.value?.username || 'Staf Lapangan',
      items: daftarKirim.map((it) => ({
        komoditas_id: it.komoditas_id,
        nama_komoditas: it.nama_komoditas,
        kategori: it.kategori,
        satuan: it.satuan,
        harga: it.hargaAngka,
        harga_lama: it.harga_lama,
        prioritas_tampil: it.prioritas_tampil
      })),
      daftarHargaAktif: semuaKomoditas.value,
      daftarPengajuanAktif: daftarPengajuanHargaMobile.value,
      pengajuanIdDiedit: idEdit
    };

    const hasil =
      statusTarget === 'Draft'
        ? await pengajuanHargaMobileService.simpanDraftBatchHarga(payload)
        : await pengajuanHargaMobileService.ajukanBatchHarga(payload);

    if (statusTarget === 'Draft') {
      dokumenPengajuanDieditMobile.value = {
        id: hasil.id,
        status: 'Draft',
        nama_pasar: formPenetapan.value.nama_pasar,
        tanggal_pengambilan: tanggalPengambilanMobile.value
      };
      adaPerubahanBelumDisimpanMobile.value = false;
      pesanSuksesMobile.value = hasil.ditimpa
        ? `💾 Draft "${hasil.namaPasar}" diperbarui (${hasil.jumlahItem} komoditas). Aman pindah ke pasar lain untuk Draft terpisah.`
        : `💾 Draft "${hasil.namaPasar}" tersimpan (${hasil.jumlahItem} komoditas). Aman pindah ke pasar lain!`;
    } else {
      dokumenPengajuanDieditMobile.value = null;
      keranjangPengajuanMobile.value = [];
      adaPerubahanBelumDisimpanMobile.value = false;
      subTabPengajuanStafMobile.value = 'daftar';
      pesanSuksesMobile.value = hasil.ditimpa
        ? `🔄 Paket "${hasil.namaPasar}" (${hasil.tanggalTampil}) berhasil diperbarui/ditimpa (${hasil.jumlahItem} komoditas)!`
        : `✅ ${hasil.jumlahItem} komoditas untuk ${hasil.namaPasar} berhasil diajukan ke Kepala Bidang!`;
    }
    setTimeout(() => { pesanSuksesMobile.value = ''; }, 4500);
    await muatData();
    await muatStatsDashboard();
    muatNotifikasiDinamisMobile();
  } catch (err: any) {
    alert('Gagal memproses pengajuan harga: ' + (err?.message || 'Terjadi kesalahan'));
  } finally {
    sedangAjukanBatchMobile.value = false;
  }
};

const setujuiPengajuanBatchMobile = async (pengajuan: DokumenPengajuanHarga) => {
  if (!confirm(`Setujui & terbitkan ${pengajuan.items?.length || 0} harga untuk ${pengajuan.nama_pasar}?`)) return;
  sedangAjukanBatchMobile.value = true;
  try {
    await pengajuanHargaMobileService.setujuiPengajuanBatch(pengajuan, semuaKomoditas.value);
    detailPengajuanBatchMobile.value = null;
    pesanSuksesMobile.value = `✅ Paket ${pengajuan.nama_pasar} resmi diverifikasi dan terbit ke publik!`;
    setTimeout(() => { pesanSuksesMobile.value = ''; }, 4000);
    await muatData();
    await muatStatsDashboard();
    muatNotifikasiDinamisMobile();
  } catch (err: any) {
    alert('Gagal menyetujui pengajuan: ' + (err?.message || 'Terjadi kesalahan'));
  } finally {
    sedangAjukanBatchMobile.value = false;
  }
};

const setujuiSemuaAntreanMobile = async () => {
  const jmlPaket = daftarPengajuanDiajukanMobile.value.length;
  if (jmlPaket === 0) return;
  if (!confirm(`Setujui & terbitkan seluruh ${jmlPaket} pengajuan harga pangan sekaligus?`)) return;
  sedangAjukanBatchMobile.value = true;
  try {
    const hasil = await pengajuanHargaMobileService.setujuiSemuaAntrean({
      daftarPengajuanDiajukan: daftarPengajuanDiajukanMobile.value,
      daftarDraftSatuan: [],
      daftarHargaAktif: semuaKomoditas.value,
      catatanVerifikasi: `Disetujui massal oleh Kepala Bidang (${userAktif.value?.nama || 'Kabid'})`
    });
    pesanSuksesMobile.value = `✅ ${hasil.jumlahPaketDisetujui} pengajuan harga pangan (${hasil.totalItemTerbit} komoditas) berhasil diterbitkan!`;
    setTimeout(() => { pesanSuksesMobile.value = ''; }, 4500);
    await muatData();
    await muatStatsDashboard();
    muatNotifikasiDinamisMobile();
  } catch (err: any) {
    alert('Gagal menyetujui massal: ' + (err?.message || 'Terjadi kesalahan'));
  } finally {
    sedangAjukanBatchMobile.value = false;
  }
};

const eksekusiTolakBatchMobile = async () => {
  if (!modalTolakBatchMobile.value.pengajuan) return;
  sedangAjukanBatchMobile.value = true;
  try {
    await pengajuanHargaMobileService.tolakPengajuanBatch(
      modalTolakBatchMobile.value.pengajuan.id,
      modalTolakBatchMobile.value.catatan
    );
    pesanSuksesMobile.value = `ℹ️ Pengajuan harga pangan ${modalTolakBatchMobile.value.pengajuan.nama_pasar} dikembalikan ke Staf dengan catatan revisi.`;
    setTimeout(() => { pesanSuksesMobile.value = ''; }, 4000);
    modalTolakBatchMobile.value = { buka: false, pengajuan: null, catatan: '' };
    await muatData();
    await muatStatsDashboard();
    muatNotifikasiDinamisMobile();
  } catch (err: any) {
    alert('Gagal menolak pengajuan: ' + (err?.message || 'Terjadi kesalahan'));
  } finally {
    sedangAjukanBatchMobile.value = false;
  }
};

const hapusItem = async (item: ItemHargaPangan) => {
  if (!isKabid.value) {
    alert('Akses Ditolak: Hanya Kepala Bidang yang memiliki kewenangan untuk menghapus komoditas pangan.');
    return;
  }
  if (!item.id) return;
  if (!confirm(`Hapus data harga untuk "${item.nama_komoditas}"?`)) return;
  try {
    await hargaPanganMobileService.hapus(item.id);
    pesanSuksesMobile.value = `🗑️  Data ${item.nama_komoditas} berhasil dihapus!`;
    setTimeout(() => pesanSuksesMobile.value = '', 3500);
    if (idDiedit.value === item.id) {
      batalEditItem();
    }
    await muatData();
    await muatStatsDashboard();
  } catch (e: any) {
    alert('Gagal menghapus: ' + e.message);
  }
};

const _simpanHargaPetugas = async (statusOverride?: string) => {
  if (!formPenetapan.value.nama_komoditas.trim()) {
    alert('Silakan pilih nama komoditas resmi terlebih dahulu!');
    return;
  }

  const hargaAngka = parseInt(String(formPenetapan.value.harga).replace(/[^0-9]/g, ''), 10);
  if (!hargaAngka || hargaAngka <= 0) {
    alert('Besaran harga acuan wajib diisi dengan angka bulat positif lebih dari 0!');
    return;
  }

  const satuanGabungan = formatSatuanTampil(formPenetapan.value.satuan || daftarSatuan.value[0] || '1 KG');
  const masterCocok = daftarMasterKomoditas.value.find(
    (k) => k.nama_komoditas.toLowerCase() === formPenetapan.value.nama_komoditas.trim().toLowerCase()
  );
  const prioritasFinal = Number(masterCocok?.prioritas_tampil || formPenetapan.value.prioritas_tampil) || 50;

  // Staf selalu menghasilkan status 'Draft' untuk verifikasi Kabid; Kabid dapat menentukan langsung 'Terbit' atau 'Draft'
  const status = isKabid.value ? ((statusOverride as any) || 'Terbit') : 'Draft';
  const tglKini = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const kategoriOtomatis =
    masterCocok?.kategori ||
    formPenetapan.value.kategori ||
    (() => {
      const n = formPenetapan.value.nama_komoditas.toLowerCase();
      if (n.includes('ayam') || n.includes('sapi') || n.includes('telur') || n.includes('ikan') || n.includes('daging')) return 'Hewani';
      if (n.includes('bawang') || n.includes('cabai') || n.includes('rica') || n.includes('tomat') || n.includes('sayur')) return 'Sayuran';
      if (n.includes('pisang') || n.includes('pepaya') || n.includes('jeruk') || n.includes('apel') || n.includes('buah')) return 'Buah';
      return 'Bahan Pokok';
    })();

  try {
    if (idDiedit.value) {
      await hargaPanganMobileService.perbarui(idDiedit.value, {
        nama_komoditas: formPenetapan.value.nama_komoditas.trim(),
        kategori: kategoriOtomatis,
        satuan: satuanGabungan,
        harga: hargaAngka,
        nama_pasar: formPenetapan.value.nama_pasar,
        tanggal_penetapan: tglKini,
        status: status,
        prioritas_tampil: prioritasFinal
      });
      pesanSuksesMobile.value = isKabid.value
        ? (status === 'Terbit' ? `✅ Perubahan "${formPenetapan.value.nama_komoditas}" (${satuanGabungan} - ${formatRupiah(hargaAngka)}) berhasil diterbitkan!` : `📝 Perubahan "${formPenetapan.value.nama_komoditas}" disimpan sebagai draf!`)
        : `📨 Perubahan "${formPenetapan.value.nama_komoditas}" (${satuanGabungan} - ${formatRupiah(hargaAngka)}) berhasil diajukan ke Kepala Bidang!`;
      batalEditItem();
    } else {
      await hargaPanganMobileService.tambah({
        nama_komoditas: formPenetapan.value.nama_komoditas.trim(),
        kategori: kategoriOtomatis,
        satuan: satuanGabungan,
        harga: hargaAngka,
        nama_pasar: formPenetapan.value.nama_pasar,
        tanggal_penetapan: tglKini,
        status: status,
        prioritas_tampil: prioritasFinal
      });
      pesanSuksesMobile.value = isKabid.value
        ? (status === 'Terbit' ? `✅ Harga "${formPenetapan.value.nama_komoditas}" (${satuanGabungan} - ${formatRupiah(hargaAngka)}) berhasil diterbitkan ke masyarakat!` : '📝 Harga disimpan sebagai draf!')
        : `📨 Pengajuan harga "${formPenetapan.value.nama_komoditas}" (${satuanGabungan} - ${formatRupiah(hargaAngka)}) berhasil diajukan ke Kepala Bidang untuk diverifikasi!`;
      formPenetapan.value.nama_komoditas = '';
      formPenetapan.value.kategori = 'Bahan Pokok';
      formPenetapan.value.satuan = daftarSatuan.value[0] || '1 KG';
      formPenetapan.value.harga = '';
      formPenetapan.value.prioritas_tampil = 50;
    }

    setTimeout(() => pesanSuksesMobile.value = '', 3500);

    await muatData();
    await muatStatsDashboard();
  } catch (e: any) {
    alert('Gagal menyimpan harga: ' + e.message);
  }
};

const _ubahStatusItem = async (item: ItemHargaPangan) => {
  const statusBaru = (item.status || '').toLowerCase() === 'draft' ? 'Terbit' : 'Draft';
  if (item.id) {
    if (statusBaru === 'Terbit') {
      await pengajuanHargaMobileService.setujuiDraftSatuanTanpaDuplikat(item, semuaKomoditas.value);
    } else {
      await hargaPanganMobileService.perbarui(item.id, { status: statusBaru });
    }
    pesanSuksesMobile.value = statusBaru === 'Terbit'
      ? `✅ "${item.nama_komoditas}" diterbitkan ke halaman masyarakat!`
      : `📝 "${item.nama_komoditas}" diubah menjadi draf.`;
    setTimeout(() => pesanSuksesMobile.value = '', 3000);
    await muatData();
    await muatStatsDashboard();
  }
};

// ─────────────────────────────────────────────────────────────
// METODE KABID: VERIFIKASI HARGA & LAPORAN BIDANG
// ─────────────────────────────────────────────────────────────
const komoditasDraft = computed(() => semuaKomoditas.value.filter(k => (k.status || '').toLowerCase() === 'draft'));
const komoditasTerbit = computed(() => semuaKomoditas.value.filter(k => (k.status || 'Terbit').toLowerCase() === 'terbit'));
const _komoditasVerifTampil = computed(() => {
  const base =
    filterStatusVerif.value === 'Draft'
      ? komoditasDraft.value
      : filterStatusVerif.value === 'Terbit'
        ? komoditasTerbit.value
        : semuaKomoditas.value;
  const kata = cariVerifMobile.value.trim().toLowerCase();
  return base.filter((k) => {
    if (filterPasarVerifMobile.value !== 'Semua' && k.nama_pasar !== filterPasarVerifMobile.value) return false;
    if (kata && !`${k.nama_komoditas || ''} ${k.nama_pasar || ''} ${k.kategori || ''}`.toLowerCase().includes(kata)) {
      return false;
    }
    return true;
  });
});

const _eksekusiVerifikasiHarga = async (id: string, statusBaru: 'Terbit' | 'Draft') => {
  try {
    const itemTarget = semuaKomoditas.value.find((k) => String(k.id) === String(id));
    if (statusBaru === 'Terbit' && itemTarget) {
      await pengajuanHargaMobileService.setujuiDraftSatuanTanpaDuplikat(itemTarget, semuaKomoditas.value);
    } else {
      await hargaPanganMobileService.verifikasiHarga(id, statusBaru);
    }
    pesanSuksesMobile.value = statusBaru === 'Terbit'
      ? '✅ Harga berhasil disetujui & diterbitkan ke masyarakat!'
      : '↺ Harga berhasil ditarik kembali ke draf verifikasi.';
    setTimeout(() => pesanSuksesMobile.value = '', 3500);
    await muatData();
    await muatStatsDashboard();
  } catch (err: any) {
    alert('Gagal memperbarui status verifikasi: ' + (err.message || 'Terjadi kesalahan'));
  }
};

const bukaModalEditKabid = (item: ItemHargaPangan) => {
  formEditKabid.value = {
    id: item.id || '',
    nama_komoditas: item.nama_komoditas,
    kategori: item.kategori || 'Bahan Pokok',
    satuan: formatSatuanTampil(item.satuan) || daftarSatuan.value[0] || '1 KG',
    harga: String(item.harga ? Math.round(item.harga) : '').replace(/[^0-9]/g, ''),
    nama_pasar: item.nama_pasar,
    status: (item.status as any) || 'Terbit',
    prioritas_tampil: Number(item.prioritas_tampil) || 50
  };
  modalEditKabidBuka.value = true;
};

const simpanEditKabid = async () => {
  if (!formEditKabid.value.nama_komoditas.trim()) {
    alert('Nama komoditas wajib diisi!');
    return;
  }
  const hargaAngka = parseInt(String(formEditKabid.value.harga).replace(/[^0-9]/g, ''), 10);
  if (!hargaAngka || hargaAngka <= 0) {
    alert('Besaran harga wajib berupa angka lebih dari 0!');
    return;
  }
  const satuan = formatSatuanTampil(formEditKabid.value.satuan || daftarSatuan.value[0] || '1 KG');
  const masterCocok = daftarMasterKomoditas.value.find(
    (k) => k.nama_komoditas.toLowerCase() === formEditKabid.value.nama_komoditas.trim().toLowerCase()
  );
  const prioritasFinal = Number(masterCocok?.prioritas_tampil || formEditKabid.value.prioritas_tampil) || 50;

  try {
    await hargaPanganMobileService.perbarui(formEditKabid.value.id, {
      nama_komoditas: formEditKabid.value.nama_komoditas.trim(),
      kategori: formEditKabid.value.kategori,
      satuan: satuan,
      harga: hargaAngka,
      nama_pasar: formEditKabid.value.nama_pasar,
      status: formEditKabid.value.status,
      prioritas_tampil: prioritasFinal
    });
    modalEditKabidBuka.value = false;
    alert('✅ Perubahan harga pangan berhasil disimpan oleh Kepala Bidang!');
    await muatData();
    await muatStatsDashboard();
  } catch (err: any) {
    alert('Gagal menyimpan: ' + err.message);
  }
};

// // Modul: Penandatangan Resmi Laporan Mobile (Dari Tabel pejabat_penandatangan, Bukan Username Login)
const ambilInfoPenandatanganMobile = (peranTarget: 'Kabid' | 'Kadis') =>
  pejabatPenandatanganMobileService.ambilUntukLaporan(dataPenandatanganMobile.value, peranTarget);

const unduhLaporanPanganKabid = () => {
  if (!laporanHargaSudahGenerateMobile.value) {
    alert('Silakan pilih filter dan tekan tombol "Generate Laporan" terlebih dahulu.');
    return;
  }
  const infoKabid = ambilInfoPenandatanganMobile('Kabid');
  laporanMobileService.eksporLaporanHargaExcel(daftarLaporanHargaTerfilterMobile.value, {
    penandatangan: { nama: infoKabid.nama, nip: infoKabid.nip },
    jabatanPenandatangan: infoKabid.jabatan,
    filter: { ...(snapshotFilterLaporanHargaMobile.value || filterLaporanHargaMobile.value) }
  });
};

const cetakLaporanPanganKabidMobile = () => {
  if (!laporanHargaSudahGenerateMobile.value) {
    alert('Silakan pilih filter dan tekan tombol "Generate Laporan" terlebih dahulu.');
    return;
  }
  const infoKabid = ambilInfoPenandatanganMobile('Kabid');
  laporanMobileService.cetakLaporanHargaPDF(daftarLaporanHargaTerfilterMobile.value, {
    penandatangan: { nama: infoKabid.nama, nip: infoKabid.nip },
    jabatanPenandatangan: infoKabid.jabatan,
    filter: { ...(snapshotFilterLaporanHargaMobile.value || filterLaporanHargaMobile.value) }
  });
};

const unduhLaporanGPMKabidMobile = () => {
  const infoKabid = ambilInfoPenandatanganMobile('Kabid');
  laporanMobileService.eksporLaporanGPMExcel(daftarLaporanGPMTerfilterMobile.value, {
    penandatangan: { nama: infoKabid.nama, nip: infoKabid.nip },
    jabatanPenandatangan: infoKabid.jabatan,
    filter: {
      ...filterLaporanGPMKabidMobile.value,
      labelPeriode: berandaKabidMobileService.labelPeriode(filterLaporanGPMKabidMobile.value.periode)
    }
  });
};

const cetakLaporanGPMKabidMobile = () => {
  const infoKabid = ambilInfoPenandatanganMobile('Kabid');
  laporanMobileService.cetakLaporanGPMPDF(daftarLaporanGPMTerfilterMobile.value, {
    penandatangan: { nama: infoKabid.nama, nip: infoKabid.nip },
    jabatanPenandatangan: infoKabid.jabatan,
    filter: {
      ...filterLaporanGPMKabidMobile.value,
      labelPeriode: berandaKabidMobileService.labelPeriode(filterLaporanGPMKabidMobile.value.periode)
    }
  });
};

// ─────────────────────────────────────────────────────────────
// METODE ADMIN: KELOLA PENGGUNA & MASTER PASAR / WILAYAH
// ─────────────────────────────────────────────────────────────
const muatSemuaPengguna = async () => {
  try {
    daftarSemuaPengguna.value = await penggunaMobileService.ambilSemuaPengguna();
  } catch (e) {
    console.warn('Gagal memuat daftar pengguna dari Supabase:', e);
    daftarSemuaPengguna.value = [];
  }
  try {
    daftarKecamatan.value = await masterDataMobileService.ambilDaftarKecamatan();
  } catch { /* abaikan */ }
};

const tambahPenggunaBaru = async () => {
  if (!formPenggunaBaru.value.nama.trim() || !formPenggunaBaru.value.username.trim() || !formPenggunaBaru.value.kata_sandi) {
    alert('Nama lengkap, nama pengguna, dan kata sandi wajib diisi!');
    return;
  }
  if (formPenggunaBaru.value.kata_sandi.length < 8) {
    alert('Kata sandi awal pengguna minimal 8 karakter demi keamanan!');
    return;
  }
  try {
    await penggunaMobileService.adminTambahPengguna(userAktif.value?.id || '', formPenggunaBaru.value);
    modalTambahUserBuka.value = false;
    formPenggunaBaru.value = {
      nama: '',
      username: '',
      email: '',
      kata_sandi: '',
      peran: 'Staf',
      bidang: 'Bidang Cadangan dan Distribusi Pangan'
    };
    await muatSemuaPengguna();
    alert('✅ Pengguna baru resmi ditambahkan ke sistem!');
  } catch (e: any) {
    alert('Gagal menambah pengguna: ' + e.message);
  }
};

const bukaModalResetSandi = (user: AkunPengguna) => {
  targetResetUser.value = user;
  inputSandiResetBaru.value = '';
  konfirmasiSandiResetBaru.value = '';
  modalResetSandiBuka.value = true;
};

const eksekusiResetSandi = async () => {
  if (!targetResetUser.value) return;
  if (!inputSandiResetBaru.value || inputSandiResetBaru.value.length < 8) {
    alert('Kata sandi baru minimal 8 karakter!');
    return;
  }
  if (inputSandiResetBaru.value !== konfirmasiSandiResetBaru.value) {
    alert('Konfirmasi kata sandi tidak cocok!');
    return;
  }
  try {
    await penggunaMobileService.adminResetPassword(
      userAktif.value?.id || '',
      targetResetUser.value.id,
      inputSandiResetBaru.value
    );
    modalResetSandiBuka.value = false;
    await muatSemuaPengguna();
    alert(`✅ Kata sandi untuk "${targetResetUser.value.nama}" berhasil diperbarui!`);
  } catch (e: any) {
    alert('Gagal mereset kata sandi: ' + e.message);
  }
};

const bukaModalUbahUsername = (user: AkunPengguna) => {
  targetUbahUsername.value = user;
  inputUsernameBaru.value = user.username;
  modalUbahUsernameBuka.value = true;
};

const eksekusiUbahUsername = async () => {
  if (!targetUbahUsername.value) return;
  const baru = inputUsernameBaru.value.trim().toLowerCase();
  if (!baru) {
    alert('Nama pengguna baru tidak boleh kosong!');
    return;
  }
  try {
    await penggunaMobileService.adminUbahUsername(
      userAktif.value?.id || '',
      targetUbahUsername.value.id,
      baru
    );
    modalUbahUsernameBuka.value = false;
    await muatSemuaPengguna();
    alert(`✅ Nama pengguna berhasil diperbarui menjadi "${baru}"!`);
  } catch (e: any) {
    alert('Gagal mengubah nama pengguna: ' + e.message);
  }
};

const bukaModalUbahEmail = (user: AkunPengguna) => {
  targetUbahEmail.value = user;
  inputEmailBaru.value = user.email || `${user.username}@manado.go.id`;
  modalUbahEmailBuka.value = true;
};

const eksekusiUbahEmail = async () => {
  if (!targetUbahEmail.value) return;
  const baru = inputEmailBaru.value.trim().toLowerCase();
  if (!baru) {
    alert('Alamat surel baru tidak boleh kosong!');
    return;
  }
  try {
    await penggunaMobileService.adminUbahEmail(
      userAktif.value?.id || '',
      targetUbahEmail.value.id,
      baru
    );
    modalUbahEmailBuka.value = false;
    await muatSemuaPengguna();
    alert(`✅ Surel berhasil diperbarui menjadi "${baru}"!`);
  } catch (e: any) {
    alert('Gagal mengubah surel: ' + e.message);
  }
};

const bukaModalUbahProfilUser = (user: AkunPengguna) => {
  targetUbahProfilUser.value = user;
  inputNamaProfilBaru.value = user.nama || '';
  inputBidangProfilBaru.value = user.bidang || 'Bidang Cadangan dan Distribusi Pangan';
  modalUbahProfilUserBuka.value = true;
};

const eksekusiUbahProfilUser = async () => {
  if (!targetUbahProfilUser.value) return;
  const namaBaru = inputNamaProfilBaru.value.trim();
  if (!namaBaru) {
    alert('Nama lengkap tidak boleh kosong!');
    return;
  }
  try {
    const hasil = await penggunaMobileService.adminUbahProfil(
      userAktif.value?.id || '',
      targetUbahProfilUser.value.id,
      { nama: namaBaru, bidang: inputBidangProfilBaru.value.trim() }
    );
    if (String(targetUbahProfilUser.value.id) === String(userAktif.value?.id) && userAktif.value) {
      userAktif.value = { ...userAktif.value, nama: hasil.nama, bidang: hasil.bidang };
    }
    modalUbahProfilUserBuka.value = false;
    await muatSemuaPengguna();
    alert(`✅ Profil "${hasil.nama}" berhasil diperbarui!`);
  } catch (e: any) {
    alert('Gagal mengubah profil: ' + e.message);
  }
};

const ringkasanBerandaAdminMobile = computed(() =>
  berandaAdminMobileService.hitungRingkasanSistem({
    daftarPengguna: daftarSemuaPengguna.value,
    daftarMasterKomoditas: daftarMasterKomoditas.value,
    daftarSatuan: daftarSatuan.value,
    daftarPasarLengkap: daftarPasarLengkap.value,
    daftarKecamatan: daftarKecamatan.value,
    daftarHarga: semuaKomoditas.value,
    daftarPengajuan: daftarPengajuanHargaMobile.value,
    daftarAcaraGPM: semuaAcaraGPM.value,
    waktuSekarangMs: waktuSekarangGPMMs.value
  })
);

const daftarPenggunaTerfilterMobile = computed(() => {
  const q = filterCariPenggunaMobile.value.trim().toLowerCase();
  return daftarSemuaPengguna.value.filter((u) => {
    if (filterPeranPenggunaMobile.value !== 'Semua' && u.peran !== filterPeranPenggunaMobile.value) return false;
    if (q && !`${u.nama || ''} ${u.username || ''} ${u.email || ''} ${u.bidang || ''}`.toLowerCase().includes(q)) return false;
    return true;
  });
});

const berhasilLoginMobile = ref(false);
const filterKategoriMasterKomMobile = ref('Semua');
const halamanMasterKomMobile = ref(1);
const halamanCekGpmMobile = ref(1);
// // Modul: Pengelola Halaman Terpusat Mobile (Semua Daftar Panjang Berpaginasi Rapi)
const petaHalamanMobile = ref<Record<string, number>>({});
const pagMobile = <T>(kunci: string, daftar: T[], perHalaman: number = 5) =>
  paginasiAdminMobileService.paginasi(daftar, petaHalamanMobile.value[kunci] || 1, perHalaman);
const aturHalMobile = (kunci: string, hal: number) => {
  petaHalamanMobile.value = { ...petaHalamanMobile.value, [kunci]: hal };
};

const pendaftarGPMTerfilterMobile = computed(() => {
  const q = cariAntreanMobile.value.toLowerCase().trim();
  if (!q) return pendaftarGPMList.value;
  return pendaftarGPMList.value.filter((i: any) => (
    (i.nama_pendaftar || '').toLowerCase().includes(q) ||
    String(i.nik || '').toLowerCase().includes(q) ||
    (i.nomor_telepon || '').includes(q) ||
    (i.kode_barcode || '').toLowerCase().includes(q) ||
    String(i.nomor_antrean || '').includes(q)
  ));
});

const grupKomoditasTerfilterMobile = computed(() => {
  const q = cariMasterKomoditasMobile.value.trim().toLowerCase();
  const kat = filterKategoriMasterKomMobile.value;
  return grupKomoditasDropdownMobile.value
    .map((g) => ({
      ...g,
      items: g.items.filter((k) => {
        if (kat !== 'Semua' && String(k.kategori || '').toLowerCase() !== kat.toLowerCase()) return false;
        if (!q) return true;
        return `${g.kelompok} ${k.nama_komoditas} ${k.kategori} ${k.kata_kunci || ''}`.toLowerCase().includes(q);
      })
    }))
    .filter((g) => g.items.length > 0);
});

const hasilPaginasiMasterKomMobile = computed(() =>
  paginasiAdminMobileService.paginasi(grupKomoditasTerfilterMobile.value, halamanMasterKomMobile.value, 4)
);

const ringkasanGlobalCekGpmMobile = computed(() =>
  paginasiAdminMobileService.ringkasAgendaGPM(daftarRekapGPMKadisReaktif.value)
);

const daftarCekGpmTerfilterMobile = computed(() => {
  const f = filterCekGpmMobile.value;
  const q = f.pencarian.trim().toLowerCase();
  return gpmMobileService
    .saringAcaraRentangTanggal(daftarRekapGPMKadisReaktif.value, f.tanggalMulai, f.tanggalAkhir)
    .filter((g) => {
      if (f.kecamatan !== 'Semua' && g.kecamatan !== f.kecamatan) return false;
      if (f.status === 'Aktif' && String(g.status || '').toLowerCase() !== 'aktif') return false;
      if (f.status === 'Selesai' && String(g.status || '').toLowerCase() === 'aktif') return false;
      if (q && !`${g.nama_acara || ''} ${g.lokasi || ''} ${g.kecamatan || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
});

const unduhBanyakCekGpmMobile = async () => {
  const target = daftarCekGpmTerfilterMobile.value;
  if (target.length === 0) {
    alert('Tidak ada kegiatan GPM yang sesuai filter untuk diunduh.');
    return;
  }
  sedangEksporBanyakCekGpmMobile.value = true;
  try {
    const petaPendaftar: Record<string, any[]> = {};
    await Promise.all(
      target.map(async (acara) => {
        let list = detailRiwayatPendaftar.value[String(acara.id)];
        if (!list) {
          try {
            const res = await gpmMobileService.ambilPendaftarAcara(String(acara.id));
            list = res.data || [];
            detailRiwayatPendaftar.value[String(acara.id)] = list;
          } catch {
            list = [];
          }
        }
        petaPendaftar[String(acara.id)] = list;
      })
    );
    gpmMobileService.eksporBanyakAcaraKeExcel(target, petaPendaftar, {
      penandatangan: ambilInfoPenandatanganMobile(peranAktif.value === 'Kabid' ? 'Kabid' : 'Kadis'),
      tanggalMulai: filterCekGpmMobile.value.tanggalMulai,
      tanggalAkhir: filterCekGpmMobile.value.tanggalAkhir,
      judulDokumen: filterCekGpmMobile.value.status === 'Selesai'
        ? 'REKAPITULASI RIWAYAT KEGIATAN GERAKAN PANGAN MURAH (GPM)'
        : 'REKAPITULASI KEGIATAN AKTIF GERAKAN PANGAN MURAH (GPM)'
    });
  } catch (err: any) {
    alert('Gagal mengunduh Excel: ' + (err?.message || 'Terjadi kesalahan'));
  } finally {
    sedangEksporBanyakCekGpmMobile.value = false;
  }
};

const hasilPaginasiCekGpmMobile = computed(() =>
  paginasiAdminMobileService.paginasi(daftarCekGpmTerfilterMobile.value, halamanCekGpmMobile.value, 3)
);

const ringkasanCekGpmMobile = computed(() =>
  paginasiAdminMobileService.ringkasAgendaGPM(daftarCekGpmTerfilterMobile.value)
);

const bukaModalUbahKuotaDariCekGpmMobile = (acaraId: string) => {
  const target = semuaAcaraGPM.value.find((a) => String(a.id) === String(acaraId));
  if (target) {
    bukaModalUbahKuotaMobile(target);
  }
};

const eksekusiUbahPeran = async (user: AkunPengguna, peranBaru: string) => {
  const ok = confirm(`Ubah peran hak akses "${user.nama}" menjadi "${peranBaru}"?`);
  if (!ok) return;
  try {
    await penggunaMobileService.adminUbahPeran(
      userAktif.value?.id || '',
      user.id,
      peranBaru
    );
    await muatSemuaPengguna();
    alert(`✅ Hak akses ${user.nama} berhasil diubah menjadi ${peranBaru}.`);
  } catch (e: any) {
    alert('Gagal mengubah peran: ' + e.message);
  }
};

const eksekusiHapusUser = async (user: AkunPengguna) => {
  if (userAktif.value?.id === user.id) {
    alert('Akses Ditolak: Anda tidak dapat menghapus akun Anda sendiri.');
    return;
  }
  const ok = confirm(`Apakah Anda yakin ingin menghapus akun "${user.nama}" (${user.username})?\nTindakan ini tidak dapat dibatalkan.`);
  if (!ok) return;
  try {
    await penggunaMobileService.adminHapusPengguna(
      userAktif.value?.id || '',
      user.id
    );
    await muatSemuaPengguna();
    alert(`🗑️ Akun "${user.nama}" berhasil dihapus.`);
  } catch (e: any) {
    alert('Gagal menghapus akun: ' + e.message);
  }
};

const mulaiEditMasterKomoditasMobile = (item: ItemMasterKomoditas) => {
  komoditasMasterDieditMobile.value = { id: item.id, nama_komoditas: item.nama_komoditas };
  modeIndukBaruMobile.value = false;
  formKomoditasMasterMobile.value = {
    kelompok_komoditas: item.kelompok_komoditas || '',
    nama_komoditas: item.nama_komoditas || '',
    kategori: item.kategori || 'Bahan Pokok',
    satuan_bawaan: item.satuan_bawaan || daftarSatuan.value[0] || '1 KG',
    kata_kunci: item.kata_kunci || '',
    prioritas_tampil: masterDataMobileService.normalisasiNilaiUrutanTampil(item.prioritas_tampil)
  };
  const el = document.getElementById('form-master-komoditas-mobile');
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

const batalEditMasterKomoditasMobile = () => {
  komoditasMasterDieditMobile.value = null;
  modeIndukBaruMobile.value = false;
  formKomoditasMasterMobile.value = {
    kelompok_komoditas: '',
    nama_komoditas: '',
    kategori: 'Bahan Pokok',
    satuan_bawaan: daftarSatuan.value[0] || '1 KG',
    kata_kunci: '',
    prioritas_tampil: 50
  };
};

const tambahMasterKomoditasBaru = async () => {
  if (!formKomoditasMasterMobile.value.nama_komoditas.trim()) {
    alert('Nama varian komoditas wajib diisi!');
    return;
  }
  try {
    const namaTersimpan = formKomoditasMasterMobile.value.nama_komoditas.trim();
    if (komoditasMasterDieditMobile.value) {
      daftarMasterKomoditas.value = await masterDataMobileService.perbaruiKomoditas(
        komoditasMasterDieditMobile.value.id || komoditasMasterDieditMobile.value.nama_komoditas,
        formKomoditasMasterMobile.value,
        komoditasMasterDieditMobile.value.nama_komoditas
      );
      daftarIndukKomoditasMobile.value = await masterDataMobileService.ambilDaftarIndukKomoditas(daftarMasterKomoditas.value);
      batalEditMasterKomoditasMobile();
      await muatData(true);
      tampilkanPesanSuksesMobile(`✅ Master Komoditas "${namaTersimpan}" diperbarui & disinkronkan ke data harga!`);
    } else {
      daftarMasterKomoditas.value = await masterDataMobileService.tambahKomoditas(formKomoditasMasterMobile.value);
      daftarIndukKomoditasMobile.value = await masterDataMobileService.ambilDaftarIndukKomoditas(daftarMasterKomoditas.value);
      modeIndukBaruMobile.value = false;
      formKomoditasMasterMobile.value = {
        kelompok_komoditas: formKomoditasMasterMobile.value.kelompok_komoditas,
        nama_komoditas: '',
        kategori: formKomoditasMasterMobile.value.kategori,
        satuan_bawaan: formKomoditasMasterMobile.value.satuan_bawaan || daftarSatuan.value[0] || '1 KG',
        kata_kunci: '',
        prioritas_tampil: 50
      };
      tampilkanPesanSuksesMobile(`✅ Master Komoditas "${namaTersimpan}" berhasil disimpan!`);
    }
  } catch (e: any) {
    alert(e?.message || 'Gagal menyimpan master komoditas.');
  }
};

const hapusMasterKomoditas = async (nama: string) => {
  const jumlahTerkait = semuaKomoditas.value.filter(
    (h: any) => String(h.nama_komoditas || '').trim().toLowerCase() === String(nama || '').trim().toLowerCase()
  ).length;
  const pesan = jumlahTerkait > 0
    ? `⚠️ Perhatian: Komoditas "${nama}" masih memiliki ${jumlahTerkait} catatan harga pasar.\n\nMenghapus dari Master hanya menghapus dari daftar pilihan baru (arsip riwayat harga tetap aman). Lanjutkan?`
    : `Hapus komoditas "${nama}" dari Master Komoditas resmi?`;
  if (!confirm(pesan)) return;
  try {
    daftarMasterKomoditas.value = await masterDataMobileService.hapusKomoditas(nama);
    daftarIndukKomoditasMobile.value = await masterDataMobileService.ambilDaftarIndukKomoditas(daftarMasterKomoditas.value);
    if (komoditasMasterDieditMobile.value?.nama_komoditas === nama) {
      batalEditMasterKomoditasMobile();
    }
  } catch (e: any) {
    alert(e?.message || 'Gagal menghapus master komoditas.');
  }
};

const cetakPendaftarAcaraMobile = (acara: any) => {
  if (!acara) return;
  const targetPeran = peranAktif.value === 'Kabid' ? 'Kabid' : 'Kadis';
  const infoPejabat = ambilInfoPenandatanganMobile(targetPeran);
  laporanMobileService.cetakLaporanPendaftarGPMPDF(acara, pendaftarAcaraMobileTersaring.value, {
    penandatangan: { nama: infoPejabat.nama, nip: infoPejabat.nip },
    jabatanPenandatangan: infoPejabat.jabatan
  });
};

const tambahSatuanBaru = async () => {
  if (!inputSatuanBaru.value.trim()) return;
  try {
    const resmi = masterDataMobileService.formatSatuanPerSatu(inputSatuanBaru.value.trim());
    daftarSatuan.value = await masterDataMobileService.tambahSatuan(inputSatuanBaru.value.trim());
    inputSatuanBaru.value = '';
    alert(`✅ Master Satuan "${resmi}" berhasil disimpan!`);
  } catch (e: any) {
    alert(e?.message || 'Gagal menambahkan satuan.');
  }
};

const hapusSatuan = async (nama: string) => {
  const ok = confirm(`Hapus satuan "${nama}" dari Master Satuan?`);
  if (!ok) return;
  try {
    daftarSatuan.value = await masterDataMobileService.hapusSatuan(nama);
  } catch (e: any) {
    alert(e?.message || 'Gagal menghapus satuan.');
  }
};

const handleDataPasarBerubahMobile = (daftarBaru: ItemMasterPasar[]) => {
  const aman = Array.isArray(daftarBaru) ? daftarBaru : [];
  daftarPasarLengkap.value = aman;
  daftarPasar.value = aman.map((p) => p.nama_pasar);
};

const tampilkanPesanSuksesMobile = (pesan: string) => {
  pesanSuksesMobile.value = pesan;
  setTimeout(() => { pesanSuksesMobile.value = ''; }, 4500);
};

const lihatHargaDariDaftarPasarMobile = (namaPasar: string) => {
  kategoriAktif.value = 'Semua';
  kelompokAktifPublik.value = 'Semua';
  varianAktifPublik.value = 'Semua';
  kataKunciPencarian.value = '';
  const kecPasar = petaPasarKecamatanPublik.value.get(String(namaPasar || '').toLowerCase().trim()) || 'Semua';
  kecamatanAktifPublik.value = kecPasar;
  pasarTerpilihPublik.value = namaPasar ? [namaPasar] : [];
  tabAktif.value = 'harga';
};

const tambahKecamatanBaru = async () => {
  if (!inputKecamatanBaru.value.trim()) return;
  try {
    daftarKecamatan.value = await masterDataMobileService.tambahKecamatan(inputKecamatanBaru.value.trim());
    inputKecamatanBaru.value = '';
    alert('✅ Kecamatan baru berhasil disimpan!');
  } catch (e: any) {
    alert(e?.message || 'Gagal menambahkan kecamatan.');
  }
};

const hapusKecamatan = async (nama: string) => {
  const ok = confirm(`Hapus kecamatan "${nama}"?`);
  if (!ok) return;
  try {
    daftarKecamatan.value = await masterDataMobileService.hapusKecamatan(nama);
  } catch (e: any) {
    alert(e?.message || 'Gagal menghapus kecamatan.');
  }
};

// ─────────────────────────────────────────────────────────────
// METODE KADIS: GRAFIK PANGAN & REKAPITULASI EKSEKUTIF GPM (100% DATA RIIL)
// ─────────────────────────────────────────────────────────────
const muatTrenKadis = async () => {
  const pilihan = pilihanKomoditasKadisMobile.value;
  if (pilihan.semuaNamaValid.length > 0 && (!komoditasTren.value || !pilihan.semuaNamaValid.includes(komoditasTren.value))) {
    komoditasTren.value = pilihan.komoditasDefaultTerbaik;
  } else if (pilihan.semuaNamaValid.length === 0) {
    komoditasTren.value = '';
  }

  aturHalMobile('kadis-tren-log', 1);
  sedangMuatTrenMobile.value = true;
  try {
    dataTren.value = await laporanMobileService.ambilDataTrenKomoditas(
      komoditasTren.value,
      periodeTren.value,
      pasarTren.value,
      semuaKomoditas.value,
      daftarMasterKomoditas.value
    );
  } catch (err) {
    console.error('Gagal memuat tren grafik pangan Kadis mobile:', err);
    dataTren.value = null;
  } finally {
    sedangMuatTrenMobile.value = false;
  }
};

const muatRekapGPMKadis = () => {
  if (semuaAcaraGPM.value.length > 0) {
    daftarRekapGPMKadis.value = semuaAcaraGPM.value.map(a => {
      const st = jadwalGPMMobileService.hitungStatusOperasional(a, waktuSekarangGPMMs.value);
      return {
        id: a.id,
        nama_acara: a.nama_acara,
        lokasi: a.lokasi,
        kecamatan: a.kecamatan || '-',
        tanggal: a.tanggal,
        target_kuota: st.kuotaMaks,
        terdaftar: st.terisi,
        terlayani: st.totalHadir,
        status: st.sudahBerakhir ? 'Selesai' : 'Aktif',
        komoditas_tersedia: a.komoditas_tersedia || '-'
      };
    });
  } else {
    daftarRekapGPMKadis.value = [];
  }
};

const bukaDetailWargaMobile = async (acara: any) => {
  modalDetailWargaMobile.value = {
    buka: true,
    acara,
    pencarian: ''
  };
  if (acara?.id) {
    try {
      const res = await gpmMobileService.ambilPendaftarAcara(String(acara.id));
      detailRiwayatPendaftar.value[String(acara.id)] = res.data || [];
    } catch { /* abaikan */ }
  }
};

const unduhRekapAcaraMobile = async (acara: any) => {
  if (!acara) return;
  try {
    let pendaftar = detailRiwayatPendaftar.value[String(acara.id)];
    if (!pendaftar) {
      const res = await gpmMobileService.ambilPendaftarAcara(String(acara.id));
      pendaftar = res.data || [];
      detailRiwayatPendaftar.value[String(acara.id)] = pendaftar;
    }
    gpmMobileService.eksporKeExcel(
      acara,
      pendaftar,
      ambilInfoPenandatanganMobile(peranAktif.value === 'Kabid' ? 'Kabid' : 'Kadis')
    );
  } catch (err: any) {
    alert('Gagal mengunduh Excel: ' + (err?.message || 'Terjadi kesalahan'));
  }
};

const bukaGrafikKomoditasKadisMobile = (namaKomoditas: string) => {
  if (namaKomoditas) {
    komoditasTren.value = namaKomoditas;
  }
  pasarTren.value = 'Semua';
  menuPetugas.value = 'grafik-pangan';
  muatTrenKadis();
};

const unduhTrenHargaKadisMobile = () => {
  const infoKadis = ambilInfoPenandatanganMobile('Kadis');
  laporanMobileService.eksporTrenHargaExcel(dataTren.value, {
    penandatangan: { nama: infoKadis.nama, nip: infoKadis.nip },
    jabatanPenandatangan: infoKadis.jabatan
  });
};

const cetakTrenHargaKadisMobile = () => {
  const infoKadis = ambilInfoPenandatanganMobile('Kadis');
  laporanMobileService.cetakTrenHargaPDF(dataTren.value, {
    penandatangan: { nama: infoKadis.nama, nip: infoKadis.nip },
    jabatanPenandatangan: infoKadis.jabatan
  });
};

const unduhLaporanGPMKadisMobile = () => {
  const infoKadis = ambilInfoPenandatanganMobile('Kadis');
  laporanMobileService.eksporLaporanGPMExcel(daftarLaporanGPMKadisTerfilterMobile.value, {
    penandatangan: { nama: infoKadis.nama, nip: infoKadis.nip },
    jabatanPenandatangan: infoKadis.jabatan,
    filter: {
      ...filterLaporanGPMKadisMobile.value,
      labelPeriode: berandaKadisMobileService.labelPeriode(filterLaporanGPMKadisMobile.value.periode)
    }
  });
};

const cetakLaporanGPMKadisMobile = () => {
  const infoKadis = ambilInfoPenandatanganMobile('Kadis');
  laporanMobileService.cetakLaporanGPMPDF(daftarLaporanGPMKadisTerfilterMobile.value, {
    penandatangan: { nama: infoKadis.nama, nip: infoKadis.nip },
    jabatanPenandatangan: infoKadis.jabatan,
    filter: {
      ...filterLaporanGPMKadisMobile.value,
      labelPeriode: berandaKadisMobileService.labelPeriode(filterLaporanGPMKadisMobile.value.periode)
    }
  });
};

const unduhLaporanHargaKadisMobile = () => {
  if (!laporanHargaKadisSudahGenerateMobile.value) {
    alert('Silakan pilih filter dan tekan tombol "Generate Laporan" terlebih dahulu.');
    return;
  }
  const infoKadis = ambilInfoPenandatanganMobile('Kadis');
  laporanMobileService.eksporLaporanHargaExcel(daftarHargaTerbitKadisTerfilterMobile.value, {
    penandatangan: { nama: infoKadis.nama, nip: infoKadis.nip },
    jabatanPenandatangan: infoKadis.jabatan,
    filter: {
      ...(snapshotFilterLaporanHargaKadisMobile.value || filterLaporanHargaKadisMobile.value),
      status: 'Terbit'
    }
  });
};

const cetakLaporanHargaKadisMobile = () => {
  if (!laporanHargaKadisSudahGenerateMobile.value) {
    alert('Silakan pilih filter dan tekan tombol "Generate Laporan" terlebih dahulu.');
    return;
  }
  const infoKadis = ambilInfoPenandatanganMobile('Kadis');
  laporanMobileService.cetakLaporanHargaPDF(daftarHargaTerbitKadisTerfilterMobile.value, {
    penandatangan: { nama: infoKadis.nama, nip: infoKadis.nip },
    jabatanPenandatangan: infoKadis.jabatan,
    filter: {
      ...(snapshotFilterLaporanHargaKadisMobile.value || filterLaporanHargaKadisMobile.value),
      status: 'Terbit'
    }
  });
};

const _unduhLaporanEksekutifGPM = () => {
  unduhLaporanGPMKadisMobile();
};

const pilihFotoDariPerangkat = () => {
  inputFotoMobileRef.value?.click();
};

const handlePilihBerkasFotoMobile = (e: Event) => {
  const target = e.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    alert('Format berkas harus berupa gambar (JPG, PNG, atau WebP)!');
    return;
  }
  if (file.size > 2 * 1024 * 1024) {
    alert('Ukuran berkas foto maksimal 2 MB!');
    return;
  }
  const reader = new FileReader();
  reader.onload = (uploadEvt) => {
    const base64 = uploadEvt.target?.result as string;
    if (base64) {
      inputFotoProfilUrl.value = base64;
    }
  };
  reader.readAsDataURL(file);
};

const muatNotifikasiDinamisMobile = () => {
  const notifs: NotifMobileItem[] = [];
  const itemsHarga = semuaKomoditas.value || [];
  const gpmSelesai = semuaRiwayatGPMPublik.value;
  const gpmAktifList = semuaAcaraGPMAktif.value;

  if (isKabid.value) {
    const batchCount = daftarPengajuanDiajukanMobile.value.length;
    if (batchCount > 0) {
      notifs.push({
        id: 'notif-kabid-draft',
        judul: '📝 Verifikasi Harga Pangan',
        pesan: `Terdapat ${batchCount} pengajuan harga pangan dari Staf menunggu verifikasi Anda.`,
        waktu: 'Terkini',
        target: 'verif-harga'
      });
    }
    if (gpmSelesai.length > 0) {
      notifs.push({
        id: 'notif-kabid-gpm',
        judul: '🌾 GPM Terarsip',
        pesan: `Kegiatan "${gpmSelesai[0].nama_acara}" telah selesai & terarsip (${gpmSelesai[0].statusOperasional.terisi} pendaftar).`,
        waktu: 'Terkini',
        target: 'kelola-gpm'
      });
    }
  }

  if (isKadis.value) {
    const terbitKadisCount = itemsHarga.filter((i: any) => (i.status || '').toLowerCase() === 'terbit').length;
    if (gpmSelesai.length > 0) {
      const satuanNotif = String(gpmSelesai[0].mode_penerima || 'individu').toLowerCase() === 'keluarga' ? 'KK' : 'warga';
      notifs.push({
        id: 'notif-kadis-gpm-selesai',
        judul: '📊 Laporan Pelaksanaan GPM',
        pesan: `Kegiatan "${gpmSelesai[0].nama_acara}" selesai dengan ${gpmSelesai[0].statusOperasional.totalHadir} ${satuanNotif} terlayani dari ${gpmSelesai[0].statusOperasional.terisi} pendaftar.`,
        waktu: 'Terkini',
        target: 'laporan-gpm'
      });
    }
    notifs.push({
      id: 'notif-kadis-tren',
      judul: '📈 Pemantauan Harga Terbit',
      pesan: `${terbitKadisCount} harga komoditas terverifikasi aktif dipantau pada Grafik Pangan & Laporan Eksekutif.`,
      waktu: 'Terkini',
      target: 'grafik-pangan'
    });
  }

  if (isStaf.value) {
    const ditolakList = berandaStafMobileService.ambilDitolakAktif(daftarPengajuanHargaMobile.value);
    if (ditolakList.length > 0) {
      notifs.push({
        id: 'notif-staf-ditolak',
        judul: '⚠️ Pengajuan Perlu Revisi',
        pesan: `${ditolakList.length} pengajuan (${ditolakList[0].nama_pasar}) ditolak Kepala Bidang. Ketuk untuk perbaiki.`,
        waktu: 'Perlu Tindakan',
        target: 'input-harga-daftar'
      });
    }
    const draftBatchCount = daftarPengajuanHargaMobile.value.filter((p) => p.status === 'Draft').length;
    if (draftBatchCount > 0) {
      notifs.push({
        id: 'notif-staf-draft',
        judul: '📝 Draf Pengajuan Tersimpan',
        pesan: `Anda memiliki ${draftBatchCount} Draf pengajuan harga belum dikirim ke Kepala Bidang.`,
        waktu: 'Draf',
        target: 'input-harga-daftar'
      });
    }
    const terbitCount = itemsHarga.filter((i: any) => (i.status || '').toLowerCase() === 'terbit').length;
    const batchMenunggu = daftarPengajuanDiajukanMobile.value.length;
    notifs.push({
      id: 'notif-staf-status',
      judul: '📢 Status Publikasi Komoditas',
      pesan: `${terbitCount} komoditas terbit.${batchMenunggu > 0 ? ` ${batchMenunggu} pengajuan harga pangan menunggu verifikasi Kepala Bidang.` : ' Tidak ada pengajuan tertunda.'}`,
      waktu: 'Terkini',
      target: 'input-harga-daftar'
    });
    if (gpmAktifList.length > 0) {
      notifs.push({
        id: 'notif-staf-gpm-aktif',
        judul: '🎫 Pelaksanaan GPM Aktif',
        pesan: `${gpmAktifList[0].nama_acara} siap melayani verifikasi tiket warga (Sisa ${gpmAktifList[0].statusOperasional.sisaKuota} kuota).`,
        waktu: 'Hari ini',
        target: 'kelola-gpm'
      });
    }
  }

  if (isAdmin.value) {
    notifs.push({
      id: 'notif-admin-supervisi',
      judul: '🛡️ Pengawasan Sistem & Akun',
      pesan: `Sistem mencatat ${daftarSemuaPengguna.value.length} akun kedinasan dan ${semuaAcaraGPM.value.length} agenda GPM.`,
      waktu: 'Terkini',
      target: 'kelola-user'
    });
  }

  daftarNotifMobile.value = notifs;
};

const bukaNotifTarget = (target?: string) => {
  if (target) {
    if (target === 'input-harga-daftar') {
      if (isSuperadmin.value) {
        subTabVerifKabidMobile.value = 'antrean';
        menuPetugas.value = 'verif-harga';
      } else {
        subTabPengajuanStafMobile.value = 'daftar';
        menuPetugas.value = 'input-harga';
      }
    } else if (target === 'cek-gpm' && isSuperadmin.value) {
      menuPetugas.value = 'kelola-gpm';
    } else {
      menuPetugas.value = target;
    }
  }
  modalNotifMobileBuka.value = false;
};

const lebarSvgTrenMobile = (titikData: any[]) => {
  const n = Array.isArray(titikData) ? titikData.length : 0;
  return Math.max(500, n * 56);
};

const hitungKoordinatTitik = (titikData: any[]) => {
  if (!titikData || titikData.length === 0) return [];
  const totalW = lebarSvgTrenMobile(titikData);
  const padL = 74;
  const padR = 26;
  const plotW = totalW - padL - padR;

  if (titikData.length === 1) {
    const d = titikData[0];
    return [{
      x: Math.round(padL + plotW / 2),
      y: 105,
      harga: d.harga,
      tanggal: d.tanggal,
      pasar: d.pasar
    }];
  }
  const hargaList = titikData.map((d) => Number(d.harga) || 0);
  const min = Math.min(...hargaList);
  const max = Math.max(...hargaList);
  const range = max === min ? 1 : max - min;
  const count = titikData.length;
  const stepX = plotW / (count - 1);

  return titikData.map((d, i) => {
    const x = Math.round(padL + i * stepX);
    // Selaras penuh dengan gridline y=30 (hargaTertinggi) s/d y=180 (hargaTerendah)
    const y = max === min ? 105 : Math.round(180 - (((Number(d.harga) || 0) - min) / range) * 150);
    return {
      x,
      y,
      harga: d.harga,
      tanggal: d.tanggal,
      pasar: d.pasar
    };
  });
};

const hitungTitikSVG = (titikData: any[]) => {
  const coords = hitungKoordinatTitik(titikData);
  return coords.map(c => `${c.x},${c.y}`).join(' ');
};

// ─────────────────────────────────────────────────────────────
// METODE PROFIL PRIBADI & GANTI KATA SANDI MANDIRI
// ─────────────────────────────────────────────────────────────
const bukaModalProfil = () => {
  formSandiMandiri.value = { sandiLama: '', sandiBaru: '', konfirmasi: '' };
  inputFotoProfilUrl.value = userAktif.value?.foto_profil || '';
  modalProfilBuka.value = true;
};

const eksekusiGantiSandiMandiri = async () => {
  if (!userAktif.value) return;
  if (!formSandiMandiri.value.sandiLama) {
    alert('Kata sandi lama wajib diisi!');
    return;
  }
  if (formSandiMandiri.value.sandiBaru.length < 8) {
    alert('Kata sandi baru minimal 8 karakter!');
    return;
  }
  if (formSandiMandiri.value.sandiBaru !== formSandiMandiri.value.konfirmasi) {
    alert('Konfirmasi kata sandi tidak cocok!');
    return;
  }
  try {
    await penggunaMobileService.ubahKataSandiPribadi(
      userAktif.value.id,
      formSandiMandiri.value.sandiLama,
      formSandiMandiri.value.sandiBaru
    );
    formSandiMandiri.value = { sandiLama: '', sandiBaru: '', konfirmasi: '' };
    modalProfilBuka.value = false;
    alert('✅ Kata sandi pribadi Anda berhasil diperbarui!');
  } catch (e: any) {
    alert('Gagal mengganti kata sandi: ' + e.message);
  }
};

const eksekusiGantiFotoProfil = () => {
  if (!userAktif.value) return;
  if (!inputFotoProfilUrl.value.trim()) {
    alert('URL foto profil tidak boleh kosong!');
    return;
  }
  penggunaMobileService.ubahFotoProfil(userAktif.value.id, inputFotoProfilUrl.value.trim());
  userAktif.value.foto_profil = inputFotoProfilUrl.value.trim();
  alert('✅ Foto profil berhasil diperbarui!');
};
</script>

<style scoped>
/* ===================================================================================
   STYLING MOBILE VIEW LENGKAP: PUBLIK, LOGIN, DAN PETUGAS (GAMBAR 2, 3, 4)
   =================================================================================== */

.mobile-page-container {
  background-color: #f8fafc;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

/* =======================================================
   1. LOGIN SCREEN MOBILE (SESUAI GAMBAR 4)
   ======================================================= */
.mobile-login-screen {
  min-height: 100vh;
  background: 
    linear-gradient(135deg, rgba(15, 23, 42, 0.45) 0%, rgba(30, 10, 10, 0.55) 100%),
    url('/login-bg.jpg') center/cover no-repeat;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: max(24px, env(safe-area-inset-top, 32px) + 24px) 16px max(24px, env(safe-area-inset-bottom, 20px)) 16px;
  position: relative;
}

.btn-back-to-public {
  position: absolute;
  top: max(16px, env(safe-area-inset-top, 28px) + 12px);
  left: 16px;
  background: #ffffff;
  color: #8b1e1e;
  border: 1px solid #fee2e2;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.06);
  padding: 8px 14px;
  border-radius: 6px;
  font-weight: 700;
  font-size: 0.8rem;
  z-index: 10;
}

.m-login-hint-badge {
  display: inline-block;
  background: rgba(255, 255, 255, 0.18);
  border: 1px solid rgba(255, 255, 255, 0.3);
  padding: 6px 12px;
  border-radius: 20px;
  font-size: 0.76rem;
  margin-top: 8px;
  color: #fff;
}

.mobile-login-card {
  background: linear-gradient(145deg, rgba(163, 29, 29, 0.94) 0%, rgba(130, 20, 20, 0.97) 100%);
  backdrop-filter: blur(12px);
  border-radius: 18px;
  padding: 28px 20px;
  color: #ffffff;
  border: 1px solid rgba(255, 255, 255, 0.18);
  box-shadow: 0 15px 35px rgba(80, 10, 10, 0.4);
}

.mobile-login-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 16px;
}

.mobile-login-logo{
  width: 40px;
  height: 40px;
  background: #ffffff;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 3px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
  flex-shrink: 0;
}

.mobile-logo-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.mobile-login-title {
  font-size: 1.15rem;
  font-weight: 800;
  margin: 0;
}

.mobile-login-subtitle {
  font-size: 0.7rem;
  letter-spacing: 0.8px;
  margin: 0;
  opacity: 0.85;
}

.mobile-welcome-text h3 {
  font-size: 1.3rem;
  font-weight: 800;
  margin: 0 0 4px 0;
}

.mobile-welcome-text p {
  font-size: 0.82rem;
  opacity: 0.85;
  margin: 0 0 20px 0;
}

.mobile-login-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.m-input-group label {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.5px;
  margin-bottom: 4px;
  display: block;
  opacity: 0.9;
}

.m-input-icon-box {
  display: flex;
  align-items: center;
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.25);
  border-radius: 8px;
  padding: 0 10px;
}

.m-input-icon-box input {
  flex: 1;
  background: transparent;
  border: none;
  outline: none;
  color: #ffffff;
  padding: 10px 8px;
  font-size: 0.85rem;
}

.m-input-icon-box input::placeholder {
  color: rgba(255, 255, 255, 0.55);
}

.btn-eye {
  background: none;
  border: none;
  color: rgba(255, 255, 255, 0.8);
  font-size: 0.9rem;
}

.m-options-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.78rem;
}

.m-remember {
  display: flex;
  align-items: center;
  gap: 6px;
  color: rgba(255, 255, 255, 0.9);
}

.m-forgot {
  color: rgba(255, 255, 255, 0.9);
  text-decoration: underline;
}

.btn-m-submit {
  background: linear-gradient(180deg, #c52222 0%, #9e1414 100%);
  color: #ffffff;
  border: none;
  padding: 12px;
  border-radius: 8px;
  font-weight: 800;
  font-size: 0.92rem;
  margin-top: 6px;
  box-shadow: 0 4px 14px rgba(80, 10, 10, 0.35);
}
.btn-m-submit:disabled {
  background: #9ca3af;
  box-shadow: none;
  cursor: not-allowed;
}

/* [CEK-06] Lockout alert mobile */
.m-lockout-alert {
  background: #7f1d1d;
  color: #fca5a5;
  border: 1px solid #dc2626;
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 0.82rem;
  text-align: center;
  margin-top: 4px;
}

/* =======================================================
   2. PETUGAS MOBILE SCREEN (SESUAI GAMBAR 3)
   ======================================================= */
.mobile-staff-module {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.mobile-staff-header {
  background: #ffffff;
  border-bottom: 1px solid #e5e7eb;
  padding-top: max(8px, env(safe-area-inset-top, 28px));
  position: relative;
  z-index: 9999;
  box-shadow: 0 2px 8px rgba(0,0,0,0.05);
}

.btn-cancel-edit-pill {
  margin-left: auto;
  background: #fee2e2;
  color: #dc2626;
  border: 1px solid #fca5a5;
  padding: 4px 10px;
  border-radius: 20px;
  font-size: 0.72rem;
  font-weight: 700;
  cursor: pointer;
}

.item-actions-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
}

.btn-mini-action {
  border: none;
  background: #f1f5f9;
  border-radius: 4px;
  padding: 3px 6px;
  font-size: 0.72rem;
  font-weight: 600;
  color: #475569;
  cursor: pointer;
}

.btn-mini-action.edit {
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
}

.btn-mini-action.delete {
  background: #fef2f2;
  color: #dc2626;
  border: 1px solid #fecaca;
}

.staff-header-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 14px 6px 14px;
  gap: 8px;
}

.staff-header-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
  min-width: 0;
}

.staff-brand-details {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.staff-brand-title-line {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.btn-server-status-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border-radius: 50%;
  border: 1px solid rgba(34, 197, 94, 0.25);
  background: rgba(34, 197, 94, 0.08);
  cursor: pointer;
  flex-shrink: 0;
  transition: transform 0.2s ease, background 0.2s ease;
}

.btn-server-status-pill:active {
  transform: scale(0.92);
}

.btn-server-status-pill.is-offline {
  border-color: rgba(239, 68, 68, 0.3);
  background: rgba(239, 68, 68, 0.1);
}

.btn-server-status-pill .status-pulse-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #22c55e;
  box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.6);
  animation: pulse-green 2.2s infinite;
}

.btn-server-status-pill.is-offline .status-pulse-dot {
  background: #ef4444;
  box-shadow: 0 0 0 2px rgba(239, 68, 68, 0.22);
  animation: none;
}

.staff-header-sub-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: nowrap;
  min-width: 0;
}

.staff-logo-box {
  width: 36px;
  height: 36px;
  background: #ffffff;
  border: 1.5px solid #8b1e1e;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2px;
  flex-shrink: 0;
}

.staff-logo-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.staff-header-name {
  font-size: 0.95rem;
  font-weight: 800;
  color: #111827;
  margin: 0;
  white-space: nowrap;
  letter-spacing: 0.2px;
}

.staff-header-sub {
  font-size: 0.72rem;
  color: #6b7280;
  margin: 0;
}

.staff-header-user {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.notif-bell-icon {
  position: relative;
  font-size: 1.1rem;
}

.red-dot {
  position: absolute;
  top: 0;
  right: 0;
  width: 7px;
  height: 7px;
  background-color: #dc2626;
  border-radius: 50%;
}

.staff-avatar-mini {
  width: 32px;
  height: 32px;
  background-color: #8b1e1e;
  color: #ffffff;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 0.85rem;
  cursor: pointer;
  flex-shrink: 0;
}

.btn-logout-mini {
  background: #fee2e2;
  color: #991b1b;
  border: 1px solid #fecaca;
  font-size: 0.75rem;
  font-weight: 700;
  padding: 6px 9px;
  border-radius: 6px;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  transition: all 0.15s ease;
}

.btn-logout-mini:active {
  background: #fca5a5;
  transform: scale(0.96);
}

.staff-segmented-bar {
  display: flex;
  padding: 6px 16px 10px 16px;
  gap: 8px;
}

.staff-segment-btn {
  flex: 1;
  padding: 8px;
  border-radius: 6px;
  border: 1px solid #d1d5db;
  background: #f9fafb;
  color: #374151;
  font-weight: 700;
  font-size: 0.82rem;
}

.staff-segment-btn.active {
  background: #8b1e1e;
  color: #ffffff;
  border-color: #8b1e1e;
}

.mobile-staff-content {
  --background: #f8fafc;
}

.staff-view-container {
  padding: 16px 14px 40px 14px;
}

.staff-heading-area {
  margin-bottom: 16px;
}

.staff-view-title {
  font-size: 1.4rem;
  font-weight: 800;
  color: #111827;
  margin: 0 0 6px 0;
}

.staff-view-desc {
  font-size: 0.8rem;
  color: #6b7280;
  margin: 0;
}

.staff-success-banner {
  background: #ecfdf5;
  color: #065f46;
  border: 1px solid #a7f3d0;
  padding: 8px 12px;
  border-radius: 8px;
  font-size: 0.82rem;
  font-weight: 600;
  margin-bottom: 14px;
}

.staff-form-panel {
  background: #ffffff;
  border: 1.5px solid #e2e8f0;
  border-radius: 14px;
  padding: 16px;
  margin-bottom: 20px;
}

.panel-title-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 16px;
}

.plus-icon-red {
  color: #8b1e1e;
  font-weight: 800;
  font-size: 1.2rem;
}

.panel-title-row h3 {
  font-size: 1rem;
  font-weight: 800;
  color: #111827;
  margin: 0;
}

.staff-entry-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.s-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.s-field label {
  font-size: 0.78rem;
  font-weight: 600;
  color: #374151;
}

.s-field input, .s-select-market {
  border: 1.5px solid #d1d5db;
  border-radius: 8px;
  padding: 9px 12px;
  font-size: 0.85rem;
  outline: none;
  background-color: #ffffff !important;
  color: #0f172a !important;
  -webkit-appearance: none;
  appearance: none;
}

.s-row-two {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 10px;
}

.s-row-two > *,
.m-fast-header-grid > *,
.m-filter-row-2 > *,
.m-cascade-row2 > * {
  min-width: 0;
}

.s-select-market {
  background-color: #ffffff;
  border-color: #fecaca;
}

.s-button-stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 6px;
}

.btn-publish-action {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background-color: #8b1e1e;
  color: #ffffff;
  border: none;
  padding: 11px;
  border-radius: 8px;
  font-weight: 700;
  font-size: 0.86rem;
}

.btn-draft-action {
  background: #f3f4f6;
  border: 1px solid #d1d5db;
  color: #4b5563;
  padding: 9px;
  border-radius: 8px;
  font-weight: 600;
  font-size: 0.8rem;
}

/* Panel Daftar Harga Stacked (Gambar 3) */
.staff-list-panel {
  background: #ffffff;
  border: 1.5px solid #e2e8f0;
  border-radius: 14px;
  padding: 16px;
}

.panel-heading-text {
  font-size: 1rem;
  font-weight: 800;
  color: #111827;
  margin: 0 0 14px 0;
}

.prices-items-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.price-stack-row {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 12px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.item-main-title {
  font-size: 0.88rem;
  margin-bottom: 2px;
}

.item-main-title strong {
  color: #111827;
}

.unit-text {
  color: #6b7280;
  font-size: 0.78rem;
}

.item-sub-meta {
  font-size: 0.7rem;
  color: #6b7280;
}

.price-info-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
}

.price-nominal-red {
  font-size: 1rem;
  font-weight: 800;
  color: #8b1e1e;
}

.status-badge-tag {
  font-size: 0.65rem;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
}

.is-terbit {
  background: #dcfce7;
  color: #15803d;
}

.is-draft {
  background: #fef3c7;
  color: #b45309;
}

.staff-stats-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.stat-box-card {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  padding: 16px;
}

.stat-val {
  font-size: 1.8rem;
  font-weight: 800;
  color: #111827;
}

.stat-lbl {
  font-size: 0.85rem;
  font-weight: 700;
  color: #374151;
}

.stat-sub {
  font-size: 0.72rem;
  color: #9ca3af;
}

/* =======================================================
   3. BERANDA PUBLIK MOBILE (GAMBAR 2)
   ======================================================= */
.mobile-public-screen {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.mobile-main-header {
  background: #ffffff;
  border-bottom: 1px solid #f1f5f9;
  padding-top: max(8px, env(safe-area-inset-top, 28px));
  position: relative;
  z-index: 9999;
  box-shadow: 0 2px 8px rgba(0,0,0,0.05);
}

.mobile-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px 8px 16px;
}

.brand-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.logo-box-maroon {
  width: 38px;
  height: 38px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.public-logo-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.12));
}

.brand-title-wrap {
  display: flex;
  flex-direction: column;
}

.brand-name {
  font-size: 1rem;
  font-weight: 800;
  color: #111827;
  line-height: 1.1;
  margin: 0;
}

.brand-agency {
  font-size: 0.72rem;
  color: #6b7280;
  margin: 2px 0 0 0;
}

.header-actions-right {
  display: flex;
  align-items: center;
}

.btn-login-mobile {
  display: flex;
  align-items: center;
  gap: 6px;
  background-color: #8b1e1e;
  color: #ffffff;
  border: none;
  padding: 7px 14px;
  border-radius: 6px;
  font-weight: 700;
  font-size: 0.82rem;
  cursor: pointer;
}

.mobile-tab-navigation {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  padding: 6px 12px 10px 12px;
  gap: 6px;
}

.mobile-tab-item {
  border: none;
  background: transparent;
  font-size: 0.8rem;
  font-weight: 700;
  color: #4b5563;
  padding: 7px 6px;
  border-radius: 8px;
  cursor: pointer;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mobile-tab-item.active {
  background-color: #e5a7a7;
  color: #661616;
}

.mobile-content-area {
  --background: #f8fafc;
}

.mobile-hero-card {
  margin: 12px 14px 16px 14px;
  background-color: #8b1e1e;
  color: #ffffff;
  border-radius: 12px;
  padding: 20px 16px;
  box-shadow: 0 4px 12px rgba(139, 30, 30, 0.2);
}

.hero-badge-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(255, 255, 255, 0.2);
  padding: 4px 10px;
  border-radius: 16px;
  font-size: 0.72rem;
  font-weight: 600;
  margin-bottom: 12px;
}

.hero-title-text {
  font-size: 1.45rem;
  font-weight: 800;
  margin: 0 0 8px 0;
  line-height: 1.2;
}

.hero-desc-text {
  font-size: 0.82rem;
  line-height: 1.45;
  color: rgba(255, 255, 255, 0.9);
  margin: 0 0 16px 0;
}

.hero-update-date {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.74rem;
  color: rgba(255, 255, 255, 0.85);
}

.mobile-chips-scroll {
  display: flex;
  overflow-x: auto;
  gap: 8px;
  padding: 0 14px 14px 14px;
  scrollbar-width: none;
}

.mobile-chips-scroll::-webkit-scrollbar {
  display: none;
}

.mobile-chip-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
  padding: 6px 12px;
  border-radius: 20px;
  background-color: #ffffff;
  border: 1px solid #d1d5db;
  color: #374151;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.mobile-chip-btn.active {
  background-color: #8b1e1e;
  color: #ffffff;
  border-color: #8b1e1e;
}

.chip-number {
  background-color: #e5e7eb;
  color: #374151;
  font-size: 0.7rem;
  padding: 1px 6px;
  border-radius: 10px;
  font-weight: 700;
}

.mobile-chip-btn.active .chip-number {
  background-color: rgba(255, 255, 255, 0.3);
  color: #ffffff;
}

.mobile-search-section {
  display: flex;
  gap: 8px;
  padding: 0 14px 12px 14px;
}

.mobile-search-box {
  flex: 2;
  position: relative;
}

.mobile-search-input {
  width: 100%;
  border: 1.5px solid #d1d5db;
  border-radius: 8px;
  padding: 9px 12px;
  font-size: 0.8rem;
  background-color: #ffffff !important;
  color: #0f172a !important;
  outline: none;
  -webkit-appearance: none;
  appearance: none;
}

.mobile-search-input::placeholder {
  color: #94a3b8 !important;
  opacity: 1;
}

.btn-clear-mobile {
  position: absolute;
  right: 8px;
  top: 50%;
  transform: translateY(-50%);
  background: none;
  border: none;
  color: #9ca3af;
  font-size: 0.85rem;
}

.mobile-select-box {
  flex: 1;
}

.mobile-native-select {
  width: 100%;
  height: 100%;
  border: 1.5px solid #1f2937;
  border-radius: 8px;
  padding: 9px 8px;
  font-size: 0.78rem;
  background-color: #1f2937;
  color: #ffffff;
  font-weight: 600;
  outline: none;
}

.mobile-info-summary-row {
  display: flex;
  justify-content: space-between;
  padding: 4px 16px 12px 16px;
  font-size: 0.76rem;
  color: #6b7280;
  font-weight: 500;
}

.mobile-commodity-2col-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  padding: 0 14px 20px 14px;
}

.mobile-item-card {
  background: #ffffff;
  border: 1.5px solid #e2e8f0;
  border-radius: 12px;
  padding: 12px 10px;
  display: flex;
  flex-direction: column;
}

.item-header-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 8px;
  gap: 4px;
}

.unit-label {
  font-size: 0.64rem;
  font-weight: 700;
  color: #6b7280;
  white-space: nowrap;
}

.market-pill-tag {
  font-size: 0.6rem;
  font-weight: 700;
  background-color: #fee2e2;
  color: #991b1b;
  padding: 2px 6px;
  border-radius: 10px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 95px;
}

.item-name-heading {
  font-size: 0.92rem;
  font-weight: 800;
  color: #111827;
  margin: 0 0 6px 0;
  line-height: 1.2;
}

.item-price-tag {
  font-size: 1.15rem;
  font-weight: 800;
  color: #8b1e1e;
  margin-bottom: 8px;
}

.item-footer-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-top: 1px dashed #f1f5f9;
  padding-top: 6px;
  margin-top: auto;
}

.item-date-text {
  font-size: 0.64rem;
  color: #9ca3af;
}

.mobile-source-footer {
  text-align: center;
  padding: 24px 14px 40px 14px;
  color: #9ca3af;
  font-size: 0.74rem;
}

/* =======================================================
   4. MODUL GPM MOBILE (PUBLIK & PETUGAS)
   ======================================================= */
.mobile-gpm-subnav {
  display: flex;
  gap: 8px;
  margin-bottom: 14px;
}

.m-gpm-nav-btn {
  flex: 1;
  padding: 8px 10px;
  font-size: 0.78rem;
  font-weight: 700;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #475569;
}

.m-gpm-nav-btn.active {
  background: #8b1e1e;
  color: #ffffff;
  border-color: #8b1e1e;
}

.m-gpm-card {
  background: #ffffff;
  border-radius: 12px;
  padding: 16px;
  border: 1px solid #e2e8f0;
  margin-bottom: 16px;
}

.m-scan-input-wrap {
  display: flex;
  gap: 8px;
  margin-bottom: 10px;
}

.m-scan-input {
  flex: 1;
  padding: 10px 12px;
  border-radius: 8px;
  border: 1.5px solid #cbd5e1;
  font-family: monospace;
  font-weight: 700;
  font-size: 0.9rem;
  background-color: #ffffff !important;
  color: #0f172a !important;
  -webkit-appearance: none;
  appearance: none;
}

.m-scan-input::placeholder {
  color: #94a3b8 !important;
  opacity: 1;
}

.btn-m-scan-action {
  background: #8b1e1e;
  color: #ffffff;
  border: none;
  border-radius: 8px;
  padding: 0 16px;
  font-weight: 700;
}

.m-quick-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 14px;
}

.m-chip-pill {
  background: #f1f5f9;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  padding: 4px 8px;
  font-size: 0.72rem;
  font-family: monospace;
  font-weight: 600;
}

.m-scan-profile-result {
  background: #f8fafc;
  border: 2px solid #22c55e;
  border-radius: 10px;
  padding: 14px;
  margin-top: 14px;
}

.m-profile-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  border-bottom: 1px solid #e2e8f0;
  padding-bottom: 8px;
}

.m-badge-queue {
  font-size: 1.3rem;
  font-weight: 900;
  color: #8b1e1e;
}

.m-profile-info-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-bottom: 12px;
}

.m-info-lbl {
  font-size: 0.7rem;
  color: #64748b;
  display: block;
}

.m-info-val {
  font-size: 0.88rem;
  color: #0f172a;
}

.m-info-barcode {
  background: #e2e8f0;
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 0.82rem;
}

.m-status-tag {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 12px;
  font-size: 0.72rem;
  font-weight: 700;
}

.m-status-tag.hadir {
  background: #dcfce7;
  color: #15803d;
}

.m-status-tag.menunggu {
  background: #fef3c7;
  color: #b45309;
}

.m-status-tag.hangus {
  background: #fee2e2;
  color: #991b1b;
  border: 1px solid #fecaca;
}

.btn-m-verify-confirm {
  width: 100%;
  background: #16a34a;
  color: #ffffff;
  border: none;
  padding: 10px;
  border-radius: 8px;
  font-weight: 700;
  font-size: 0.88rem;
}

.m-verified-box {
  background: #dcfce7;
  color: #15803d;
  padding: 8px;
  border-radius: 6px;
  font-size: 0.82rem;
  font-weight: 700;
  text-align: center;
}

.m-queue-items-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 10px;
}

.m-queue-item-row {
  display: flex;
  align-items: center;
  gap: 10px;
  background: #f8fafc;
  padding: 10px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
}

.m-queue-number-badge {
  font-size: 1.1rem;
  font-weight: 900;
  color: #8b1e1e;
  min-width: 45px;
}

.m-queue-meta {
  flex: 1;
}

/* GPM Public Mobile */
.mobile-gpm-public-section {
  padding-bottom: 30px;
}

.gpm-hero-theme {
  background: linear-gradient(135deg, #741616 0%, #8b1e1e 100%) !important;
}

.mobile-ticket-display-card {
  margin: 14px;
  background: #ffffff;
  border-radius: 14px;
  border: 2px solid #8b1e1e;
  overflow: hidden;
  box-shadow: 0 4px 16px rgba(139, 30, 30, 0.15);
}

.m-ticket-top {
  background: #8b1e1e;
  color: #ffffff;
  padding: 12px;
  text-align: center;
}

.m-ticket-body {
  padding: 16px;
  text-align: center;
}

.m-ticket-queue-box {
  background: #fef2f2;
  border: 1.5px dashed #8b1e1e;
  border-radius: 10px;
  padding: 12px;
  margin-bottom: 12px;
}

.m-ticket-queue-label {
  font-size: 0.72rem;
  font-weight: 800;
  color: #8b1e1e;
  letter-spacing: 0.5px;
}

.m-ticket-queue-num {
  font-size: 2.8rem;
  font-weight: 900;
  color: #8b1e1e;
  line-height: 1;
  margin: 4px 0;
}

.m-ticket-badge-wait {
  display: inline-block;
  background: #fef3c7;
  color: #b45309;
  font-size: 0.72rem;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 10px;
}

.m-ticket-meta-box {
  background: #f8fafc;
  border-radius: 8px;
  padding: 10px 12px;
  text-align: left;
  font-size: 0.82rem;
  margin: 12px 0;
}

.m-ticket-meta-box p {
  margin: 4px 0;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 6px;
}

.m-ticket-meta-box span {
  color: #64748b;
}

.m-ticket-instruction {
  background: #e0f2fe;
  border-left: 3px solid #0284c7;
  padding: 8px 10px;
  font-size: 0.76rem;
  text-align: left;
  color: #0369a1;
  border-radius: 4px;
  margin-bottom: 14px;
}

.btn-m-take-new {
  width: 100%;
  background: #f1f5f9;
  border: 1px solid #cbd5e1;
  padding: 10px;
  border-radius: 8px;
  font-weight: 700;
  font-size: 0.85rem;
  color: #334155;
}

.gpm-pin-wrap {
  background: transparent !important;
  border: none !important;
}

.m-leaflet-map-box {
  width: 100%;
  height: 220px;
  min-height: 220px;
  border-radius: 10px;
  overflow: hidden;
  margin-bottom: 12px;
  border: 1px solid #e2e8f0;
  z-index: 1;
  background: #f1f5f9;
  position: relative;
}

/* // Modul: Gaya Peta Picker Interaktif Jadwalkan GPM Baru Mobile */
.m-gpm-picker-card {
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  border-radius: 12px;
  padding: 11px;
  margin-bottom: 10px;
}

.m-gpm-picker-head {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-bottom: 8px;
}

.m-gpm-picker-head strong {
  font-size: 0.82rem;
  font-weight: 800;
  color: #0f172a;
}

.m-gpm-picker-head span {
  font-size: 0.7rem;
  color: #64748b;
}

.m-gpm-picker-search-row {
  display: flex;
  gap: 6px;
  margin-bottom: 8px;
}

.m-gpm-picker-search-row input {
  flex: 1;
  min-width: 0;
  border: 1.5px solid #cbd5e1;
  border-radius: 9px;
  padding: 8px 10px;
  font-size: 0.78rem;
  background: #ffffff;
  color: #0f172a;
}

.m-gpm-picker-btn {
  border: none;
  border-radius: 9px;
  background: #1d4ed8;
  color: #ffffff;
  font-size: 0.74rem;
  font-weight: 800;
  padding: 0 11px;
  white-space: nowrap;
  min-height: 36px;
}

.m-gpm-picker-btn.gps {
  background: #8b1e1e;
}

.m-gpm-picker-btn:disabled {
  opacity: 0.6;
}

.m-gpm-picker-results {
  display: flex;
  flex-direction: column;
  gap: 5px;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  border-radius: 9px;
  padding: 6px;
  margin-bottom: 8px;
  max-height: 150px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.m-gpm-picker-res-item {
  text-align: left;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 7px;
  padding: 7px 9px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex-shrink: 0;
}

.m-gpm-picker-res-item strong {
  font-size: 0.75rem;
  color: #0f172a;
}

.m-gpm-picker-res-item span {
  font-size: 0.68rem;
  color: #64748b;
}

.m-gpm-picker-map {
  width: 100%;
  height: 230px;
  min-height: 230px;
  border-radius: 10px;
  overflow: hidden;
  border: 1.5px solid #cbd5e1;
  background: #e2e8f0;
  position: relative;
  z-index: 1;
}

.m-gpm-picker-info {
  margin-top: 7px;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1e40af;
  border-radius: 8px;
  padding: 6px 9px;
  font-size: 0.71rem;
  font-weight: 600;
  line-height: 1.4;
}

.m-map-visual-card {
  margin: 14px;
  background: #ffffff;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  padding: 14px;
}

.m-map-header {
  font-size: 0.9rem;
  font-weight: 800;
  color: #0f172a;
  display: flex;
  justify-content: space-between;
  margin-bottom: 10px;
}

.m-map-body-graphic {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.m-map-grid-pin {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  background: #f8fafc;
  border: 1.5px solid #e2e8f0;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.m-map-grid-pin.active {
  background: #fef2f2;
  border-color: #8b1e1e;
}

.pin-icon {
  font-size: 1.3rem;
}

.pin-info-wrap {
  display: flex;
  flex-direction: column;
}

.pin-name {
  font-size: 0.88rem;
  color: #0f172a;
}

.pin-sub {
  font-size: 0.75rem;
  color: #64748b;
}

.m-selected-event-card {
  margin: 0 14px 20px 14px;
  background: #ffffff;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  padding: 16px;
}

.m-event-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 6px;
}

.m-event-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 800;
  color: #8b1e1e;
}

.m-event-quota {
  background: #dcfce7;
  color: #15803d;
  font-size: 0.72rem;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 10px;
  white-space: nowrap;
}

.m-event-info{
  font-size: 0.8rem;
  color: #475569;
  margin-bottom: 8px;
}

.m-event-infop {
  margin: 2px 0;
}

.m-event-commodities {
  background: #fffbeb;
  border-left: 3px solid #f59e0b;
  padding: 8px 10px;
  font-size: 0.78rem;
  color: #92400e;
  border-radius: 4px;
  margin-bottom: 14px;
}

.m-queue-form {
  border-top: 1px dashed #e2e8f0;
  padding-top: 12px;
}

.m-form-heading {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 800;
  color: #0f172a;
}

.m-form-subheading {
  margin: 2px 0 12px 0;
  font-size: 0.76rem;
  color: #64748b;
}

.m-input-group-mobile {
  margin-bottom: 10px;
}

.m-input-group-mobile label {
  display: block;
  font-size: 0.7rem;
  font-weight: 800;
  color: #475569;
  margin-bottom: 4px;
}

.m-input-text {
  width: 100%;
  padding: 11px 14px;
  border: 1.5px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.9rem;
  box-sizing: border-box;
  background-color: #ffffff !important;
  color: #0f172a !important;
  -webkit-appearance: none;
  appearance: none;
}

.m-input-text::placeholder {
  color: #94a3b8 !important;
  opacity: 1;
}

.m-input-text:focus {
  border-color: #8b1e1e !important;
  outline: none;
  background-color: #ffffff !important;
  color: #0f172a !important;
  box-shadow: 0 0 0 3px rgba(139, 30, 30, 0.12);
}

.btn-m-get-queue {
  width: 100%;
  background: #8b1e1e;
  color: #ffffff;
  border: none;
  padding: 12px;
  border-radius: 8px;
  font-weight: 800;
  font-size: 0.92rem;
  margin-top: 8px;
}

.m-error-alert {
  background: #fee2e2;
  color: #991b1b;
  padding: 8px;
  border-radius: 6px;
  font-size: 0.78rem;
  margin-bottom: 10px;
}

/* ===================================================================================
   KOMPONEN KONEKSI SERVER BACKEND & WEBSITE (SINKRONISASI HP <-> WEB)
   =================================================================================== */

.btn-server-status {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border-radius: 50%;
  border: 1px solid rgba(15, 23, 42, 0.08);
  background: rgba(255, 255, 255, 0.85);
  cursor: pointer;
  transition: transform 0.2s ease, background 0.2s ease, border-color 0.2s ease;
  flex-shrink: 0;
}

.btn-server-status:hover {
  background: #ffffff;
}

.btn-server-status:active {
  transform: scale(0.92);
}

.btn-server-status.is-online {
  border-color: rgba(34, 197, 94, 0.28);
  background: rgba(34, 197, 94, 0.1);
}

.btn-server-status.is-offline {
  border-color: rgba(239, 68, 68, 0.32);
  background: rgba(239, 68, 68, 0.12);
}

.status-pulse-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #ef4444;
  box-shadow: 0 0 0 2px rgba(239, 68, 68, 0.22);
}

.btn-server-status.is-online .status-pulse-dot {
  background: #22c55e;
  box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.7);
  animation: pulse-green 2.2s infinite;
}

@keyframes pulse-green {
  0% {
    transform: scale(0.95);
    box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.7);
  }
  70% {
    transform: scale(1);
    box-shadow: 0 0 0 6px rgba(34, 197, 94, 0);
  }
  100% {
    transform: scale(0.95);
    box-shadow: 0 0 0 0 rgba(34, 197, 94, 0);
  }
}

.status-label-short {
  letter-spacing: 0.2px;
}

/* Modal Pengaturan Server */
.server-mode-switch-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 12px;
}

.server-mode-choice {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: 10px;
  border-radius: 10px;
  border: 1.5px solid #e2e8f0;
  background: #f8fafc;
  color: #1e293b;
  text-align: left;
}

.server-mode-choice.active {
  border-color: #8b1e1e;
  background: #fef2f2;
  box-shadow: 0 0 0 2px rgba(139, 30, 30, 0.12);
}

.server-mode-choice strong {
  font-size: 0.8rem;
  font-weight: 800;
  color: #0f172a;
}

.server-mode-choice small {
  font-size: 0.68rem;
  color: #64748b;
}

.server-config-modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(15, 23, 42, 0.7);
  backdrop-filter: blur(4px);
  z-index: 99999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  box-sizing: border-box;
}

.server-config-modal-card {
  background: #ffffff;
  width: 100%;
  max-width: 440px;
  border-radius: 16px;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.2), 0 10px 10px -5px rgba(0, 0, 0, 0.1);
  overflow: hidden;
  animation: modal-fade-in 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes modal-fade-in {
  from {
    opacity: 0;
    transform: scale(0.96) translateY(8px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

.server-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  background: #8b1e1e;
  color: #ffffff;
}

.server-modal-title-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
}

.server-icon-pulse {
  font-size: 1.6rem;
}

.server-m-title {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 800;
  letter-spacing: -0.3px;
}

.server-m-sub {
  margin: 2px 0 0 0;
  font-size: 0.72rem;
  opacity: 0.88;
}

.btn-close-server-modal {
  background: transparent;
  border: none;
  color: #ffffff;
  font-size: 1.2rem;
  cursor: pointer;
  padding: 4px;
  opacity: 0.85;
}

.btn-close-server-modal:hover {
  opacity: 1;
}

.server-modal-body {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.server-status-banner {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 10px;
  font-size: 0.84rem;
}

.server-status-banner.is-online {
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  color: #166534;
}

.server-status-banner.is-offline {
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #991b1b;
}

.server-status-icon {
  font-size: 1.2rem;
  line-height: 1;
  margin-top: 1px;
}

.server-status-details strong {
  display: block;
  font-size: 0.88rem;
  margin-bottom: 2px;
}

.server-status-details p {
  margin: 0;
  font-size: 0.78rem;
  line-height: 1.35;
}

.server-latency-text {
  margin-top: 4px;
  font-size: 0.72rem;
  font-weight: 700;
  color: #15803d;
}

.server-hint-box {
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 0.76rem;
  color: #475569;
  line-height: 1.4;
}

.server-hint-box code {
  background: #e2e8f0;
  padding: 2px 5px;
  border-radius: 4px;
  font-size: 0.74rem;
  color: #0f172a;
}

.server-form-group label {
  display: block;
  font-size: 0.7rem;
  font-weight: 800;
  color: #475569;
  margin-bottom: 6px;
  letter-spacing: 0.3px;
}

.server-input-wrapper {
  display: flex;
  gap: 8px;
}

.server-input-field {
  flex: 1;
  padding: 9px 12px;
  border: 1.5px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.84rem;
  font-family: monospace;
  box-sizing: border-box;
}

.server-input-field:focus {
  border-color: #8b1e1e;
  outline: none;
}

.btn-test-conn {
  background: #334155;
  color: #ffffff;
  border: none;
  padding: 0 14px;
  border-radius: 8px;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}

.btn-test-conn:hover {
  background: #1e293b;
}

.server-presets-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.presets-label {
  font-size: 0.72rem;
  font-weight: 700;
  color: #64748b;
}

.presets-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.btn-preset-chip {
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  padding: 6px 10px;
  border-radius: 8px;
  font-size: 0.72rem;
  font-weight: 600;
  color: #334155;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-preset-chip:hover {
  background: #e2e8f0;
  border-color: #cbd5e1;
}

.server-modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 20px;
  background: #f8fafc;
  border-top: 1px solid #f1f5f9;
}

.btn-cancel-server {
  background: #ffffff;
  border: 1px solid #cbd5e1;
  color: #475569;
  padding: 8px 16px;
  border-radius: 8px;
  font-weight: 700;
  font-size: 0.84rem;
  cursor: pointer;
}

.btn-save-server {
  background: #8b1e1e;
  border: none;
  color: #ffffff;
  padding: 8px 18px;
  border-radius: 8px;
  font-weight: 800;
  font-size: 0.84rem;
  cursor: pointer;
}

.btn-save-server:hover {
  background: #701616;
}
.btn-preset-chip.is-cloud {
  background: #eff6ff;
  border-color: #bfdbfe;
  color: #1d4ed8;
  font-weight: 700;
}
.btn-preset-chip.is-cloud:hover {
  background: #dbeafe;
}

/* Action Bar & Riwayat GPM Mobile */
.m-antrean-action-bar {
  display: flex;
  gap: 8px;
  margin: 10px 0 14px 0;
  flex-wrap: wrap;
}

.btn-m-export-csv {
  flex: 1;
  background: #0284c7;
  color: #ffffff;
  border: none;
  padding: 10px 12px;
  border-radius: 8px;
  font-weight: 700;
  font-size: 0.8rem;
  cursor: pointer;
}

.btn-m-close-gpm {
  flex: 1;
  background: #dc2626;
  color: #ffffff;
  border: none;
  padding: 10px 12px;
  border-radius: 8px;
  font-weight: 700;
  font-size: 0.8rem;
  cursor: pointer;
}

.btn-m-close-gpm:disabled {
  opacity: 0.6;
}

.m-history-cards-wrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.m-history-event-card {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 14px;
}

.m-history-card-top {
  display: flex;
  flex-direction: column;
  gap: 3px;
  margin-bottom: 8px;
}

.m-history-tag-done {
  align-self: flex-start;
  background: #e2e8f0;
  color: #475569;
  font-size: 0.7rem;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 6px;
}

.m-history-card-title {
  font-size: 0.95rem;
  color: #0f172a;
}

.m-history-card-loc, .m-history-card-date {
  font-size: 0.78rem;
  color: #64748b;
}

.m-history-card-stats {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 6px 10px;
  margin-bottom: 10px;
  text-align: center;
}

.m-history-card-stats .lbl {
  display: block;
  font-size: 0.68rem;
  color: #64748b;
  text-transform: uppercase;
}

.m-history-card-stats strong {
  font-size: 0.95rem;
  color: #0f172a;
}

.m-history-card-actions {
  display: flex;
  gap: 6px;
  align-items: center;
}

.btn-m-hist-csv {
  flex: 1;
  background: #0284c7;
  color: #ffffff;
  border: none;
  padding: 8px;
  border-radius: 6px;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
}

.btn-m-hist-view {
  flex: 1;
  background: #f1f5f9;
  color: #1e293b;
  border: 1px solid #cbd5e1;
  padding: 8px;
  border-radius: 6px;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
}

.btn-m-hist-del {
  background: #fee2e2;
  color: #dc2626;
  border: 1px solid #fecaca;
  padding: 8px 12px;
  border-radius: 6px;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
}

.m-history-detail-accordion {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px dashed #cbd5e1;
}

.m-history-queue-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 220px;
  overflow-y: auto;
}

.m-hist-queue-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  gap: 8px;
  background: #ffffff;
  padding: 6px 8px;
  border-radius: 6px;
  border: 1px solid #e2e8f0;
  font-size: 0.76rem;
}

.m-hist-queue-row .q-num {
  font-weight: 800;
  color: #8b1e1e;
}

.m-hist-queue-row .q-info {
  flex: 1;
  display: flex;
  flex-direction: column;
}

/* ==========================================================================
   ROLE-BASED ACCESS CONTROL (RBAC) STYLING - SIPATOKAAN MOBILE
   ========================================================================== */
.staff-header-sub-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 2px;
}

.user-role-badge {
  font-size: 0.65rem;
  font-weight: 800;
  text-transform: uppercase;
  padding: 2px 7px;
  border-radius: 12px;
  letter-spacing: 0.03em;
  display: inline-block;
  flex-shrink: 0;
}

.role-superadmin {
  background: #fef3c7;
  color: #b45309;
  border: 1px solid #fde68a;
}

.role-admin {
  background: #fee2e2;
  color: #b91c1c;
  border: 1px solid #fca5a5;
}

.role-kabid {
  background: #e0f2fe;
  color: #0369a1;
  border: 1px solid #bae6fd;
}

.role-staf, .role-petugas {
  background: #dcfce7;
  color: #15803d;
  border: 1px solid #bbf7d0;
}

.role-kadis {
  background: #f3e8ff;
  color: #7e22ce;
  border: 1px solid #e9d5ff;
}

.user-greeting-name {
  font-size: 0.76rem;
  color: #64748b;
  font-weight: 600;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.avatar-fit-circle {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 50%;
}

.avatar-img-fit {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 50%;
}

/* Scrollable Segmented Bar for Mobile */
.staff-segmented-bar {
  display: flex;
  overflow-x: auto;
  gap: 6px;
  padding: 6px 12px 10px 12px;
  scrollbar-width: none;
  white-space: nowrap;
  -webkit-overflow-scrolling: touch;
  background: #ffffff;
  border-bottom: 1px solid #f1f5f9;
}

.staff-segmented-bar::-webkit-scrollbar {
  display: none;
}

.staff-segment-btn {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px;
  font-size: 0.8rem;
  font-weight: 700;
  color: #64748b;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 20px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.staff-segment-btn.active {
  background: #8b1e1e;
  color: #ffffff;
  border-color: #8b1e1e;
  box-shadow: 0 2px 8px rgba(139, 30, 30, 0.25);
}

.segment-icon {
  font-size: 0.92rem;
}

/* Role Welcome Hero Banner */
.m-role-banner {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border-radius: 12px;
  margin-bottom: 16px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.banner-admin {
  background: linear-gradient(135deg, #fff5f5 0%, #ffffff 100%);
  border-left: 4px solid #dc2626;
}

.banner-kabid {
  background: linear-gradient(135deg, #f0f9ff 0%, #ffffff 100%);
  border-left: 4px solid #0284c7;
}

.banner-staf {
  background: linear-gradient(135deg, #f0fdf4 0%, #ffffff 100%);
  border-left: 4px solid #16a34a;
}

.banner-kadis {
  background: linear-gradient(135deg, #faf5ff 0%, #ffffff 100%);
  border-left: 4px solid #9333ea;
}

.m-role-banner-avatar {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: #8b1e1e;
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.2rem;
  font-weight: 800;
  flex-shrink: 0;
  overflow: hidden;
  box-shadow: 0 3px 8px rgba(0, 0, 0, 0.12);
}

.m-role-banner-info {
  flex: 1;
}

.m-role-chip {
  font-size: 0.65rem;
  font-weight: 800;
  text-transform: uppercase;
  color: #8b1e1e;
  letter-spacing: 0.04em;
}

.m-role-banner-title {
  margin: 2px 0 0 0;
  font-size: 1.05rem;
  font-weight: 800;
  color: #1e293b;
}

.m-role-banner-bidang {
  margin: 1px 0 0 0;
  font-size: 0.74rem;
  color: #64748b;
}

/* Quick Actions Panel */
.m-qa-panel {
  background: #ffffff;
  border-radius: 12px;
  padding: 14px;
  margin-top: 14px;
  border: 1px solid #e2e8f0;
}

.m-qa-title {
  font-size: 0.88rem;
  font-weight: 800;
  color: #1e293b;
  margin: 0 0 10px 0;
}

.m-qa-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
}

.m-qa-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  text-align: left;
  cursor: pointer;
  transition: all 0.2s;
}

.m-qa-card:active {
  transform: scale(0.98);
}

.m-qa-primary {
  background: #fff8f8;
  border-color: #fecaca;
}

.m-qa-icon {
  font-size: 1.35rem;
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #ffffff;
  border-radius: 8px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
}

.m-qa-detail strong {
  display: block;
  font-size: 0.86rem;
  color: #1e293b;
}

.m-qa-detail small {
  font-size: 0.72rem;
  color: #64748b;
}

/* Verifikasi Tabs & Cards (Kabid) */
.m-verif-tabs {
  display: flex;
  gap: 6px;
  margin-bottom: 12px;
  overflow-x: auto;
}

.m-verif-tab {
  padding: 6px 12px;
  font-size: 0.78rem;
  font-weight: 700;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 16px;
  color: #475569;
  cursor: pointer;
}

.m-verif-tab.active {
  background: #8b1e1e;
  color: #ffffff;
  border-color: #8b1e1e;
}

.m-verif-cards-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.m-verif-card {
  background: #ffffff;
  border-radius: 10px;
  padding: 12px;
  border: 1px solid #e2e8f0;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.03);
}

.m-verif-card.border-draft {
  border-left: 4px solid #f59e0b;
}

.m-verif-card.border-terbit {
  border-left: 4px solid #16a34a;
}

.m-verif-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}

.m-badge-status {
  font-size: 0.68rem;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 10px;
}

.badge-draft {
  background: #fef3c7;
  color: #b45309;
}

.badge-terbit {
  background: #dcfce7;
  color: #15803d;
}

.m-verif-date {
  font-size: 0.72rem;
  color: #94a3b8;
}

.m-verif-name {
  margin: 0 0 4px 0;
  font-size: 0.95rem;
  font-weight: 800;
  color: #1e293b;
}

.m-verif-detail-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 0.74rem;
  color: #64748b;
  margin-bottom: 6px;
}

.m-verif-price {
  font-size: 1.05rem;
  font-weight: 800;
  color: #8b1e1e;
  margin-bottom: 10px;
}

.m-verif-price small {
  font-size: 0.75rem;
  color: #64748b;
  font-weight: 600;
}

.m-verif-actions {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  padding-top: 8px;
  border-top: 1px dashed #e2e8f0;
}

.btn-m-approve {
  background: #16a34a;
  color: #ffffff;
  border: none;
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
}

.btn-m-unpublish {
  background: #f59e0b;
  color: #ffffff;
  border: none;
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
}

.btn-m-edit {
  background: #f1f5f9;
  color: #334155;
  border: 1px solid #cbd5e1;
  padding: 6px 10px;
  border-radius: 6px;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
}

.btn-m-del {
  background: #fee2e2;
  color: #dc2626;
  border: 1px solid #fecaca;
  padding: 6px 10px;
  border-radius: 6px;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
}

/* Laporan Resmi Bidang & Export CSV */
.m-export-box {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 12px;
  margin-bottom: 14px;
  text-align: center;
}

.btn-m-export-csv {
  width: 100%;
  background: #8b1e1e;
  color: #ffffff;
  border: none;
  padding: 11px;
  border-radius: 8px;
  font-size: 0.88rem;
  font-weight: 800;
  box-shadow: 0 3px 8px rgba(139, 30, 30, 0.2);
  cursor: pointer;
}

.export-hint {
  margin: 6px 0 0 0;
  font-size: 0.72rem;
  color: #64748b;
}

.m-report-table-card {
  background: #ffffff;
  border-radius: 10px;
  padding: 12px;
  border: 1px solid #e2e8f0;
}

.m-report-rows {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 380px;
  overflow-y: auto;
}

.m-report-row {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: 10px;
  padding: 8px 10px;
  background: #f8fafc;
  border-radius: 8px;
  border: 1px solid #f1f5f9;
}

.m-rep-num {
  font-weight: 800;
  color: #94a3b8;
  font-size: 0.8rem;
  width: 20px;
}

.m-rep-info {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.m-rep-info strong {
  font-size: 0.84rem;
  color: #1e293b;
}

.m-rep-info span {
  font-size: 0.72rem;
  color: #64748b;
}

.m-rep-badge {
  font-size: 0.65rem;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 8px;
  width: fit-content;
  margin-top: 2px;
}

.m-rep-badge.draft {
  background: #fef3c7;
  color: #b45309;
}

.m-rep-badge.terbit {
  background: #dcfce7;
  color: #15803d;
}

.m-rep-price {
  text-align: right;
  display: flex;
  flex-direction: column;
}

.m-rep-price strong {
  font-size: 0.88rem;
  color: #8b1e1e;
}

.m-rep-price span {
  font-size: 0.7rem;
  color: #94a3b8;
}

/* Supervisi GPM & Cek GPM (Admin) */
.m-supervisi-cards {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.m-supervisi-card {
  background: #ffffff;
  border-radius: 12px;
  padding: 14px;
  border: 1px solid #e2e8f0;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.m-super-header h3 {
  margin: 6px 0 2px 0;
  font-size: 1rem;
  font-weight: 800;
  color: #1e293b;
}

.m-super-badge {
  font-size: 0.68rem;
  font-weight: 800;
  background: #e2e8f0;
  color: #334155;
  padding: 2px 8px;
  border-radius: 10px;
}

.m-super-loc, .m-super-time {
  margin: 2px 0 0 0;
  font-size: 0.76rem;
  color: #64748b;
}

.m-super-quota-section {
  margin: 12px 0 8px 0;
}

.quota-progress-labels {
  display: flex;
  justify-content: space-between;
  font-size: 0.76rem;
  color: #475569;
  margin-bottom: 4px;
}

.quota-progress-bar {
  width: 100%;
  height: 8px;
  background: #f1f5f9;
  border-radius: 6px;
  overflow: hidden;
}

.quota-progress-fill {
  height: 100%;
  background: #8b1e1e;
  border-radius: 6px;
  transition: width 0.3s ease;
}

.m-super-stats-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(74px, 1fr));
  gap: 8px;
  background: #f8fafc;
  padding: 8px;
  border-radius: 8px;
  text-align: center;
  margin-top: 8px;
}

.super-stat-col .lbl {
  display: block;
  font-size: 0.68rem;
  color: #64748b;
}

.super-stat-col strong {
  font-size: 0.95rem;
  color: #1e293b;
}

.m-super-actions {
  margin-top: 10px;
}

.btn-m-super-csv {
  width: 100%;
  background: #0284c7;
  color: #ffffff;
  border: none;
  padding: 8px;
  border-radius: 6px;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
}

/* Master Data Chips */
.m-inline-add-row {
  display: flex;
  gap: 6px;
  margin-bottom: 12px;
}

.m-inline-add-row input {
  flex: 1;
  padding: 8px 12px;
  font-size: 0.84rem;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
}

.btn-m-add {
  background: #8b1e1e;
  color: #ffffff;
  border: none;
  padding: 8px 14px;
  border-radius: 6px;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
}

.m-master-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.m-master-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  background: #f1f5f9;
  border: 1px solid #cbd5e1;
  border-radius: 16px;
  font-size: 0.76rem;
  font-weight: 600;
  color: #334155;
}

.chip-kecamatan {
  background: #eef2ff;
  border-color: #c7d2fe;
  color: #3730a3;
}

.btn-m-chip-del {
  background: transparent;
  border: none;
  color: #94a3b8;
  font-weight: 800;
  cursor: pointer;
  padding: 0 2px;
}

.btn-m-chip-del:hover {
  color: #ef4444;
}

/* Kelola Pengguna (Admin) */
.btn-m-add-user {
  background: #8b1e1e;
  color: #ffffff;
  border: none;
  padding: 7px 12px;
  border-radius: 6px;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}

.m-user-cards-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.m-user-card {
  background: #ffffff;
  border-radius: 10px;
  padding: 12px;
  border: 1px solid #e2e8f0;
}

.m-user-card-head {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}

.m-user-avatar {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: #8b1e1e;
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 1.1rem;
  flex-shrink: 0;
  overflow: hidden;
}

.m-user-head-info {
  flex: 1;
}

.m-user-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.m-user-title-row h4 {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 800;
  color: #1e293b;
}

.m-user-sub {
  display: block;
  font-size: 0.74rem;
  color: #64748b;
  margin-top: 2px;
}

.m-user-bidang {
  display: block;
  font-size: 0.7rem;
  color: #94a3b8;
  margin-top: 1px;
}

.m-user-role-selector-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 10px;
  padding: 6px 8px;
  background: #f8fafc;
  border-radius: 6px;
  font-size: 0.76rem;
  color: #475569;
}

.m-role-select {
  padding: 4px 8px;
  font-size: 0.76rem;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background: #ffffff;
}

.m-user-card-actions {
  display: flex;
  gap: 6px;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed #e2e8f0;
}

.btn-m-u-pwd {
  flex: 1;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  color: #334155;
  padding: 6px;
  border-radius: 6px;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
}

.btn-m-u-edit {
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  color: #334155;
  padding: 6px 10px;
  border-radius: 6px;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
}

.btn-m-u-del {
  background: #fee2e2;
  border: 1px solid #fecaca;
  color: #dc2626;
  padding: 6px 10px;
  border-radius: 6px;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
}

/* Grafik Kadis: Responsif & Proporsional Sesuai Layar Mobile (Mencegah Out of Box) */
.m-kadis-filter-grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  box-sizing: border-box;
}

.m-kadis-filter-grid .s-field {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
}

.m-kadis-filter-grid .s-field label {
  font-size: 0.82rem;
  font-weight: 700;
  color: #1e293b;
  margin-bottom: 4px;
}

.m-kadis-filter-grid .s-field select,
.s-field select {
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  min-width: 0;
  border: 1.5px solid #d1d5db;
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 0.88rem;
  background-color: #ffffff !important;
  color: #0f172a !important;
  outline: none;
  transition: border-color 0.2s;
}

.m-kadis-filter-grid .s-field select:focus,
.s-field select:focus {
  border-color: #8b1e1e;
}

@media (min-width: 580px) {
  .m-kadis-filter-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px;
  }
}

.m-trend-tag {
  font-size: 0.7rem;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 8px;
}

.trend-naik {
  background: #fee2e2;
  color: #dc2626;
}

.trend-turun {
  background: #dcfce7;
  color: #16a34a;
}

.trend-stabil {
  background: #f1f5f9;
  color: #475569;
}

.m-svg-chart-container {
  width: 100%;
  overflow-x: auto;
  padding: 4px 0;
}

.m-svg-chart {
  width: 100%;
  height: auto;
  display: block;
}

/* Modal Profil & Close Icon */
.btn-close-modal-icon {
  background: transparent;
  border: none;
  font-size: 1.1rem;
  color: #94a3b8;
  cursor: pointer;
  padding: 4px;
}

.m-profile-info-box {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: #f8fafc;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
}

.m-profile-avatar-large {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: #8b1e1e;
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.35rem;
  font-weight: 800;
  flex-shrink: 0;
  overflow: hidden;
}

.m-empty-box {
  padding: 24px;
  text-align: center;
  color: #94a3b8;
  font-size: 0.88rem;
  background: #f8fafc;
  border-radius: 8px;
  border: 1px dashed #cbd5e1;
}

/* Badge Jalur Pendaftaran Mobile */
.m-jalur-tag {
  display: inline-flex;
  align-items: center;
  font-size: 0.68rem;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
}

.m-jalur-tag.jalur-langsung {
  background: #ede9fe;
  color: #6d28d9;
  border: 1px solid #ddd6fe;
}

.m-jalur-tag.jalur-daring {
  background: #e0f2fe;
  color: #0369a1;
  border: 1px solid #bae6fd;
}

.btn-m-tambah-manual {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 8px 12px;
  font-size: 0.78rem;
  font-weight: 700;
  background: #059669;
  color: #ffffff;
  border: none;
  border-radius: 6px;
  cursor: pointer;
}

/* =======================================================
   REVISI PORTAL PUBLIK MOBILE: MULTI-PASAR, SORTIR & SMART CARDS
   ======================================================= */
.m-enhanced-controls {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.m-filter-row-2 {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 8px;
}

.m-multi-market-btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
  width: 100%;
  padding: 9px 10px;
  border-radius: 10px;
  border: 1.5px solid #e2e8f0;
  background: #ffffff;
  font-size: 0.76rem;
  font-weight: 700;
  color: #334155;
  text-align: left;
  overflow: hidden;
  box-sizing: border-box;
}

.m-multi-market-btn span:first-child {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.m-multi-market-btn.has-pick {
  background: #fef2f2;
  border-color: #fca5a5;
  color: #8b1e1e;
}

.m-chev { font-size: 0.65rem; opacity: 0.7; flex-shrink: 0; }

.m-sort-select {
  width: 100%;
  padding: 9px 10px;
  border-radius: 10px;
  border: 1.5px solid #e2e8f0;
  background: #ffffff;
  font-size: 0.76rem;
  font-weight: 700;
  color: #334155;
}

.m-picked-markets-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.m-picked-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  background: #fee2e2;
  color: #991b1b;
  font-size: 0.7rem;
  font-weight: 700;
  padding: 3px 9px;
  border-radius: 999px;
}

.m-picked-chip button {
  background: none;
  border: none;
  color: #991b1b;
  font-weight: 800;
  padding: 0;
}

.m-clear-picked-btn {
  background: none;
  border: none;
  color: #64748b;
  font-size: 0.7rem;
  font-weight: 700;
  text-decoration: underline;
}

.m-mode-toggle-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  background: #f1f5f9;
  padding: 3px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  gap: 3px;
}

.m-mode-btn {
  border: none;
  background: transparent;
  padding: 7px 4px;
  border-radius: 7px;
  font-size: 0.7rem;
  font-weight: 700;
  color: #475569;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.m-mode-btn.active {
  background: #ffffff;
  color: #8b1e1e;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.m-pub-state-box {
  margin: 12px 16px;
  padding: 20px 16px;
  text-align: center;
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  border-radius: 12px;
  font-size: 0.82rem;
  color: #475569;
}

.m-pub-state-box.is-err {
  background: #fef2f2;
  border-color: #fecaca;
  color: #991b1b;
}

.m-pub-retry-btn {
  margin-top: 10px;
  padding: 8px 16px;
  border-radius: 8px;
  background: #8b1e1e;
  color: #ffffff;
  border: none;
  font-size: 0.78rem;
  font-weight: 700;
}

.m-smart-cards-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 0 14px 24px 14px;
}

.m-smart-card {
  background: #ffffff;
  border: 1.5px solid #e2e8f0;
  border-radius: 14px;
  padding: 13px 14px;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.04);
}

.m-sc-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.m-delta-pill {
  font-size: 0.66rem;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  white-space: nowrap;
}

.m-delta-pill.up { background: #fee2e2; color: #b91c1c; }
.m-delta-pill.down { background: #dcfce7; color: #15803d; }
.m-delta-pill.stable { background: #f1f5f9; color: #475569; }

.m-sc-title {
  margin: 0 0 4px 0;
  font-size: 1rem;
  font-weight: 800;
  color: #0f172a;
}

.m-sc-price {
  font-size: 1.18rem;
  font-weight: 800;
  color: #8b1e1e;
  margin-bottom: 10px;
}

.m-price-sep { color: #94a3b8; font-weight: 500; }

.m-sc-compare-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-bottom: 10px;
}

.m-sc-cmp-line {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.72rem;
}

.m-sc-cmp-line.cheap span:first-child { color: #15803d; font-weight: 700; white-space: nowrap; }
.m-sc-cmp-line.exp span:first-child { color: #dc2626; font-weight: 700; white-space: nowrap; }

.m-sc-market-name {
  flex: 1;
  color: #475569;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.m-sc-cmp-line strong { color: #0f172a; font-weight: 800; white-space: nowrap; }

.m-sc-single-info {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 0.74rem;
  color: #334155;
}

.m-sc-conv {
  background: #e0f2fe;
  color: #0369a1;
  font-size: 0.66rem;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 999px;
}

.m-sc-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 8px;
  border-top: 1px dashed #e2e8f0;
}

.m-sc-cta {
  font-size: 0.72rem;
  font-weight: 800;
  color: #8b1e1e;
}

.m-flat-clickable { cursor: pointer; }
.m-flat-cheap { border-color: #86efac !important; }
.m-flat-exp { border-color: #fca5a5 !important; }
.m-flat-pos-row { margin-bottom: 4px; }
.m-flat-badge-cheap { background: #16a34a; color: #fff; font-size: 0.62rem; font-weight: 700; padding: 2px 6px; border-radius: 999px; }
.m-flat-badge-exp { background: #dc2626; color: #fff; font-size: 0.62rem; font-weight: 700; padding: 2px 6px; border-radius: 999px; }
.m-flat-conv-hint { font-size: 0.66rem; color: #0369a1; font-weight: 600; margin-bottom: 6px; }

/* Modal Multi-Select Pasar & Modal Rincian/Tolak Pengajuan Harga Pangan Mobile */
.m-market-picker-overlay,
.m-mp-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.6);
  z-index: 22000;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.m-market-picker-sheet,
.m-mp-sheet {
  background: #ffffff;
  width: 100%;
  max-width: 520px;
  max-height: 85vh;
  max-height: 85dvh;
  border-radius: 18px 18px 0 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.m-mp-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-shrink: 0;
  gap: 10px;
  padding: 14px 16px;
  background: #8b1e1e;
  color: #ffffff;
}

.m-mp-header h4 { margin: 0; font-size: 0.96rem; font-weight: 800; }
.m-mp-header p { margin: 3px 0 0 0; font-size: 0.72rem; opacity: 0.88; }
.m-mp-close { background: rgba(255,255,255,0.2); border: none; color: #fff; width: 28px; height: 28px; border-radius: 50%; font-weight: 700; flex-shrink: 0; }

.m-mp-quick-row {
  display: flex;
  justify-content: space-between;
  flex-shrink: 0;
  padding: 10px 16px;
  border-bottom: 1px solid #e2e8f0;
  background: #f8fafc;
}

.m-mp-quick-row button {
  background: none;
  border: none;
  color: #8b1e1e;
  font-size: 0.78rem;
  font-weight: 700;
}

.m-mp-list {
  flex: 1;
  min-height: 0;
  padding: 10px 16px;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.m-mp-empty {
  text-align: center;
  padding: 18px;
  color: #64748b;
  font-size: 0.8rem;
}

.m-mp-item {
  display: flex;
  align-items: flex-start;
  flex-shrink: 0;
  gap: 10px;
  min-height: 44px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  font-size: 0.84rem;
  line-height: 1.35;
  color: #1e293b;
  box-sizing: border-box;
}

.m-mp-item.checked {
  background: #fef2f2;
  border-color: #fca5a5;
  color: #8b1e1e;
  font-weight: 700;
}

.m-mp-item input {
  width: 17px;
  height: 17px;
  flex-shrink: 0;
  margin-top: 2px;
  accent-color: #8b1e1e;
}

.m-mp-footer {
  flex-shrink: 0;
  padding: 12px 16px max(20px, env(safe-area-inset-bottom, 16px)) 16px;
  border-top: 1px solid #e2e8f0;
  background: #ffffff;
}

.m-mp-apply-btn {
  width: 100%;
  padding: 12px;
  border-radius: 10px;
  background: #8b1e1e;
  color: #ffffff;
  border: none;
  font-size: 0.88rem;
  font-weight: 800;
}

/* Filter Cepat Kelompok Induk, Sub-Varian & Matriks Perbandingan Pasar (Mobile) */
.m-parent-scroll {
  display: flex;
  align-items: center;
  gap: 7px;
  overflow-x: auto;
  padding: 2px 14px 10px 14px;
  -webkit-overflow-scrolling: touch;
}

.m-parent-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 0.74rem;
  font-weight: 700;
  white-space: nowrap;
  flex-shrink: 0;
}

.m-parent-pill.active {
  background: #8b1e1e;
  border-color: #8b1e1e;
  color: #ffffff;
}

.m-parent-badge {
  background: #f1f5f9;
  color: #475569;
  font-size: 0.64rem;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 999px;
}

.m-parent-pill.active .m-parent-badge {
  background: rgba(255, 255, 255, 0.25);
  color: #ffffff;
}

.m-subvariant-panel {
  background: linear-gradient(135deg, #fff7ed 0%, #fef2f2 100%);
  border: 1px solid #fecaca;
  border-radius: 10px;
  padding: 9px 10px;
}

.m-subvar-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
  margin-bottom: 7px;
  font-size: 0.72rem;
  font-weight: 800;
  color: #8b1e1e;
}

.m-btn-jump-matrix {
  background: #8b1e1e;
  color: #ffffff;
  border: none;
  border-radius: 999px;
  padding: 4px 9px;
  font-size: 0.66rem;
  font-weight: 700;
}

.m-subvar-scroll {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding-bottom: 2px;
  -webkit-overflow-scrolling: touch;
}

.m-subvar-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 9px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #1e293b;
  font-size: 0.72rem;
  font-weight: 700;
  white-space: nowrap;
  flex-shrink: 0;
}

.m-subvar-chip.active {
  background: #8b1e1e;
  border-color: #8b1e1e;
  color: #ffffff;
}

.m-subvar-price {
  font-size: 0.65rem;
  font-weight: 700;
  color: #059669;
  background: #ecfdf5;
  padding: 1px 6px;
  border-radius: 999px;
}

.m-subvar-chip.active .m-subvar-price {
  background: rgba(255, 255, 255, 0.22);
  color: #ffffff;
}

.m-matrix-wrap {
  padding: 0 12px 24px 12px;
}

.m-matrix-card {
  background: #ffffff;
  border: 1.5px solid #e2e8f0;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.05);
}

.m-matrix-legend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  font-size: 0.68rem;
  color: #475569;
  font-weight: 700;
}

.m-leg-cheap { background: #dcfce7; color: #166534; padding: 2px 7px; border-radius: 999px; }
.m-leg-exp { background: #fee2e2; color: #991b1b; padding: 2px 7px; border-radius: 999px; }

.m-matrix-scroll {
  width: 100%;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.m-matrix-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.74rem;
  min-width: 520px;
}

.m-matrix-table thead th {
  background: #8b1e1e;
  color: #ffffff;
  padding: 9px 10px;
  text-align: left;
  font-weight: 700;
  white-space: nowrap;
  border-right: 1px solid rgba(255, 255, 255, 0.14);
}

.m-matrix-table thead th.m-mx-sticky {
  position: sticky;
  left: 0;
  z-index: 3;
  background: #701616;
  min-width: 122px;
  max-width: 146px;
  white-space: normal;
}

.m-matrix-table thead th.m-mx-num {
  text-align: right;
  min-width: 108px;
}

.m-matrix-table tbody tr {
  border-bottom: 1px solid #e2e8f0;
}

.m-matrix-table tbody td {
  padding: 9px 10px;
  vertical-align: middle;
  border-right: 1px solid #f1f5f9;
}

.m-matrix-table tbody td.m-mx-sticky {
  position: sticky;
  left: 0;
  z-index: 2;
  background: #ffffff;
  border-right: 2px solid #e2e8f0;
  max-width: 146px;
}

.m-mx-name { font-weight: 800; color: #0f172a; font-size: 0.76rem; word-break: break-word; line-height: 1.25; }
.m-mx-sub { font-size: 0.65rem; color: #64748b; margin-top: 2px; }

.m-mx-cell {
  text-align: right;
  white-space: nowrap;
}

.m-mx-cell.is-cheap { background: #f0fdf4; }
.m-mx-cell.is-exp { background: #fef2f2; }

.m-mx-val { font-weight: 800; color: #0f172a; font-size: 0.78rem; }
.m-mx-cell.is-cheap .m-mx-val { color: #15803d; }
.m-mx-cell.is-exp .m-mx-val { color: #b91c1c; }

.m-mx-tag {
  display: inline-block;
  margin-top: 2px;
  font-size: 0.6rem;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 999px;
}
.m-mx-tag.cheap { background: #dcfce7; color: #166534; }
.m-mx-tag.exp { background: #fee2e2; color: #991b1b; }
.m-mx-empty { color: #cbd5e1; font-weight: 700; }

.m-mx-avg {
  text-align: right;
  background: #f8fafc;
  white-space: nowrap;
}
.m-mx-avg-val { font-weight: 800; color: #8b1e1e; font-size: 0.78rem; }
.m-mx-hist { font-size: 0.64rem; font-weight: 700; color: #1d4ed8; }

/* Admin Master Komoditas Mobile */
.m-mk-form-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: #f8fafc;
  padding: 10px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  margin-bottom: 12px;
}

.m-mk-groups-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.m-mk-group-card {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 10px;
}

.m-mk-group-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
  padding-bottom: 6px;
  border-bottom: 1px solid #e2e8f0;
  font-size: 0.82rem;
  color: #8b1e1e;
}

.m-mk-group-head span {
  font-size: 0.68rem;
  font-weight: 700;
  background: #fee2e2;
  color: #991b1b;
  padding: 2px 7px;
  border-radius: 999px;
}

.m-mk-items {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.m-mk-item-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 8px 10px;
}

.m-mk-item-name { font-size: 0.8rem; font-weight: 800; color: #0f172a; }
.m-mk-item-meta { font-size: 0.68rem; color: #64748b; margin-top: 2px; }
.m-mk-item-syn { font-size: 0.66rem; color: #0369a1; margin-top: 2px; }

/* ============================================================================
   GPM PUBLIK & PETUGAS MOBILE (AUTO-CLOSE WITA, KUOTA, RIWAYAT KERAMAIAN)
   ============================================================================ */
.m-gpm-pub-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin: 12px 0;
}

.m-gpm-pub-tab {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px 8px;
  border-radius: 10px;
  border: 1.5px solid #e2e8f0;
  background: #ffffff;
  color: #475569;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
}

.m-gpm-pub-tab.active {
  background: #8b1e1e;
  border-color: #8b1e1e;
  color: #ffffff;
  box-shadow: 0 3px 10px rgba(139, 30, 30, 0.22);
}

.m-gpm-pub-count {
  background: rgba(15, 23, 42, 0.1);
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 800;
}

.m-gpm-pub-tab.active .m-gpm-pub-count {
  background: rgba(255, 255, 255, 0.22);
  color: #ffffff;
}

.m-gpm-filter-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.m-gpm-filter-select {
  flex: 1 1 46%;
  min-width: 130px;
  padding: 9px 10px;
  border-radius: 8px;
  border: 1.5px solid #cbd5e1;
  background: #ffffff;
  color: #1e293b;
  font-size: 0.78rem;
  font-weight: 600;
}

.m-gpm-gps-btn {
  flex: 1 1 100%;
  padding: 9px 12px;
  border-radius: 8px;
  border: 1.5px solid #cbd5e1;
  background: #f8fafc;
  color: #334155;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
}

.m-gpm-gps-btn.active {
  background: #eff6ff;
  border-color: #2563eb;
  color: #1d4ed8;
}

.m-gpm-status-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 8px;
  border-radius: 999px;
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.01em;
}

.m-gpm-status-pill.st-berlangsung { background: #dcfce7; color: #166534; }
.m-gpm-status-pill.st-akan-datang { background: #dbeafe; color: #1e40af; }
.m-gpm-status-pill.st-penuh { background: #fee2e2; color: #991b1b; }
.m-gpm-status-pill.st-selesai { background: #e2e8f0; color: #475569; }

.m-map-grid-pin {
  flex-direction: column !important;
  align-items: stretch !important;
  gap: 5px;
}

.m-map-grid-pin.is-full {
  opacity: 0.85;
  border-style: dashed;
}

.pin-top-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
}

.m-pin-quota-pill {
  font-size: 0.68rem;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 999px;
  background: #f1f5f9;
  color: #334155;
}

.m-pin-quota-pill.full {
  background: #fee2e2;
  color: #991b1b;
}

.pin-time-sub {
  display: block;
  font-size: 0.7rem;
  color: #64748b;
  margin-top: 2px;
}

.m-event-quota.quota-habis {
  background: #fee2e2;
  color: #991b1b;
}

.m-gpm-progress-track {
  width: 100%;
  height: 7px;
  background: #e2e8f0;
  border-radius: 999px;
  overflow: hidden;
}

.m-gpm-progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #16a34a, #22c55e);
  border-radius: 999px;
  transition: width 0.3s ease;
}

.m-gpm-progress-fill.full {
  background: linear-gradient(90deg, #dc2626, #ef4444);
}

.m-gpm-locked-banner {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px;
  border-radius: 10px;
  margin-top: 12px;
  font-size: 0.8rem;
  line-height: 1.4;
}

.m-gpm-locked-banner.locked-ended {
  background: #fef2f2;
  border: 1.5px solid #fca5a5;
  color: #991b1b;
}

.m-gpm-locked-banner.locked-full {
  background: #fffbeb;
  border: 1.5px solid #fcd34d;
  color: #92400e;
}

.m-gpm-locked-banner p {
  margin: 3px 0 0 0;
  font-size: 0.75rem;
}

.m-lock-ico {
  font-size: 1.35rem;
  line-height: 1;
}

.m-gpm-empty-card {
  background: #ffffff;
  border: 1.5px dashed #cbd5e1;
  border-radius: 12px;
  padding: 24px 16px;
  text-align: center;
  margin-bottom: 14px;
}

.m-gpm-empty-ico { font-size: 2rem; margin-bottom: 6px; }
.m-gpm-empty-card h4 { margin: 0 0 6px 0; font-size: 0.96rem; color: #1e293b; }
.m-gpm-empty-card p { margin: 0; font-size: 0.78rem; color: #64748b; line-height: 1.45; }

.m-gpm-empty-btn {
  padding: 8px 14px;
  border-radius: 8px;
  border: none;
  background: #8b1e1e;
  color: #ffffff;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
}

.m-gpm-empty-btn.secondary {
  background: #e2e8f0;
  color: #334155;
}

.m-btn-retry-small {
  background: #8b1e1e;
  color: #ffffff;
  border: none;
  border-radius: 6px;
  padding: 5px 10px;
  font-size: 0.72rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}

/* Riwayat GPM Publik Mobile */
.m-gpm-hist-kpi-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
  margin-bottom: 10px;
}

.m-hist-kpi-box {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.m-hist-kpi-box .lbl { font-size: 0.68rem; color: #64748b; font-weight: 600; }
.m-hist-kpi-box strong { font-size: 1.05rem; color: #8b1e1e; font-weight: 800; }

.m-gpm-privacy-strip {
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  color: #166534;
  font-size: 0.72rem;
  padding: 8px 10px;
  border-radius: 8px;
  margin-bottom: 12px;
  line-height: 1.4;
}

.m-pub-hist-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.m-pub-hist-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 12px;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.04);
}

.m-pub-hist-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 6px;
}

.m-pub-hist-title { margin: 0 0 4px 0; font-size: 0.92rem; color: #0f172a; font-weight: 800; }
.m-pub-hist-meta { margin: 2px 0; font-size: 0.74rem; color: #475569; }

.m-pub-hist-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 8px;
  margin-top: 8px;
  text-align: center;
}

.m-pub-hist-stats .lbl { display: block; font-size: 0.66rem; color: #64748b; }
.m-pub-hist-stats strong { font-size: 0.88rem; color: #0f172a; }

.m-pub-hist-kom {
  margin-top: 8px;
  padding-top: 6px;
  border-top: 1px dashed #e2e8f0;
  font-size: 0.73rem;
  color: #475569;
}

.m-crowd-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 0.68rem;
  font-weight: 800;
}

.m-crowd-badge.crowd-sangat-ramai { background: #fee2e2; color: #b91c1c; }
.m-crowd-badge.crowd-ramai { background: #ffedd5; color: #c2410c; }
.m-crowd-badge.crowd-cukup { background: #dcfce7; color: #15803d; }
.m-crowd-badge.crowd-normal { background: #e0f2fe; color: #0369a1; }
.m-crowd-badge.crowd-sepi { background: #f1f5f9; color: #64748b; }

/* Petugas GPM Tambahan Mobile */
.m-scan-event-strip {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 8px 10px;
  margin-bottom: 10px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 0.76rem;
  color: #334155;
}

.btn-m-cancel-hadir {
  margin-top: 8px;
  width: 100%;
  padding: 8px;
  border-radius: 6px;
  border: 1px solid #fca5a5;
  background: #ffffff;
  color: #b91c1c;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
}

.m-antrean-quota-strip {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 10px;
  margin: 10px 0;
}

.m-aqs-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 6px;
}

.m-aqs-time { font-size: 0.72rem; color: #64748b; font-weight: 600; }

.m-aqs-nums {
  display: flex;
  justify-content: space-between;
  font-size: 0.75rem;
  color: #334155;
  margin-bottom: 6px;
}

.btn-m-ubah-kuota {
  background: #1d4ed8;
  color: #ffffff;
  border: none;
  border-radius: 8px;
  padding: 9px 12px;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
}

.m-queue-right-col {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 5px;
}

.btn-m-toggle-hadir {
  padding: 4px 8px;
  border-radius: 6px;
  font-size: 0.68rem;
  font-weight: 700;
  border: none;
  cursor: pointer;
}

.btn-m-toggle-hadir.hadirkan { background: #16a34a; color: #ffffff; }
.btn-m-toggle-hadir.batal { background: #fee2e2; color: #b91c1c; }

.m-autoclose-hint {
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1e40af;
  font-size: 0.73rem;
  padding: 7px 10px;
  border-radius: 8px;
  margin-top: -4px;
}

.m-preset-loc-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 4px;
}

.m-preset-loc-btn {
  padding: 5px 8px;
  border-radius: 999px;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #334155;
  font-size: 0.7rem;
  font-weight: 700;
  cursor: pointer;
}

.m-history-3col {
  grid-template-columns: repeat(3, 1fr) !important;
}

.m-kuota-info-box {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 10px;
  text-align: center;
  font-size: 0.74rem;
}

.m-kuota-info-box span { display: block; color: #64748b; }
.m-kuota-info-box strong { font-size: 0.95rem; color: #0f172a; }

.m-quick-add-kuota-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  margin-top: 4px;
}

.m-quick-add-kuota-row button {
  padding: 7px 6px;
  border-radius: 6px;
  border: 1.5px solid #93c5fd;
  background: #eff6ff;
  color: #1d4ed8;
  font-weight: 800;
  font-size: 0.76rem;
  cursor: pointer;
}

/* ============================================================================
   PERBAIKAN RESPONSIF LAYAR ANDROID SEMPIT (HARGA PANGAN & 3 MENU PUBLIK)
   ============================================================================ */
.m-filter-row-2 > *,
.m-mode-toggle-row > * {
  min-width: 0;
}

.m-mode-btn {
  overflow: hidden;
  text-overflow: ellipsis;
}

.m-sc-cmp-line {
  min-width: 0;
}

.m-sc-market-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 380px) {
  .mobile-tab-item {
    font-size: 0.72rem;
    padding: 7px 4px;
  }

  .m-filter-row-2 {
    grid-template-columns: 1fr;
  }

  .m-mode-btn {
    font-size: 0.66rem;
    padding: 7px 2px;
  }

  .mobile-commodity-2col-grid {
    grid-template-columns: 1fr;
  }

  .m-sc-price {
    font-size: 1.15rem;
  }

  .m-matrix-table thead th.m-mx-sticky,
  .m-matrix-table tbody td.m-mx-sticky {
    min-width: 120px;
    max-width: 135px;
  }
}

/* ============================================================================
   BERANDA OPERASIONAL STAF, INPUT CEPAT PER PASAR & VERIFIKASI BATCH (MOBILE)
   ============================================================================ */
.m-staf-hero-box {
  background: linear-gradient(135deg, #8b1e1e 0%, #681313 100%);
  color: #ffffff;
  border-radius: 14px;
  padding: 16px;
  margin-bottom: 14px;
}

.m-staf-date-chip {
  display: inline-block;
  background: rgba(255, 255, 255, 0.18);
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
}

.m-staf-hero-title {
  margin: 8px 0 4px 0;
  font-size: 1.15rem;
  font-weight: 800;
}

.m-staf-hero-desc {
  margin: 0 0 12px 0;
  font-size: 0.78rem;
  color: rgba(255, 255, 255, 0.9);
  line-height: 1.4;
}

.m-staf-hero-btns {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.m-staf-hero-btn {
  border: none;
  border-radius: 9px;
  padding: 10px 8px;
  font-size: 0.78rem;
  font-weight: 800;
  cursor: pointer;
}

.m-staf-hero-btn.primary {
  background: #ffffff;
  color: #8b1e1e;
}

.m-staf-hero-btn.secondary {
  background: rgba(255, 255, 255, 0.16);
  color: #ffffff;
  border: 1px solid rgba(255, 255, 255, 0.35);
}

.m-staf-ops-section {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 14px;
  margin-top: 12px;
}

.m-staf-sec-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 8px;
}

.m-staf-sec-head h3 {
  margin: 0;
  font-size: 0.92rem;
  font-weight: 800;
  color: #0f172a;
}

.m-staf-sec-head small {
  color: #64748b;
  font-size: 0.74rem;
}

.m-staf-pct-pill {
  background: #dcfce7;
  color: #166534;
  font-weight: 800;
  font-size: 0.78rem;
  padding: 3px 9px;
  border-radius: 999px;
}

.m-staf-bar-track {
  height: 7px;
  background: #e2e8f0;
  border-radius: 999px;
  overflow: hidden;
  margin-bottom: 10px;
}

.m-staf-bar-fill {
  height: 100%;
  background: #16a34a;
  border-radius: 999px;
}

.m-staf-market-list {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.m-staf-market-card,
.m-staf-sub-card,
.m-verif-batch-card {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 11px 12px;
}

.m-staf-market-card {
  border-left: 4px solid #94a3b8;
}

.m-staf-market-card.st-revisi { border-left-color: #dc2626; background: #fff5f5; }
.m-staf-market-card.st-menunggu { border-left-color: #d97706; }
.m-staf-market-card.st-terbaru { border-left-color: #16a34a; }
.m-staf-market-card.st-perlu_update { border-left-color: #ea580c; }

.m-staf-mc-top,
.m-staf-sub-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 4px;
  font-size: 0.86rem;
  color: #0f172a;
}

.m-staf-status-tag,
.m-staf-batch-pill {
  font-size: 0.68rem;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 999px;
}

.m-staf-status-tag.st-revisi,
.m-staf-batch-pill.st-ditolak { background: #fee2e2; color: #991b1b; }
.m-staf-status-tag.st-menunggu,
.m-staf-batch-pill.st-diajukan { background: #fef3c7; color: #92400e; }
.m-staf-status-tag.st-terbaru,
.m-staf-batch-pill.st-diverifikasi { background: #dcfce7; color: #166534; }
.m-staf-status-tag.st-perlu_update { background: #ffedd5; color: #9a3412; }
.m-staf-status-tag.st-kosong { background: #e2e8f0; color: #475569; }

.m-staf-mc-meta,
.m-staf-sub-meta {
  font-size: 0.74rem;
  color: #64748b;
  line-height: 1.35;
}

.m-staf-sub-note {
  margin-top: 6px;
  padding: 6px 8px;
  border-radius: 6px;
  font-size: 0.74rem;
  background: #eef2ff;
  color: #3730a3;
}

.m-staf-sub-note.is-reject {
  background: #fee2e2;
  color: #991b1b;
}

.m-staf-mc-btn {
  margin-top: 8px;
  width: 100%;
  background: #0f172a;
  color: #ffffff;
  border: none;
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
}

.m-staf-mc-btn.is-urgent {
  background: #dc2626;
}

.m-staf-sub-btns {
  display: flex;
  gap: 6px;
  margin-top: 8px;
}

.m-staf-mini-btn {
  background: #ffffff;
  color: #1e293b;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  padding: 5px 10px;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
}

.m-staf-mini-btn.is-revisi {
  background: #dc2626;
  color: #ffffff;
  border-color: #dc2626;
}

/* Input Cepat Per Pasar Mobile */
.m-fast-header-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(124px, 140px);
  gap: 8px;
  margin-bottom: 10px;
}

.m-date-input,
.m-fast-search-input {
  width: 100%;
  padding: 9px 10px;
  border: 1.5px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.84rem;
  background: #ffffff;
  box-sizing: border-box;
}

.m-fast-search-wrap {
  margin-bottom: 8px;
}

.m-fast-pills-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}

.m-fast-pill {
  background: #f1f5f9;
  color: #334155;
  border: 1px solid #cbd5e1;
  border-radius: 999px;
  padding: 5px 10px;
  font-size: 0.72rem;
  font-weight: 700;
  cursor: pointer;
}

.m-fast-pill.active {
  background: #8b1e1e;
  color: #ffffff;
  border-color: #8b1e1e;
}

.m-fast-pill.is-add {
  background: #eff6ff;
  color: #1d4ed8;
  border-color: #bfdbfe;
  margin-left: auto;
}

.m-fast-single-box {
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  padding: 10px;
  margin-bottom: 10px;
}

.btn-m-add-fast-row {
  width: 100%;
  background: #8b1e1e;
  color: #ffffff;
  border: none;
  border-radius: 8px;
  padding: 10px;
  font-weight: 700;
  font-size: 0.82rem;
  cursor: pointer;
}

.m-fast-rows-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 440px;
  overflow-y: auto;
  padding-right: 2px;
}

.m-fast-row-card {
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 10px;
  background: #ffffff;
  flex-shrink: 0;
}

.m-fast-row-card.is-edited {
  background: #fffbeb;
  border-color: #f59e0b;
}

.m-fast-row-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 8px;
}

.m-fast-row-name {
  font-size: 0.86rem;
  color: #0f172a;
}

.m-fast-row-meta {
  font-size: 0.7rem;
  color: #64748b;
}

.m-fast-diff-badge {
  font-size: 0.68rem;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 999px;
  white-space: nowrap;
}

.m-fast-diff-badge.is-up { background: #fee2e2; color: #b91c1c; }
.m-fast-diff-badge.is-down { background: #dcfce7; color: #15803d; }
.m-fast-diff-badge.is-new { background: #dbeafe; color: #1d4ed8; }
.m-fast-diff-badge.is-same { background: #f1f5f9; color: #475569; }
.m-fast-diff-badge.is-idle { color: #94a3b8; }

.m-fast-row-bottom {
  display: grid;
  grid-template-columns: 1fr 1.2fr;
  gap: 8px;
  align-items: center;
}

.m-fast-old-lbl {
  display: block;
  font-size: 0.68rem;
  color: #64748b;
  margin-bottom: 2px;
}

.m-fast-old-col strong {
  font-size: 0.84rem;
  color: #334155;
}

.m-fast-num-input {
  width: 100%;
  padding: 7px 9px;
  border: 1.5px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.88rem;
  font-weight: 800;
  color: #8b1e1e;
  background: #ffffff;
  box-sizing: border-box;
}

.m-fast-submit-panel {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1.5px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.m-fast-check-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.78rem;
  color: #1e293b;
  font-weight: 600;
}

.m-fast-safe-note {
  font-size: 0.72rem;
  color: #15803d;
  font-weight: 600;
}

.m-fast-submit-btns {
  display: flex;
  gap: 8px;
  align-items: stretch;
}

.m-fast-right-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  margin-bottom: 10px;
}

.m-fast-rtab {
  padding: 8px 6px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #475569;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
}

.m-fast-rtab.active {
  background: #8b1e1e;
  color: #ffffff;
  border-color: #8b1e1e;
}

.m-verif-batch-card {
  border-color: #fecaca;
  background: #fffafa;
}

.m-verif-batch-preview {
  margin-top: 8px;
  background: #ffffff;
  border: 1px solid #f1f5f9;
  border-radius: 8px;
  padding: 8px 10px;
}

.m-vbp-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  font-size: 0.76rem;
  padding: 3px 0;
}

@media (max-width: 400px) {
  .m-fast-header-grid {
    grid-template-columns: 1fr;
  }
}

/* HYBRID PENGAJUAN HARGA PANGAN MOBILE */
.m-pengajuan-subtabs {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  margin-bottom: 12px;
}

.m-pengajuan-stab {
  padding: 9px 6px;
  border-radius: 9px;
  border: 1.5px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 0.74rem;
  font-weight: 800;
  cursor: pointer;
}

.m-pengajuan-stab.active {
  background: #8b1e1e;
  color: #ffffff;
  border-color: #8b1e1e;
}

.m-pengajuan-ctx-banner {
  border-radius: 10px;
  padding: 10px;
  margin-bottom: 10px;
  font-size: 0.75rem;
  line-height: 1.4;
}

.m-pengajuan-ctx-banner.is-pending {
  background: #fffbeb;
  border: 1.5px solid #fcd34d;
  color: #92400e;
}

.m-pengajuan-ctx-banner.is-draft {
  background: #eff6ff;
  border: 1.5px solid #93c5fd;
  color: #1e40af;
}

.m-pengajuan-ctx-banner.is-reject {
  background: #fef2f2;
  border: 1.5px solid #fca5a5;
  color: #991b1b;
}

.m-pengajuan-ref-box {
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  border-radius: 8px;
  padding: 7px 9px;
  margin-bottom: 10px;
  font-size: 0.73rem;
  color: #475569;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.m-pengajuan-3btns {
  display: grid;
  grid-template-columns: 1fr 1fr 1.1fr;
  gap: 6px;
  margin-top: 4px;
}

.m-btn-p-tambah {
  background: #0f172a;
  color: #ffffff;
  border: none;
  border-radius: 8px;
  padding: 10px 6px;
  font-size: 0.78rem;
  font-weight: 800;
  cursor: pointer;
}

.m-btn-p-simpan {
  background: #eff6ff;
  color: #1d4ed8;
  border: 1.5px solid #93c5fd;
  border-radius: 8px;
  padding: 10px 6px;
  font-size: 0.78rem;
  font-weight: 800;
  cursor: pointer;
}

.m-btn-p-ajukan {
  background: #8b1e1e;
  color: #ffffff;
  border: none;
  border-radius: 8px;
  padding: 10px 6px;
  font-size: 0.78rem;
  font-weight: 800;
  cursor: pointer;
}

.m-pengajuan-3btns button:disabled,
.m-btn-p-simpan:disabled,
.m-btn-hybrid-load:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.m-btn-hybrid-load {
  background: #fef3c7;
  color: #92400e;
  border: 1.5px solid #fcd34d;
  border-radius: 7px;
  padding: 5px 8px;
  font-size: 0.72rem;
  font-weight: 800;
  cursor: pointer;
}

.m-btn-row-hapus {
  background: #fef2f2;
  color: #dc2626;
  border: 1px solid #fecaca;
  border-radius: 6px;
  padding: 3px 7px;
  font-size: 0.7rem;
  font-weight: 700;
  cursor: pointer;
}

.m-staf-batch-pill.st-draft,
.m-staf-status-tag.st-draft {
  background: #dbeafe;
  color: #1e40af;
}

.m-staf-market-card.st-draft {
  border-left: 4px solid #2563eb;
}

/* ─── KABID MOBILE: PERIODE BERANDA, DELTA VERIFIKASI, FILTER & EKSPOR ─── */
.m-kabid-period-bar {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 5px;
  background: rgba(255, 255, 255, 0.72);
  border: 1px solid #fecaca;
  border-radius: 10px;
  padding: 4px;
  margin-bottom: 10px;
}

.m-kabid-period-btn {
  border: none;
  background: transparent;
  color: #475569;
  font-size: 0.75rem;
  font-weight: 700;
  padding: 6px 4px;
  border-radius: 7px;
  cursor: pointer;
}

.m-kabid-period-btn.active {
  background: #8b1e1e;
  color: #ffffff;
}

.m-btn-link-inline {
  background: #fef2f2;
  color: #8b1e1e;
  border: 1px solid #fecaca;
  border-radius: 7px;
  padding: 5px 10px;
  font-size: 0.74rem;
  font-weight: 800;
  cursor: pointer;
}

.m-kabid-serapan-bar {
  width: 100%;
  height: 6px;
  background: #e2e8f0;
  border-radius: 999px;
  overflow: hidden;
  margin-top: 6px;
}

.m-kabid-serapan-fill {
  height: 100%;
  background: linear-gradient(90deg, #16a34a, #15803d);
  border-radius: 999px;
}

.m-vbp-sub {
  font-size: 0.7rem;
  color: #64748b;
  margin-top: 2px;
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.m-vbp-diff {
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 0.68rem;
}

.m-vbp-diff.up { background: #fee2e2; color: #b91c1c; }
.m-vbp-diff.down { background: #dcfce7; color: #166534; }
.m-vbp-diff.same { background: #f1f5f9; color: #475569; }
.m-vbp-diff.new { background: #dbeafe; color: #1d4ed8; }

.m-kabid-filter-box {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 10px;
  margin-bottom: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.m-kabid-filter-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
  gap: 6px;
}

.m-kabid-filter-input,
.m-kabid-filter-select {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.8rem;
  font-weight: 600;
  color: #0f172a;
  background: #ffffff;
  box-sizing: border-box;
}

.m-kabid-export-btns {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.btn-m-export-pdf {
  background: #8b1e1e;
  color: #ffffff;
  border: none;
  border-radius: 10px;
  padding: 12px 10px;
  font-size: 0.84rem;
  font-weight: 800;
  cursor: pointer;
}

.btn-m-export-csv:disabled,
.btn-m-export-pdf:disabled,
.m-kabid-btn-bulk:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.m-kabid-bulk-box {
  background: linear-gradient(135deg, #f0fdf4 0%, #ffffff 100%);
  border: 1.5px solid #bbf7d0;
  border-radius: 12px;
  padding: 12px;
  margin-bottom: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.m-kabid-bulk-box strong {
  display: block;
  font-size: 0.86rem;
  color: #14532d;
}

.m-kabid-bulk-box small {
  display: block;
  font-size: 0.75rem;
  color: #475569;
  margin-top: 2px;
}

.m-kabid-btn-bulk {
  background: linear-gradient(135deg, #166534 0%, #15803d 100%);
  color: #ffffff;
  border: none;
  border-radius: 9px;
  padding: 10px 12px;
  font-size: 0.82rem;
  font-weight: 800;
  cursor: pointer;
}

.m-kabid-direct-banner {
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1e3a8a;
  border-radius: 10px;
  padding: 10px 12px;
  margin-bottom: 12px;
  font-size: 0.78rem;
  line-height: 1.45;
}


/* ─── ADMIN, SUPERADMIN & RESPONSIVITAS LAYAR KECIL (360px - 480px) ─── */
.banner-superadmin {
  background: linear-gradient(135deg, #fffbeb 0%, #ffffff 100%);
  border-left: 4px solid #d97706;
}

.m-admin-role-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(92px, 1fr));
  gap: 8px;
}

.m-admin-role-tile {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 9px;
  padding: 9px 10px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.m-admin-role-tile span {
  font-size: 0.7rem;
  color: #64748b;
  font-weight: 700;
}

.m-admin-role-tile strong {
  font-size: 1.15rem;
  color: #0f172a;
  font-weight: 800;
}

.m-admin-role-tile.is-protected {
  background: #fffbeb;
  border-color: #fde68a;
}

.m-admin-role-tile.is-protected strong {
  color: #92400e;
}

.m-self-chip {
  font-size: 0.65rem;
  font-weight: 800;
  background: #dbeafe;
  color: #1e40af;
  padding: 1px 6px;
  border-radius: 999px;
  margin-left: 4px;
  vertical-align: middle;
}

.m-user-locked-note {
  margin-top: 8px;
  padding: 7px 9px;
  border-radius: 7px;
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #92400e;
  font-size: 0.73rem;
  font-weight: 600;
  line-height: 1.35;
}

.m-user-card-actions {
  flex-wrap: wrap;
}

.m-user-card-actions button {
  flex: 1 1 calc(50% - 6px);
  min-width: 96px;
  text-align: center;
}

.m-inline-add-row input {
  min-width: 0;
}

.m-verif-tab {
  white-space: nowrap;
  flex-shrink: 0;
}

.m-user-head-info {
  min-width: 0;
}

.m-user-sub {
  word-break: break-word;
}


/* ═══ MOBILE TIKET DOWNLOAD & MASTER-DETAIL EVENT WORKSPACE GPM (REV 7.2) ═══ */
.m-ticket-actions-stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 12px;
}

.btn-m-download-ticket {
  width: 100%;
  background: #8b1e1e;
  color: #ffffff;
  border: none;
  border-radius: 10px;
  padding: 12px 14px;
  font-size: 0.9rem;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(139, 30, 30, 0.24);
}

.btn-m-download-ticket:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.m-gpm-ws-topbar {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 14px;
}

.m-gpm-ws-tabs,
.m-gpm-inner-two-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  background: #ffffff;
  padding: 5px;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.04);
}

.m-gpm-inner-two-tabs {
  margin-bottom: 14px;
}

.m-gpm-ws-tab-btn {
  border: none;
  background: transparent;
  color: #475569;
  font-size: 0.8rem;
  font-weight: 700;
  padding: 10px 8px;
  border-radius: 9px;
  cursor: pointer;
  text-align: center;
  transition: all 0.2s;
}

.m-gpm-ws-tab-btn.active {
  background: #8b1e1e;
  color: #ffffff;
  box-shadow: 0 2px 8px rgba(139, 30, 30, 0.25);
}

.m-gpm-btn-schedule {
  width: 100%;
  background: linear-gradient(135deg, #8b1e1e, #6b1414);
  color: #ffffff;
  border: none;
  border-radius: 11px;
  padding: 12px 16px;
  font-size: 0.88rem;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(139, 30, 30, 0.22);
}

.m-gpm-btn-outline-slate {
  width: 100%;
  background: #f8fafc;
  color: #334155;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  padding: 10px 14px;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
}

.m-gpm-sec-head-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 12px;
}

.m-gpm-refresh-chip,
.m-gpm-btn-back {
  background: #f1f5f9;
  color: #334155;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 7px 11px;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
}

.m-gpm-empty-card {
  background: #f8fafc;
  border: 1.5px dashed #cbd5e1;
  border-radius: 12px;
  padding: 26px 16px;
  text-align: center;
}

.m-gpm-empty-ico {
  font-size: 2.3rem;
  display: block;
  margin-bottom: 8px;
}

.m-gpm-empty-card h4 {
  margin: 0 0 6px 0;
  font-size: 0.98rem;
  font-weight: 800;
  color: #0f172a;
}

.m-gpm-empty-card p {
  margin: 0 0 14px 0;
  font-size: 0.8rem;
  color: #64748b;
  line-height: 1.48;
}

.m-gpm-empty-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.m-gpm-active-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.m-gpm-active-card {
  background: #ffffff;
  border: 1.5px solid #e2e8f0;
  border-radius: 13px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
}

.m-gpm-ac-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.m-gpm-mode-pill {
  background: #f1f5f9;
  color: #334155;
  border: 1px solid #e2e8f0;
  padding: 3px 8px;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 700;
}

.m-gpm-ac-title {
  margin: 2px 0 0 0;
  font-size: 0.98rem;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.3;
}

.m-gpm-ac-meta {
  margin: 0;
  font-size: 0.78rem;
  color: #475569;
  line-height: 1.38;
}

.m-gpm-ac-metrics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(74px, 1fr));
  gap: 6px;
}

.m-gpm-ac-metrics.m-gpm-ac-metrics-auto {
  grid-template-columns: repeat(auto-fit, minmax(84px, 1fr));
}

.m-gpm-batas-banner {
  margin-top: 10px;
  padding: 9px 11px;
  border-radius: 9px;
  font-size: 0.75rem;
  line-height: 1.45;
  font-weight: 600;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.m-gpm-batas-banner.is-protected {
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1e3a8a;
}

.m-gpm-batas-banner.is-reallocated {
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #92400e;
}

.m-gpm-btn-alihkan {
  align-self: flex-start;
  background: #d97706;
  color: #ffffff;
  border: none;
  border-radius: 7px;
  padding: 6px 11px;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
}

.m-gpm-btn-alihkan:disabled {
  opacity: 0.6;
}

.m-market-summary-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
  margin-bottom: 10px;
}

.m-market-summary-grid.m-ms-3col {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.m-ms-tile {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 8px 6px;
  text-align: center;
  min-width: 0;
}

.m-ms-tile span {
  display: block;
  font-size: 0.68rem;
  font-weight: 700;
  color: #64748b;
  line-height: 1.25;
}

.m-ms-tile strong {
  display: block;
  font-size: 0.96rem;
  font-weight: 800;
  color: #0f172a;
  margin-top: 2px;
}

.m-ms-tile.is-ok { background: #f0fdf4; border-color: #bbf7d0; }
.m-ms-tile.is-ok strong { color: #15803d; }
.m-ms-tile.is-wait { background: #fffbeb; border-color: #fde68a; }
.m-ms-tile.is-wait strong { color: #b45309; }
.m-ms-tile.is-pending { background: #fff7ed; border-color: #fed7aa; }
.m-ms-tile.is-pending strong { color: #c2410c; }
.m-ms-tile.is-urgent { background: #fef2f2; border-color: #fecaca; }
.m-ms-tile.is-urgent strong { color: #dc2626; }

.m-btn-buka-menu-pasar {
  width: 100%;
  background: #8b1e1e;
  color: #ffffff;
  border: none;
  border-radius: 9px;
  padding: 10px 12px;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
}

.m-market-filter-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.m-market-filter-pill {
  background: #f1f5f9;
  color: #334155;
  border: 1px solid #cbd5e1;
  padding: 5px 10px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  cursor: pointer;
}

.m-market-filter-pill.active {
  background: #8b1e1e;
  color: #ffffff;
  border-color: #8b1e1e;
}

.m-gpm-ac-m {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 7px 4px;
  text-align: center;
}

.m-gpm-ac-m span {
  display: block;
  font-size: 0.65rem;
  font-weight: 700;
  color: #64748b;
  text-transform: uppercase;
}

.m-gpm-ac-m strong {
  display: block;
  font-size: 0.94rem;
  font-weight: 800;
  color: #0f172a;
  margin-top: 2px;
}

.m-gpm-ac-komoditas {
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #92400e;
  border-radius: 8px;
  padding: 7px 9px;
  font-size: 0.74rem;
  line-height: 1.4;
}

.m-gpm-ac-open-btn {
  width: 100%;
  background: #8b1e1e;
  color: #ffffff;
  border: none;
  border-radius: 9px;
  padding: 11px 12px;
  font-size: 0.84rem;
  font-weight: 800;
  cursor: pointer;
}

.m-gpm-ac-secondary-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(84px, 1fr));
  gap: 6px;
}

.m-gpm-ac-sec-btn {
  border-radius: 8px;
  padding: 8px 6px;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #334155;
}

.m-gpm-ac-sec-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.m-gpm-ac-sec-btn.is-manual {
  background: #ecfdf5;
  color: #047857;
  border-color: #a7f3d0;
}

.m-gpm-ac-sec-btn.is-quota {
  background: #eff6ff;
  color: #1d4ed8;
  border-color: #bfdbfe;
}

.m-gpm-ac-sec-btn.is-close {
  background: #fef2f2;
  color: #b91c1c;
  border-color: #fecaca;
}

.m-gpm-ws-banner {
  background: #ffffff;
  border: 1.5px solid #e2e8f0;
  border-top: 4px solid #8b1e1e;
  border-radius: 14px;
  padding: 14px;
  margin-bottom: 12px;
  box-shadow: 0 3px 10px rgba(15, 23, 42, 0.05);
}

.m-gpm-ws-banner-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.m-gpm-ws-banner-title {
  margin: 0 0 4px 0;
  font-size: 1.04rem;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.3;
}

.m-gpm-ws-banner-sub {
  margin: 0 0 2px 0;
  font-size: 0.78rem;
  color: #475569;
}

.m-gpm-ws-quick-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
  margin-top: 12px;
}

.m-gpm-ws-quick-actions button {
  width: 100%;
  margin: 0;
}


.btn-m-mk-edit {
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
  border-radius: 6px;
  padding: 4px 8px;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
}

.m-cascade-box {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 8px 10px;
}

.m-cascade-head {
  font-size: 0.7rem;
  font-weight: 800;
  color: #8b1e1e;
  margin-bottom: 6px;
}

.m-cascade-stack {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.m-cascade-row2 {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 6px;
}

.m-cascade-field {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.m-cascade-field > label {
  font-size: 0.66rem;
  font-weight: 700;
  color: #64748b;
}

.m-cascade-field select {
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
}

.m-pop-algo-banner {
  background: #fff7ed;
  border: 1px solid #fed7aa;
  border-left: 3px solid #ea580c;
  color: #9a3412;
  font-size: 0.72rem;
  line-height: 1.35;
  padding: 7px 10px;
  border-radius: 8px;
  margin-top: 6px;
}

.m-pop-rank {
  display: inline-block;
  background: #ea580c;
  color: #ffffff;
  font-size: 0.64rem;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 999px;
}

.m-sc-parent-lbl {
  font-size: 0.66rem;
  font-weight: 700;
  color: #64748b;
  text-transform: uppercase;
  margin-bottom: 2px;
}

.m-pop-chip {
  font-size: 0.72rem;
  font-weight: 700;
  color: #c2410c;
  background: #fff7ed;
  border: 1px solid #ffedd5;
  padding: 2px 8px;
  border-radius: 999px;
}

.m-leg-count {
  background: #8b1e1e;
  color: #ffffff;
  font-size: 0.68rem;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 999px;
}

@media (max-width: 380px) {
  .m-cascade-row2,
  .m-filter-row-2,
  .m-fast-header-grid {
    grid-template-columns: 1fr;
  }

  .mobile-top-bar {
    padding: 10px 12px 6px 12px;
    gap: 8px;
  }

  .brand-name {
    font-size: 0.92rem;
  }

  .brand-agency {
    font-size: 0.66rem;
  }

  .btn-login-mobile {
    padding: 6px 10px;
    font-size: 0.74rem;
  }

  .mobile-tab-item {
    font-size: 0.72rem;
    padding: 7px 3px;
  }

  .staff-header-top {
    padding: 8px 10px 6px 10px;
    gap: 6px;
  }

  .staff-header-name {
    font-size: 0.86rem;
  }

  .btn-logout-mini {
    padding: 5px 7px;
    font-size: 0.7rem;
  }
}

/* // Modul: Gaya Responsif Mobile APK — Pemilih Komoditas GPM, Batas Hadir Manual, Publik GPM & Filter Laporan Bertingkat */
.m-gpm-batas-card {
  background: #fffbeb;
  border: 1.5px solid #fcd34d;
  border-radius: 10px;
  padding: 11px 12px;
}

.m-batas-preset-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.m-batas-preset-btn {
  background: #ffffff;
  color: #92400e;
  border: 1px solid #f59e0b;
  border-radius: 999px;
  padding: 5px 10px;
  font-size: 0.72rem;
  font-weight: 700;
  cursor: pointer;
}

.m-batas-preset-btn:active {
  background: #fef3c7;
}

/* Pemilih Komoditas Terstruktur Form GPM Mobile */
.m-kom-picker-card {
  border: 1.5px solid #e2e8f0;
  border-radius: 12px;
  background: #ffffff;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.m-kom-picker-head {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.m-kom-picker-head > div:first-child {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.m-kom-picker-head strong {
  font-size: 0.84rem;
  color: #1e293b;
}

.m-kom-count-pill {
  background: #fef2f2;
  color: #8b1e1e;
  border: 1px solid #fecaca;
  border-radius: 999px;
  padding: 2px 9px;
  font-size: 0.7rem;
  font-weight: 800;
}

.m-kom-quick-acts {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.m-kom-act {
  border-radius: 8px;
  padding: 5px 10px;
  font-size: 0.72rem;
  font-weight: 700;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #334155;
  cursor: pointer;
}

.m-kom-act.is-staple {
  background: #fffbeb;
  border-color: #fcd34d;
  color: #92400e;
}

.m-kom-act.is-all {
  background: #f0fdf4;
  border-color: #86efac;
  color: #166534;
}

.m-kom-act.is-clear {
  background: #fef2f2;
  border-color: #fecaca;
  color: #991b1b;
}

.m-kom-selected-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  max-height: 92px;
  overflow-y: auto;
  padding: 7px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
}

.m-kom-selected-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  background: #fff1f2;
  color: #881337;
  border: 1px solid #fecdd3;
  border-radius: 999px;
  padding: 3px 8px;
  font-size: 0.7rem;
  font-weight: 700;
}

.m-kom-selected-chip button {
  background: none;
  border: none;
  color: #9f1239;
  font-weight: 800;
  font-size: 0.72rem;
  padding: 0 2px;
  cursor: pointer;
}

.m-kom-search-input {
  width: 100%;
  border: 1.5px solid #cbd5e1;
  border-radius: 9px;
  padding: 8px 11px;
  font-size: 0.82rem;
  color: #0f172a;
  background: #ffffff;
  box-sizing: border-box;
}

.m-kom-cat-scroll {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding-bottom: 2px;
  -webkit-overflow-scrolling: touch;
}

.m-kom-cat-pill {
  flex-shrink: 0;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #475569;
  border-radius: 999px;
  padding: 4px 11px;
  font-size: 0.72rem;
  font-weight: 700;
  cursor: pointer;
}

.m-kom-cat-pill.active {
  background: #8b1e1e;
  border-color: #8b1e1e;
  color: #ffffff;
}

.m-kom-check-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(145px, 1fr));
  gap: 6px;
  max-height: 230px;
  overflow-y: auto;
  padding: 2px;
}

.m-kom-check-item {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 8px 9px;
  border: 1px solid #e2e8f0;
  border-radius: 9px;
  background: #f8fafc;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
}

.m-kom-check-item.is-checked {
  background: #fef2f2;
  border-color: #fca5a5;
}

.m-kom-check-item input[type='checkbox'] {
  width: 15px;
  height: 15px;
  margin-top: 2px;
  accent-color: #8b1e1e;
  flex-shrink: 0;
}

.m-kom-check-info {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.m-kom-check-name {
  font-size: 0.75rem;
  font-weight: 700;
  color: #0f172a;
  line-height: 1.25;
}

.m-kom-check-meta {
  font-size: 0.66rem;
  color: #64748b;
  margin-top: 1px;
}

/* Chip Ringkas Komoditas di Kartu Acara GPM Petugas */
.m-gpm-ac-kom-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 6px;
}

.m-gpm-ac-kom-tag {
  background: #f1f5f9;
  color: #334155;
  border: 1px solid #e2e8f0;
  border-radius: 999px;
  padding: 2px 8px;
  font-size: 0.68rem;
  font-weight: 600;
}

.m-gpm-ac-kom-more {
  background: #fef2f2;
  color: #8b1e1e;
  border: 1px solid #fecaca;
  border-radius: 999px;
  padding: 2px 8px;
  font-size: 0.68rem;
  font-weight: 700;
}

/* Chip Komoditas Cantik & Modern di Menu Publik GPM (Detail & Riwayat) */
.m-pub-comm-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}

.m-pub-comm-head strong {
  font-size: 0.8rem;
  color: #7c2d12;
}

.m-pub-comm-badge {
  background: #ffffff;
  color: #9a3412;
  border: 1px solid #fed7aa;
  border-radius: 999px;
  padding: 2px 9px;
  font-size: 0.68rem;
  font-weight: 800;
}

.m-pub-comm-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.m-pub-comm-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  background: #ffffff;
  border: 1px solid #fed7aa;
  border-radius: 999px;
  padding: 4px 9px;
  box-shadow: 0 1px 2px rgba(124, 45, 18, 0.05);
}

.m-pub-comm-chip.is-compact {
  padding: 3px 8px;
  border-color: #e2e8f0;
}

.m-pub-comm-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #ea580c;
  flex-shrink: 0;
}

.m-pub-comm-name {
  font-size: 0.74rem;
  font-weight: 700;
  color: #1e293b;
}

.m-pub-comm-unit {
  font-size: 0.64rem;
  font-weight: 700;
  color: #9a3412;
  background: #fff7ed;
  border-radius: 999px;
  padding: 1px 6px;
}

.m-pub-comm-toggle {
  margin-top: 9px;
  width: 100%;
  background: #ffffff;
  color: #9a3412;
  border: 1px dashed #fdba74;
  border-radius: 8px;
  padding: 7px 10px;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
}

.m-pub-comm-inline-more {
  background: #fff7ed;
  color: #9a3412;
  border: 1px solid #fed7aa;
  border-radius: 999px;
  padding: 2px 8px;
  font-size: 0.68rem;
  font-weight: 700;
  cursor: pointer;
}

/* Filter Laporan Resmi Bertingkat & Generate On-Demand (Kabid, Kadis, Superadmin Mobile) */
.m-lap-cascade-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.m-lap-section-lbl {
  font-size: 0.7rem;
  font-weight: 800;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  margin-top: 2px;
}

.m-lap-stale-note {
  background: #fffbeb;
  border: 1px solid #fcd34d;
  color: #92400e;
  border-radius: 8px;
  padding: 7px 10px;
  font-size: 0.74rem;
  line-height: 1.4;
}

.m-lap-gen-actions {
  display: flex;
  gap: 8px;
  margin-top: 2px;
}

.m-lap-btn-reset {
  flex: 0 0 auto;
  background: #f8fafc;
  color: #475569;
  border: 1px solid #cbd5e1;
  border-radius: 9px;
  padding: 10px 13px;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
}

.m-lap-btn-gen {
  flex: 1;
  background: linear-gradient(135deg, #8b1e1e, #b91c1c);
  color: #ffffff;
  border: none;
  border-radius: 9px;
  padding: 10px 14px;
  font-size: 0.8rem;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 3px 10px rgba(139, 30, 30, 0.22);
}

.m-lap-empty-prompt {
  background: #ffffff;
  border: 1.5px dashed #cbd5e1;
  border-radius: 14px;
  padding: 22px 16px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}

.m-lap-empty-prompt h4 {
  margin: 0;
  font-size: 0.94rem;
  color: #0f172a;
}

.m-lap-empty-prompt p {
  margin: 0 0 4px 0;
  font-size: 0.78rem;
  color: #64748b;
  line-height: 1.45;
}

@media (max-width: 380px) {
  .m-kom-check-grid {
    grid-template-columns: 1fr;
  }

  .m-lap-gen-actions {
    flex-direction: column;
  }
}

/* // Modul: Gaya Mobile APK — Menu Penandatangan (Admin & Superadmin) & Search Harga Terbit Staf */
.m-ttd-migrasi-alert {
  background: #fffbeb;
  border: 1.5px solid #fcd34d;
  border-radius: 10px;
  padding: 11px 12px;
  margin-bottom: 12px;
  font-size: 0.78rem;
  color: #92400e;
  line-height: 1.45;
}

.m-ttd-migrasi-alert p {
  margin: 5px 0 0 0;
}

.m-ttd-feedback {
  border-radius: 9px;
  padding: 10px 12px;
  margin-bottom: 12px;
  font-size: 0.8rem;
  font-weight: 700;
}

.m-ttd-feedback.is-success {
  background: #f0fdf4;
  border: 1px solid #86efac;
  color: #166534;
}

.m-ttd-feedback.is-error {
  background: #fef2f2;
  border: 1px solid #fca5a5;
  color: #991b1b;
}

.m-ttd-cards-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.m-ttd-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 11px;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
}

.m-ttd-card-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
}

.m-ttd-title-wrap {
  display: flex;
  align-items: flex-start;
  gap: 9px;
}

.m-ttd-ico {
  font-size: 1.3rem;
  line-height: 1;
  background: #fef2f2;
  border: 1px solid #fecaca;
  border-radius: 9px;
  padding: 7px;
  flex-shrink: 0;
}

.m-ttd-title-wrap h3 {
  margin: 0 0 2px 0;
  font-size: 0.96rem;
  color: #0f172a;
}

.m-ttd-title-wrap small {
  display: block;
  font-size: 0.72rem;
  color: #64748b;
  line-height: 1.4;
}

.m-ttd-pill {
  flex-shrink: 0;
  padding: 3px 8px;
  border-radius: 999px;
  font-size: 0.68rem;
  font-weight: 800;
}

.m-ttd-pill.is-ready {
  background: #dcfce7;
  color: #166534;
  border: 1px solid #86efac;
}

.m-ttd-pill.is-empty {
  background: #f1f5f9;
  color: #64748b;
  border: 1px solid #cbd5e1;
}

.m-ttd-preview-box {
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  border-radius: 10px;
  padding: 10px;
}

.m-ttd-preview-lbl {
  font-size: 0.68rem;
  font-weight: 800;
  color: #64748b;
  text-transform: uppercase;
  margin-bottom: 8px;
}

.m-ttd-preview-sheet {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 12px;
  text-align: center;
  font-size: 0.78rem;
  color: #1e293b;
}

.m-ttd-prev-jab {
  font-weight: 800;
  margin-top: 2px;
}

.m-ttd-prev-space {
  height: 36px;
}

.m-ttd-prev-nama {
  font-weight: 800;
  text-decoration: underline;
  color: #0f172a;
}

.m-ttd-prev-nip {
  font-size: 0.72rem;
  color: #475569;
  margin-top: 2px;
}

.m-ttd-save-btn {
  width: 100%;
  background: linear-gradient(135deg, #8b1e1e, #b91c1c);
  color: #ffffff;
  border: none;
  border-radius: 10px;
  padding: 11px 14px;
  font-size: 0.84rem;
  font-weight: 800;
  cursor: pointer;
}

.m-ttd-save-btn:disabled {
  opacity: 0.65;
}

.m-staf-terbit-filters {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
}

.m-staf-terbit-search {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #f8fafc;
  border: 1.5px solid #cbd5e1;
  border-radius: 9px;
  padding: 0 10px;
  min-height: 40px;
}

.m-staf-terbit-search input {
  flex: 1;
  border: none;
  background: transparent;
  outline: none;
  font-size: 0.84rem;
  color: #0f172a;
  min-width: 0;
}

.m-staf-terbit-clear {
  background: #e2e8f0;
  border: none;
  border-radius: 50%;
  width: 22px;
  height: 22px;
  font-size: 0.7rem;
  color: #475569;
  cursor: pointer;
}

.m-staf-terbit-count {
  font-size: 0.74rem;
  color: #64748b;
}

/* ===================================================================================
   // Modul: Rombak Total Desain Modern Mobile App (Glassmorphism + Ergonomi Jempol)
   Meningkatkan estetika, keterbacaan, dan kenyamanan layar sentuh di seluruh tampilan
   Publik, Login, dan 5 Peran Petugas TANPA mengurangi satu pun fitur yang sudah ada.
   =================================================================================== */

.mobile-page-container {
  font-family: var(--ion-font-family);
  background: #f3f5fa;
  color: #0f172a;
}

.mobile-public-screen,
.mobile-staff-module {
  height: 100%;
  height: 100dvh;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  position: relative;
}

.mobile-content-area,
.mobile-staff-content {
  flex: 1;
  min-height: 0;
  --background: linear-gradient(180deg, #edf1f8 0%, #f5f7fc 26%, #f3f5fa 100%);
  --padding-bottom: calc(108px + env(safe-area-inset-bottom, 0px));
}

.staff-view-container {
  padding: 14px 14px calc(112px + env(safe-area-inset-bottom, 0px)) 14px;
}

.mobile-source-footer {
  padding: 16px 14px calc(106px + env(safe-area-inset-bottom, 0px)) 14px;
  text-align: center;
  color: #64748b;
  font-size: 0.74rem;
  font-weight: 600;
}

/* 1. LOGIN SCREEN MOBILE — GLASSMORPHISM MAROON MEWAH */
.mobile-login-screen {
  min-height: 100dvh;
  background:
    radial-gradient(circle at 18% 14%, rgba(220, 38, 38, 0.34) 0%, transparent 48%),
    radial-gradient(circle at 86% 82%, rgba(245, 158, 11, 0.22) 0%, transparent 44%),
    linear-gradient(155deg, rgba(24, 9, 9, 0.72) 0%, rgba(74, 12, 12, 0.78) 55%, rgba(15, 23, 42, 0.82) 100%),
    url('/login-bg.jpg') center/cover no-repeat;
  padding: max(28px, env(safe-area-inset-top, 32px) + 20px) 18px max(28px, env(safe-area-inset-bottom, 24px)) 18px;
}

.btn-back-to-public {
  background: rgba(255, 255, 255, 0.86);
  backdrop-filter: blur(14px) saturate(170%);
  -webkit-backdrop-filter: blur(14px) saturate(170%);
  color: #7f1d1d;
  border: 1px solid rgba(255, 255, 255, 0.85);
  border-radius: 999px;
  padding: 9px 16px;
  font-size: 0.8rem;
  font-weight: 800;
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.22);
}

.mobile-login-card {
  width: 100%;
  max-width: 420px;
  margin: 0 auto;
  background: linear-gradient(150deg, rgba(163, 29, 29, 0.78) 0%, rgba(96, 12, 12, 0.88) 100%);
  backdrop-filter: blur(22px) saturate(180%);
  -webkit-backdrop-filter: blur(22px) saturate(180%);
  border-radius: 24px;
  padding: 30px 22px 26px 22px;
  border: 1px solid rgba(255, 255, 255, 0.28);
  box-shadow: 0 26px 56px -12px rgba(0, 0, 0, 0.56), inset 0 1px 0 rgba(255, 255, 255, 0.34);
}

.mobile-login-logo {
  width: 46px;
  height: 46px;
  border-radius: 14px;
  padding: 4px;
}

.m-input-icon-box {
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.28);
  border-radius: 13px;
  padding: 2px 12px;
  min-height: 48px;
  transition: border-color 0.18s ease, background 0.18s ease, box-shadow 0.18s ease;
}

.m-input-icon-box:focus-within {
  background: rgba(255, 255, 255, 0.22);
  border-color: #ffffff;
  box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.22);
}

.m-input-icon-box input {
  font-size: 0.9rem;
  padding: 12px 8px;
}

.btn-m-submit {
  min-height: 48px;
  border-radius: 13px;
  background: linear-gradient(135deg, #dc2626 0%, #991b1b 100%);
  border: 1px solid rgba(255, 255, 255, 0.26);
  box-shadow: 0 10px 24px rgba(80, 10, 10, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.25);
  font-size: 0.94rem;
  letter-spacing: 0.01em;
}

/* 2. HEADER FROSTED GLASS PUBLIK & PETUGAS */
.mobile-main-header,
.mobile-staff-header {
  background: rgba(255, 255, 255, 0.86);
  backdrop-filter: blur(20px) saturate(185%);
  -webkit-backdrop-filter: blur(20px) saturate(185%);
  border-bottom: 1px solid rgba(226, 232, 240, 0.85);
  box-shadow: 0 8px 24px -10px rgba(15, 23, 42, 0.09);
  padding-top: max(8px, env(safe-area-inset-top, 24px));
  z-index: 9995;
}

.mobile-top-bar {
  padding: 10px 14px 10px 14px;
}

.logo-box-maroon,
.staff-logo-box {
  width: 38px;
  height: 38px;
  border-radius: 12px;
  background: #ffffff;
  border: 1px solid rgba(139, 30, 30, 0.16);
  box-shadow: 0 4px 12px rgba(139, 30, 30, 0.12);
  padding: 3px;
}

.brand-name,
.staff-header-name {
  font-size: 0.98rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: #0f172a;
}

.brand-agency {
  font-size: 0.7rem;
  font-weight: 600;
  color: #64748b;
}

.header-actions-right {
  gap: 8px;
}

.btn-server-status.is-dot-only {
  width: 28px;
  height: 28px;
  padding: 0;
  border-radius: 50%;
  backdrop-filter: blur(8px);
}

.btn-server-status-pill.is-dot-only {
  width: 24px;
  height: 24px;
  padding: 0;
  border-radius: 50%;
}

.btn-login-mobile {
  background: linear-gradient(135deg, #9a2020 0%, #7a1616 100%);
  border-radius: 11px;
  padding: 8px 13px;
  font-size: 0.8rem;
  font-weight: 800;
  box-shadow: 0 6px 16px rgba(139, 30, 30, 0.25);
}

.btn-logout-mini {
  border-radius: 10px;
  padding: 7px 11px;
  font-weight: 800;
  font-size: 0.74rem;
}

/* Bar Konteks Menu Aktif Petugas (Menggantikan strip scroll sempit) */
.m-staff-context-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 14px 10px 14px;
  background: linear-gradient(180deg, rgba(248, 250, 252, 0.75) 0%, rgba(255, 255, 255, 0.92) 100%);
  border-top: 1px solid rgba(226, 232, 240, 0.7);
}

.m-staff-context-current {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  flex: 1;
}

.m-staff-ctx-ico {
  width: 34px;
  height: 34px;
  border-radius: 11px;
  background: linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%);
  border: 1px solid rgba(185, 28, 28, 0.16);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1rem;
  flex-shrink: 0;
}

.m-staff-ctx-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.m-staff-ctx-eyebrow {
  font-size: 0.65rem;
  font-weight: 700;
  color: #64748b;
  letter-spacing: 0.01em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.m-staff-ctx-title {
  font-size: 0.88rem;
  font-weight: 800;
  color: #0f172a;
  letter-spacing: -0.015em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.m-staff-ctx-drawer-btn {
  flex-shrink: 0;
  background: linear-gradient(135deg, #8b1e1e 0%, #a82424 100%);
  color: #ffffff;
  border: none;
  border-radius: 999px;
  padding: 7px 12px;
  font-size: 0.72rem;
  font-weight: 800;
  box-shadow: 0 5px 14px rgba(139, 30, 30, 0.24);
  cursor: pointer;
}

/* 3. FLOATING FROSTED GLASS BOTTOM NAVIGATION BAR (RAMAH JEMPOL) */
.m-floating-bottom-nav {
  position: fixed;
  left: 12px;
  right: 12px;
  bottom: calc(10px + env(safe-area-inset-bottom, 0px));
  z-index: 9990;
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  gap: 4px;
  padding: 6px;
  border-radius: 22px;
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(22px) saturate(195%);
  -webkit-backdrop-filter: blur(22px) saturate(195%);
  border: 1px solid rgba(255, 255, 255, 0.92);
  box-shadow: 0 14px 36px -6px rgba(15, 23, 42, 0.22), 0 2px 6px rgba(15, 23, 42, 0.06), inset 0 1px 0 #ffffff;
}

.m-bnav-item {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-height: 52px;
  padding: 6px 4px;
  border-radius: 16px;
  border: none;
  background: transparent;
  color: #64748b;
  cursor: pointer;
  transition: background 0.18s ease, color 0.18s ease, transform 0.15s ease;
}

.m-bnav-item:active {
  transform: scale(0.95);
}

.m-bnav-icon {
  font-size: 1.15rem;
  line-height: 1.1;
}

.m-bnav-label {
  font-size: 0.67rem;
  font-weight: 700;
  letter-spacing: -0.01em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

.m-bnav-item.active {
  background: linear-gradient(135deg, rgba(139, 30, 30, 0.13) 0%, rgba(185, 28, 28, 0.18) 100%);
  color: #8b1e1e;
  box-shadow: inset 0 0 0 1px rgba(139, 30, 30, 0.18);
}

.m-bnav-item.active .m-bnav-label {
  font-weight: 800;
}

.m-bnav-item.is-login-tab {
  color: #7f1d1d;
}

.m-bnav-active-dot {
  position: absolute;
  top: 6px;
  right: 16px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #dc2626;
  box-shadow: 0 0 0 2px #ffffff;
}

/* 4. BOTTOM-SHEET DRAWER MENU PETUGAS (ADMIN & SUPERADMIN) */
.m-menu-drawer-overlay {
  position: fixed;
  inset: 0;
  z-index: 14500;
  background: rgba(15, 23, 42, 0.56);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.m-menu-drawer-sheet {
  width: 100%;
  max-width: 520px;
  max-height: 82dvh;
  background: rgba(255, 255, 255, 0.96);
  backdrop-filter: blur(24px) saturate(185%);
  -webkit-backdrop-filter: blur(24px) saturate(185%);
  border-radius: 26px 26px 0 0;
  border-top: 1px solid rgba(255, 255, 255, 0.95);
  box-shadow: 0 -16px 46px rgba(15, 23, 42, 0.28);
  padding: 10px 16px calc(18px + env(safe-area-inset-bottom, 0px)) 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  animation: mSheetSlideUp 0.22s cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes mSheetSlideUp {
  from { opacity: 0; transform: translateY(28px); }
  to { opacity: 1; transform: translateY(0); }
}

.m-drawer-handle {
  width: 42px;
  height: 5px;
  border-radius: 999px;
  background: #cbd5e1;
  margin: 0 auto;
}

.m-drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.m-drawer-user {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.m-drawer-avatar {
  width: 42px;
  height: 42px;
  border-radius: 14px;
  background: linear-gradient(135deg, #8b1e1e 0%, #b91c1c 100%);
  color: #ffffff;
  font-weight: 800;
  font-size: 1rem;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  flex-shrink: 0;
}

.m-drawer-user-info {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.m-drawer-user-info strong {
  font-size: 0.94rem;
  font-weight: 800;
  color: #0f172a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.m-drawer-user-info span {
  font-size: 0.74rem;
  font-weight: 600;
  color: #64748b;
}

.m-drawer-close {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: none;
  background: #f1f5f9;
  color: #475569;
  font-weight: 800;
  cursor: pointer;
}

.m-drawer-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
  overflow-y: auto;
  padding: 2px;
}

.m-drawer-menu-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 12px;
  border-radius: 15px;
  background: #f8fafc;
  border: 1.5px solid #e2e8f0;
  color: #1e293b;
  text-align: left;
  cursor: pointer;
  min-height: 54px;
  transition: all 0.16s ease;
}

.m-drawer-menu-card:active {
  transform: scale(0.97);
}

.m-drawer-menu-card.active {
  background: linear-gradient(135deg, #8b1e1e 0%, #a92323 100%);
  border-color: #7f1d1d;
  color: #ffffff;
  box-shadow: 0 8px 18px rgba(139, 30, 30, 0.28);
}

.m-drawer-card-ico {
  font-size: 1.2rem;
  flex-shrink: 0;
}

.m-drawer-card-lbl {
  font-size: 0.78rem;
  font-weight: 800;
  line-height: 1.25;
}

.m-drawer-footer-actions {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid #e2e8f0;
}

.m-drawer-foot-btn {
  padding: 10px 8px;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #334155;
  font-size: 0.74rem;
  font-weight: 800;
  cursor: pointer;
}

.m-drawer-foot-btn.is-danger {
  background: #fef2f2;
  border-color: #fecaca;
  color: #b91c1c;
}

/* 5. HERO BANNER MAROON MODERN BERLAPIS + KILAU AMBIENT */
.mobile-hero-card,
.m-staf-hero-box {
  position: relative;
  overflow: hidden;
  background: linear-gradient(135deg, #6e1414 0%, #8f1d1d 54%, #b42626 100%);
  border-radius: 20px;
  padding: 18px 16px;
  box-shadow: 0 14px 30px -10px rgba(124, 22, 22, 0.34);
  border: 1px solid rgba(255, 255, 255, 0.16);
}

.mobile-hero-card::after,
.m-staf-hero-box::after {
  content: '';
  position: absolute;
  top: -48px;
  right: -40px;
  width: 155px;
  height: 155px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.18) 0%, rgba(255, 255, 255, 0) 70%);
  pointer-events: none;
}

.hero-badge-tag {
  background: rgba(255, 255, 255, 0.17);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.26);
  border-radius: 999px;
  padding: 5px 11px;
  font-size: 0.69rem;
  font-weight: 700;
}

.hero-title-text {
  font-size: 1.32rem;
  font-weight: 800;
  letter-spacing: -0.025em;
  line-height: 1.22;
}

.hero-desc-text {
  font-size: 0.8rem;
  line-height: 1.5;
  color: rgba(255, 241, 242, 0.92);
}

.hero-update-date {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(0, 0, 0, 0.2);
  border: 1px solid rgba(255, 255, 255, 0.18);
  padding: 5px 11px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 600;
}

/* 6. PENCARIAN CEPAT, CHIP KATEGORI INSTAN & FILTER LENGKAP LIPAT */
.m-enhanced-controls {
  margin: 0 14px 12px 14px;
  padding: 0;
  background: transparent;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.m-pub-search-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.m-pub-search-row .mobile-search-box {
  flex: 1;
  min-width: 0;
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1.5px solid rgba(203, 213, 225, 0.85);
  border-radius: 14px;
  padding: 0 12px;
  min-height: 46px;
  box-shadow: 0 6px 18px -8px rgba(15, 23, 42, 0.08);
}

.m-pub-search-row .mobile-search-box:focus-within {
  border-color: #8b1e1e;
  box-shadow: 0 0 0 3px rgba(139, 30, 30, 0.12);
}

.m-search-ico {
  font-size: 0.95rem;
  opacity: 0.72;
  flex-shrink: 0;
}

.m-pub-search-row .mobile-search-input {
  border: none;
  background: transparent;
  padding: 10px 0;
  font-size: 0.84rem;
  color: #0f172a;
}

.m-filter-toggle-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 46px;
  padding: 0 13px;
  border-radius: 14px;
  border: 1.5px solid rgba(203, 213, 225, 0.9);
  background: rgba(255, 255, 255, 0.92);
  color: #334155;
  font-size: 0.79rem;
  font-weight: 800;
  cursor: pointer;
  flex-shrink: 0;
  box-shadow: 0 6px 18px -8px rgba(15, 23, 42, 0.08);
  transition: all 0.16s ease;
}

.m-filter-toggle-btn.is-active {
  background: linear-gradient(135deg, #8b1e1e 0%, #a92323 100%);
  border-color: #7f1d1d;
  color: #ffffff;
  box-shadow: 0 8px 18px rgba(139, 30, 30, 0.25);
}

.m-filter-count-badge {
  background: #ffffff;
  color: #8b1e1e;
  font-size: 0.68rem;
  font-weight: 800;
  min-width: 18px;
  height: 18px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 5px;
}

.m-quick-cat-strip {
  display: flex;
  align-items: center;
  gap: 7px;
  overflow-x: auto;
  padding: 2px 1px 4px 1px;
  scrollbar-width: none;
}

.m-quick-cat-strip::-webkit-scrollbar {
  display: none;
}

.m-quick-cat-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 8px 12px;
  border-radius: 999px;
  border: 1px solid rgba(203, 213, 225, 0.9);
  background: rgba(255, 255, 255, 0.88);
  color: #334155;
  font-size: 0.76rem;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  flex-shrink: 0;
  box-shadow: 0 3px 10px -4px rgba(15, 23, 42, 0.07);
  transition: all 0.16s ease;
}

.m-quick-cat-pill.active {
  background: linear-gradient(135deg, #8b1e1e 0%, #aa2323 100%);
  border-color: #7f1d1d;
  color: #ffffff;
  box-shadow: 0 6px 16px rgba(139, 30, 30, 0.26);
}

.m-quick-cat-num {
  font-size: 0.68rem;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.07);
  color: #475569;
  font-variant-numeric: tabular-nums;
}

.m-quick-cat-pill.active .m-quick-cat-num {
  background: rgba(255, 255, 255, 0.22);
  color: #ffffff;
}

.m-advanced-filter-drawer {
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border: 1.5px solid rgba(226, 232, 240, 0.95);
  border-radius: 18px;
  padding: 12px;
  box-shadow: 0 12px 28px -8px rgba(15, 23, 42, 0.12);
}

.m-mode-toggle-row {
  background: rgba(226, 232, 240, 0.65);
  padding: 4px;
  border-radius: 14px;
  gap: 4px;
}

.m-mode-btn {
  border-radius: 10px;
  min-height: 38px;
  font-size: 0.76rem;
  font-weight: 800;
}

.m-mode-btn.active {
  background: #ffffff;
  color: #8b1e1e;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.1);
}

/* 7. KARTU KOMODITAS, GPM & PANEL PETUGAS — ELEVASI KACA MODERN + TABULAR NUMS */
.m-smart-card,
.mobile-item-card,
.m-matrix-card,
.m-gpm-card,
.m-selected-event-card,
.m-pub-hist-card,
.m-gpm-active-card,
.m-history-event-card,
.staff-form-panel,
.staff-list-panel,
.stat-box-card,
.m-qa-card,
.m-verif-card,
.m-verif-batch-card,
.m-staf-market-card,
.m-fast-single-box,
.m-fast-row-card,
.m-fast-submit-panel,
.m-user-card,
.m-ttd-card,
.m-supervisi-card,
.m-report-table-card,
.m-export-box,
.m-mk-group-card,
.m-kom-picker-card,
.m-lap-cascade-box,
.m-gpm-empty-card {
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid rgba(226, 232, 240, 0.92);
  border-radius: 18px;
  box-shadow: 0 8px 24px -10px rgba(15, 23, 42, 0.09), 0 1px 3px rgba(15, 23, 42, 0.04);
}

.m-smart-card {
  padding: 15px 15px;
  transition: transform 0.16s ease, box-shadow 0.16s ease;
}

.m-smart-card:active,
.m-qa-card:active {
  transform: scale(0.985);
}

.m-sc-price,
.price-val,
.m-mx-val,
.m-mx-avg-val,
.stat-box-card strong,
.m-rep-price strong {
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
}

.m-sc-compare-box {
  background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
  border: 1px solid #e2e8f0;
  border-radius: 12px;
}

/* 8. KOTAK KOMODITAS GPM RINGKAS & RAPI ANTI-PANJANG (KABID / STAF / SUPERADMIN / KADIS / PUBLIK) */
.m-gpm-ac-kom-box {
  margin-top: 10px;
  background: linear-gradient(180deg, #fffdf8 0%, #fff8eb 100%);
  border: 1px solid #fed7aa;
  border-radius: 14px;
  padding: 10px 11px;
}

.m-gpm-ac-kom-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}

.m-gpm-ac-kom-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.76rem;
  font-weight: 800;
  color: #9a3412;
}

.m-gpm-ac-kom-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 19px;
  padding: 0 6px;
  border-radius: 999px;
  background: #ffedd5;
  border: 1px solid #fdba74;
  color: #9a3412;
  font-size: 0.68rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.m-gpm-ac-kom-toggle-btn {
  border: 1px solid #fdba74;
  background: #ffffff;
  color: #9a3412;
  border-radius: 999px;
  padding: 4px 10px;
  font-size: 0.7rem;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
}

.m-gpm-ac-kom-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.m-gpm-ac-kom-chips.is-expanded,
.m-pub-comm-chips.is-expanded {
  max-height: 170px;
  overflow-y: auto;
  padding-right: 4px;
  -webkit-overflow-scrolling: touch;
}

.m-gpm-ac-kom-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 9px;
  border-radius: 999px;
  background: #ffffff;
  border: 1px solid #fed7aa;
  color: #431407;
  font-size: 0.71rem;
  font-weight: 700;
  line-height: 1.25;
}

.m-gpm-ac-kom-chip em {
  font-style: normal;
  font-size: 0.65rem;
  font-weight: 700;
  color: #9a3412;
  background: #fff7ed;
  padding: 1px 5px;
  border-radius: 999px;
}

/* 9. KONTROL FORM, TOMBOL AKSI & MODAL BOTTOM-SHEET KACA */
.s-field input,
.s-field select,
.s-field textarea,
.m-sort-select,
.m-input-text {
  border-radius: 12px;
  border: 1.5px solid #cbd5e1;
  min-height: 42px;
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

.s-field input:focus,
.s-field select:focus,
.s-field textarea:focus,
.m-sort-select:focus,
.m-input-text:focus {
  border-color: #8b1e1e;
  box-shadow: 0 0 0 3px rgba(139, 30, 30, 0.12);
}

.server-config-modal-overlay,
.m-market-picker-overlay {
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  z-index: 22000;
}

.server-config-modal-card,
.m-market-picker-sheet {
  border-radius: 22px;
  box-shadow: 0 24px 56px rgba(15, 23, 42, 0.34);
}

.m-market-picker-sheet {
  border-radius: 24px 24px 0 0;
}

/* 10. RESPONSIF MULTI-LAYAR (PONSEL KECIL <=370PX HINGGA TABLET >=600PX) */
.m-floating-bottom-nav {
  max-width: 520px;
  margin: 0 auto;
}

@media (max-width: 375px) {
  .mobile-top-bar,
  .staff-header-top {
    padding: 8px 10px;
  }

  .brand-name,
  .staff-header-name {
    font-size: 0.88rem;
  }

  .brand-agency {
    font-size: 0.64rem;
  }

  .m-staff-context-bar {
    padding: 7px 10px 9px 10px;
    gap: 6px;
  }

  .m-staff-ctx-drawer-btn {
    padding: 6px 9px;
    font-size: 0.67rem;
  }

  .m-pub-search-row {
    gap: 6px;
  }

  .m-filter-toggle-btn {
    padding: 0 10px;
    font-size: 0.74rem;
  }

  .m-floating-bottom-nav {
    left: 8px;
    right: 8px;
    padding: 5px;
    border-radius: 19px;
  }

  .m-bnav-item {
    min-height: 48px;
    padding: 5px 2px;
  }

  .m-bnav-icon {
    font-size: 1.05rem;
  }

  .m-bnav-label {
    font-size: 0.62rem;
  }

  .m-drawer-menu-card {
    padding: 10px 9px;
    gap: 7px;
  }

  .m-drawer-card-lbl {
    font-size: 0.72rem;
  }

  .m-drawer-footer-actions {
    gap: 6px;
  }

  .m-drawer-foot-btn {
    font-size: 0.68rem;
    padding: 9px 5px;
  }
}

@media (min-width: 640px) {
  .mobile-hero-card,
  .m-enhanced-controls,
  .mobile-info-summary-row,
  .m-smart-cards-stack,
  .m-matrix-wrap,
  .staff-view-container {
    max-width: 720px;
    margin-left: auto;
    margin-right: auto;
  }

  .m-drawer-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

/* 11. ANIMASI TRANSISI HALAMAN, LOGIN & PAGINASI ADMIN MOBILE */
@keyframes mPageFadeSlide {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes mSpinSmooth {
  to {
    transform: rotate(360deg);
  }
}

.staff-view-container,
.mobile-login-card,
.m-smart-cards-stack,
.m-matrix-wrap {
  animation: mPageFadeSlide 0.26s cubic-bezier(0.22, 1, 0.36, 1) backwards;
}

.mobile-login-card.is-login-success {
  transform: scale(1.015);
  box-shadow: 0 26px 56px -10px rgba(22, 163, 74, 0.42), 0 0 0 2px rgba(134, 239, 172, 0.72);
}

.m-login-success-banner {
  background: rgba(220, 252, 231, 0.96);
  color: #166534;
  border: 1px solid #86efac;
  border-radius: 11px;
  padding: 10px 12px;
  font-size: 0.82rem;
  font-weight: 800;
  text-align: center;
  animation: mPageFadeSlide 0.22s ease backwards;
}

.btn-m-submit {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: transform 0.16s ease, box-shadow 0.2s ease;
}

.btn-m-submit:active:not(:disabled),
.m-quick-cat-pill:active,
.m-filter-toggle-btn:active,
.m-verif-tab:active,
.m-mode-btn:active,
.m-admin-page-btn:active:not(:disabled) {
  transform: scale(0.96);
}

.m-login-spinner {
  display: inline-block;
  width: 14px;
  height: 14px;
  border: 2.5px solid rgba(255, 255, 255, 0.35);
  border-top-color: #ffffff;
  border-radius: 50%;
  animation: mSpinSmooth 0.7s linear infinite;
}

.m-cek-gpm-archive-note {
  margin-bottom: 10px;
  padding: 10px 12px;
  border-radius: 13px;
  background: linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%);
  border: 1px solid #bbf7d0;
  color: #14532d;
  font-size: 0.76rem;
  line-height: 1.45;
}

.m-supervisi-card.is-archive-border {
  border-top: 3px solid #16a34a;
}

.m-supervisi-card.is-active-border {
  border-top: 3px solid #2563eb;
}

.m-admin-pager-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 8px;
  padding: 9px 11px;
  border-radius: 13px;
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid #e2e8f0;
  font-size: 0.75rem;
  font-weight: 700;
  color: #475569;
}

.m-admin-page-btn {
  padding: 7px 12px;
  border-radius: 9px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #8b1e1e;
  font-size: 0.75rem;
  font-weight: 800;
}

.m-admin-page-btn:disabled {
  opacity: 0.45;
}

.m-staf-sub-note.is-clamped,
.m-staf-sub-meta.is-clamped {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  word-break: break-word;
}

@media (prefers-reduced-motion: reduce) {
  .staff-view-container,
  .mobile-login-card,
  .m-smart-cards-stack,
  .m-matrix-wrap {
    animation: none !important;
  }
}

/* Filter Rentang Waktu & Ekspor Excel Massal Riwayat GPM Mobile */
.m-riwayat-filter-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 10px;
  margin: 10px 0 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.m-riwayat-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.m-riwayat-preset-btn {
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 0.74rem;
  font-weight: 700;
}

.m-riwayat-preset-btn.active {
  background: #8b1e1e;
  border-color: #8b1e1e;
  color: #ffffff;
}

.m-riwayat-date-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.m-riwayat-date-field {
  display: flex;
  flex-direction: column;
  gap: 2px;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 5px 8px;
  font-size: 0.68rem;
  font-weight: 700;
  color: #64748b;
}

.m-riwayat-date-field input[type="date"] {
  border: none;
  outline: none;
  background: transparent;
  font-size: 0.76rem;
  font-weight: 600;
  color: #0f172a;
  width: 100%;
}

.m-riwayat-batch-row {
  display: flex;
  gap: 6px;
  align-items: center;
}

.m-riwayat-batch-excel-btn {
  flex: 1;
  padding: 9px 12px;
  border-radius: 9px;
  border: none;
  background: linear-gradient(135deg, #15803d, #166534);
  color: #ffffff;
  font-size: 0.78rem;
  font-weight: 700;
  box-shadow: 0 3px 8px rgba(21, 128, 61, 0.22);
}

.m-riwayat-batch-excel-btn:disabled {
  opacity: 0.55;
}

.m-riwayat-reset-btn {
  padding: 9px 11px;
  border-radius: 9px;
  border: 1px solid #fecaca;
  background: #fef2f2;
  color: #b91c1c;
  font-size: 0.78rem;
  font-weight: 800;
}

/* Ikon Informasi Kecil Kanan Bawah & Halaman Tentang Pembuat (Mobile Publik) */
.m-public-info-fab {
  position: fixed;
  right: 14px;
  bottom: calc(82px + env(safe-area-inset-bottom, 0px));
  z-index: 950;
  width: 34px;
  height: 34px;
  border-radius: 999px;
  border: 1.5px solid rgba(139, 30, 30, 0.28);
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  color: #8b1e1e;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.16);
  padding: 0;
}

.m-public-info-fab:active {
  transform: scale(0.93);
  background: #8b1e1e;
  color: #ffffff;
}

.m-tentang-page {
  padding: 14px 14px 26px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.m-tentang-back-btn {
  align-self: flex-start;
  padding: 7px 12px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 0.8rem;
  font-weight: 700;
}

.m-tentang-card {
  position: relative;
  overflow: hidden;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 20px;
  padding: 28px 18px 22px;
  text-align: center;
  box-shadow: 0 12px 28px rgba(15, 23, 42, 0.08);
  display: flex;
  flex-direction: column;
  align-items: center;
}

.m-tentang-top-bar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 4px;
  background: linear-gradient(90deg, #166534 0%, #eab308 45%, #8b1e1e 100%);
}

.m-tentang-logo-wrap {
  width: 98px;
  height: 98px;
  border-radius: 999px;
  background: radial-gradient(circle, #fefce8 0%, #ffffff 72%);
  border: 1px solid #e2e8f0;
  box-shadow: 0 8px 20px rgba(15, 23, 42, 0.08);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 14px;
  padding: 8px;
}

.m-tentang-logo-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.m-tentang-eyebrow {
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #64748b;
  margin-bottom: 4px;
}

.m-tentang-title {
  margin: 0 0 10px;
  font-size: 1.12rem;
  font-weight: 800;
  line-height: 1.32;
  color: #0f172a;
}

.m-tentang-group-pill {
  display: inline-flex;
  align-items: center;
  padding: 5px 16px;
  border-radius: 999px;
  background: linear-gradient(135deg, #8b1e1e, #6b1414);
  color: #ffffff;
  font-size: 0.82rem;
  font-weight: 800;
}

.m-tentang-divider {
  width: 100%;
  height: 1px;
  background: linear-gradient(90deg, transparent, #e2e8f0, transparent);
  margin: 16px 0 12px;
}

.m-tentang-members-label {
  margin: 0 0 10px;
  font-size: 0.7rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #64748b;
}

.m-tentang-members-grid {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.m-tentang-member-chip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 10px;
  border-radius: 12px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
}

.m-tentang-avatar {
  width: 28px;
  height: 28px;
  border-radius: 999px;
  background: linear-gradient(135deg, #fee2e2, #fecaca);
  color: #8b1e1e;
  font-weight: 800;
  font-size: 0.8rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.m-tentang-name {
  font-size: 0.86rem;
  font-weight: 700;
  color: #0f172a;
}

.m-tentang-footnote {
  margin: 16px 0 0;
  font-size: 0.7rem;
  color: #64748b;
  line-height: 1.4;
}

</style>
