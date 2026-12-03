// Modul: Layanan Sinkronisasi Data Otomatis Anti-F5 (OOP - Aplikasi Mobile / Android)
// Menjaga seluruh tampilan Publik maupun Dashboard Login di Mobile Web & APK Android
// selalu terbarui otomatis tanpa perlu muat ulang manual, melalui 5 lapis sinkronisasi:
// 1) Event Bus Mutasi Lokal (langsung aktif setelah POST/PATCH/PUT/DELETE berhasil)
// 2) BroadcastChannel & Storage Lintas-Tab (sinkron instan pada Mobile Web)
// 3) Server-Sent Events (SSE) Push Realtime saat Mode PostgreSQL Lokal aktif (< 50ms di Wi-Fi/LAN!)
// 4) Auto-Polling Senyap Adaptif (berjalan hanya saat aplikasi aktif & daring, kunci anti-tumpuk)
// 5) Sinkronisasi Saat Aplikasi Kembali Aktif (Capacitor App.appStateChange, visibilitychange, focus, online)

import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { ambilKonfigurasiServerAktif, onServerUrlChanged } from './ServerConfig';

export type TopikSinkronisasi = 'semua' | 'harga' | 'gpm' | 'master' | 'pengguna' | 'penandatangan';

export interface MetaSinkronisasi {
  sumber: 'polling' | 'mutasi' | 'lintas-tab' | 'fokus' | 'visibilitas' | 'online' | 'capacitor-resume';
  topik: string;
}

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
  private pendengarGlobalTerpasang = false;
  private waktuTerakhirPicuAktif = 0;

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
    window.addEventListener('online', () => this.picuSemuaKarenaAktif('online'));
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
            this.sinkronkanKoneksiSSE();
            this.picuSemuaKarenaAktif('capacitor-resume');
          }
        });
      }
    } catch {
      // Abaikan jika plugin native tidak aktif di lingkungan browser
    }

    // // Modul: Koneksi Otomatis SSE Push Realtime saat Mode PostgreSQL Lokal Aktif
    this.sinkronkanKoneksiSSE();
    onServerUrlChanged(() => {
      this.sinkronkanKoneksiSSE();
      this.pancarkanPerubahan('semua', true);
    });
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

  private picuSemuaKarenaAktif(sumber: MetaSinkronisasi['sumber']): void {
    const sekarang = Date.now();
    if (sekarang - this.waktuTerakhirPicuAktif < 1500) return;
    this.waktuTerakhirPicuAktif = sekarang;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    this.pelanggan.forEach((entri) => {
      this.jadwalkanEksekusi(entri, { sumber, topik: 'semua' }, 120);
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
      // Sinkronisasi senyap tidak boleh mengganggu tampilan aktif
    } finally {
      entri.sedangJalan = false;
      if (entri.antreUlang && this.pelanggan.has(entri.id)) {
        entri.antreUlang = false;
        this.jadwalkanEksekusi(entri, { sumber: 'mutasi', topik: meta.topik || 'semua' }, 200);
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
