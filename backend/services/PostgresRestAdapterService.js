// Modul: Adapter REST & RPC Kompatibel PostgREST untuk PostgreSQL Lokal (OOP - Backend)
// Menerjemahkan permintaan /rest/v1/:tabel dan /rest/v1/rpc/:fungsi dari Website & Mobile
// langsung menjadi kueri SQL PostgreSQL berparameter (anti SQL-injection, whitelist ketat)
// sekaligus menyiarkan perubahan realtime via SSE (RealtimeStreamService).

const { postgresLocalPool } = require('../config/PostgresLocalPool');
const { realtimeStreamService } = require('./RealtimeStreamService');

// Whitelist ketat seluruh 14 tabel resmi SIPATOKAAN & daftar kolom validnya
const SKEMA_TABEL = {
  pengguna: new Set([
    'id', 'nama', 'username', 'email', 'kata_sandi', 'peran', 'bidang', 'foto_profil', 'dibuat_pada'
  ]),
  acara_gpm: new Set([
    'id', 'nama_acara', 'lokasi', 'kecamatan', 'tanggal', 'jam_mulai', 'jam_selesai', 'batas_hadir',
    'latitude', 'longitude', 'kuota_maksimal', 'komoditas_tersedia', 'deskripsi',
    'mode_pendaftaran', 'mode_penerima', 'status', 'petugas_id', 'dibuat_pada', 'diperbarui_pada'
  ]),
  pendaftar_gpm: new Set([
    'id', 'acara_id', 'nama_pendaftar', 'nomor_telepon', 'nik', 'jalur_pendaftaran',
    'nomor_antrean', 'kode_barcode', 'status_kehadiran', 'waktu_kehadiran',
    'status_pengambilan', 'waktu_pengambilan', 'no_kk', 'nama_kepala_keluarga',
    'jumlah_anggota', 'petugas_verifikasi', 'waktu_mendaftar'
  ]),
  harga_pangan: new Set([
    'id', 'nama_komoditas', 'kategori', 'satuan', 'harga', 'nama_pasar', 'tanggal_penetapan',
    'status', 'is_terkini', 'prioritas_tampil', 'jumlah_dilihat', 'catatan_perubahan',
    'bidang', 'petugas_id', 'pasar_id', 'komoditas_id', 'satuan_id', 'dibuat_pada', 'diperbarui_pada'
  ]),
  riwayat_harga_pangan: new Set([
    'id', 'harga_pangan_id', 'nama_komoditas', 'kategori', 'nama_pasar', 'satuan',
    'harga_lama', 'harga_baru', 'selisih', 'keterangan', 'dicatat_pada'
  ]),
  master_komoditas: new Set([
    'id', 'kelompok_komoditas', 'nama_komoditas', 'kategori', 'satuan_bawaan',
    'kata_kunci', 'prioritas_tampil', 'satuan_id', 'kategori_id', 'induk_id', 'dibuat_pada'
  ]),
  master_komoditas_induk: new Set([
    'id', 'nama_induk', 'kategori_id', 'dibuat_pada'
  ]),
  master_kategori: new Set([
    'id', 'nama_kategori', 'dibuat_pada'
  ]),
  master_satuan: new Set([
    'id', 'nama_satuan', 'dibuat_pada'
  ]),
  master_pasar: new Set([
    'id', 'nama_pasar', 'alamat', 'kecamatan', 'latitude', 'longitude',
    'kecamatan_id', 'dibuat_pada', 'diperbarui_pada'
  ]),
  master_kecamatan: new Set([
    'id', 'nama_kecamatan', 'dibuat_pada'
  ]),
  pejabat_penandatangan: new Set([
    'id', 'kode_jabatan', 'nama_jabatan', 'nama_lengkap_gelar', 'nip',
    'diperbarui_oleh', 'dibuat_pada', 'diperbarui_pada'
  ]),
  pengajuan_harga: new Set([
    'id', 'pasar_id', 'nama_pasar', 'tanggal_pengambilan', 'petugas_id', 'nama_petugas',
    'status', 'catatan_verifikasi', 'dibuat_pada', 'diperbarui_pada'
  ]),
  item_pengajuan_harga: new Set([
    'id', 'pengajuan_id', 'komoditas_id', 'nama_komoditas', 'kategori', 'satuan',
    'harga_lama', 'harga', 'prioritas_tampil', 'dibuat_pada'
  ])
};

// Whitelist ketat seluruh 8 fungsi RPC resmi & perilaku responsnya
const DAFTAR_RPC = {
  rpc_login_pengguna: { mutasiTopik: null, scalarJson: false, voidReturn: false },
  rpc_tambah_lihat_komoditas: { mutasiTopik: null, scalarJson: false, voidReturn: true },
  rpc_sinkron_status_gpm_otomatis: { mutasiTopik: null, scalarJson: true, voidReturn: false },
  rpc_ringkasan_pendaftar_gpm: { mutasiTopik: null, scalarJson: false, voidReturn: false },
  rpc_daftar_antrean_gpm: { mutasiTopik: 'gpm', scalarJson: false, voidReturn: false },
  rpc_verifikasi_kehadiran_gpm: { mutasiTopik: 'gpm', scalarJson: false, voidReturn: false },
  rpc_konfirmasi_pengambilan_gpm: { mutasiTopik: 'gpm', scalarJson: false, voidReturn: false },
  rpc_ubah_kuota_acara_gpm: { mutasiTopik: 'gpm', scalarJson: false, voidReturn: false }
};

// Relasi nested select yang dipakai aplikasi (pengajuan_harga -> item_pengajuan_harga)
const RELASI_EMBED = {
  pengajuan_harga: {
    item_pengajuan_harga: {
      tabelAnak: 'item_pengajuan_harga',
      kolomAsing: 'pengajuan_id',
      kolomInduk: 'id',
      urut: 'dibuat_pada ASC'
    }
  }
};

class PostgresRestAdapterService {
  constructor(pool = postgresLocalPool, stream = realtimeStreamService) {
    this.pool = pool;
    this.stream = stream;
  }

  buatErrorHttp(status, pesan) {
    const err = new Error(pesan);
    err.statusCode = status;
    return err;
  }

  validasiTabel(namaTabel) {
    const bersih = String(namaTabel || '').trim().toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(SKEMA_TABEL, bersih)) {
      throw this.buatErrorHttp(404, `Tabel "${bersih}" tidak terdaftar pada skema SIPATOKAAN.`);
    }
    return bersih;
  }

  validasiKolom(namaTabel, namaKolom) {
    const kolom = String(namaKolom || '').trim().toLowerCase();
    const skema = SKEMA_TABEL[namaTabel];
    if (!skema || !skema.has(kolom)) {
      throw this.buatErrorHttp(400, `Kolom "${kolom}" tidak valid untuk tabel "${namaTabel}".`);
    }
    return kolom;
  }

  // Bangun daftar kolom SELECT termasuk dukungan relasi nested "*,item_pengajuan_harga(*)"
  bangunKlausaSelect(namaTabel, selectParam) {
    const teks = String(selectParam || '*').trim();
    if (!teks || teks === '*') {
      return `"${namaTabel}".*`;
    }

    // Pisah token tingkat atas tanpa memecah tanda kurung
    const bagian = [];
    let buffer = '';
    let kedalaman = 0;
    for (const ch of teks) {
      if (ch === '(') kedalaman += 1;
      else if (ch === ')') kedalaman = Math.max(0, kedalaman - 1);
      if (ch === ',' && kedalaman === 0) {
        if (buffer.trim()) bagian.push(buffer.trim());
        buffer = '';
      } else {
        buffer += ch;
      }
    }
    if (buffer.trim()) bagian.push(buffer.trim());

    const ekspresi = [];
    for (const item of bagian) {
      if (item === '*') {
        ekspresi.push(`"${namaTabel}".*`);
        continue;
      }

      const cocokEmbed = item.match(/^([a-z0-9_]+)\(\*\)$/i);
      if (cocokEmbed) {
        const namaRelasi = cocokEmbed[1].toLowerCase();
        const cfgRelasi = RELASI_EMBED[namaTabel]?.[namaRelasi];
        if (!cfgRelasi) {
          throw this.buatErrorHttp(400, `Relasi "${namaRelasi}" tidak didukung untuk tabel "${namaTabel}".`);
        }
        ekspresi.push(
          `COALESCE((SELECT json_agg(sub.*) FROM (SELECT * FROM "${cfgRelasi.tabelAnak}" WHERE "${cfgRelasi.kolomAsing}" = "${namaTabel}"."${cfgRelasi.kolomInduk}" ORDER BY ${cfgRelasi.urut}) sub), '[]'::json) AS "${namaRelasi}"`
        );
        continue;
      }

      const kolomValid = this.validasiKolom(namaTabel, item);
      ekspresi.push(`"${namaTabel}"."${kolomValid}"`);
    }

    return ekspresi.length > 0 ? ekspresi.join(', ') : `"${namaTabel}".*`;
  }

  // Terjemahkan satu filter operator PostgREST (eq., neq., ilike., gte., lte., gt., lt., is., in.)
  bangunSatuKondisi(namaTabel, namaKolom, ekspresiNilai, params) {
    const kolom = this.validasiKolom(namaTabel, namaKolom);
    const nilaiStr = String(ekspresiNilai ?? '');
    const titikPertama = nilaiStr.indexOf('.');
    if (titikPertama <= 0) {
      throw this.buatErrorHttp(400, `Format filter tidak valid untuk kolom "${kolom}".`);
    }

    const op = nilaiStr.slice(0, titikPertama).toLowerCase();
    const val = nilaiStr.slice(titikPertama + 1);
    const colRef = `"${namaTabel}"."${kolom}"`;

    if (op === 'eq') {
      params.push(val);
      return `${colRef} = $${params.length}`;
    }
    if (op === 'neq') {
      params.push(val);
      return `${colRef} IS DISTINCT FROM $${params.length}`;
    }
    if (op === 'ilike') {
      params.push(val.replace(/\*/g, '%'));
      return `${colRef} ILIKE $${params.length}`;
    }
    if (op === 'like') {
      params.push(val.replace(/\*/g, '%'));
      return `${colRef} LIKE $${params.length}`;
    }
    if (op === 'gte') {
      params.push(val);
      return `${colRef} >= $${params.length}`;
    }
    if (op === 'lte') {
      params.push(val);
      return `${colRef} <= $${params.length}`;
    }
    if (op === 'gt') {
      params.push(val);
      return `${colRef} > $${params.length}`;
    }
    if (op === 'lt') {
      params.push(val);
      return `${colRef} < $${params.length}`;
    }
    if (op === 'is') {
      const rendah = val.toLowerCase();
      if (rendah === 'null') return `${colRef} IS NULL`;
      if (rendah === 'true') return `${colRef} IS TRUE`;
      if (rendah === 'false') return `${colRef} IS FALSE`;
      throw this.buatErrorHttp(400, `Nilai operator "is" tidak valid: ${val}`);
    }
    if (op === 'in') {
      const isi = val.replace(/^\(/, '').replace(/\)$/, '');
      const daftar = isi
        .split(',')
        .map((s) => s.trim().replace(/^"|"$/g, ''))
        .filter((s) => s.length > 0);
      if (daftar.length === 0) return 'FALSE';
      params.push(daftar);
      return `${colRef} = ANY($${params.length})`;
    }

    throw this.buatErrorHttp(400, `Operator filter "${op}" belum didukung.`);
  }

  // Terjemahkan grup or=(id.eq.123,username.eq.admin)
  bangunKondisiOr(namaTabel, nilaiOr, params) {
    const bersih = String(nilaiOr || '').trim().replace(/^\(/, '').replace(/\)$/, '');
    if (!bersih) return null;

    const subBagian = bersih.split(',').map((s) => s.trim()).filter(Boolean);
    const potonganSql = [];
    for (const seg of subBagian) {
      const titik1 = seg.indexOf('.');
      if (titik1 <= 0) {
        throw this.buatErrorHttp(400, `Ekspresi OR tidak valid: ${seg}`);
      }
      const kolom = seg.slice(0, titik1);
      const sisa = seg.slice(titik1 + 1);
      potonganSql.push(this.bangunSatuKondisi(namaTabel, kolom, sisa, params));
    }
    return potonganSql.length > 0 ? `(${potonganSql.join(' OR ')})` : null;
  }

  bangunKlausaWhere(namaTabel, queryParams = {}, params = []) {
    const klausa = [];
    const kunciKhusus = new Set(['select', 'order', 'limit', 'offset']);

    for (const [kunci, nilaiRaw] of Object.entries(queryParams || {})) {
      if (kunciKhusus.has(kunci.toLowerCase())) continue;

      const daftarNilai = Array.isArray(nilaiRaw) ? nilaiRaw : [nilaiRaw];
      for (const nilai of daftarNilai) {
        if (kunci.toLowerCase() === 'or') {
          const sqlOr = this.bangunKondisiOr(namaTabel, nilai, params);
          if (sqlOr) klausa.push(sqlOr);
        } else {
          klausa.push(this.bangunSatuKondisi(namaTabel, kunci, nilai, params));
        }
      }
    }

    return {
      sqlWhere: klausa.length > 0 ? `WHERE ${klausa.join(' AND ')}` : '',
      jumlahKondisi: klausa.length
    };
  }

  bangunKlausaOrder(namaTabel, orderParam) {
    const teks = String(orderParam || '').trim();
    if (!teks) return '';

    const segmen = teks.split(',').map((s) => s.trim()).filter(Boolean);
    const hasil = [];
    for (const seg of segmen) {
      const bagian = seg.split('.');
      const kolom = this.validasiKolom(namaTabel, bagian[0]);
      const arah = (bagian[1] || 'asc').toLowerCase() === 'desc' ? 'DESC' : 'ASC';
      const nullsPart = (bagian[2] || '').toLowerCase();
      const nullsSql = nullsPart === 'nullsfirst'
        ? ' NULLS FIRST'
        : nullsPart === 'nullslast'
          ? ' NULLS LAST'
          : '';
      hasil.push(`"${namaTabel}"."${kolom}" ${arah}${nullsSql}`);
    }
    return hasil.length > 0 ? `ORDER BY ${hasil.join(', ')}` : '';
  }

  async tanganiSelect(namaTabelRaw, queryParams = {}) {
    const namaTabel = this.validasiTabel(namaTabelRaw);
    const params = [];
    const selectSql = this.bangunKlausaSelect(namaTabel, queryParams.select);
    const { sqlWhere } = this.bangunKlausaWhere(namaTabel, queryParams, params);
    const orderSql = this.bangunKlausaOrder(namaTabel, queryParams.order);

    let limitSql = '';
    if (queryParams.limit !== undefined && queryParams.limit !== '') {
      const batas = parseInt(String(queryParams.limit), 10);
      if (!Number.isNaN(batas) && batas >= 0) {
        params.push(batas);
        limitSql = `LIMIT $${params.length}`;
      }
    }

    let offsetSql = '';
    if (queryParams.offset !== undefined && queryParams.offset !== '') {
      const geser = parseInt(String(queryParams.offset), 10);
      if (!Number.isNaN(geser) && geser >= 0) {
        params.push(geser);
        offsetSql = `OFFSET $${params.length}`;
      }
    }

    const sql = `SELECT ${selectSql} FROM "${namaTabel}" ${sqlWhere} ${orderSql} ${limitSql} ${offsetSql}`;
    const res = await this.pool.query(sql, params);
    return res.rows || [];
  }

  async tanganiInsert(namaTabelRaw, body) {
    const namaTabel = this.validasiTabel(namaTabelRaw);
    const daftarBaris = Array.isArray(body) ? body : [body];
    if (daftarBaris.length === 0) return [];

    const hasilSemua = await this.pool.jalankanTransaksi(async (client) => {
      const tersimpan = [];
      for (const baris of daftarBaris) {
        if (!baris || typeof baris !== 'object') continue;
        const kolomValid = [];
        const nilaiValid = [];
        for (const [k, v] of Object.entries(baris)) {
          if (v === undefined) continue;
          const col = this.validasiKolom(namaTabel, k);
          kolomValid.push(`"${col}"`);
          nilaiValid.push(v);
        }
        if (kolomValid.length === 0) continue;

        const placeholder = nilaiValid.map((_, idx) => `$${idx + 1}`).join(', ');
        const sql = `INSERT INTO "${namaTabel}" (${kolomValid.join(', ')}) VALUES (${placeholder}) RETURNING *`;
        const res = await client.query(sql, nilaiValid);
        if (res.rows?.length > 0) tersimpan.push(res.rows[0]);
      }
      return tersimpan;
    });

    this.stream.siarkanDariTabel(namaTabel, { aksi: 'INSERT', sumber: 'rest-adapter' });
    return hasilSemua;
  }

  async tanganiUpdate(namaTabelRaw, queryParams = {}, body = {}) {
    const namaTabel = this.validasiTabel(namaTabelRaw);
    if (!body || typeof body !== 'object') {
      throw this.buatErrorHttp(400, 'Payload PATCH harus berupa objek JSON.');
    }

    const params = [];
    const setBagian = [];
    for (const [k, v] of Object.entries(body)) {
      if (v === undefined) continue;
      const col = this.validasiKolom(namaTabel, k);
      params.push(v);
      setBagian.push(`"${col}" = $${params.length}`);
    }
    if (setBagian.length === 0) {
      throw this.buatErrorHttp(400, 'Tidak ada kolom yang diperbarui pada permintaan PATCH.');
    }

    const { sqlWhere, jumlahKondisi } = this.bangunKlausaWhere(namaTabel, queryParams, params);
    if (jumlahKondisi === 0) {
      throw this.buatErrorHttp(400, 'Permintaan PATCH wajib menyertakan filter kondisi agar aman.');
    }

    const sql = `UPDATE "${namaTabel}" SET ${setBagian.join(', ')} ${sqlWhere} RETURNING *`;
    const res = await this.pool.query(sql, params);

    this.stream.siarkanDariTabel(namaTabel, { aksi: 'UPDATE', sumber: 'rest-adapter' });
    return res.rows || [];
  }

  async tanganiDelete(namaTabelRaw, queryParams = {}) {
    const namaTabel = this.validasiTabel(namaTabelRaw);
    const params = [];
    const { sqlWhere, jumlahKondisi } = this.bangunKlausaWhere(namaTabel, queryParams, params);
    if (jumlahKondisi === 0) {
      throw this.buatErrorHttp(400, 'Permintaan DELETE wajib menyertakan filter kondisi agar aman.');
    }

    const sql = `DELETE FROM "${namaTabel}" ${sqlWhere} RETURNING *`;
    const res = await this.pool.query(sql, params);

    this.stream.siarkanDariTabel(namaTabel, { aksi: 'DELETE', sumber: 'rest-adapter' });
    return res.rows || [];
  }

  async tanganiRpc(namaRpcRaw, body = {}) {
    const namaRpc = String(namaRpcRaw || '').trim().toLowerCase();
    const meta = DAFTAR_RPC[namaRpc];
    if (!meta) {
      throw this.buatErrorHttp(404, `Fungsi RPC "${namaRpc}" tidak terdaftar pada server lokal.`);
    }

    const params = [];
    const argNamed = [];
    if (body && typeof body === 'object' && !Array.isArray(body)) {
      for (const [k, v] of Object.entries(body)) {
        if (v === undefined) continue;
        const namaArg = String(k).trim().toLowerCase();
        if (!/^p_[a-z0-9_]+$/.test(namaArg)) {
          throw this.buatErrorHttp(400, `Nama parameter RPC tidak valid: ${k}`);
        }
        params.push(v);
        argNamed.push(`${namaArg} => $${params.length}`);
      }
    }

    const sql = `SELECT * FROM "${namaRpc}"(${argNamed.join(', ')})`;
    const res = await this.pool.query(sql, params);

    if (meta.mutasiTopik) {
      this.stream.siarkanPerubahan(meta.mutasiTopik, {
        tabel: namaRpc,
        aksi: 'RPC',
        sumber: 'rest-adapter'
      });
    }

    if (meta.voidReturn) {
      return [];
    }

    if (meta.scalarJson) {
      const baris = res.rows?.[0];
      const nilai = baris ? baris[namaRpc] ?? Object.values(baris)[0] : null;
      if (namaRpc === 'rpc_sinkron_status_gpm_otomatis' && Number(nilai?.jumlah_ditutup || 0) > 0) {
        this.stream.siarkanPerubahan('gpm', { tabel: 'acara_gpm', aksi: 'AUTO_CLOSE', sumber: 'rpc' });
      }
      return nilai;
    }

    return res.rows || [];
  }
}

const postgresRestAdapterService = new PostgresRestAdapterService();
module.exports = {
  PostgresRestAdapterService,
  postgresRestAdapterService,
  SKEMA_TABEL,
  DAFTAR_RPC
};
