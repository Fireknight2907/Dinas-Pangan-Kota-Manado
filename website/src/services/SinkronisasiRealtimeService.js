// Modul: Layanan Sinkronisasi Data Otomatis & Lintas-Tab Anti-F5 (OOP - Website)
// Menjaga seluruh tampilan Publik maupun Dashboard Login selalu terbarui otomatis
// tanpa perlu tekan F5, melalui 5 lapis sinkronisasi terisolasi per mode:
// 1) Event Bus Mutasi Lokal (langsung aktif setelah POST/PATCH/PUT/DELETE berhasil)
// 2) BroadcastChannel & Storage Lintas-Tab (sinkron instan antar tab browser)
// 3) Jalur Push Realtime Terisolasi Mode:
//    - Mode "lokal"    : Server-Sent Events (SSE) /api/realtime/stream (0 koneksi ke Supabase!)
//    - Mode "supabase" : Supabase Realtime WebSocket (wss://.../realtime/v1/websocket) (< 0,5 detik lintas perangkat!)
// 4) Auto-Polling Senyap Adaptif (berjalan hanya saat tab aktif & daring, kunci anti-tumpuk)
// 5) Sinkronisasi Instan Saat Kembali Fokus / Visibel / Online / Pindah Menu (anti-drop)

import { konfigurasiServerService } from './KonfigurasiServerService.js';

const TABEL_REALTIME_SUPABASE = [
  'harga_pangan',
  'pengajuan_harga',
  'acara_gpm',
  'pendaftar_gpm',
  'master_pasar',
  'master_komoditas',
  'master_satuan',
  'master_kecamatan',
  'master_komoditas_induk',
  'pejabat_penandatangan',
  'pengguna'
];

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
    this.wsSupabase = null;
    this.urlWsAktif = '';
    this.timerHeartbeatWs = null;
    this.timerReconnectWs = null;
    this.refCounterWs = 1;
    this.pendengarGlobalTerpasang = false;
    this.waktuTerakhirPicuAktif = 0;

    this.handleVisibilitas = this.handleVisibilitas.bind(this);
    this.handleFokus = this.handleFokus.bind(this);
    this.handleOnline = this.handleOnline.bind(this);
    this.handleStorage = this.handleStorage.bind(this);
  }

  petakanTabelKeTopik(namaTabel = '') {
    const tabel = String(namaTabel || '').trim().toLowerCase();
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
        'master_komoditas_induk',
        'master_kategori'
      ].includes(tabel)
    ) {
      return 'master';
    }
    if (tabel === 'pengguna') return 'pengguna';
    if (tabel === 'pejabat_penandatangan') return 'penandatangan';
    return 'semua';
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

    // // Modul: Koneksi Otomatis Push Realtime Terisolasi Mode (SSE untuk Lokal, WebSocket untuk Cloud Supabase)
    this.sinkronkanJalurPush();
    konfigurasiServerService.onPerubahan(() => {
      this.sinkronkanJalurPush();
      this.pancarkanPerubahan('semua', true);
    });
  }

  sinkronkanJalurPush() {
    const konfig = konfigurasiServerService.ambilKonfigurasiAktif();
    if (konfig.mode === 'lokal') {
      // Mode PostgreSQL Lokal: pastikan WebSocket Supabase 100% mati, hanya SSE lokal yang hidup
      this.tutupWebSocketSupabase();
      this.sinkronkanKoneksiSSE();
    } else {
      // Mode Cloud Supabase: pastikan SSE lokal 100% mati, aktifkan WebSocket Realtime Supabase
      this.tutupKoneksiSSE();
      this.sinkronkanWebSocketSupabase();
    }
  }

  tutupWebSocketSupabase() {
    if (this.timerHeartbeatWs) {
      clearInterval(this.timerHeartbeatWs);
      this.timerHeartbeatWs = null;
    }
    if (this.timerReconnectWs) {
      clearTimeout(this.timerReconnectWs);
      this.timerReconnectWs = null;
    }
    if (this.wsSupabase) {
      try {
        this.wsSupabase.onclose = null;
        this.wsSupabase.onerror = null;
        this.wsSupabase.onmessage = null;
        this.wsSupabase.close();
      } catch {
        // Abaikan
      }
      this.wsSupabase = null;
      this.urlWsAktif = '';
    }
  }

  bangunUrlWebSocketSupabase(konfig) {
    if (!konfig || konfig.mode !== 'supabase' || !konfig.baseUrlServer || !konfig.apikey) return '';
    const wsBase = String(konfig.baseUrlServer).replace(/^https:/i, 'wss:').replace(/^http:/i, 'ws:');
    return `${wsBase}/realtime/v1/websocket?apikey=${encodeURIComponent(konfig.apikey)}&vsn=1.0.0`;
  }

  sinkronkanWebSocketSupabase() {
    if (typeof window === 'undefined' || typeof WebSocket === 'undefined') return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    const konfig = konfigurasiServerService.ambilKonfigurasiAktif();
    const wsUrl = this.bangunUrlWebSocketSupabase(konfig);
    if (!wsUrl) {
      this.tutupWebSocketSupabase();
      return;
    }

    if (this.wsSupabase && this.urlWsAktif === wsUrl && this.wsSupabase.readyState <= 1) {
      return;
    }

    this.tutupWebSocketSupabase();
    try {
      const ws = new WebSocket(wsUrl);
      this.wsSupabase = ws;
      this.urlWsAktif = wsUrl;

      ws.onopen = () => {
        if (this.wsSupabase !== ws) return;
        const joinPayload = {
          topic: 'realtime:public',
          event: 'phx_join',
          payload: {
            config: {
              broadcast: { self: false },
              presence: { key: '' },
              postgres_changes: TABEL_REALTIME_SUPABASE.map((table) => ({
                event: '*',
                schema: 'public',
                table
              }))
            }
          },
          ref: String(this.refCounterWs++)
        };
        try {
          ws.send(JSON.stringify(joinPayload));
        } catch {
          // Abaikan bila socket langsung tertutup
        }

        if (this.timerHeartbeatWs) clearInterval(this.timerHeartbeatWs);
        this.timerHeartbeatWs = window.setInterval(() => {
          if (this.wsSupabase === ws && ws.readyState === 1) {
            try {
              ws.send(
                JSON.stringify({
                  topic: 'phoenix',
                  event: 'heartbeat',
                  payload: {},
                  ref: String(this.refCounterWs++)
                })
              );
            } catch {
              // Abaikan
            }
          }
        }, 25000);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data || '{}');
          if (msg.event === 'postgres_changes') {
            const tabel = msg?.payload?.data?.table || msg?.payload?.table || '';
            const topik = this.petakanTabelKeTopik(tabel);
            this.pancarkanPerubahan(topik, true);
          } else if (['INSERT', 'UPDATE', 'DELETE'].includes(String(msg.event || '').toUpperCase())) {
            const tabel = msg?.payload?.table || '';
            const topik = this.petakanTabelKeTopik(tabel);
            this.pancarkanPerubahan(topik, true);
          }
        } catch {
          // Abaikan pesan non-JSON
        }
      };

      const jadwalkanSambungUlang = () => {
        if (this.wsSupabase !== ws) return;
        this.tutupWebSocketSupabase();
        if (konfigurasiServerService.ambilMode() !== 'supabase') return;
        this.timerReconnectWs = setTimeout(() => {
          this.timerReconnectWs = null;
          this.sinkronkanWebSocketSupabase();
        }, 6000);
      };

      ws.onerror = () => {
        // Jangan tampilkan error mentah ke UI — diam-diam fallback ke polling adaptif
      };
      ws.onclose = jadwalkanSambungUlang;
    } catch {
      this.tutupWebSocketSupabase();
    }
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
    this.sinkronkanJalurPush();
    this.picuSemuaKarenaAktif('online');
  }

  // Pemicu manual instan saat pengguna berpindah menu / sub-tab (tanpa menunggu interval polling)
  picuSinkronMenu(topik = 'semua') {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    const topikBersih = String(topik || 'semua').toLowerCase();
    this.pelanggan.forEach((entri) => {
      if (this.apakahTopikCocok(entri.daftarTopik, topikBersih)) {
        this.jadwalkanEksekusi(entri, { sumber: 'menu', topik: topikBersih }, 40);
      }
    });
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
    if (sekarang - this.waktuTerakhirPicuAktif < 450) return;
    this.waktuTerakhirPicuAktif = sekarang;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    this.pelanggan.forEach((entri) => {
      this.jadwalkanEksekusi(entri, { sumber, topik: 'semua' }, 60);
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

    // Prioritas tinggi: mutasi, lintas-tab, SSE/WebSocket, pindah menu, atau kembali fokus/visibilitas
    // TIDAK PERNAH dibuang bila ada request polling lama yang kebetulan masih berjalan!
    const prioritasTinggi = meta.sumber !== 'polling';

    if (entri.sedangJalan) {
      if (prioritasTinggi) {
        entri.antreUlang = true;
      }
      return;
    }

    const sekarang = Date.now();
    const jedaMin = prioritasTinggi ? 250 : 1200;
    if (sekarang - entri.terakhirJalanMs < jedaMin) {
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
        this.jadwalkanEksekusi(entri, { sumber: 'mutasi', topik: meta.topik || 'semua' }, 150);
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
