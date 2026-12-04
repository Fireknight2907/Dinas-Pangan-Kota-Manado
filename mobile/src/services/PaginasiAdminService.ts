// ===================================================================================
// Modul: Layanan Paginasi, Filter Ringkas & Ringkasan Arsip Admin (OOP - Mobile)
// Menyediakan pemotongan halaman deterministik untuk Master Komoditas, Master Pasar,
// dan Supervisi Cek GPM, serta perhitungan realisasi serapan arsip yang akurat.
// ===================================================================================

export interface HasilPaginasi<T> {
  items: T[];
  halamanAman: number;
  totalHalaman: number;
  totalItem: number;
  indeksMulai: number;
  indeksAkhir: number;
}

export interface RingkasanAgendaGPM {
  totalSemua: number;
  jumlahAktif: number;
  jumlahArsip: number;
  totalHadir: number;
  totalDaftar: number;
  totalKuota: number;
  labelPersenKuota: string;
  labelPersenDaftar: string;
}

export class PaginasiAdminService {
  // Potong daftar menjadi halaman aktif dengan pengaman batas halaman otomatis
  paginasi<T>(daftar: T[] = [], halaman: number = 1, perHalaman: number = 5): HasilPaginasi<T> {
    const sumber = Array.isArray(daftar) ? daftar : [];
    const ukuran = Math.max(1, Number(perHalaman) || 5);
    const totalItem = sumber.length;
    const totalHalaman = Math.max(1, Math.ceil(totalItem / ukuran));
    const halamanAman = Math.min(Math.max(1, Number(halaman) || 1), totalHalaman);
    const indeksAwal = (halamanAman - 1) * ukuran;
    const items = sumber.slice(indeksAwal, indeksAwal + ukuran);

    return {
      items,
      halamanAman,
      totalHalaman,
      totalItem,
      indeksMulai: totalItem === 0 ? 0 : indeksAwal + 1,
      indeksAkhir: Math.min(totalItem, indeksAwal + items.length)
    };
  }

  // Format persentase realisasi secara jujur (tampilkan 1 desimal bila >0% dan <1%)
  formatPersenRealisasi(hadir: number = 0, pembagi: number = 0): string {
    const h = Number(hadir) || 0;
    const p = Number(pembagi) || 0;
    if (p <= 0 || h <= 0) return '0%';
    const rasio = (h / p) * 100;
    if (rasio > 0 && rasio < 1) {
      return `${rasio.toFixed(1).replace('.', ',')}%`;
    }
    return `${Math.min(100, Math.round(rasio))}%`;
  }

  // Hitung ringkasan status aktif vs arsip untuk Menu Cek GPM Admin
  ringkasAgendaGPM(daftarAcara: any[] = []): RingkasanAgendaGPM {
    const sumber = Array.isArray(daftarAcara) ? daftarAcara : [];
    const aktif = sumber.filter((g) => String(g?.status || '').toLowerCase() === 'aktif');
    const arsip = sumber.filter((g) => String(g?.status || '').toLowerCase() !== 'aktif');
    const totalHadir = sumber.reduce((acc, g) => acc + (Number(g?.terlayani) || 0), 0);
    const totalDaftar = sumber.reduce((acc, g) => acc + (Number(g?.terdaftar) || 0), 0);
    const totalKuota = sumber.reduce((acc, g) => acc + (Number(g?.target_kuota) || 0), 0);

    return {
      totalSemua: sumber.length,
      jumlahAktif: aktif.length,
      jumlahArsip: arsip.length,
      totalHadir,
      totalDaftar,
      totalKuota,
      labelPersenKuota: this.formatPersenRealisasi(totalHadir, totalKuota),
      labelPersenDaftar: this.formatPersenRealisasi(totalHadir, totalDaftar)
    };
  }
}

export const paginasiAdminMobileService = new PaginasiAdminService();
