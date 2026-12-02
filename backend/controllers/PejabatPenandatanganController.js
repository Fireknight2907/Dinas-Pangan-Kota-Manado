// ===================================================================================
// // Modul: Kontroler API Pejabat Penandatangan Laporan Resmi (OOP - Backend)
// Bidang: Sekretariat & Tim Administrator - Dinas Pangan Kota Manado
// ===================================================================================

const PejabatPenandatanganModel = require('../models/PejabatPenandatanganModel');

class PejabatPenandatanganController {
    async daftar(req, res) {
        try {
            const data = await PejabatPenandatanganModel.ambilSemua();
            return res.json({ sukses: true, data });
        } catch (err) {
            return res.status(500).json({
                sukses: false,
                pesan: err.message || 'Gagal memuat data pejabat penandatangan.'
            });
        }
    }

    async perbarui(req, res) {
        try {
            const kodeJabatan = req.params.kodeJabatan || req.body?.kode_jabatan;
            const diperbaruiOleh = req.pengguna?.nama || req.body?.diperbarui_oleh || 'Admin';
            const hasil = await PejabatPenandatanganModel.simpan(kodeJabatan, {
                nama_lengkap_gelar: req.body?.nama_lengkap_gelar,
                nip: req.body?.nip,
                nama_jabatan: req.body?.nama_jabatan,
                diperbarui_oleh: diperbaruiOleh
            });
            return res.json({
                sukses: true,
                pesan: `Data penandatangan ${hasil.kode_jabatan} berhasil diperbarui.`,
                data: hasil
            });
        } catch (err) {
            return res.status(400).json({
                sukses: false,
                pesan: err.message || 'Gagal memperbarui data pejabat penandatangan.'
            });
        }
    }
}

module.exports = new PejabatPenandatanganController();
