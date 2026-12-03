// Modul: Layanan Konfigurasi Dual-Mode Server Cloud Supabase <-> PostgreSQL Lokal (OOP - Website)
// Memungkinkan peralihan instan antara basis data Cloud Supabase dan Server PostgreSQL Lokal
// cukup lewat .env (VITE_MODE_SERVER=lokal) atau 1-klik di antarmuka tanpa mengubah kode layanan.

const KUNCI_MODE_WEB = 'sipatokaan_web_server_mode';
const KUNCI_URL_LOKAL_WEB = 'sipatokaan_web_local_url';

export const KONFIG_SUPABASE_DEFAULT = {
  url: import.meta.env?.VITE_SUPABASE_URL || 'https://mvwfjbebwidovnwacstm.supabase.co',
  anonKey: import.meta.env?.VITE_SUPABASE_ANON_KEY || 'sb_publishable__BWMfOhP5y_g5LVrK8KWQg_BHu4__VT'
};

export const URL_LOKAL_DEFAULT =
  import.meta.env?.VITE_LOCAL_API_URL ||
  (import.meta.env?.VITE_API_ROOT ? String(import.meta.env.VITE_API_ROOT).replace(/\/api\/?$/, '') : '') ||
  'http://localhost:3000';

export class KonfigurasiServerService {
  constructor() {
    this.pendengar = new Set();
  }

  normalisasiUrl(input = '') {
    let url = String(input || '').trim();
    if (!url) return URL_LOKAL_DEFAULT;
    url = url.replace(/\/+$/, '');
    if (!/^https?:\/\//i.test(url)) {
      url = `http://${url}`;
    }
    url = url.replace(/\/(api|rest\/v1)$/i, '');
    return url;
  }

  normalisasiMode(mode = '') {
    const rendah = String(mode || '').trim().toLowerCase();
    return ['lokal', 'local', 'postgres', 'postgresql'].includes(rendah) ? 'lokal' : 'supabase';
  }

  ambilMode() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const tersimpan = window.localStorage.getItem(KUNCI_MODE_WEB);
        if (tersimpan) return this.normalisasiMode(tersimpan);
      }
    } catch {
      // Abaikan bila storage terbatas
    }
    return this.normalisasiMode(import.meta.env?.VITE_MODE_SERVER || 'supabase');
  }

  ambilUrlLokal() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const tersimpan = window.localStorage.getItem(KUNCI_URL_LOKAL_WEB);
        if (tersimpan && tersimpan.trim()) {
          return this.normalisasiUrl(tersimpan);
        }
      }
    } catch {
      // Abaikan
    }
    return this.normalisasiUrl(URL_LOKAL_DEFAULT);
  }

  ambilKonfigurasiAktif() {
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

    const baseUrlServer = this.normalisasiUrl(KONFIG_SUPABASE_DEFAULT.url);
    return {
      mode: 'supabase',
      labelMode: 'Cloud Supabase (PostgreSQL)',
      baseUrlServer,
      baseUrlRest: `${baseUrlServer}/rest/v1`,
      urlStreamSSE: null,
      apikey: KONFIG_SUPABASE_DEFAULT.anonKey
    };
  }

  aturKonfigurasi({ mode, urlLokal } = {}) {
    const modeFinal = this.normalisasiMode(mode || this.ambilMode());
    const urlFinal = urlLokal !== undefined ? this.normalisasiUrl(urlLokal) : this.ambilUrlLokal();

    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(KUNCI_MODE_WEB, modeFinal);
        window.localStorage.setItem(KUNCI_URL_LOKAL_WEB, urlFinal);
      }
    } catch {
      // Abaikan
    }

    const konfigBaru = this.ambilKonfigurasiAktif();
    this.pendengar.forEach((cb) => {
      try {
        cb(konfigBaru);
      } catch {
        // Abaikan error listener
      }
    });
    return konfigBaru;
  }

  onPerubahan(callback) {
    if (typeof callback !== 'function') return () => {};
    this.pendengar.add(callback);
    return () => {
      this.pendengar.delete(callback);
    };
  }

  async ujiKoneksi(modeTarget = this.ambilMode(), urlLokalTarget = this.ambilUrlLokal()) {
    const mode = this.normalisasiMode(modeTarget);
    const mulai = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);

    try {
      if (mode === 'lokal') {
        const base = this.normalisasiUrl(urlLokalTarget);
        const res = await fetch(`${base}/api/kesehatan`, {
          method: 'GET',
          cache: 'no-store',
          signal: controller.signal
        });
        clearTimeout(timeout);
        const latencyMs = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - mulai);
        const json = await res.json().catch(() => ({}));
        if (res.ok && json.database_terhubung) {
          return {
            sukses: true,
            mode: 'lokal',
            latencyMs,
            database: json.database || 'sipatokaan_db',
            pesan: json.pesan || `Terhubung ke PostgreSQL Lokal (${latencyMs}ms)`
          };
        }
        return {
          sukses: false,
          mode: 'lokal',
          latencyMs,
          pesan: json.pesan || `Server lokal merespon status ${res.status} (pastikan PostgreSQL aktif).`
        };
      }

      const baseSupa = this.normalisasiUrl(KONFIG_SUPABASE_DEFAULT.url);
      const res = await fetch(`${baseSupa}/rest/v1/harga_pangan?select=id&limit=1`, {
        method: 'GET',
        cache: 'no-store',
        headers: {
          apikey: KONFIG_SUPABASE_DEFAULT.anonKey,
          Authorization: `Bearer ${KONFIG_SUPABASE_DEFAULT.anonKey}`
        },
        signal: controller.signal
      });
      clearTimeout(timeout);
      const latencyMs = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - mulai);
      if (res.ok) {
        return {
          sukses: true,
          mode: 'supabase',
          latencyMs,
          pesan: `Cloud Supabase aktif & terhubung (${latencyMs}ms)`
        };
      }
      return {
        sukses: false,
        mode: 'supabase',
        latencyMs,
        pesan: `Supabase merespon status ${res.status}`
      };
    } catch (err) {
      clearTimeout(timeout);
      const latencyMs = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - mulai);
      return {
        sukses: false,
        mode,
        latencyMs,
        pesan:
          mode === 'lokal'
            ? 'Gagal terhubung ke server lokal. Pastikan "node backend/server.js" & PostgreSQL berjalan.'
            : (err?.message || 'Gagal terhubung ke Cloud Supabase.')
      };
    }
  }
}

export const konfigurasiServerService = new KonfigurasiServerService();
