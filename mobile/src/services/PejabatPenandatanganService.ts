// ===================================================================================
// // Modul: Layanan Pejabat Penandatangan Laporan Resmi - Mobile (OOP)
// Bidang: Sekretariat & Tim Administrator - Dinas Pangan Kota Manado
// Fungsi: Mengelola data resmi Kepala Dinas & Kepala Bidang (Nama Lengkap beserta
//         Gelar, NIP, dan Label Jabatan Resmi) secara murni dari tabel Supabase
//         pejabat_penandatangan (0% dummy, 0% localStorage palsu, tanpa tarik username)
//         agar seluruh laporan Kabid & Kadis (Excel & PDF) otomatis terisi.
// ===================================================================================

import { supabaseClient } from './SupabaseClient';

export type KodeJabatanPenandatangan = 'Kadis' | 'Kabid';

export interface ItemPejabatPenandatangan {
  id: string | null;
  kode_jabatan: KodeJabatanPenandatangan;
  nama_jabatan: string;
  nama_lengkap_gelar: string;
  nip: string;
  diperbarui_oleh: string;
  diperbarui_pada: string | null;
}

export interface PetaPejabatPenandatangan {
  Kadis: ItemPejabatPenandatangan;
  Kabid: ItemPejabatPenandatangan;
}

export interface InfoPenandatanganLaporan {
  nama: string;
  nip: string;
  jabatan: string;
}

export const JABATAN_RESMI_BAWAAN: Record<KodeJabatanPenandatangan, string> = {
  Kadis: 'Kepala Dinas Pangan Kota Manado',
  Kabid: 'Kepala Bidang Cadangan dan Distribusi Pangan'
};

export class PejabatPenandatanganMobileService {
  normalisasiKode(kode?: string | null): KodeJabatanPenandatangan | '' {
    const s = String(kode || '').trim().toLowerCase();
    if (s === 'kadis' || s === 'kepala dinas' || s === 'kepala_dinas') return 'Kadis';
    if (s === 'kabid' || s === 'kepala bidang' || s === 'kepala_bidang') return 'Kabid';
    return '';
  }

  buatSlotKosong(kode: KodeJabatanPenandatangan): ItemPejabatPenandatangan {
    return {
      id: null,
      kode_jabatan: kode,
      nama_jabatan: JABATAN_RESMI_BAWAAN[kode],
      nama_lengkap_gelar: '',
      nip: '',
      diperbarui_oleh: '',
      diperbarui_pada: null
    };
  }

  buatPetaKosong(): PetaPejabatPenandatangan {
    return {
      Kadis: this.buatSlotKosong('Kadis'),
      Kabid: this.buatSlotKosong('Kabid')
    };
  }

  apakahTabelBelumMigrasi(err: any): boolean {
    const msg = String(err?.message || '').toLowerCase();
    return (
      msg.includes('pgrst205') ||
      msg.includes('42p01') ||
      msg.includes('does not exist') ||
      msg.includes('could not find the table') ||
      (msg.includes('pejabat_penandatangan') && (msg.includes('not found') || msg.includes('schema cache') || msg.includes('relation'))) ||
      msg.includes('status 404')
    );
  }

  normalisasiNip(nipInput: string = ''): string {
    return String(nipInput || '').replace(/\s+/g, ' ').trim();
  }

  formatNipTampil(nipInput: string = ''): string {
    const bersih = this.normalisasiNip(nipInput);
    if (!bersih) return '';
    const hanyaAngka = bersih.replace(/[^0-9]/g, '');
    if (/^[0-9]{18}$/.test(bersih)) {
      return `${hanyaAngka.slice(0, 8)} ${hanyaAngka.slice(8, 14)} ${hanyaAngka.slice(14, 15)} ${hanyaAngka.slice(15, 18)}`;
    }
    return bersih;
  }

  validasiInput(
    kodeJabatan: KodeJabatanPenandatangan | string,
    input: { nama_lengkap_gelar?: string; nip?: string; nama_jabatan?: string } = {}
  ): { kode_jabatan: KodeJabatanPenandatangan; nama_jabatan: string; nama_lengkap_gelar: string; nip: string } {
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

  async ambilSemua(): Promise<{ belumMigrasi: boolean; error?: string; data: PetaPejabatPenandatangan }> {
    const hasil = this.buatPetaKosong();
    try {
      const baris = await supabaseClient.getPejabatPenandatangan();
      (Array.isArray(baris) ? baris : []).forEach((row: any) => {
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
    } catch (err: any) {
      if (this.apakahTabelBelumMigrasi(err)) {
        return { belumMigrasi: true, data: hasil };
      }
      console.warn('[PejabatPenandatanganMobileService] Gagal memuat dari Supabase:', err?.message);
      return { belumMigrasi: false, error: err?.message || 'Gagal memuat data penandatangan.', data: hasil };
    }
  }

  async simpan(
    kodeJabatan: KodeJabatanPenandatangan,
    input: { nama_lengkap_gelar?: string; nip?: string; nama_jabatan?: string } = {},
    diperbaruiOleh: string = 'Admin'
  ): Promise<ItemPejabatPenandatangan> {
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
    } catch (err: any) {
      if (this.apakahTabelBelumMigrasi(err)) {
        throw new Error(
          'Tabel pejabat_penandatangan belum dibuat di Supabase. Jalankan berkas SQL backend/database/migrasi_pejabat_penandatangan.sql di Supabase SQL Editor terlebih dahulu.'
        );
      }
      throw err;
    }
  }

  ambilUntukLaporan(
    petaPenandatangan: PetaPejabatPenandatangan | null | undefined,
    kodeJabatan: KodeJabatanPenandatangan
  ): InfoPenandatanganLaporan {
    const kode = this.normalisasiKode(kodeJabatan) || 'Kabid';
    const data = petaPenandatangan?.[kode];
    const nama = String(data?.nama_lengkap_gelar || '').trim();
    const nip = this.formatNipTampil(data?.nip || '');
    const jabatan = String(data?.nama_jabatan || JABATAN_RESMI_BAWAAN[kode]).trim() || JABATAN_RESMI_BAWAAN[kode];
    return { nama, nip, jabatan };
  }
}

export const pejabatPenandatanganMobileService = new PejabatPenandatanganMobileService();
