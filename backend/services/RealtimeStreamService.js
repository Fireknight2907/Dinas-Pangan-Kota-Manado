// Modul: Layanan Siaran Realtime Server-Sent Events / SSE (OOP - Backend)
// Menyiarkan sinyal perubahan data secara instan (< 50ms) ke seluruh browser Website
// dan aplikasi Android/Mobile yang terhubung ke server PostgreSQL lokal (LAN/Localhost),
// tanpa memerlukan refresh F5 ataupun ketergantungan pada Supabase Cloud Realtime.

class RealtimeStreamService {
  constructor() {
    this.klienAktif = new Set();
    this.terakhirSiarPerTopik = new Map();
    this.timerHeartbeat = null;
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

  pastikanHeartbeatAktif() {
    if (this.timerHeartbeat) return;
    this.timerHeartbeat = setInterval(() => {
      if (this.klienAktif.size === 0) return;
      const baris = `: ping ${Date.now()}\n\n`;
      this.klienAktif.forEach((res) => {
        try {
          res.write(baris);
        } catch {
          this.klienAktif.delete(res);
        }
      });
    }, 25000);
  }

  daftarkanKlienSSE(req, res) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.setHeader('Access-Control-Allow-Origin', '*');

    if (typeof res.flushHeaders === 'function') {
      res.flushHeaders();
    }

    this.klienAktif.add(res);
    this.pastikanHeartbeatAktif();

    const pesanAwal = JSON.stringify({
      status: 'terhubung',
      mode: 'postgres-lokal-sse',
      klien_aktif: this.klienAktif.size,
      waktu: Date.now()
    });
    res.write(`event: terhubung\ndata: ${pesanAwal}\n\n`);

    req.on('close', () => {
      this.klienAktif.delete(res);
    });
  }

  siarkanPerubahan(topik = 'semua', detail = {}) {
    if (this.klienAktif.size === 0) return 0;

    const topikBersih = String(topik || 'semua').toLowerCase();
    const sekarang = Date.now();
    // Deduplikasi singkat (80ms) bila REST adapter & trigger PG NOTIFY menyala berbarengan
    const terakhir = this.terakhirSiarPerTopik.get(topikBersih) || 0;
    if (sekarang - terakhir < 80) {
      return 0;
    }
    this.terakhirSiarPerTopik.set(topikBersih, sekarang);

    const muatan = JSON.stringify({
      topik: topikBersih,
      tabel: detail.tabel || '',
      aksi: detail.aksi || 'MUTASI',
      sumber: detail.sumber || 'postgres-lokal',
      waktu: sekarang
    });

    const paket = `event: perubahan\ndata: ${muatan}\n\n`;
    let terkirim = 0;

    this.klienAktif.forEach((res) => {
      try {
        res.write(paket);
        terkirim += 1;
      } catch {
        this.klienAktif.delete(res);
      }
    });

    return terkirim;
  }

  siarkanDariTabel(namaTabel, detail = {}) {
    const topik = this.petakanTabelKeTopik(namaTabel);
    return this.siarkanPerubahan(topik, { ...detail, tabel: namaTabel });
  }

  hubungkanDenganPostgresNotify(postgresLocalPool) {
    if (!postgresLocalPool || typeof postgresLocalPool.mulaiListenerRealtime !== 'function') return;
    postgresLocalPool.mulaiListenerRealtime('sipatokaan_perubahan', (payload) => {
      const tabel = payload?.tabel || 'semua';
      this.siarkanDariTabel(tabel, {
        aksi: payload?.aksi || 'PG_NOTIFY',
        sumber: 'pg_notify'
      });
    });
  }

  hitungKlienAktif() {
    return this.klienAktif.size;
  }
}

const realtimeStreamService = new RealtimeStreamService();
module.exports = { RealtimeStreamService, realtimeStreamService };
