// Modul Klien Supabase - Akses Basis Data Cloud SIPATOKAAN
// Dinas Pangan Kota Manado
// Mengelola integrasi langsung dengan basis data Cloud Supabase REST API

import { sinkronisasiRealtimeService } from './SinkronisasiRealtimeService';
// // Modul: Konfigurasi Dual-Mode Server (Cloud Supabase <-> PostgreSQL Lokal)
import { konfigurasiServerService, KONFIG_SUPABASE_DEFAULT } from './KonfigurasiServerService';

// [CEK-03 FIX] Key dibaca dari .env — tidak di-hardcode di source code
// File .env tidak masuk ke git (ada di .gitignore)
export const SUPABASE_CONFIG = KONFIG_SUPABASE_DEFAULT;

class SupabaseRestClient {
  ambilKonfig() {
    return konfigurasiServerService.ambilKonfigurasiAktif();
  }

  getHeaders() {
    const konfig = this.ambilKonfig();
    const headers = {
      'Content-Type': 'application/json',
      'Prefer': 'return=representation'
    };
    if (konfig.mode === 'supabase') {
      headers['apikey'] = konfig.apikey;
      headers['Authorization'] = `Bearer ${konfig.apikey}`;
    }
    return headers;
  }

  async request(endpoint, method = 'GET', body = null) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    const konfig = this.ambilKonfig();

    // // Modul: Anti-Cache Fetch, Dual-Mode Base URL & Auto-Broadcast Sinkronisasi Realtime (OOP)
    const options = {
      method,
      headers: this.getHeaders(),
      cache: 'no-store',
      signal: controller.signal
    };

    if (body && ['POST', 'PUT', 'PATCH'].includes(method.toUpperCase())) {
      options.body = JSON.stringify(body);
    }

    try {
      const url = `${konfig.baseUrlRest}/${endpoint.replace(/^\/+/, '')}`;
      const res = await fetch(url, options);
      clearTimeout(timeout);

      if (!res.ok) {
        let errDetail = `Status ${res.status}`;
        try {
          const errJson = await res.json();
          errDetail = errJson.message || errJson.error || errDetail;
        } catch { }
        throw new Error(`${konfig.mode === 'lokal' ? 'Server Lokal Error' : 'Supabase Error'}: ${errDetail}`);
      }

      if (res.status === 204) {
        sinkronisasiRealtimeService.catatMutasiEndpoint(endpoint, method);
        return [];
      }
      const data = await res.json();
      sinkronisasiRealtimeService.catatMutasiEndpoint(endpoint, method);
      return data;
    } catch (err) {
      clearTimeout(timeout);
      throw err;
    }
  }

  // --- HARGA PANGAN ---
  async getHargaPangan() {
    return this.request('harga_pangan?status=neq.Arsip&order=diperbarui_pada.desc');
  }

  async tambahHargaPangan(item) {
    const payload = {
      nama_komoditas: item.nama_komoditas,
      kategori: item.kategori || 'Bahan Pokok',
      satuan: item.satuan || '1 KG',
      harga: Number(item.harga) || 0,
      nama_pasar: item.nama_pasar,
      tanggal_penetapan: item.tanggal_penetapan || new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }),
      status: item.status || 'Terbit',
      catatan_perubahan: item.catatan_perubahan || '',
      bidang: item.bidang || 'Bidang Cadangan dan Distribusi Pangan'
    };
    if (item.prioritas_tampil !== undefined) payload.prioritas_tampil = Number(item.prioritas_tampil);
    const res = await this.request('harga_pangan', 'POST', payload);
    return Array.isArray(res) && res.length > 0 ? res[0] : res;
  }

  async updateHargaPangan(id, data) {
    const payload = {
      diperbarui_pada: new Date().toISOString()
    };
    if (data.nama_komoditas !== undefined) payload.nama_komoditas = data.nama_komoditas;
    if (data.kategori !== undefined) payload.kategori = data.kategori;
    if (data.satuan !== undefined) payload.satuan = data.satuan;
    if (data.harga !== undefined) payload.harga = Number(data.harga);
    if (data.nama_pasar !== undefined) payload.nama_pasar = data.nama_pasar;
    if (data.tanggal_penetapan !== undefined) payload.tanggal_penetapan = data.tanggal_penetapan;
    if (data.status !== undefined) payload.status = data.status;
    if (data.catatan_perubahan !== undefined) payload.catatan_perubahan = data.catatan_perubahan;
    if (data.prioritas_tampil !== undefined) payload.prioritas_tampil = Number(data.prioritas_tampil);

    const res = await this.request(`harga_pangan?id=eq.${encodeURIComponent(id)}`, 'PATCH', payload);
    if (Array.isArray(res)) {
      return res.length > 0 ? res[0] : null;
    }
    return res;
  }

  async hapusHargaPangan(id) {
    await this.request(`harga_pangan?id=eq.${encodeURIComponent(id)}`, 'DELETE');
    return true;
  }

  // --- RIWAYAT HARGA PANGAN & METRIK PUBLIK (DATA RIIL DB) ---
  async getRiwayatHarga({ namaKomoditas = '', rentangHari = 30, batas = 2000 } = {}) {
    const params = ['order=dicatat_pada.desc'];
    if (namaKomoditas && namaKomoditas.trim() !== '') {
      params.push(`nama_komoditas=ilike.${encodeURIComponent(namaKomoditas.trim())}`);
    }
    const hariAngka = Number(rentangHari);
    if (hariAngka > 0) {
      // Batas awal kalender WITA (hari ini WITA mundur rentangHari - 1 hari pukul 00:00 WITA)
      const hariIniWitaISO = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Makassar' });
      const awalHariIniWita = new Date(`${hariIniWitaISO}T00:00:00+08:00`);
      const batasMulai = new Date(awalHariIniWita.getTime() - Math.max(0, hariAngka - 1) * 86400000);
      params.push(`dicatat_pada=gte.${encodeURIComponent(batasMulai.toISOString())}`);
    }
    if (batas > 0) {
      params.push(`limit=${Number(batas)}`);
    }
    const hasil = await this.request(`riwayat_harga_pangan?${params.join('&')}`);
    return Array.isArray(hasil) ? [...hasil].reverse() : hasil;
  }

  async getRiwayatHargaTerbaru(batas = 400) {
    return this.request(`riwayat_harga_pangan?order=dicatat_pada.desc&limit=${Number(batas)}`);
  }

  // --- PENGAJUAN HARGA BATCH PER PASAR (STAF -> VERIFIKASI KABID) ---
  async getPengajuanHarga() {
    return this.request('pengajuan_harga?select=*,item_pengajuan_harga(*)&order=dibuat_pada.desc&limit=100');
  }

  async tambahPengajuanHarga(data) {
    const payload = {
      pasar_id: data.pasar_id || null,
      nama_pasar: data.nama_pasar,
      tanggal_pengambilan: data.tanggal_pengambilan || new Date().toISOString().split('T')[0],
      petugas_id: data.petugas_id || null,
      nama_petugas: data.nama_petugas || 'Petugas Lapangan',
      status: data.status || 'Diajukan',
      catatan_verifikasi: data.catatan_verifikasi || ''
    };
    const res = await this.request('pengajuan_harga', 'POST', payload);
    return Array.isArray(res) && res.length > 0 ? res[0] : res;
  }

  async tambahItemPengajuanHargaBatch(daftarItem) {
    if (!Array.isArray(daftarItem) || daftarItem.length === 0) return [];
    const res = await this.request('item_pengajuan_harga', 'POST', daftarItem);
    return Array.isArray(res) ? res : [];
  }

  async updatePengajuanHarga(id, data) {
    const payload = {
      ...data,
      diperbarui_pada: new Date().toISOString()
    };
    const res = await this.request(`pengajuan_harga?id=eq.${encodeURIComponent(id)}`, 'PATCH', payload);
    return Array.isArray(res) && res.length > 0 ? res[0] : res;
  }

  async hapusPengajuanHarga(id) {
    await this.request(`pengajuan_harga?id=eq.${encodeURIComponent(id)}`, 'DELETE');
    return true;
  }

  async hapusItemPengajuanByPengajuanId(pengajuanId) {
    await this.request(`item_pengajuan_harga?pengajuan_id=eq.${encodeURIComponent(pengajuanId)}`, 'DELETE');
    return true;
  }

  async tambahJumlahDilihat(namaKomoditas) {
    if (!namaKomoditas || !String(namaKomoditas).trim()) return false;
    try {
      const konfig = this.ambilKonfig();
      await fetch(`${konfig.baseUrlRest}/rpc/rpc_tambah_lihat_komoditas`, {
        method: 'POST',
        cache: 'no-store',
        headers: this.getHeaders(),
        body: JSON.stringify({ p_nama_komoditas: String(namaKomoditas).trim() })
      });
      return true;
    } catch {
      return false;
    }
  }

  // --- MASTER DATA RESMI (SATUAN TERKUNCI PER 1, PASAR, KECAMATAN) ---
  async getMasterSatuan() {
    return this.request('master_satuan?order=dibuat_pada.asc');
  }

  async tambahMasterSatuan(namaSatuan) {
    const res = await this.request('master_satuan', 'POST', { nama_satuan: namaSatuan });
    return Array.isArray(res) && res.length > 0 ? res[0] : res;
  }

  async hapusMasterSatuan(namaSatuan) {
    await this.request(`master_satuan?nama_satuan=eq.${encodeURIComponent(namaSatuan)}`, 'DELETE');
    return true;
  }

  async getMasterPasar() {
    return this.request('master_pasar?order=nama_pasar.asc');
  }

  async tambahMasterPasar(dataPasar) {
    const payload = typeof dataPasar === 'string'
      ? { nama_pasar: dataPasar }
      : {
          nama_pasar: dataPasar.nama_pasar,
          alamat: dataPasar.alamat || '',
          kecamatan: dataPasar.kecamatan || '',
          latitude:
            dataPasar.latitude !== null && dataPasar.latitude !== undefined && dataPasar.latitude !== ''
              ? Number(dataPasar.latitude)
              : null,
          longitude:
            dataPasar.longitude !== null && dataPasar.longitude !== undefined && dataPasar.longitude !== ''
              ? Number(dataPasar.longitude)
              : null
        };
    const res = await this.request('master_pasar', 'POST', payload);
    return Array.isArray(res) && res.length > 0 ? res[0] : res;
  }

  async updateMasterPasar(idAtauNamaLama, dataPasar) {
    const payload = {
      nama_pasar: dataPasar.nama_pasar,
      alamat: dataPasar.alamat || '',
      kecamatan: dataPasar.kecamatan || '',
      latitude:
        dataPasar.latitude !== null && dataPasar.latitude !== undefined && dataPasar.latitude !== ''
          ? Number(dataPasar.latitude)
          : null,
      longitude:
        dataPasar.longitude !== null && dataPasar.longitude !== undefined && dataPasar.longitude !== ''
          ? Number(dataPasar.longitude)
          : null,
      diperbarui_pada: new Date().toISOString()
    };
    const adalahUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(idAtauNamaLama || ''));
    const filter = adalahUuid
      ? `id=eq.${encodeURIComponent(idAtauNamaLama)}`
      : `nama_pasar=eq.${encodeURIComponent(idAtauNamaLama)}`;
    const res = await this.request(`master_pasar?${filter}`, 'PATCH', payload);
    return Array.isArray(res) && res.length > 0 ? res[0] : res;
  }

  async sinkronNamaPasarDiHarga(namaLama, namaBaru) {
    if (!namaLama || !namaBaru || namaLama === namaBaru) return true;
    try {
      await this.request(`harga_pangan?nama_pasar=eq.${encodeURIComponent(namaLama)}`, 'PATCH', {
        nama_pasar: namaBaru
      });
    } catch {}
    return true;
  }

  async hapusMasterPasar(idAtauNama) {
    const adalahUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(idAtauNama || ''));
    const filter = adalahUuid
      ? `id=eq.${encodeURIComponent(idAtauNama)}`
      : `nama_pasar=eq.${encodeURIComponent(idAtauNama)}`;
    await this.request(`master_pasar?${filter}`, 'DELETE');
    return true;
  }

  async getMasterKecamatan() {
    return this.request('master_kecamatan?order=nama_kecamatan.asc');
  }

  async tambahMasterKecamatan(namaKecamatan) {
    const res = await this.request('master_kecamatan', 'POST', { nama_kecamatan: namaKecamatan });
    return Array.isArray(res) && res.length > 0 ? res[0] : res;
  }

  async hapusMasterKecamatan(namaKecamatan) {
    await this.request(`master_kecamatan?nama_kecamatan=eq.${encodeURIComponent(namaKecamatan)}`, 'DELETE');
    return true;
  }

  // --- MASTER KOMODITAS RESMI (INDUK, VARIAN, SINONIM, SATUAN BAWAAN) ---
  async getMasterKomoditas() {
    return this.request('master_komoditas?order=prioritas_tampil.asc,kelompok_komoditas.asc,nama_komoditas.asc');
  }

  async tambahMasterKomoditas(item) {
    const payload = {
      kelompok_komoditas: item.kelompok_komoditas,
      nama_komoditas: item.nama_komoditas,
      kategori: item.kategori || 'Bahan Pokok',
      satuan_bawaan: item.satuan_bawaan || '1 KG',
      kata_kunci: item.kata_kunci || '',
      prioritas_tampil: Number(item.prioritas_tampil) || 50
    };
    const res = await this.request('master_komoditas', 'POST', payload);
    return Array.isArray(res) && res.length > 0 ? res[0] : res;
  }

  async updateMasterKomoditas(idAtauNamaLama, item) {
    const payload = {
      kelompok_komoditas: item.kelompok_komoditas,
      nama_komoditas: item.nama_komoditas,
      kategori: item.kategori || 'Bahan Pokok',
      satuan_bawaan: item.satuan_bawaan || '1 KG',
      kata_kunci: item.kata_kunci || '',
      prioritas_tampil: Number(item.prioritas_tampil) || 50
    };
    const adalahUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(idAtauNamaLama || ''));
    const filter = adalahUuid
      ? `id=eq.${encodeURIComponent(idAtauNamaLama)}`
      : `nama_komoditas=eq.${encodeURIComponent(idAtauNamaLama)}`;
    const res = await this.request(`master_komoditas?${filter}`, 'PATCH', payload);
    return Array.isArray(res) && res.length > 0 ? res[0] : res;
  }

  async sinkronNamaKomoditasDiHarga(namaLama, namaBaru, detailOpsional = {}) {
    if (!namaLama || !namaBaru) return true;
    const payloadHarga = { nama_komoditas: namaBaru };
    if (detailOpsional.kategori) payloadHarga.kategori = detailOpsional.kategori;
    if (detailOpsional.prioritas_tampil !== undefined) {
      payloadHarga.prioritas_tampil = Number(detailOpsional.prioritas_tampil) || 50;
    }
    try {
      await this.request(`harga_pangan?nama_komoditas=eq.${encodeURIComponent(namaLama)}`, 'PATCH', payloadHarga);
    } catch {}
    if (namaLama !== namaBaru) {
      try {
        await this.request(`riwayat_harga_pangan?nama_komoditas=eq.${encodeURIComponent(namaLama)}`, 'PATCH', {
          nama_komoditas: namaBaru
        });
      } catch {}
      try {
        await this.request(`item_pengajuan_harga?nama_komoditas=eq.${encodeURIComponent(namaLama)}`, 'PATCH', {
          nama_komoditas: namaBaru
        });
      } catch {}
    }
    return true;
  }

  async hapusMasterKomoditas(namaKomoditas) {
    await this.request(`master_komoditas?nama_komoditas=eq.${encodeURIComponent(namaKomoditas)}`, 'DELETE');
    return true;
  }

  async getMasterKomoditasInduk() {
    try {
      const rows = await this.request('master_komoditas_induk?order=nama_induk.asc');
      return Array.isArray(rows) ? rows : [];
    } catch {
      return [];
    }
  }

  async tambahMasterKomoditasInduk(namaInduk) {
    const bersih = String(namaInduk || '').trim();
    if (!bersih) return null;
    try {
      const res = await this.request('master_komoditas_induk', 'POST', { nama_induk: bersih });
      return Array.isArray(res) && res.length > 0 ? res[0] : res;
    } catch {
      return null;
    }
  }

  // --- ACARA GPM ---
  async getAcaraGPM() {
    return this.request('acara_gpm?order=tanggal.asc,jam_mulai.asc,dibuat_pada.asc');
  }

  // [GPM AUTO-CLOSE WITA] Panggil RPC server untuk otomatis menutup acara yang sudah lewat jadwal WITA
  async sinkronStatusGPMOtomatis() {
    try {
      const res = await this.request('rpc/rpc_sinkron_status_gpm_otomatis', 'POST', {});
      if (Number(res?.jumlah_ditutup || 0) > 0) {
        sinkronisasiRealtimeService.pancarkanPerubahan('gpm');
      }
      return res || null;
    } catch {
      return null;
    }
  }

  // [UU PDP SAFE] Ringkasan jumlah pendaftar aktif, hadir, menunggu & hangus per acara (NOL data pribadi warga)
  async getRingkasanPendaftarGPM() {
    try {
      const rows = await this.request('rpc/rpc_ringkasan_pendaftar_gpm', 'POST', {});
      if (Array.isArray(rows) && (rows.length === 0 || Object.prototype.hasOwnProperty.call(rows[0], 'total_hangus'))) {
        return rows;
      }
    } catch {}

    // Fallback aman (juga aktif sebelum migrasi RPC batas_hadir dijalankan): hanya tarik acara_id & status_kehadiran
    try {
      const raw = await this.request('pendaftar_gpm?select=acara_id,status_kehadiran');
      if (!Array.isArray(raw)) return [];
      const peta = new Map();
      raw.forEach((r) => {
        const aid = String(r.acara_id || '');
        if (!aid) return;
        if (!peta.has(aid)) {
          peta.set(aid, { acara_id: aid, total_terdaftar: 0, total_hadir: 0, total_menunggu: 0, total_hangus: 0 });
        }
        const entri = peta.get(aid);
        const st = String(r.status_kehadiran || 'menunggu').toLowerCase();
        if (st === 'hangus') {
          entri.total_hangus += 1;
        } else {
          entri.total_terdaftar += 1;
          if (st === 'hadir') entri.total_hadir += 1;
          else entri.total_menunggu += 1;
        }
      });
      return Array.from(peta.values());
    } catch {
      return [];
    }
  }

  // [OPSI A] Tandai pendaftar Daring yang belum hadir melewati batas_hadir menjadi Hangus agar kuota dialihkan ke warga lokal
  async tandaiHangusPendaftarDaring(acaraId) {
    if (!acaraId) return [];
    try {
      const res = await this.request(
        `pendaftar_gpm?acara_id=eq.${encodeURIComponent(acaraId)}&jalur_pendaftaran=eq.Daring&status_kehadiran=eq.Menunggu`,
        'PATCH',
        { status_kehadiran: 'Hangus' }
      );
      return Array.isArray(res) ? res : [];
    } catch {
      return [];
    }
  }

  // [GPM ATOMIK] Daftar antrean melalui PostgreSQL RPC (Row Lock kuota, waktu WITA, NIK/KK unik)
  async daftarAntreanGPMViaRPC({
    acara_id,
    nama_pendaftar,
    nomor_telepon = '-',
    nik,
    jalur_pendaftaran = 'Daring',
    prefix_kode = 'GPM-MND',
    langsung_hadir = false,
    no_kk = null,
    nama_kepala_keluarga = null,
    jumlah_anggota = 1
  }) {
    const payloadRpc = {
      p_acara_id: acara_id,
      p_nama_pendaftar: nama_pendaftar,
      p_nomor_telepon: nomor_telepon || '-',
      p_nik: nik,
      p_jalur_pendaftaran: jalur_pendaftaran,
      p_prefix_kode: prefix_kode,
      p_langsung_hadir: Boolean(langsung_hadir)
    };
    if (no_kk) payloadRpc.p_no_kk = no_kk;
    if (nama_kepala_keluarga) payloadRpc.p_nama_kepala_keluarga = nama_kepala_keluarga;
    if (jumlah_anggota && Number(jumlah_anggota) > 1) payloadRpc.p_jumlah_anggota = Number(jumlah_anggota);

    try {
      const res = await this.request('rpc/rpc_daftar_antrean_gpm', 'POST', payloadRpc);
      return Array.isArray(res) && res.length > 0 ? res[0] : res;
    } catch (err) {
      // Kompatibilitas mundur jika RPC di server masih versi 7 parameter
      const msg = String(err?.message || '').toLowerCase();
      if ((no_kk || nama_kepala_keluarga || Number(jumlah_anggota) > 1) && (msg.includes('could not find the function') || msg.includes('pgrst202'))) {
        const resLama = await this.request('rpc/rpc_daftar_antrean_gpm', 'POST', {
          p_acara_id: acara_id,
          p_nama_pendaftar: nama_pendaftar,
          p_nomor_telepon: nomor_telepon || '-',
          p_nik: nik,
          p_jalur_pendaftaran: jalur_pendaftaran,
          p_prefix_kode: prefix_kode,
          p_langsung_hadir: Boolean(langsung_hadir)
        });
        return Array.isArray(resLama) && resLama.length > 0 ? resLama[0] : resLama;
      }
      throw err;
    }
  }

  // [GPM QR LOCK] Verifikasi / Batalkan kehadiran via RPC (terkunci otomatis jika acara lewat jam / Selesai)
  async verifikasiPendaftarGPMViaRPC(kodeBarcode, statusBaru = 'Hadir', petugasId = null) {
    const payload = {
      p_kode_barcode: kodeBarcode,
      p_status_baru: statusBaru
    };
    if (petugasId) payload.p_petugas_id = petugasId;

    try {
      const res = await this.request('rpc/rpc_verifikasi_kehadiran_gpm', 'POST', payload);
      return Array.isArray(res) && res.length > 0 ? res[0] : res;
    } catch (err) {
      const msg = String(err?.message || '').toLowerCase();
      if (petugasId && (msg.includes('could not find the function') || msg.includes('pgrst202'))) {
        const resLama = await this.request('rpc/rpc_verifikasi_kehadiran_gpm', 'POST', {
          p_kode_barcode: kodeBarcode,
          p_status_baru: statusBaru
        });
        return Array.isArray(resLama) && resLama.length > 0 ? resLama[0] : resLama;
      }
      throw err;
    }
  }

  // [GPM] Konfirmasi pengambilan paket bahan pangan warga yang sudah Hadir
  async konfirmasiPengambilanPanganGPM(pendaftarId, petugasId = null) {
    try {
      const resRpc = await this.request('rpc/rpc_konfirmasi_pengambilan_gpm', 'POST', {
        p_pendaftar_id: pendaftarId,
        p_petugas_id: petugasId || null
      });
      return Array.isArray(resRpc) && resRpc.length > 0 ? resRpc[0] : resRpc;
    } catch (err) {
      const msg = String(err?.message || '').toLowerCase();
      if (msg.includes('could not find the function') || msg.includes('pgrst202') || msg.includes('status 404')) {
        const payload = {
          status_pengambilan: 'Sudah Diambil',
          waktu_pengambilan: new Date().toISOString()
        };
        if (petugasId) payload.petugas_verifikasi = petugasId;
        const res = await this.request(`pendaftar_gpm?id=eq.${encodeURIComponent(pendaftarId)}`, 'PATCH', payload);
        return Array.isArray(res) && res.length > 0 ? res[0] : res;
      }
      throw err;
    }
  }

  // [KABID / SUPERADMIN] Ubah / tambah kuota acara GPM secara atomik
  async ubahKuotaAcaraGPMViaRPC(acaraId, kuotaBaru) {
    const res = await this.request('rpc/rpc_ubah_kuota_acara_gpm', 'POST', {
      p_acara_id: acaraId,
      p_kuota_baru: Number(kuotaBaru)
    });
    return Array.isArray(res) && res.length > 0 ? res[0] : res;
  }

  // // Modul: Helper Metadata Fallback GPM (Menjaga batas_hadir & mode tetap tersimpan bila kolom DB belum dimigrasi)
  sematkanMetaFallbackGPM(deskripsi = '', meta = {}) {
    const bersih = String(deskripsi || '')
      .replace(/\s*\[META_GPM:\{[^\]]*\}\]/g, '')
      .replace(/\s*\[BATAS_HADIR:\d{1,2}[:.]\d{2}\]/gi, '')
      .trim();
    const dataMeta = {};
    if (meta?.batas_hadir) dataMeta.batas_hadir = String(meta.batas_hadir).trim();
    if (meta?.mode_pendaftaran) dataMeta.mode_pendaftaran = String(meta.mode_pendaftaran).toLowerCase().trim();
    if (meta?.mode_penerima) dataMeta.mode_penerima = String(meta.mode_penerima).toLowerCase().trim();
    if (Object.keys(dataMeta).length === 0) return bersih;
    const tag = `[META_GPM:${JSON.stringify(dataMeta)}]`;
    return bersih ? `${bersih}\n${tag}` : tag;
  }

  async tambahAcaraGPM(item) {
    const modePendaftaran = String(item.mode_pendaftaran || 'keduanya').toLowerCase();
    const modePenerima = String(item.mode_penerima || 'individu').toLowerCase();
    const batasHadir = modePendaftaran === 'langsung' ? null : (item.batas_hadir || null);
    const deskripsiBersih = String(item.deskripsi || '')
      .replace(/\s*\[META_GPM:\{[^\]]*\}\]/g, '')
      .replace(/\s*\[BATAS_HADIR:\d{1,2}[:.]\d{2}\]/gi, '')
      .trim();

    const payload = {
      nama_acara: item.nama_acara,
      lokasi: item.lokasi,
      kecamatan: item.kecamatan || 'Wenang',
      tanggal: item.tanggal || new Date().toISOString().split('T')[0],
      jam_mulai: item.jam_mulai || '08:00',
      jam_selesai: item.jam_selesai || '14:00',
      batas_hadir: batasHadir,
      latitude: Number(item.latitude) || 1.4883,
      longitude: Number(item.longitude) || 124.8436,
      kuota_maksimal: Number(item.kuota_maksimal) || 100,
      komoditas_tersedia: item.komoditas_tersedia || '',
      deskripsi: deskripsiBersih,
      mode_pendaftaran: modePendaftaran,
      mode_penerima: modePenerima,
      status: item.status || 'Aktif'
    };
    try {
      const res = await this.request('acara_gpm', 'POST', payload);
      return Array.isArray(res) && res.length > 0 ? res[0] : res;
    } catch (err) {
      const msg = String(err?.message || '').toLowerCase();
      if (msg.includes('batas_hadir') || msg.includes('mode_pendaftaran') || msg.includes('mode_penerima') || msg.includes('column')) {
        // Pertahankan batas_hadir (dan mode jika perlu) di metadata deskripsi agar tidak pernah hilang menjadi default 2 jam
        const payloadTanpaBatas = {
          ...payload,
          deskripsi: this.sematkanMetaFallbackGPM(deskripsiBersih, {
            batas_hadir: batasHadir,
            mode_pendaftaran: modePendaftaran,
            mode_penerima: modePenerima
          })
        };
        delete payloadTanpaBatas.batas_hadir;
        try {
          const res2 = await this.request('acara_gpm', 'POST', payloadTanpaBatas);
          return Array.isArray(res2) && res2.length > 0 ? res2[0] : res2;
        } catch (err2) {
          const msg2 = String(err2?.message || '').toLowerCase();
          if (msg2.includes('mode_pendaftaran') || msg2.includes('mode_penerima') || msg2.includes('column')) {
            const payloadDasar = { ...payloadTanpaBatas };
            delete payloadDasar.mode_pendaftaran;
            delete payloadDasar.mode_penerima;
            const resFallback = await this.request('acara_gpm', 'POST', payloadDasar);
            return Array.isArray(resFallback) && resFallback.length > 0 ? resFallback[0] : resFallback;
          }
          throw err2;
        }
      }
      throw err;
    }
  }

  async updateAcaraGPM(id, data, deskripsiSaatIni = null) {
    try {
      const res = await this.request(`acara_gpm?id=eq.${encodeURIComponent(id)}`, 'PATCH', data);
      return Array.isArray(res) && res.length > 0 ? res[0] : res;
    } catch (err) {
      const msg = String(err?.message || '').toLowerCase();
      if (
        (Object.prototype.hasOwnProperty.call(data || {}, 'batas_hadir') ||
          Object.prototype.hasOwnProperty.call(data || {}, 'mode_pendaftaran') ||
          Object.prototype.hasOwnProperty.call(data || {}, 'mode_penerima')) &&
        (msg.includes('batas_hadir') || msg.includes('mode_pendaftaran') || msg.includes('mode_penerima') || msg.includes('column'))
      ) {
        const payloadFallback = { ...data };
        const baseDesk = deskripsiSaatIni !== null ? deskripsiSaatIni : (data?.deskripsi || '');
        payloadFallback.deskripsi = this.sematkanMetaFallbackGPM(baseDesk, {
          batas_hadir: data?.mode_pendaftaran === 'langsung' ? null : data?.batas_hadir,
          mode_pendaftaran: data?.mode_pendaftaran,
          mode_penerima: data?.mode_penerima
        });
        delete payloadFallback.batas_hadir;
        try {
          const res2 = await this.request(`acara_gpm?id=eq.${encodeURIComponent(id)}`, 'PATCH', payloadFallback);
          return Array.isArray(res2) && res2.length > 0 ? res2[0] : res2;
        } catch (err2) {
          const msg2 = String(err2?.message || '').toLowerCase();
          if (msg2.includes('mode_pendaftaran') || msg2.includes('mode_penerima') || msg2.includes('column')) {
            const payloadDasar = { ...payloadFallback };
            delete payloadDasar.mode_pendaftaran;
            delete payloadDasar.mode_penerima;
            const res3 = await this.request(`acara_gpm?id=eq.${encodeURIComponent(id)}`, 'PATCH', payloadDasar);
            return Array.isArray(res3) && res3.length > 0 ? res3[0] : res3;
          }
          throw err2;
        }
      }
      throw err;
    }
  }

  async hapusAcaraGPM(id) {
    await this.request(`acara_gpm?id=eq.${encodeURIComponent(id)}`, 'DELETE');
    return true;
  }

  // --- PENDAFTAR GPM ---
  async getPendaftarGPM(acaraId = null) {
    const endpoint = acaraId
      ? `pendaftar_gpm?acara_id=eq.${encodeURIComponent(acaraId)}&order=nomor_antrean.asc`
      : 'pendaftar_gpm?order=waktu_mendaftar.desc';
    return this.request(endpoint);
  }

  // [UU PDP FIX] Hitung pendaftar untuk publik hanya menarik acara_id (TIDAK ADA NIK, NAMA, atau HP)
  async getHitungPendaftarGPM() {
    try {
      const res = await this.request('pendaftar_gpm?select=acara_id');
      return Array.isArray(res) ? res : [];
    } catch {
      return [];
    }
  }

  async daftarAntreanGPM(data) {
    const payload = {
      acara_id: data.acara_id,
      nama_pendaftar: data.nama_pendaftar,
      nomor_telepon: data.nomor_telepon,
      nomor_antrean: Number(data.nomor_antrean) || 1,
      kode_barcode: data.kode_barcode,
      status_kehadiran: data.status_kehadiran || 'Menunggu'
    };
    if (data.nik) payload.nik = data.nik;
    if (data.jalur_pendaftaran) payload.jalur_pendaftaran = data.jalur_pendaftaran;
    const res = await this.request('pendaftar_gpm', 'POST', payload);
    return Array.isArray(res) && res.length > 0 ? res[0] : res;
  }

  async cariPendaftarByBarcode(kodeBarcode) {
    const res = await this.request(`pendaftar_gpm?kode_barcode=eq.${encodeURIComponent(kodeBarcode)}&limit=1`);
    return Array.isArray(res) && res.length > 0 ? res[0] : null;
  }

  async verifikasiPendaftarGPM(kodeBarcode, status = 'Hadir') {
    const payload = {
      status_kehadiran: status,
      waktu_kehadiran: new Date().toISOString()
    };
    const res = await this.request(`pendaftar_gpm?kode_barcode=eq.${encodeURIComponent(kodeBarcode)}`, 'PATCH', payload);
    return Array.isArray(res) && res.length > 0 ? res[0] : res;
  }

  async hapusPendaftarGPM(id) {
    await this.request(`pendaftar_gpm?id=eq.${encodeURIComponent(id)}`, 'DELETE');
    return true;
  }

  // [UU PDP & PRIVACY FIX] Hanya cek NIK tunggal tanpa menarik data pendaftar lain
  async cekNikTerdaftar(acaraId, nik) {
    try {
      const res = await this.request(`pendaftar_gpm?acara_id=eq.${encodeURIComponent(acaraId)}&nik=eq.${encodeURIComponent(nik)}&select=id&limit=1`);
      return Array.isArray(res) && res.length > 0;
    } catch {
      return false;
    }
  }

  // [UU PDP & PRIVACY FIX] Hanya mengambil nomor antrean terbesar saat ini tanpa menarik data warga
  async getNomorAntreanTerakhir(acaraId) {
    try {
      const res = await this.request(`pendaftar_gpm?acara_id=eq.${encodeURIComponent(acaraId)}&select=nomor_antrean&order=nomor_antrean.desc&limit=1`);
      if (Array.isArray(res) && res.length > 0 && res[0].nomor_antrean) {
        return Number(res[0].nomor_antrean);
      }
    } catch {}
    return 0;
  }

  // Fungsi Kriptografi SHA-256 murni (Web Crypto + fallback JS FIPS-180-4 agar tidak pernah mengembalikan plaintext)
  sha256FallbackJs(pesan) {
    const K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];
    const bytes = new TextEncoder().encode(pesan);
    const bitLen = bytes.length * 8;
    const totalLen = Math.ceil((bytes.length + 9) / 64) * 64;
    const buf = new Uint8Array(totalLen);
    buf.set(bytes);
    buf[bytes.length] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(totalLen - 8, Math.floor(bitLen / 0x100000000), false);
    view.setUint32(totalLen - 4, bitLen >>> 0, false);

    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Uint32Array(64);
    const rotr = (n, x) => (x >>> n) | (x << (32 - n));

    for (let offset = 0; offset < totalLen; offset += 64) {
      for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(7, w[i - 15]) ^ rotr(18, w[i - 15]) ^ (w[i - 15] >>> 3);
        const s1 = rotr(17, w[i - 2]) ^ rotr(19, w[i - 2]) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }
    return [h0, h1, h2, h3, h4, h5, h6, h7].map((v) => v.toString(16).padStart(8, '0')).join('');
  }

  async hitungHashSandi(kataSandi) {
    if (!kataSandi) return '';
    if (/^[a-f0-9]{64}$/i.test(kataSandi)) return kataSandi.toLowerCase();
    const garam = 'SIPATOKAAN_MANADO_2026_SECURE_SALT';
    const input = garam + kataSandi;
    try {
      if (typeof crypto !== 'undefined' && crypto.subtle) {
        const encoder = new TextEncoder();
        const data = encoder.encode(input);
        const hashBuffer = await crypto.subtle.digest('SHA-256', data);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
      }
    } catch { }
    return this.sha256FallbackJs(input);
  }

  // --- PENGGUNA ---
  async getPengguna() {
    return this.request('pengguna?select=id,nama,username,email,peran,bidang,foto_profil,dibuat_pada&order=nama.asc');
  }

  async tambahPengguna(item) {
    if (!item?.kata_sandi || String(item.kata_sandi).trim().length < 8) {
      throw new Error('Kata sandi akun baru wajib diisi minimal 8 karakter.');
    }
    const hash = await this.hitungHashSandi(item.kata_sandi);
    const payload = {
      nama: item.nama ? item.nama.trim() : '',
      username: item.username ? item.username.trim().toLowerCase() : '',
      email: item.email || `${(item.username || '').trim().toLowerCase()}@manado.go.id`,
      kata_sandi: hash,
      peran: item.peran || 'Staf',
      bidang: item.bidang || 'Dinas Pangan Kota Manado',
      foto_profil: item.foto_profil || ''
    };
    const res = await this.request('pengguna', 'POST', payload);
    return Array.isArray(res) && res.length > 0 ? res[0] : res;
  }

  async updatePengguna(id, data, fallbackUsername) {
    const payload = {};
    if (data.nama !== undefined) payload.nama = data.nama;
    if (data.username !== undefined) payload.username = data.username.toLowerCase().trim();
    if (data.email !== undefined) payload.email = data.email;
    if (data.peran !== undefined) payload.peran = data.peran;
    if (data.bidang !== undefined) payload.bidang = data.bidang;
    if (data.foto_profil !== undefined) payload.foto_profil = data.foto_profil;
    if (data.kata_sandi !== undefined) {
      payload.kata_sandi = await this.hitungHashSandi(data.kata_sandi);
    }

    let filter = `id=eq.${encodeURIComponent(id)}`;
    if (fallbackUsername) {
      filter = `or=(id.eq.${encodeURIComponent(id)},username.eq.${encodeURIComponent(fallbackUsername)})`;
    }
    const res = await this.request(`pengguna?${filter}`, 'PATCH', payload);
    return Array.isArray(res) && res.length > 0 ? res[0] : res;
  }

  async ubahPasswordPengguna(id, kataSandiBaru, fallbackUsername) {
    const hash = await this.hitungHashSandi(kataSandiBaru);
    let filter = `id=eq.${encodeURIComponent(id)}`;
    if (fallbackUsername) {
      filter = `or=(id.eq.${encodeURIComponent(id)},username.eq.${encodeURIComponent(fallbackUsername)})`;
    }
    const res = await this.request(`pengguna?${filter}`, 'PATCH', { kata_sandi: hash });
    return Array.isArray(res) && res.length > 0 ? res[0] : res;
  }

  async hapusPengguna(id, fallbackUsername) {
    let filter = `id=eq.${encodeURIComponent(id)}`;
    if (fallbackUsername) {
      filter = `or=(id.eq.${encodeURIComponent(id)},username.eq.${encodeURIComponent(fallbackUsername)})`;
    }
    await this.request(`pengguna?${filter}`, 'DELETE');
    return true;
  }

  async loginPengguna(identifier, kata_sandi) {
    // [CEK-08 FIX] Gunakan RPC server-side — anon tidak perlu SELECT langsung dari tabel pengguna.
    // Hash dihitung di client lalu dikirim ke RPC; RPC mencocokkan di server dan hanya
    // mengembalikan data user TANPA kolom kata_sandi jika cocok.
    const idClean = (identifier || '').toLowerCase().trim();
    const hashInput = await this.hitungHashSandi(kata_sandi);

    // Panggil RPC rpc_login_pengguna via POST ke /rest/v1/rpc/ (mendukung Cloud Supabase & PostgreSQL Lokal)
    const konfig = this.ambilKonfig();
    const res = await fetch(`${konfig.baseUrlRest}/rpc/rpc_login_pengguna`, {
      method: 'POST',
      cache: 'no-store',
      headers: this.getHeaders(),
      body: JSON.stringify({
        p_identifier: idClean,
        p_hash_sandi: hashInput
      })
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || `Login error: ${res.status}`);
    }

    const data = await res.json();
    // RPC mengembalikan array; kosong = sandi salah/user tidak ada
    if (!data || data.length === 0) return null;
    // kata_sandi TIDAK ADA dalam respons (RPC tidak return kolom itu)
    return data[0];
  }

  // // Modul: Pejabat Penandatangan Laporan Resmi (Kadis & Kabid — Tabel Supabase pejabat_penandatangan)
  async getPejabatPenandatangan() {
    return this.request('pejabat_penandatangan?order=kode_jabatan.asc');
  }

  async simpanPejabatPenandatangan(kodeJabatan, data = {}) {
    const kode = String(kodeJabatan || '').trim();
    const payload = {
      kode_jabatan: kode,
      nama_jabatan: String(data.nama_jabatan || '').trim(),
      nama_lengkap_gelar: String(data.nama_lengkap_gelar ?? '').trim(),
      nip: String(data.nip ?? '').trim(),
      diperbarui_oleh: String(data.diperbarui_oleh || 'Admin').trim(),
      diperbarui_pada: new Date().toISOString()
    };

    const updated = await this.request(
      `pejabat_penandatangan?kode_jabatan=eq.${encodeURIComponent(kode)}`,
      'PATCH',
      payload
    );
    if (Array.isArray(updated) && updated.length > 0) {
      return updated[0];
    }

    const inserted = await this.request('pejabat_penandatangan', 'POST', payload);
    return Array.isArray(inserted) && inserted.length > 0 ? inserted[0] : inserted;
  }
}

export const supabaseClient = new SupabaseRestClient();

