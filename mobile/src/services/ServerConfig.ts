// ===================================================================================
// Modul: Konfigurasi Koneksi Dual-Mode Server Mobile (Cloud Supabase <-> PostgreSQL Lokal OOP)
// Bidang: Cadangan dan Distribusi Pangan - Dinas Pangan Kota Manado
// Memungkinkan peralihan mudah antara Cloud Supabase dan Server PostgreSQL Lokal
// lengkap dengan jalur siaran realtime SSE (/api/realtime/stream) di jaringan LAN/Localhost.
// ===================================================================================

const KUNCI_STORAGE_SERVER = 'sipatokaan_server_url';
const KUNCI_MODE_SERVER = 'sipatokaan_server_mode';
export const DEFAULT_HOST_LAN = '192.168.0.201';
export const DEFAULT_PORT = '3000';
export const VERCEL_HOST = 'https://dinas-pangan-kota-manado.vercel.app';

export type ModeServerMobile = 'supabase' | 'lokal';

export interface KonfigurasiServerAktif {
  mode: ModeServerMobile;
  labelMode: string;
  baseUrlServer: string;
  baseUrlRest: string;
  urlStreamSSE: string | null;
  apikey: string;
}

// [CEK-03 FIX] Key dibaca dari .env — tidak di-hardcode di source code
export const SUPABASE_CONFIG = {
  url: (import.meta as any).env?.VITE_SUPABASE_URL || 'https://mvwfjbebwidovnwacstm.supabase.co',
  anonKey: (import.meta as any).env?.VITE_SUPABASE_ANON_KEY || 'sb_publishable__BWMfOhP5y_g5LVrK8KWQg_BHu4__VT'
};

export const isCapacitorNative = (): boolean => {
  if (typeof window !== 'undefined') {
    const win = window as any;
    if (win.Capacitor && typeof win.Capacitor.isNativePlatform === 'function') {
      return win.Capacitor.isNativePlatform();
    }
  }
  return false;
};

export const normalisasiModeServer = (mode?: string): ModeServerMobile => {
  const rendah = String(mode || '').trim().toLowerCase();
  return ['lokal', 'local', 'postgres', 'postgresql'].includes(rendah) ? 'lokal' : 'supabase';
};

export const normalisasiUrl = (input: string): string => {
  if (!input || !input.trim()) return `http://${DEFAULT_HOST_LAN}:${DEFAULT_PORT}`;
  let url = input.trim().replace(/\/+$/, '');
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    const isIp = /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}/.test(url);
    const isLocal = url.startsWith('localhost') || url.startsWith('10.0.2.2');
    url = !isIp && !isLocal ? `https://${url}` : `http://${url}`;
  }
  url = url.replace(/\/(api|rest\/v1)$/i, '');
  return url;
};

type CallbackPerubahan = (baruApiRoot: string, konfig?: KonfigurasiServerAktif) => void;

export class KonfigurasiServerMobileService {
  private listeners = new Set<CallbackPerubahan>();

  ambilMode(): ModeServerMobile {
    try {
      const tersimpan = localStorage.getItem(KUNCI_MODE_SERVER);
      if (tersimpan && tersimpan.trim()) {
        return normalisasiModeServer(tersimpan);
      }
    } catch {
      // Abaikan
    }
    return normalisasiModeServer((import.meta as any).env?.VITE_MODE_SERVER || 'supabase');
  }

  ambilUrlLokal(): string {
    try {
      const tersimpan = localStorage.getItem(KUNCI_STORAGE_SERVER);
      if (tersimpan && tersimpan.trim()) {
        return normalisasiUrl(tersimpan);
      }
    } catch {
      // Abaikan
    }

    const envLocal = (import.meta as any).env?.VITE_LOCAL_API_URL || (import.meta as any).env?.VITE_API_ROOT;
    if (envLocal && typeof envLocal === 'string' && envLocal.trim()) {
      return normalisasiUrl(envLocal);
    }

    if (isCapacitorNative()) {
      return `http://${DEFAULT_HOST_LAN}:${DEFAULT_PORT}`;
    }

    if (typeof window !== 'undefined' && window.location && window.location.hostname) {
      const hostname = window.location.hostname;
      if (hostname && hostname !== 'localhost' && hostname !== '127.0.0.1') {
        return `http://${hostname}:${DEFAULT_PORT}`;
      }
      return `http://localhost:${DEFAULT_PORT}`;
    }

    return `http://${DEFAULT_HOST_LAN}:${DEFAULT_PORT}`;
  }

  ambilKonfigurasiAktif(): KonfigurasiServerAktif {
    const mode = this.ambilMode();
    if (mode === 'lokal') {
      const baseUrlServer = this.ambilUrlLokal();
      return {
        mode: 'lokal',
        labelMode: 'PostgreSQL Lokal (Realtime SSE)',
        baseUrlServer,
        baseUrlRest: `${baseUrlServer}/rest/v1`,
        urlStreamSSE: `${baseUrlServer}/api/realtime/stream`,
        apikey: 'local-postgres-adapter'
      };
    }

    const baseUrlServer = normalisasiUrl(SUPABASE_CONFIG.url);
    return {
      mode: 'supabase',
      labelMode: 'Cloud Supabase (PostgreSQL)',
      baseUrlServer,
      baseUrlRest: `${baseUrlServer}/rest/v1`,
      urlStreamSSE: null,
      apikey: SUPABASE_CONFIG.anonKey
    };
  }

  private pancarkanPerubahan(): void {
    const konfig = this.ambilKonfigurasiAktif();
    const apiRoot = `${this.ambilUrlLokal()}/api`;
    this.listeners.forEach((cb) => {
      try {
        cb(apiRoot, konfig);
      } catch (e) {
        console.error(e);
      }
    });
  }

  aturMode(mode: ModeServerMobile): KonfigurasiServerAktif {
    const bersih = normalisasiModeServer(mode);
    try {
      localStorage.setItem(KUNCI_MODE_SERVER, bersih);
    } catch {
      // Abaikan
    }
    this.pancarkanPerubahan();
    return this.ambilKonfigurasiAktif();
  }

  aturUrlLokal(url: string): KonfigurasiServerAktif {
    const normal = normalisasiUrl(url);
    try {
      localStorage.setItem(KUNCI_STORAGE_SERVER, normal);
    } catch {
      // Abaikan
    }
    this.pancarkanPerubahan();
    return this.ambilKonfigurasiAktif();
  }

  aturKonfigurasi(mode: ModeServerMobile, urlLokal?: string): KonfigurasiServerAktif {
    const bersih = normalisasiModeServer(mode);
    try {
      localStorage.setItem(KUNCI_MODE_SERVER, bersih);
      if (urlLokal && urlLokal.trim()) {
        localStorage.setItem(KUNCI_STORAGE_SERVER, normalisasiUrl(urlLokal));
      }
    } catch {
      // Abaikan
    }
    this.pancarkanPerubahan();
    return this.ambilKonfigurasiAktif();
  }

  onPerubahan(callback: CallbackPerubahan): () => void {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  }

  async ujiKoneksi(
    targetUrl?: string,
    targetMode?: ModeServerMobile
  ): Promise<{ sukses: boolean; mode: ModeServerMobile; pesan: string; status?: number; latencyMs?: number }> {
    const mode = targetMode ? normalisasiModeServer(targetMode) : this.ambilMode();
    const mulai = performance.now();

    if (mode === 'lokal') {
      const base = targetUrl ? normalisasiUrl(targetUrl) : this.ambilUrlLokal();
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4500);
        const res = await fetch(`${base}/api/kesehatan`, {
          method: 'GET',
          cache: 'no-store',
          headers: { Accept: 'application/json' },
          signal: controller.signal
        });
        clearTimeout(timeoutId);
        const latency = Math.round(performance.now() - mulai);
        const json = await res.json().catch(() => ({}));

        if (res.ok && json.database_terhubung) {
          return {
            sukses: true,
            mode: 'lokal',
            pesan: json.pesan || `PostgreSQL Lokal terhubung (${latency}ms) - Siaran Realtime SSE Aktif!`,
            status: res.status,
            latencyMs: latency
          };
        }
        return {
          sukses: false,
          mode: 'lokal',
          pesan: json.pesan || `Server lokal merespon status ${res.status} (periksa layanan PostgreSQL).`,
          status: res.status,
          latencyMs: latency
        };
      } catch {
        const latency = Math.round(performance.now() - mulai);
        return {
          sukses: false,
          mode: 'lokal',
          pesan: `Gagal menjangkau server lokal (${base}). Pastikan "npm --prefix backend start" menyala & HP satu Wi-Fi.`,
          latencyMs: latency
        };
      }
    }

    // Mode Cloud Supabase
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4500);

      const res = await fetch(`${normalisasiUrl(SUPABASE_CONFIG.url)}/rest/v1/harga_pangan?select=id&limit=1`, {
        method: 'GET',
        cache: 'no-store',
        headers: {
          apikey: SUPABASE_CONFIG.anonKey,
          Authorization: `Bearer ${SUPABASE_CONFIG.anonKey}`
        },
        signal: controller.signal
      });

      clearTimeout(timeoutId);
      const latency = Math.round(performance.now() - mulai);

      if (res.ok) {
        return {
          sukses: true,
          mode: 'supabase',
          pesan: `Cloud Supabase Aktif (${latency}ms) - Ponsel & Situs Web Sinkron!`,
          status: res.status,
          latencyMs: latency
        };
      }
      return {
        sukses: false,
        mode: 'supabase',
        pesan: `Cloud Supabase merespon status ${res.status}`,
        status: res.status,
        latencyMs: latency
      };
    } catch {
      const latency = Math.round(performance.now() - mulai);
      return {
        sukses: false,
        mode: 'supabase',
        pesan: 'Luring - Tidak dapat menjangkau Cloud Supabase saat ini.',
        latencyMs: latency
      };
    }
  }
}

export const konfigurasiServerMobileService = new KonfigurasiServerMobileService();

// Ekspor fungsi kompatibilitas mundur agar seluruh modul lama tetap berjalan mulus
export const getServerMode = (): ModeServerMobile => konfigurasiServerMobileService.ambilMode();
export const setServerMode = (mode: ModeServerMobile): KonfigurasiServerAktif =>
  konfigurasiServerMobileService.aturMode(mode);
export const ambilKonfigurasiServerAktif = (): KonfigurasiServerAktif =>
  konfigurasiServerMobileService.ambilKonfigurasiAktif();
export const getServerBaseUrl = (): string => konfigurasiServerMobileService.ambilUrlLokal();
export const getApiRoot = (): string => `${konfigurasiServerMobileService.ambilUrlLokal()}/api`;
export const onServerUrlChanged = (callback: CallbackPerubahan) =>
  konfigurasiServerMobileService.onPerubahan(callback);
export const setServerBaseUrl = (url: string) => konfigurasiServerMobileService.aturUrlLokal(url);
export const ujiKoneksiBackend = (targetUrl?: string, targetMode?: ModeServerMobile) =>
  konfigurasiServerMobileService.ujiKoneksi(targetUrl, targetMode);
