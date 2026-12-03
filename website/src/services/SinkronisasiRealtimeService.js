// Modul: Layanan Sinkronisasi Data Otomatis & Lintas-Tab Anti-F5 (OOP - Website)
// Menjaga seluruh tampilan Publik maupun Dashboard Login selalu terbarui otomatis
// tanpa perlu tekan F5, melalui 5 lapis sinkronisasi:
// 1) Event Bus Mutasi Lokal (langsung aktif setelah POST/PATCH/PUT/DELETE berhasil)
// 2) BroadcastChannel & Storage Lintas-Tab (sinkron instan antar tab browser)
// 3) Server-Sent Events (SSE) Push Realtime saat mode Server PostgreSQL Lokal aktif (< 50ms lintas perangkat!)
// 4) Auto-Polling Senyap Adaptif (berjalan hanya saat tab aktif & daring, kunci anti-tumpuk)
// 5) Sinkronisasi Saat Kembali Fokus / Visibel / Online

import { konfigurasiServerService } from './KonfigurasiServerService';

export class SinkronisasiRealtimeService {
  constructor() {
    this.namaKanal = 'sipatokaan_realtime_sync_v1';
    this.kunciStorage = 'sipatokaan_sync_signal_v1';
    this.idTab = `web-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    this.pelanggan = new Map();
    this.kanalBroadcast = null;
    this.sumberSSE = null;
    this.urlSSEAktif = '';
    this.timerReconnectSSE = null;
    this.pendengarGlobalTerpasang = false;
    this.waktuTerakhirPicuAktif = 0;

    this.handleVisibilitas = this.handleVisibilitas.bind(this);
    this.handleFokus = this.handleFokus.bind(this);
    this.handleOnline = this.handleOnline.bind(this);
    this.handleStorage = this.handleStorage.bind(this);
  }

  // Deteksi topik perubahan data dari endpoint REST/RPC Supabase
  // Mengembalikan null untuk permintaan baca (GET) atau RPC non-mutasi agar tidak terjadi loop.
  deteksiTopikDariEndpoint(endpoint = '', method = 'GET') {
    const metode = String(method || 'GET').toUpperCase();
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(metode)) {
      return null;
    }

    const jalur = String(endpoint || '')
      .split('?')[0]
      .replace(/^\/+/, '')
      .toLowerCase();

    if (!jalur) return null;

    if (jalur.startsWith('rpc/')) {
      const rpcMutasiGpm = [
        'rpc/rpc_daftar_antrean_gpm',
        'rpc/rpc_verifikasi_kehadiran_gpm',
        'rpc/rpc_konfirmasi_pengambilan_gpm',
        'rpc/rpc_ubah_kuota_acara_gpm',
        'rpc/rpc_alihkan_kuota_hangus_gpm'
      ];
      if (rpcMutasiGpm.includes(jalur)) {
        return 'gpm';
      }
      return null;
    }

    const tabel = jalur.split('/')[0];
    if (['harga_pangan', 'pengajuan_harga', 'item_pengajuan_harga', 'riwayat_harga_pangan'].includes(tabel)) {
      return 'harga';
    }
    if (['acara_gpm', 'pendaftar_gpm'].includes(tabel)) {
      return 'gpm';
    }
    if (
      [
        'master_pasar',
        'master_komoditas',
        'master_satuan',
        'master_kecamatan',
        'master_komoditas_induk'
      ].includes(tabel)
    ) {
      return 'master';
    }
    if (tabel === 'pengguna') {
      return 'pengguna';
    }
    if (tabel === 'pejabat_penandatangan') {
      return 'penandatangan';
    }
    return 'semua';
  }

  // Dipanggil otomatis oleh SupabaseRestClient setiap kali mutasi basis data berhasil
  catatMutasiEndpoint(endpoint, method = 'GET') {
    const topik = this.deteksiTopikDariEndpoint(endpoint, method);
    if (topik) {
      this.pancarkanPerubahan(topik, false);
    }
  }

  // Pasang pendengar global browser sekali saja
  pasangPendengarGlobal() {
    if (this.pendengarGlobalTerpasang || typeof window === 'undefined') return;
    this.pendengarGlobalTerpasang = true;

    try {
      if (typeof BroadcastChannel !== 'undefined') {
        this.kanalBroadcast = new BroadcastChannel(this.namaKanal);
        this.kanalBroadcast.onmessage = (event) => {
          const data = event?.data;
          if (!data || data.asal === this.idTab) return;
          this.pancarkanPerubahan(data.topik || 'semua', true);
        };
      }
    } catch {
      this.kanalBroadcast = null;
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilitas);
    }
    window.addEventListener('focus', this.handleFokus);
    window.addEventListener('online', this.handleOnline);
    window.addEventListener('storage', this.handleStorage);

    // // Modul: Koneksi Otomatis SSE Push Realtime saat Mode PostgreSQL Lokal Aktif
    this.sinkronkanKoneksiSSE();
    konfigurasiServerService.onPerubahan(() => {
      this.sinkronkanKoneksiSSE();
      this.pancarkanPerubahan('semua', true);
    });
  }

  tutupKoneksiSSE() {
    if (this.timerReconnectSSE) {
      clearTimeout(this.timerReconnectSSE);
      this.timerReconnectSSE = null;
    }
    if (this.sumberSSE) {
      try {
        this.sumberSSE.close();
      } catch {
        // Abaikan
      }
      this.sumberSSE = null;
      this.urlSSEAktif = '';
    }
  }

  sinkronkanKoneksiSSE() {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') return;
    const konfig = konfigurasiServerService.ambilKonfigurasiAktif();
    if (konfig.mode !== 'lokal' || !konfig.urlStreamSSE) {
      this.tutupKoneksiSSE();
      return;
    }

    if (this.sumberSSE && this.urlSSEAktif === konfig.urlStreamSSE && this.sumberSSE.readyState !== 2) {
      return;
    }

    this.tutupKoneksiSSE();
    try {
      const es = new EventSource(konfig.urlStreamSSE);
      this.sumberSSE = es;
      this.urlSSEAktif = konfig.urlStreamSSE;

      es.addEventListener('perubahan', (ev) => {
        try {
          const data = JSON.parse(ev.data || '{}');
          this.pancarkanPerubahan(data.topik || 'semua', true);
        } catch {
          this.pancarkanPerubahan('semua', true);
        }
      });

      es.onerror = () => {
        // Jika server lokal sedang restart, jadwalkan sambung ulang bersih setelah 6 detik
        if (this.sumberSSE === es && es.readyState === 2) {
          this.tutupKoneksiSSE();
          this.timerReconnectSSE = setTimeout(() => {
            this.timerReconnectSSE = null;
            this.sinkronkanKoneksiSSE();
          }, 6000);
        }
      };
    } catch {
      this.tutupKoneksiSSE();
    }
  }

  handleVisibilitas() {
    if (typeof document !== 'undefined' && !document.hidden) {
      this.picuSemuaKarenaAktif('visibilitas');
    }
  }

  handleFokus() {
    this.picuSemuaKarenaAktif('fokus');
  }

  handleOnline() {
    this.picuSemuaKarenaAktif('online');
  }

  handleStorage(event) {
    if (!event || event.key !== this.kunciStorage || !event.newValue) return;
    try {
      const payload = JSON.parse(event.newValue);
      if (payload?.asal === this.idTab) return;
      this.pancarkanPerubahan(payload?.topik || 'semua', true);
    } catch {
      // Abaikan sinyal storage tidak valid
    }
  }

  picuSemuaKarenaAktif(sumber = 'fokus') {
    const sekarang = Date.now();
    if (sekarang - this.waktuTerakhirPicuAktif < 1500) return;
    this.waktuTerakhirPicuAktif = sekarang;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    this.pelanggan.forEach((entri) => {
      this.jadwalkanEksekusi(entri, { sumber, topik: 'semua' }, 120);
    });
  }

  apakahTopikCocok(daftarTopikEntri, topikMasuk) {
    if (!topikMasuk || topikMasuk === 'semua') return true;
    if (daftarTopikEntri.has('semua')) return true;
    if (daftarTopikEntri.has(topikMasuk)) return true;
    // Perubahan master (pasar/komoditas) ikut mempengaruhi tampilan harga & GPM
    if (topikMasuk === 'master' && (daftarTopikEntri.has('harga') || daftarTopikEntri.has('gpm'))) {
      return true;
    }
    return false;
  }

  // Pancarkan sinyal pembaruan lokal & ke seluruh tab browser lain
  pancarkanPerubahan(topik = 'semua', asalLuar = false) {
    const topikBersih = String(topik || 'semua').toLowerCase();

    this.pelanggan.forEach((entri) => {
      if (this.apakahTopikCocok(entri.daftarTopik, topikBersih)) {
        this.jadwalkanEksekusi(
          entri,
          { sumber: asalLuar ? 'lintas-tab' : 'mutasi', topik: topikBersih },
          180
        );
      }
    });

    if (asalLuar || typeof window === 'undefined') return;

    const sinyal = {
      topik: topikBersih,
      waktu: Date.now(),
      asal: this.idTab
    };

    try {
      if (this.kanalBroadcast) {
        this.kanalBroadcast.postMessage(sinyal);
      }
    } catch {
      // Abaikan jika kanal sedang tertutup
    }

    try {
      window.localStorage.setItem(this.kunciStorage, JSON.stringify(sinyal));
    } catch {
      // Abaikan pada mode privat / kuota penuh
    }
  }

  jadwalkanEksekusi(entri, meta, jedaMs = 150) {
    if (!entri || !this.pelanggan.has(entri.id)) return;
    if (entri.timerDebounce) {
      clearTimeout(entri.timerDebounce);
    }
    entri.timerDebounce = setTimeout(() => {
      entri.timerDebounce = null;
      this.jalankanSinkronEntri(entri, meta);
    }, jedaMs);
  }

  async jalankanSinkronEntri(entri, meta = { sumber: 'polling', topik: 'semua' }) {
    if (!entri || !this.pelanggan.has(entri.id)) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    const adalahMutasi = meta.sumber === 'mutasi' || meta.sumber === 'lintas-tab';

    if (entri.sedangJalan) {
      if (adalahMutasi) {
        entri.antreUlang = true;
      }
      return;
    }

    const sekarang = Date.now();
    if (!adalahMutasi && sekarang - entri.terakhirJalanMs < 1200) {
      return;
    }

    entri.sedangJalan = true;
    entri.terakhirJalanMs = sekarang;

    try {
      await Promise.resolve(entri.onSinkron(meta));
    } catch {
      // Sinkronisasi senyap tidak boleh memunculkan error mentah ke UI
    } finally {
      entri.sedangJalan = false;
      if (entri.antreUlang && this.pelanggan.has(entri.id)) {
        entri.antreUlang = false;
        this.jadwalkanEksekusi(entri, { sumber: 'mutasi', topik: meta.topik || 'semua' }, 200);
      }
    }
  }

  // Daftarkan komponen/halaman ke sistem sinkronisasi otomatis anti-F5
  mulaiSinkronisasiOtomatis({ id, topik = ['semua'], intervalMs = 8000, onSinkron }) {
    if (!id || typeof onSinkron !== 'function') {
      return () => {};
    }

    this.pasangPendengarGlobal();
    this.hentikanSinkronisasi(id);

    const daftarTopik = new Set(
      (Array.isArray(topik) ? topik : [topik])
        .map((t) => String(t || 'semua').toLowerCase())
        .filter(Boolean)
    );
    if (daftarTopik.size === 0) daftarTopik.add('semua');

    const entri = {
      id,
      daftarTopik,
      onSinkron,
      intervalMs: Math.max(3000, Number(intervalMs) || 8000),
      sedangJalan: false,
      antreUlang: false,
      terakhirJalanMs: 0,
      timerDebounce: null,
      timerInterval: null
    };

    if (typeof window !== 'undefined' && entri.intervalMs > 0) {
      entri.timerInterval = window.setInterval(() => {
        if (typeof document !== 'undefined' && document.hidden) return;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
        this.jalankanSinkronEntri(entri, { sumber: 'polling', topik: 'semua' });
      }, entri.intervalMs);
    }

    this.pelanggan.set(id, entri);

    return () => {
      this.hentikanSinkronisasi(id);
    };
  }

  hentikanSinkronisasi(id) {
    const entri = this.pelanggan.get(id);
    if (!entri) return;
    if (entri.timerDebounce) clearTimeout(entri.timerDebounce);
    if (entri.timerInterval) clearInterval(entri.timerInterval);
    this.pelanggan.delete(id);
  }

  // Komparator ringan untuk mencegah render ulang/kedip peta jika data riil tidak berubah
  apakahDataBerubah(dataLama, dataBaru) {
    try {
      return JSON.stringify(dataLama) !== JSON.stringify(dataBaru);
    } catch {
      return true;
    }
  }
}

export const sinkronisasiRealtimeService = new SinkronisasiRealtimeService();
