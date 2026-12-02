// ===================================================================================
// // Modul: Layanan Pejabat Penandatangan Laporan Resmi - Website (OOP)
// Bidang: Sekretariat & Tim Administrator - Dinas Pangan Kota Manado
// Fungsi: Mengelola data resmi Kepala Dinas & Kepala Bidang (Nama Lengkap beserta
//         Gelar, NIP, dan Label Jabatan Resmi) secara murni dari tabel Supabase
//         pejabat_penandatangan (0% dummy, 0% localStorage palsu, tanpa tarik username)
//         agar seluruh laporan Kabid & Kadis (Pratinjau, Excel, PDF) otomatis terisi.
// ===================================================================================

import { supabaseClient } from './SupabaseClient.js';

export const JABATAN_RESMI_BAWAAN = {
    Kadis: 'Kepala Dinas Pangan Kota Manado',
    Kabid: 'Kepala Bidang Cadangan dan Distribusi Pangan'
};

export class PejabatPenandatanganService {
    normalisasiKode(kode) {
        const s = String(kode || '').trim().toLowerCase();
        if (s === 'kadis' || s === 'kepala dinas' || s === 'kepala_dinas') return 'Kadis';
        if (s === 'kabid' || s === 'kepala bidang' || s === 'kepala_bidang') return 'Kabid';
        return '';
    }

    buatSlotKosong(kode) {
        const k = this.normalisasiKode(kode) || 'Kabid';
        return {
            id: null,
            kode_jabatan: k,
            nama_jabatan: JABATAN_RESMI_BAWAAN[k],
            nama_lengkap_gelar: '',
            nip: '',
            diperbarui_oleh: '',
            diperbarui_pada: null
        };
    }

    buatPetaKosong() {
        return {
            Kadis: this.buatSlotKosong('Kadis'),
            Kabid: this.buatSlotKosong('Kabid')
        };
    }

    apakahTabelBelumMigrasi(err) {
        const msg = String(err?.message || '').toLowerCase();
        return (
            msg.includes('pgrst205') ||
            msg.includes('42p01') ||
            msg.includes('does not exist') ||
            msg.includes('could not find the table') ||
            msg.includes('pejabat_penandatangan') && (msg.includes('not found') || msg.includes('schema cache') || msg.includes('relation')) ||
            msg.includes('status 404')
        );
    }

    normalisasiNip(nipInput = '') {
        return String(nipInput || '').replace(/\s+/g, ' ').trim();
    }

    formatNipTampil(nipInput = '') {
        const bersih = this.normalisasiNip(nipInput);
        if (!bersih) return '';
        const hanyaAngka = bersih.replace(/[^0-9]/g, '');
        // Jika 18 digit angka murni tanpa spasi, rapikan ke format standar NIP ASN (8-6-1-3)
        if (/^[0-9]{18}$/.test(bersih)) {
            return `${hanyaAngka.slice(0, 8)} ${hanyaAngka.slice(8, 14)} ${hanyaAngka.slice(14, 15)} ${hanyaAngka.slice(15, 18)}`;
        }
        return bersih;
    }

    validasiInput(kodeJabatan, input = {}) {
        const kode = this.normalisasiKode(kodeJabatan);
        if (!kode) {
            throw new Error('Kode jabatan harus "Kadis" atau "Kabid".');
        }
        const nama = String(input?.nama_lengkap_gelar ?? '').trim();
        const nip = this.normalisasiNip(input?.nip ?? '');
        const jabatan = String(input?.nama_jabatan ?? '').trim() || JABATAN_RESMI_BAWAAN[kode];

        if (nip && !/^[0-9\s.-]+$/.test(nip)) {
            throw new Error('NIP hanya boleh berisi angka, spasi, titik, atau tanda hubung.');
        }

        return {
            kode_jabatan: kode,
            nama_jabatan: jabatan,
            nama_lengkap_gelar: nama,
            nip: this.formatNipTampil(nip)
        };
    }

    async ambilSemua() {
        const hasil = this.buatPetaKosong();
        try {
            const baris = await supabaseClient.getPejabatPenandatangan();
            (Array.isArray(baris) ? baris : []).forEach((row) => {
                const kode = this.normalisasiKode(row?.kode_jabatan);
                if (!kode) return;
                hasil[kode] = {
                    id: row.id || null,
                    kode_jabatan: kode,
                    nama_jabatan: String(row.nama_jabatan || JABATAN_RESMI_BAWAAN[kode]).trim() || JABATAN_RESMI_BAWAAN[kode],
                    nama_lengkap_gelar: String(row.nama_lengkap_gelar || '').trim(),
                    nip: this.formatNipTampil(row.nip || ''),
                    diperbarui_oleh: String(row.diperbarui_oleh || '').trim(),
                    diperbarui_pada: row.diperbarui_pada || null
                };
            });
            return { belumMigrasi: false, data: hasil };
        } catch (err) {
            if (this.apakahTabelBelumMigrasi(err)) {
                return { belumMigrasi: true, data: hasil };
            }
            console.warn('[PejabatPenandatanganService] Gagal memuat dari Supabase:', err?.message);
            return { belumMigrasi: false, error: err?.message || 'Gagal memuat data penandatangan.', data: hasil };
        }
    }

    async simpan(kodeJabatan, input = {}, diperbaruiOleh = 'Admin') {
        const valid = this.validasiInput(kodeJabatan, input);
        try {
            const res = await supabaseClient.simpanPejabatPenandatangan(valid.kode_jabatan, {
                nama_jabatan: valid.nama_jabatan,
                nama_lengkap_gelar: valid.nama_lengkap_gelar,
                nip: valid.nip,
                diperbarui_oleh: String(diperbaruiOleh || 'Admin').trim()
            });
            return {
                id: res?.id || null,
                kode_jabatan: valid.kode_jabatan,
                nama_jabatan: String(res?.nama_jabatan || valid.nama_jabatan).trim(),
                nama_lengkap_gelar: String(res?.nama_lengkap_gelar ?? valid.nama_lengkap_gelar).trim(),
                nip: this.formatNipTampil(res?.nip ?? valid.nip),
                diperbarui_oleh: String(res?.diperbarui_oleh || diperbaruiOleh || 'Admin').trim(),
                diperbarui_pada: res?.diperbarui_pada || new Date().toISOString()
            };
        } catch (err) {
            if (this.apakahTabelBelumMigrasi(err)) {
                throw new Error(
                    'Tabel pejabat_penandatangan belum dibuat di Supabase. Jalankan berkas SQL backend/database/migrasi_pejabat_penandatangan.sql di Supabase SQL Editor terlebih dahulu.'
                );
            }
            throw err;
        }
    }

    // Mengembalikan info penandatangan resmi untuk pratinjau, Excel (.xlsx), dan PDF A4 (murni dari tabel sistem, bukan username!)
    ambilUntukLaporan(petaPenandatangan, kodeJabatan) {
        const kode = this.normalisasiKode(kodeJabatan) || 'Kabid';
        const data = petaPenandatangan?.[kode];
        const nama = String(data?.nama_lengkap_gelar || '').trim();
        const nip = this.formatNipTampil(data?.nip || '');
        const jabatan = String(data?.nama_jabatan || JABATAN_RESMI_BAWAAN[kode]).trim() || JABATAN_RESMI_BAWAAN[kode];
        return { nama, nip, jabatan };
    }
}

export const pejabatPenandatanganService = new PejabatPenandatanganService();
