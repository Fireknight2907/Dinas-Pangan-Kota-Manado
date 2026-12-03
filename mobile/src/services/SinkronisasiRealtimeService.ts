// Modul: Layanan Sinkronisasi Data Otomatis Anti-F5 (OOP - Aplikasi Mobile / Android)
// Menjaga seluruh tampilan Publik maupun Dashboard Login di Mobile Web & APK Android
// selalu terbarui otomatis tanpa perlu muat ulang manual, melalui 5 lapis terisolasi mode:
// 1) Event Bus Mutasi Lokal (langsung aktif setelah POST/PATCH/PUT/DELETE berhasil)
// 2) BroadcastChannel & Storage Lintas-Tab (sinkron instan pada Mobile Web)
// 3) Jalur Push Realtime Terisolasi Mode:
//    - Mode "lokal"    : Server-Sent Events (SSE) /api/realtime/stream (0 koneksi ke Supabase!)
//    - Mode "supabase" : Supabase Realtime WebSocket (wss://.../realtime/v1/websocket) (< 0,5 detik!)
// 4) Auto-Polling Senyap Adaptif (berjalan hanya saat aplikasi aktif & daring, kunci anti-tumpuk)
// 5) Sinkronisasi Instan Saat Resume APK / Fokus / Visibel / Online / Pindah Menu (anti-drop)

import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { ambilKonfigurasiServerAktif, getServerMode, onServerUrlChanged, type KonfigurasiServerAktif } from './ServerConfig';

export type TopikSinkronisasi = 'semua' | 'harga' | 'gpm' | 'master' | 'pengguna' | 'penandatangan';

export interface MetaSinkronisasi {
  sumber: 'polling' | 'mutasi' | 'lintas-tab' | 'fokus' | 'visibilitas' | 'online' | 'capacitor-resume' | 'menu';
  topik: string;
}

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

export interface OpsiSinkronisasiOtomatis {
  id: string;
  topik?: TopikSinkronisasi | TopikSinkronisasi[];
  intervalMs?: number;
  onSinkron: (meta: MetaSinkronisasi) => void | Promise<void>;
}

interface EntriPelangganSinkron {
  id: string;
  daftarTopik: Set<string>;
  onSinkron: (meta: MetaSinkronisasi) => void | Promise<void>;
  intervalMs: number;
  sedangJalan: boolean;
  antreUlang: boolean;
  terakhirJalanMs: number;
  timerDebounce: ReturnType<typeof setTimeout> | null;
  timerInterval: ReturnType<typeof setInterval> | null;
}

export class SinkronisasiRealtimeService {
  private readonly namaKanal = 'sipatokaan_realtime_sync_v1';
  private readonly kunciStorage = 'sipatokaan_sync_signal_v1';
  private readonly idSesi = `mob-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  private pelanggan = new Map<string, EntriPelangganSinkron>();
  private kanalBroadcast: BroadcastChannel | null = null;
  private sumberSSE: EventSource | null = null;
  private urlSSEAktif = '';
  private timerReconnectSSE: ReturnType<typeof setTimeout> | null = null;
  private wsSupabase: WebSocket | null = null;
  private urlWsAktif = '';
  private timerHeartbeatWs: ReturnType<typeof setInterval> | null = null;
  private timerReconnectWs: ReturnType<typeof setTimeout> | null = null;
  private refCounterWs = 1;
  private pendengarGlobalTerpasang = false;
  private waktuTerakhirPicuAktif = 0;

  petakanTabelKeTopik(namaTabel: string = ''): TopikSinkronisasi {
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
  deteksiTopikDariEndpoint(endpoint: string = '', method: string = 'GET'): TopikSinkronisasi | null {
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
  catatMutasiEndpoint(endpoint: string, method: string = 'GET'): void {
    const topik = this.deteksiTopikDariEndpoint(endpoint, method);
    if (topik) {
      this.pancarkanPerubahan(topik, false);
    }
  }

  private pasangPendengarGlobal(): void {
    if (this.pendengarGlobalTerpasang || typeof window === 'undefined') return;
    this.pendengarGlobalTerpasang = true;

    try {
      if (typeof BroadcastChannel !== 'undefined') {
        this.kanalBroadcast = new BroadcastChannel(this.namaKanal);
        this.kanalBroadcast.onmessage = (event) => {
          const data = event?.data;
          if (!data || data.asal === this.idSesi) return;
          this.pancarkanPerubahan(data.topik || 'semua', true);
        };
      }
    } catch {
      this.kanalBroadcast = null;
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
          this.picuSemuaKarenaAktif('visibilitas');
        }
      });
    }

    window.addEventListener('focus', () => this.picuSemuaKarenaAktif('fokus'));
    window.addEventListener('online', () => {
      this.sinkronkanJalurPush();
      this.picuSemuaKarenaAktif('online');
    });
    window.addEventListener('storage', (event) => {
      if (!event || event.key !== this.kunciStorage || !event.newValue) return;
      try {
        const payload = JSON.parse(event.newValue);
        if (payload?.asal === this.idSesi) return;
        this.pancarkanPerubahan(payload?.topik || 'semua', true);
      } catch {
        // Abaikan sinyal storage tidak valid
      }
    });

    // Khusus APK Android/iOS: tarik data segar otomatis saat aplikasi dibuka kembali dari background
    try {
      if (Capacitor.isNativePlatform()) {
        App.addListener('appStateChange', ({ isActive }) => {
          if (isActive) {
            this.sinkronkanJalurPush();
            this.picuSemuaKarenaAktif('capacitor-resume');
          }
        });
      }
    } catch {
      // Abaikan jika plugin native tidak aktif di lingkungan browser
    }

    // // Modul: Koneksi Otomatis Push Realtime Terisolasi Mode (SSE untuk Lokal, WebSocket untuk Cloud Supabase)
    this.sinkronkanJalurPush();
    onServerUrlChanged(() => {
      this.sinkronkanJalurPush();
      this.pancarkanPerubahan('semua', true);
    });
  }

  sinkronkanJalurPush(): void {
    const konfig = ambilKonfigurasiServerAktif();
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

  private tutupWebSocketSupabase(): void {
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

  private bangunUrlWebSocketSupabase(konfig: KonfigurasiServerAktif): string {
    if (!konfig || konfig.mode !== 'supabase' || !konfig.baseUrlServer || !konfig.apikey) return '';
    const wsBase = String(konfig.baseUrlServer).replace(/^https:/i, 'wss:').replace(/^http:/i, 'ws:');
    return `${wsBase}/realtime/v1/websocket?apikey=${encodeURIComponent(konfig.apikey)}&vsn=1.0.0`;
  }

  sinkronkanWebSocketSupabase(): void {
    if (typeof window === 'undefined' || typeof WebSocket === 'undefined') return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    const konfig = ambilKonfigurasiServerAktif();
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
          // Abaikan
        }

        if (this.timerHeartbeatWs) clearInterval(this.timerHeartbeatWs);
        this.timerHeartbeatWs = setInterval(() => {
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

      ws.onmessage = (event: MessageEvent) => {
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
        if (getServerMode() !== 'supabase') return;
        this.timerReconnectWs = setTimeout(() => {
          this.timerReconnectWs = null;
          this.sinkronkanWebSocketSupabase();
        }, 6000);
      };

      ws.onerror = () => {
        // Diam-diam fallback ke polling adaptif bila jaringan tidak mendukung WebSocket
      };
      ws.onclose = jadwalkanSambungUlang;
    } catch {
      this.tutupWebSocketSupabase();
    }
  }

  private tutupKoneksiSSE(): void {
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

  sinkronkanKoneksiSSE(): void {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') return;
    const konfig = ambilKonfigurasiServerAktif();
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

      es.addEventListener('perubahan', (ev: MessageEvent) => {
        try {
          const data = JSON.parse(ev.data || '{}');
          this.pancarkanPerubahan(data.topik || 'semua', true);
        } catch {
          this.pancarkanPerubahan('semua', true);
        }
      });

      es.onerror = () => {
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

  // Pemicu manual instan saat pengguna berpindah tab/menu Mobile
  picuSinkronMenu(topik: TopikSinkronisasi = 'semua'): void {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    const topikBersih = String(topik || 'semua').toLowerCase();
    this.pelanggan.forEach((entri) => {
      if (this.apakahTopikCocok(entri.daftarTopik, topikBersih)) {
        this.jadwalkanEksekusi(entri, { sumber: 'menu', topik: topikBersih }, 40);
      }
    });
  }

  private picuSemuaKarenaAktif(sumber: MetaSinkronisasi['sumber']): void {
    const sekarang = Date.now();
    if (sekarang - this.waktuTerakhirPicuAktif < 450) return;
    this.waktuTerakhirPicuAktif = sekarang;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    this.pelanggan.forEach((entri) => {
      this.jadwalkanEksekusi(entri, { sumber, topik: 'semua' }, 60);
    });
  }

  private apakahTopikCocok(daftarTopikEntri: Set<string>, topikMasuk: string): boolean {
    if (!topikMasuk || topikMasuk === 'semua') return true;
    if (daftarTopikEntri.has('semua')) return true;
    if (daftarTopikEntri.has(topikMasuk)) return true;
    if (topikMasuk === 'master' && (daftarTopikEntri.has('harga') || daftarTopikEntri.has('gpm'))) {
      return true;
    }
    return false;
  }

  pancarkanPerubahan(topik: string = 'semua', asalLuar: boolean = false): void {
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
      asal: this.idSesi
    };

    try {
      if (this.kanalBroadcast) {
        this.kanalBroadcast.postMessage(sinyal);
      }
    } catch {
      // Abaikan jika kanal tertutup
    }

    try {
      window.localStorage.setItem(this.kunciStorage, JSON.stringify(sinyal));
    } catch {
      // Abaikan jika localStorage terbatas
    }
  }

  private jadwalkanEksekusi(entri: EntriPelangganSinkron, meta: MetaSinkronisasi, jedaMs: number = 150): void {
    if (!entri || !this.pelanggan.has(entri.id)) return;
    if (entri.timerDebounce) {
      clearTimeout(entri.timerDebounce);
    }
    entri.timerDebounce = setTimeout(() => {
      entri.timerDebounce = null;
      void this.jalankanSinkronEntri(entri, meta);
    }, jedaMs);
  }

  private async jalankanSinkronEntri(entri: EntriPelangganSinkron, meta: MetaSinkronisasi): Promise<void> {
    if (!entri || !this.pelanggan.has(entri.id)) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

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
      // Sinkronisasi senyap tidak boleh mengganggu tampilan aktif
    } finally {
      entri.sedangJalan = false;
      if (entri.antreUlang && this.pelanggan.has(entri.id)) {
        entri.antreUlang = false;
        this.jadwalkanEksekusi(entri, { sumber: 'mutasi', topik: meta.topik || 'semua' }, 150);
      }
    }
  }

  mulaiSinkronisasiOtomatis(opsi: OpsiSinkronisasiOtomatis): () => void {
    if (!opsi?.id || typeof opsi.onSinkron !== 'function') {
      return () => {};
    }

    this.pasangPendengarGlobal();
    this.hentikanSinkronisasi(opsi.id);

    const daftarTopik = new Set<string>(
      (Array.isArray(opsi.topik) ? opsi.topik : [opsi.topik || 'semua'])
        .map((t) => String(t || 'semua').toLowerCase())
        .filter(Boolean)
    );
    if (daftarTopik.size === 0) daftarTopik.add('semua');

    const entri: EntriPelangganSinkron = {
      id: opsi.id,
      daftarTopik,
      onSinkron: opsi.onSinkron,
      intervalMs: Math.max(3000, Number(opsi.intervalMs) || 8000),
      sedangJalan: false,
      antreUlang: false,
      terakhirJalanMs: 0,
      timerDebounce: null,
      timerInterval: null
    };

    if (typeof window !== 'undefined' && entri.intervalMs > 0) {
      entri.timerInterval = setInterval(() => {
        if (typeof document !== 'undefined' && document.hidden) return;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
        void this.jalankanSinkronEntri(entri, { sumber: 'polling', topik: 'semua' });
      }, entri.intervalMs);
    }

    this.pelanggan.set(opsi.id, entri);

    return () => {
      this.hentikanSinkronisasi(opsi.id);
    };
  }

  hentikanSinkronisasi(id: string): void {
    const entri = this.pelanggan.get(id);
    if (!entri) return;
    if (entri.timerDebounce) clearTimeout(entri.timerDebounce);
    if (entri.timerInterval) clearInterval(entri.timerInterval);
    this.pelanggan.delete(id);
  }

  // Komparator aman untuk mencegah kedip peta Leaflet / render ulang berlebih
  apakahDataBerubah(dataLama: unknown, dataBaru: unknown): boolean {
    try {
      return JSON.stringify(dataLama) !== JSON.stringify(dataBaru);
    } catch {
      return true;
    }
  }
}

export const sinkronisasiRealtimeService = new SinkronisasiRealtimeService();
