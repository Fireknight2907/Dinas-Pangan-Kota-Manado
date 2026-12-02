// ===================================================================================
// // Modul: Rute API Pejabat Penandatangan Laporan Resmi (OOP - Backend)
// Bidang: Sekretariat & Tim Administrator - Dinas Pangan Kota Manado
// ===================================================================================

const express = require('express');
const router = express.Router();
const PejabatPenandatanganController = require('../controllers/PejabatPenandatanganController');
const { verifikasiToken, periksaPeran } = require('../middleware/autentikasi');

// Dibaca oleh seluruh pegawai berwenang untuk pre-generate tanda tangan laporan
router.get('/', verifikasiToken, PejabatPenandatanganController.daftar);

// Diubah khusus oleh Admin & Superadmin pada menu "Penandatangan"
router.put('/:kodeJabatan', verifikasiToken, periksaPeran(['Admin', 'Superadmin']), PejabatPenandatanganController.perbarui);

module.exports = router;
