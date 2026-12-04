// Modul: Layanan Format Tampilan & Navigasi UX Modern Mobile (OOP)
// Mengenkapsulasi penyusunan ringkasan chip komoditas GPM anti-panjang, pembagian
// tab bawah ramah jempol (Bottom Navigation + Menu Lainnya untuk 5 peran RBAC),
// penghitung filter aktif publik, ikon kategori, serta sapaan waktu WITA riil.

import { jadwalGPMMobileService, type ItemKomoditasGPMTerurai } from './JadwalGPMService';

export interface RingkasanChipKomoditas {
  daftarTampil: ItemKomoditasGPMTerurai[];
  total: number;
  sisa: number;
  perluToggle: boolean;
  labelToggle: string;
}

export interface ItemMenuNavigasi {
  id: string;
  label: string;
  icon: string;
}

export interface TataLetakNavBawah {
  tabUtama: ItemMenuNavigasi[];
  menuLainnya: ItemMenuNavigasi[];
  punyaMenuLainnya: boolean;
}

export interface ParameterFilterPublikAktif {
  kelompok?: string;
  varian?: string;
  kecamatan?: string;
  jumlahPasar?: number;
  urutan?: string;
}

export class FormatTampilanMobileService {
  // Ringkas daftar komoditas GPM menjadi chip rapi (default 4 item + tombol expand/ringkas)
  ringkasKomoditasGPM(
    komoditasStr: string = '',
    sedangTerbuka: boolean = false,
    batasAwal: number = 4
  ): RingkasanChipKomoditas {
    const semua = jadwalGPMMobileService.uraiDaftarKomoditas(komoditasStr);
    const batas = Math.max(1, Number(batasAwal) || 4);
    const total = semua.length;
    const sisa = Math.max(0, total - batas);
    const perluToggle = sisa > 0;
    const daftarTampil = sedangTerbuka || !perluToggle ? semua : semua.slice(0, batas);
    const labelToggle = sedangTerbuka ? 'Ringkas ▴' : `+${sisa} lainnya ▾`;

    return {
      daftarTampil,
      total,
      sisa,
      perluToggle,
      labelToggle
    };
  }

  // Bagi daftar menu peran petugas menjadi maksimal 4 tab jempol + drawer "Menu" bila > 4 menu
  susunNavigasiBawahPetugas(daftarMenu: ItemMenuNavigasi[] = []): TataLetakNavBawah {
    const bersih = Array.isArray(daftarMenu) ? daftarMenu : [];
    if (bersih.length <= 4) {
      return {
        tabUtama: bersih,
        menuLainnya: [],
        punyaMenuLainnya: false
      };
    }

    return {
      tabUtama: bersih.slice(0, 3),
      menuLainnya: bersih.slice(3),
      punyaMenuLainnya: true
    };
  }

  // Label singkat tab bawah agar selalu proporsional di layar ponsel sempit
  ringkasLabelTab(label: string = ''): string {
    const teks = String(label || '').trim();
    const petaRingkas: Record<string, string> = {
      'Beranda': 'Beranda',
      'Input Harga': 'Harga',
      'Masukan Data Pangan': 'Input',
      'Verifikasi Harga': 'Verifikasi',
      'Verifikasi Harga Pangan': 'Verifikasi',
      'Kelola & Verifikasi Harga': 'Harga',
      'Kelola GPM': 'GPM',
      'Kelola & Arsip GPM': 'GPM',
      'Cek GPM': 'Cek GPM',
      'Menu Cek GPM': 'Cek GPM',
      'Laporan Bidang': 'Laporan',
      'Laporan Bidang Pangan': 'Laporan',
      'Laporan GPM': 'Laporan',
      'Laporan Eksekutif Kadis': 'Eksekutif',
      'Grafik Pangan': 'Grafik',
      'Kelola Pengguna': 'Pengguna',
      'Master Komoditas': 'Komoditas',
      'Master Pasar & Wilayah': 'Pasar',
      'Penandatangan': 'TTD'
    };
    if (petaRingkas[teks]) return petaRingkas[teks];
    return teks.length > 10 ? `${teks.slice(0, 9)}…` : teks;
  }

  // Ikon rapi untuk chip kategori cepat pada beranda harga publik mobile
  ikonKategori(kunciKategori: string = ''): string {
    const k = String(kunciKategori || '').trim().toLowerCase();
    if (k === 'semua') return '✨';
    if (k.includes('pokok')) return '🌾';
    if (k.includes('hewani')) return '🥩';
    if (k.includes('sayur')) return '🥬';
    if (k.includes('buah')) return '🍊';
    return '🧺';
  }

  // Hitung jumlah filter lanjutan aktif untuk badge indikator tombol Filter Publik
  hitungFilterPublikAktif(param: ParameterFilterPublikAktif = {}): number {
    let jumlah = 0;
    if (param.kelompok && param.kelompok !== 'Semua') jumlah += 1;
    if (param.varian && param.varian !== 'Semua') jumlah += 1;
    if (param.kecamatan && param.kecamatan !== 'Semua') jumlah += 1;
    if ((param.jumlahPasar || 0) > 0) jumlah += 1;
    if (param.urutan && param.urutan !== 'termurah') jumlah += 1;
    return jumlah;
  }

  // Sapaan waktu lokal WITA (Asia/Makassar) riil
  ambilSapaanWaktuWITA(): string {
    try {
      const jamStr = new Date().toLocaleTimeString('en-GB', {
        timeZone: 'Asia/Makassar',
        hour: '2-digit',
        hour12: false
      });
      const jam = parseInt(jamStr, 10);
      if (jam >= 5 && jam < 11) return 'Selamat Pagi';
      if (jam >= 11 && jam < 15) return 'Selamat Siang';
      if (jam >= 15 && jam < 18) return 'Selamat Sore';
      return 'Selamat Malam';
    } catch {
      return 'Selamat Datang';
    }
  }
}

export const formatTampilanMobileService = new FormatTampilanMobileService();
