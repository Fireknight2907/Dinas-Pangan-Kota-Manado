// Modul: Pengelola Koneksi Pool PostgreSQL Lokal Mandiri (OOP - Backend)
// Mengelola koneksi langsung ke basis data PostgreSQL lokal (localhost / LAN / VPS)
// dengan parser tipe DATE & NUMERIC agar 100% identik dengan format PostgREST Supabase,
// serta mendukung pendengar LISTEN/NOTIFY bawaan PostgreSQL untuk siaran realtime.

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config();

class PostgresLocalPool {
  constructor() {
    this.pool = null;
    this.pgModule = null;
    this.klienListener = null;
    this.sedangMenghubungkanListener = false;
    this.timerReconnectListener = null;
    this.parserSudahDiatur = false;
  }

  muatModulPg() {
    if (this.pgModule) return this.pgModule;
    try {
      const pg = require('pg');
      if (!this.parserSudahDiatur && pg?.types?.setTypeParser) {
        // OID 1082 = DATE -> pertahankan string 'YYYY-MM-DD' tanpa pergeseran zona waktu UTC
        pg.types.setTypeParser(1082, (val) => val);
        // OID 1700 = NUMERIC -> kembalikan angka JS agar identik dengan respons JSON PostgREST Supabase
        pg.types.setTypeParser(1700, (val) => (val === null ? null : parseFloat(val)));
        // OID 20 = BIGINT -> angka aman
        pg.types.setTypeParser(20, (val) => (val === null ? null : parseInt(val, 10)));
        this.parserSudahDiatur = true;
      }
      this.pgModule = pg;
      return pg;
    } catch {
      throw new Error('Driver PostgreSQL ("pg") belum terpasang di folder backend. Jalankan: npm install pg');
    }
  }

  ambilKonfigurasi() {
    if (process.env.DATABASE_URL && process.env.DATABASE_URL.trim()) {
      return {
        connectionString: process.env.DATABASE_URL.trim(),
        ssl: String(process.env.DB_SSL || '').toLowerCase() === 'true'
          ? { rejectUnauthorized: false }
          : false
      };
    }

    return {
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT || 5432),
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'sipatokaan_db',
      ssl: String(process.env.DB_SSL || '').toLowerCase() === 'true'
        ? { rejectUnauthorized: false }
        : false,
      max: 15,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000
    };
  }

  ambilPool() {
    if (!this.pool) {
      const { Pool } = this.muatModulPg();
      this.pool = new Pool(this.ambilKonfigurasi());
      this.pool.on('error', (err) => {
        console.warn('[PostgresLocalPool] Koneksi pool terputus sementara:', err?.message || err);
      });
    }
    return this.pool;
  }

  async query(sql, params = []) {
    const pool = this.ambilPool();
    return pool.query(sql, params);
  }

  async jalankanTransaksi(fnTransaksi) {
    const pool = this.ambilPool();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const hasil = await fnTransaksi(client);
      await client.query('COMMIT');
      return hasil;
    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch {
        // Abaikan error rollback
      }
      throw err;
    } finally {
      client.release();
    }
  }

  async ujiKoneksi() {
    const mulai = Date.now();
    const cfg = this.ambilKonfigurasi();
    try {
      const res = await this.query('SELECT current_database() AS db, NOW() AS waktu_server');
      const baris = res.rows?.[0] || {};
      return {
        terhubung: true,
        latencyMs: Date.now() - mulai,
        database: baris.db || cfg.database || 'sipatokaan_db',
        host: cfg.host || 'DATABASE_URL',
        port: cfg.port || 5432,
        waktu_server: baris.waktu_server || new Date().toISOString(),
        pesan: `PostgreSQL Lokal "${baris.db || cfg.database || 'sipatokaan_db'}" aktif (${Date.now() - mulai}ms)`
      };
    } catch (err) {
      return {
        terhubung: false,
        latencyMs: Date.now() - mulai,
        database: cfg.database || 'sipatokaan_db',
        host: cfg.host || 'localhost',
        port: cfg.port || 5432,
        pesan: err?.message || 'Tidak dapat terhubung ke PostgreSQL lokal.'
      };
    }
  }

  // Pendengar LISTEN/NOTIFY bawaan PostgreSQL untuk siaran realtime bahkan saat diedit via pgAdmin/psql
  async mulaiListenerRealtime(saluran = 'sipatokaan_perubahan', onNotifikasi = () => {}) {
    if (this.sedangMenghubungkanListener || this.klienListener) return;
    if (!/^[a-z0-9_]+$/i.test(saluran)) return;

    this.sedangMenghubungkanListener = true;
    try {
      const { Client } = this.muatModulPg();
      const client = new Client(this.ambilKonfigurasi());

      client.on('notification', (msg) => {
        if (msg?.channel === saluran) {
          try {
            const payload = msg.payload ? JSON.parse(msg.payload) : {};
            onNotifikasi(payload);
          } catch {
            onNotifikasi({ tabel: 'semua', aksi: 'NOTIFY' });
          }
        }
      });

      const jadwalkanUlang = () => {
        if (this.klienListener === client) {
          this.klienListener = null;
        }
        try {
          client.end().catch(() => {});
        } catch {
          // Abaikan
        }
        if (!this.timerReconnectListener) {
          this.timerReconnectListener = setTimeout(() => {
            this.timerReconnectListener = null;
            this.mulaiListenerRealtime(saluran, onNotifikasi);
          }, 10000);
        }
      };

      client.on('error', () => jadwalkanUlang());
      client.on('end', () => jadwalkanUlang());

      await client.connect();
      await client.query(`LISTEN ${saluran}`);
      this.klienListener = client;
      console.log(`[Realtime PG] LISTEN "${saluran}" aktif (siaran perubahan instan ke Web & Mobile).`);
    } catch {
      // Jangan jatuhkan server Express jika PostgreSQL lokal belum dinyalakan saat startup
      if (!this.timerReconnectListener) {
        this.timerReconnectListener = setTimeout(() => {
          this.timerReconnectListener = null;
          this.mulaiListenerRealtime(saluran, onNotifikasi);
        }, 15000);
      }
    } finally {
      this.sedangMenghubungkanListener = false;
    }
  }
}

const postgresLocalPool = new PostgresLocalPool();
module.exports = { PostgresLocalPool, postgresLocalPool };
