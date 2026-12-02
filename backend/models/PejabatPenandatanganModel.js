// ===================================================================================
// // Modul: Model Basis Data Pejabat Penandatangan Laporan Resmi (OOP - Backend)
// Bidang: Sekretariat & Tim Administrator - Dinas Pangan Kota Manado
// Fungsi: Menyimpan dan mengambil nama lengkap beserta gelar, NIP, serta label
//         jabatan Kepala Dinas & Kepala Bidang secara riil dari basis data.
// ===================================================================================

const klienBasisData = require('../config/database');

const JABATAN_BAWAAN = {
    Kadis: 'Kepala Dinas Pangan Kota Manado',
    Kabid: 'Kepala Bidang Cadangan dan Distribusi Pangan'
};

class PejabatPenandatanganModel {
    constructor() {
        this.tabel = 'pejabat_penandatangan';
    }

    apakahDbAktif() {
        return !!(process.env.URL_SUPABASE && process.env.KUNCI_SUPABASE && klienBasisData);
    }

    normalisasiKode(kode) {
        const s = String(kode || '').trim().toLowerCase();
        if (s === 'kadis' || s === 'kepala dinas' || s === 'kepala_dinas') return 'Kadis';
        if (s === 'kabid' || s === 'kepala bidang' || s === 'kepala_bidang') return 'Kabid';
        return '';
    }

    async ambilSemua() {
        if (!this.apakahDbAktif()) {
            throw new Error('Koneksi basis data tidak tersedia.');
        }

        const { data, error } = await klienBasisData
            .from(this.tabel)
            .select('*')
            .order('kode_jabatan', { ascending: true });

        if (error) {
            throw new Error(error.message || 'Gagal memuat data pejabat penandatangan.');
        }

        const baris = Array.isArray(data) ? data : [];
        const hasil = {
            Kadis: {
                kode_jabatan: 'Kadis',
                nama_jabatan: JABATAN_BAWAAN.Kadis,
                nama_lengkap_gelar: '',
                nip: '',
                diperbarui_oleh: '',
                diperbarui_pada: null
            },
            Kabid: {
                kode_jabatan: 'Kabid',
                nama_jabatan: JABATAN_BAWAAN.Kabid,
                nama_lengkap_gelar: '',
                nip: '',
                diperbarui_oleh: '',
                diperbarui_pada: null
            }
        };

        baris.forEach((row) => {
            const kode = this.normalisasiKode(row.kode_jabatan);
            if (!kode) return;
            hasil[kode] = {
                id: row.id,
                kode_jabatan: kode,
                nama_jabatan: String(row.nama_jabatan || JABATAN_BAWAAN[kode]).trim() || JABATAN_BAWAAN[kode],
                nama_lengkap_gelar: String(row.nama_lengkap_gelar || '').trim(),
                nip: String(row.nip || '').trim(),
                diperbarui_oleh: String(row.diperbarui_oleh || '').trim(),
                diperbarui_pada: row.diperbarui_pada || null
            };
        });

        return hasil;
    }

    async simpan(kodeJabatan, dataInput = {}) {
        if (!this.apakahDbAktif()) {
            throw new Error('Koneksi basis data tidak tersedia.');
        }

        const kode = this.normalisasiKode(kodeJabatan);
        if (!kode) {
            throw new Error('Kode jabatan harus bernilai "Kadis" atau "Kabid".');
        }

        const namaLengkap = String(dataInput.nama_lengkap_gelar ?? '').trim();
        const nip = String(dataInput.nip ?? '').trim();
        const namaJabatan = String(dataInput.nama_jabatan ?? '').trim() || JABATAN_BAWAAN[kode];
        const diperbaruiOleh = String(dataInput.diperbarui_oleh ?? '').trim();

        if (nip && !/^[0-9\s.-]+$/.test(nip)) {
            throw new Error('Format NIP hanya boleh berisi angka, spasi, titik, atau tanda hubung.');
        }

        const payload = {
            kode_jabatan: kode,
            nama_jabatan: namaJabatan,
            nama_lengkap_gelar: namaLengkap,
            nip,
            diperbarui_oleh: diperbaruiOleh,
            diperbarui_pada: new Date().toISOString()
        };

        const { data, error } = await klienBasisData
            .from(this.tabel)
            .upsert(payload, { onConflict: 'kode_jabatan' })
            .select();

        if (error) {
            throw new Error(error.message || 'Gagal menyimpan data pejabat penandatangan.');
        }

        return Array.isArray(data) && data.length > 0 ? data[0] : payload;
    }
}

module.exports = new PejabatPenandatanganModel();
