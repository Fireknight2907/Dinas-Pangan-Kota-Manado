// Modul: Layanan Format & Pengayaan Tampilan Direktori Pasar (OOP - Mobile)
// Mengenkapsulasi perhitungan ringkasan direktori pasar, format jarak GPS, format koordinat
// tabular, monogram inisial pasar, normalisasi teks alamat, dan sidik jari peta Leaflet
// agar tampilan Daftar Pasar rapi, modern, informatif, dan 100% berbasis data riil Supabase.

import type { ItemMasterPasar } from './MasterDataService';

export interface RingkasanDirektoriPasar {
  totalPasar: number;
  totalBertitik: number;
  totalKomoditasTerpantau: number;
  totalKecamatan: number;
}

export interface InfoAlamatPasar {
  teks: string;
  tersedia: boolean;
}

export class FormatDaftarPasarService {
  // Hitung statistik ringkas direktori dari data riil master_pasar & harga_pangan terbit
  hitungRingkasanDirektori(
    daftarPasar: ItemMasterPasar[],
    petaJumlahKomoditas: Map<string, number>
  ): RingkasanDirektoriPasar {
    const daftar = Array.isArray(daftarPasar) ? daftarPasar : [];
    const setKecamatan = new Set<string>();
    let totalBertitik = 0;
    let totalKomoditasTerpantau = 0;

    daftar.forEach((p) => {
      if (p.punyaKoordinat) totalBertitik += 1;
      const kec = String(p.kecamatan || '').trim();
      if (kec) setKecamatan.add(kec.toLowerCase());
      const kunciNama = String(p.nama_pasar || '').toLowerCase().trim();
      totalKomoditasTerpantau += petaJumlahKomoditas.get(kunciNama) || 0;
    });

    return {
      totalPasar: daftar.length,
      totalBertitik,
      totalKomoditasTerpantau,
      totalKecamatan: setKecamatan.size
    };
  }

  // Susun monogram 2 huruf elegan dari nama pasar (misal "Pasar Bersehati Calaca" -> "BC")
  susunMonogramPasar(namaPasar: string = ''): string {
    const bersih = String(namaPasar || '')
      .replace(/^pasar\s+/i, '')
      .replace(/[^a-zA-Z0-9\s]/g, ' ')
      .trim();
    const kata = bersih.split(/\s+/).filter(Boolean);
    if (kata.length >= 2) {
      return `${kata[0][0]}${kata[1][0]}`.toUpperCase();
    }
    if (kata.length === 1) {
      return kata[0].slice(0, 2).toUpperCase();
    }
    return 'PS';
  }

  // Format alamat lengkap pasar yang rapi tanpa teks teknis kasar
  formatAlamat(alamat?: string, kecamatan?: string): InfoAlamatPasar {
    const bersih = String(alamat || '').trim();
    if (bersih.length > 0) {
      return { teks: bersih, tersedia: true };
    }
    const kec = String(kecamatan || '').trim();
    if (kec) {
      return {
        teks: `Wilayah Kecamatan ${kec}, Kota Manado (detail jalan belum dilengkapi).`,
        tersedia: false
      };
    }
    return {
      teks: 'Detail alamat pasar belum dilengkapi oleh Administrator.',
      tersedia: false
    };
  }

  // Format koordinat tabular berpresisi (LU / BT) untuk tampilan yang lebih profesional
  formatKoordinatRingkas(latitude: number | null, longitude: number | null): string {
    if (latitude === null || longitude === null || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return '';
    }
    const labelLat = `${Math.abs(latitude).toFixed(5)}° ${latitude >= 0 ? 'LU' : 'LS'}`;
    const labelLng = `${Math.abs(longitude).toFixed(5)}° ${longitude >= 0 ? 'BT' : 'BB'}`;
    return `${labelLat} · ${labelLng}`;
  }

  // Format jarak GPS dalam meter (< 1 km) atau kilometer (>= 1 km) berformat lokal Indonesia
  formatJarak(jarakKm: number | null): string {
    if (jarakKm === null || !Number.isFinite(jarakKm)) return '';
    if (jarakKm < 1) {
      const meter = Math.max(10, Math.round((jarakKm * 1000) / 10) * 10);
      return `${meter} m`;
    }
    return `${jarakKm.toFixed(1).replace('.', ',')} km`;
  }

  // Sidik jari deterministik untuk mencegah peta Leaflet berkedip saat auto-sync senyap
  buatSidikPeta(daftarPasarBertitik: ItemMasterPasar[], pasarTerpilihId: string | null): string {
    const kunciTitik = (Array.isArray(daftarPasarBertitik) ? daftarPasarBertitik : [])
      .map((p) => `${p.id || p.nama_pasar}|${p.nama_pasar}|${p.latitude}|${p.longitude}`)
      .join(';');
    return `${pasarTerpilihId || ''}::${kunciTitik}`;
  }
}

export const formatDaftarPasarService = new FormatDaftarPasarService();
