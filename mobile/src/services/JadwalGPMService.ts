// ===================================================================================
// Modul Analisis Jadwal, Pengurutan Deterministik & Status Otomatis GPM - Mobile (OOP)
// Fungsi: Menghitung status operasional acara GPM berbasis zona waktu WITA (UTC+8),
//         mendeteksi acara berakhir (auto-close) & kuota habis secara realtime,
//         mengurutkan jadwal aktif secara deterministik (termasuk tie-breaker saat
//         hari & jam sama berdasarkan sisa kuota terbanyak, urutan penjadwalan, atau
//         jarak terdekat GPS), menyusun arsip riwayat publik beserta tingkat keramaian,
//         serta memvalidasi formulir pembuatan acara GPM baru.
// ===================================================================================

import type { ItemAcaraGPM } from './GPMService';

export type KodeStatusOperasionalGPM = 'Berlangsung' | 'Akan Datang' | 'Penuh' | 'Selesai';
export type ModeUrutanGPM = 'otomatis' | 'terdekat' | 'kuota-terbanyak';

export interface InfoModePendaftaranGPM {
  kode: 'online' | 'keduanya' | 'langsung';
  label: string;
  labelRingkas: string;
  deskripsi: string;
}

export interface ItemKomoditasGPMTerurai {
  teksLengkap: string;
  nama: string;
  satuan: string;
}

export interface StatusOperasionalGPM {
  kode: KodeStatusOperasionalGPM;
  label: string;
  bisaDaftar: boolean;
  bisaDaftarDaring: boolean;
  bisaDaftarLangsung: boolean;
  bisaVerifikasiQR: boolean;
  sudahBerakhir: boolean;
  lewatJadwal: boolean;
  punyaBatasDaringLebihAwal: boolean;
  lewatBatasHadir: boolean;
  batasHadir: string;
  waktuBatasHadirMs: number;
  modePendaftaran: 'online' | 'keduanya' | 'langsung';
  infoModePendaftaran: InfoModePendaftaranGPM;
  kuotaPenuh: boolean;
  sedangBerlangsung: boolean;
  kuotaMaks: number;
  terisi: number;
  totalHadir: number;
  totalHangus: number;
  sisaKuota: number;
  persenTerisi: number;
  labelAntusiasme: string;
  kelasAntusiasme: 'sangat-ramai' | 'ramai' | 'cukup' | 'normal' | 'sepi';
  keteranganWaktu: string;
  waktuMulaiMs: number;
  waktuSelesaiMs: number;
}

export interface AcaraGPMTeranalisis extends ItemAcaraGPM {
  statusOperasional: StatusOperasionalGPM;
  jarakKm?: number | null;
}

export class JadwalGPMMobileService {
  private readonly offsetWita = '+08:00';

  normalisasiJam(jamStr?: string, defaultJam: string = '08:00'): string {
    const bersih = String(jamStr || '').replace(/\./g, ':').trim();
    const cocok = bersih.match(/^(\d{1,2}):(\d{2})/);
    if (!cocok) return defaultJam;
    const hh = Math.min(23, Math.max(0, parseInt(cocok[1], 10)));
    const mm = Math.min(59, Math.max(0, parseInt(cocok[2], 10)));
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }

  parseWaktuWITA(tanggal?: string, jamStr?: string, defaultJam: string = '23:59'): number {
    if (!tanggal) return 0;
    const tglBersih = String(tanggal).split('T')[0].trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tglBersih)) return 0;
    const jamRapi = this.normalisasiJam(jamStr, defaultJam);
    const ms = new Date(`${tglBersih}T${jamRapi}:00${this.offsetWita}`).getTime();
    return Number.isNaN(ms) ? 0 : ms;
  }

  formatTanggalID(tanggal?: string): string {
    if (!tanggal) return '-';
    const ms = this.parseWaktuWITA(tanggal, '08:00', '08:00');
    if (!ms) return String(tanggal);
    return new Date(ms).toLocaleDateString('id-ID', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Makassar'
    });
  }

  formatDurasiRingkas(selisihMs: number): string {
    const menitTotal = Math.max(1, Math.floor(selisihMs / 60000));
    if (menitTotal < 60) return `${menitTotal} menit`;
    const jamTotal = Math.floor(menitTotal / 60);
    const sisaMenit = menitTotal % 60;
    if (jamTotal < 24) {
      return sisaMenit > 0 ? `${jamTotal} jam ${sisaMenit} mnt` : `${jamTotal} jam`;
    }
    const hari = Math.floor(jamTotal / 24);
    const sisaJam = jamTotal % 24;
    return sisaJam > 0 ? `${hari} hari ${sisaJam} jam` : `${hari} hari`;
  }

  // // Modul: Metadata & Mode Pendaftaran GPM - Mobile (OOP — Sinkron Website & Fallback DB)
  ambilDaftarModePendaftaran(): InfoModePendaftaranGPM[] {
    return [
      {
        kode: 'keduanya',
        label: '🔄 Hybrid (Daftar Daring & Datang Langsung)',
        labelRingkas: '🔄 Hybrid (Daring & Lokasi)',
        deskripsi: 'Warga boleh daftar antrean daring (dapat tiket QR) maupun datang langsung ke lokasi untuk didaftarkan petugas di tempat.'
      },
      {
        kode: 'online',
        label: '🌐 Khusus Daring (Wajib Daftar Online / QR)',
        labelRingkas: '🌐 Khusus Daring (QR)',
        deskripsi: 'Pendaftaran antrean diprioritaskan secara daring lewat web/aplikasi hingga batas hadir. Sisa kuota atau tiket hangus dialihkan ke lokasi setelah batas waktu.'
      },
      {
        kode: 'langsung',
        label: '📍 Khusus Datang Langsung (Tanpa Daftar Daring)',
        labelRingkas: '📍 Langsung di Lokasi',
        deskripsi: 'Tidak membuka formulir daring; seluruh warga datang langsung ke lokasi membawa KTP/KK dan dilayani petugas di tempat.'
      }
    ];
  }

  ambilInfoModePendaftaran(mode?: string): InfoModePendaftaranGPM {
    const normal = String(mode || 'keduanya').toLowerCase().trim();
    const daftar = this.ambilDaftarModePendaftaran();
    return daftar.find((m) => m.kode === normal) || daftar[0];
  }

  // // Modul: Pembersihan & Pembacaan Metadata Fallback Acara GPM (Anti-Hilang Batas Hadir)
  ekstrakMetadataAcara(acara: Partial<ItemAcaraGPM> = {}): {
    batas_hadir: string | null;
    mode_pendaftaran: 'online' | 'keduanya' | 'langsung';
    mode_penerima: 'individu' | 'keluarga';
    deskripsiBersih: string;
  } {
    const deskripsiAsli = String(acara?.deskripsi || '');
    let metaFallback: Record<string, any> = {};

    const cocokJson = deskripsiAsli.match(/\[META_GPM:(\{[^\]]*\})\]/);
    if (cocokJson) {
      try {
        metaFallback = JSON.parse(cocokJson[1]) || {};
      } catch {
        metaFallback = {};
      }
    }
    const cocokLegacy = deskripsiAsli.match(/\[BATAS_HADIR:(\d{1,2}[:.]\d{2})\]/i);
    if (cocokLegacy && !metaFallback.batas_hadir) {
      metaFallback.batas_hadir = this.normalisasiJam(cocokLegacy[1], '');
    }

    const deskripsiBersih = deskripsiAsli
      .replace(/\s*\[META_GPM:\{[^\]]*\}\]/g, '')
      .replace(/\s*\[BATAS_HADIR:\d{1,2}[:.]\d{2}\]/gi, '')
      .trim();

    const modeRaw = String(acara?.mode_pendaftaran || metaFallback.mode_pendaftaran || 'online').toLowerCase().trim();
    const modePendaftaran = (['online', 'keduanya', 'langsung'].includes(modeRaw) ? modeRaw : 'online') as 'online' | 'keduanya' | 'langsung';
    const penerimaRaw = String(acara?.mode_penerima || metaFallback.mode_penerima || 'individu').toLowerCase().trim();
    const modePenerima = (['individu', 'keluarga'].includes(penerimaRaw) ? penerimaRaw : 'individu') as 'individu' | 'keluarga';
    const batasRaw = acara?.batas_hadir || metaFallback.batas_hadir || '';
    const batasHadirEksplisit = batasRaw ? this.normalisasiJam(batasRaw, '') : '';

    return {
      batas_hadir: modePendaftaran === 'langsung' ? null : (batasHadirEksplisit || null),
      mode_pendaftaran: modePendaftaran,
      mode_penerima: modePenerima,
      deskripsiBersih
    };
  }

  sematkanMetadataFallback(
    deskripsi: string = '',
    meta: { batas_hadir?: string | null; mode_pendaftaran?: string; mode_penerima?: string } = {}
  ): string {
    const bersih = this.ekstrakMetadataAcara({ deskripsi }).deskripsiBersih;
    const payloadMeta: Record<string, string> = {};
    if (meta?.batas_hadir) payloadMeta.batas_hadir = this.normalisasiJam(meta.batas_hadir, '');
    if (meta?.mode_pendaftaran) payloadMeta.mode_pendaftaran = String(meta.mode_pendaftaran).toLowerCase();
    if (meta?.mode_penerima) payloadMeta.mode_penerima = String(meta.mode_penerima).toLowerCase();
    if (Object.keys(payloadMeta).length === 0) return bersih;
    const tag = `[META_GPM:${JSON.stringify(payloadMeta)}]`;
    return bersih ? `${bersih}\n${tag}` : tag;
  }

  // // Modul: Pengurai Daftar Komoditas GPM (Untuk Chip Rapi Publik & Petugas)
  uraiDaftarKomoditas(komoditasStr: string = ''): ItemKomoditasGPMTerurai[] {
    if (!komoditasStr) return [];
    const unik = new Set<string>();
    return String(komoditasStr)
      .split(',')
      .map((s) => s.trim())
      .filter((s) => {
        if (!s || s === '-') return false;
        const key = s.toLowerCase();
        if (unik.has(key)) return false;
        unik.add(key);
        return true;
      })
      .map((teksLengkap) => {
        const cocok = teksLengkap.match(/^(.+?)\s*\(([^()]+)\)$/);
        return {
          teksLengkap,
          nama: cocok ? cocok[1].trim() : teksLengkap,
          satuan: cocok ? cocok[2].trim() : ''
        };
      });
  }

  // // Modul: Saran Batas Hadir Form (Tanpa Memaksa Override Input Manual)
  saranBatasHadirForm(jamMulaiStr?: string, jamSelesaiStr?: string, jedaMenit: number = 60): string {
    const jamMulai = this.normalisasiJam(jamMulaiStr, '08:00');
    const jamSelesai = this.normalisasiJam(jamSelesaiStr, '14:00');
    const keMenit = (jam: string) => {
      const [h, m] = jam.split(':').map((n) => parseInt(n, 10) || 0);
      return h * 60 + m;
    };
    const dariMenit = (total: number) => {
      const clamped = Math.min(23 * 60 + 59, Math.max(0, Math.round(total)));
      const hh = Math.floor(clamped / 60);
      const mm = clamped % 60;
      return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    };

    const mMulai = keMenit(jamMulai);
    const mSelesai = keMenit(jamSelesai);
    if (mSelesai <= mMulai) return jamSelesai;
    const jeda = Math.max(0, Number(jedaMenit) || 0);
    if (jeda === 0) return jamSelesai;
    if (mSelesai - mMulai > jeda) return dariMenit(mSelesai - jeda);
    return dariMenit(mMulai + Math.floor((mSelesai - mMulai) / 2));
  }

  // // Modul: Perhitungan Batas Hadir Daring (Prioritas Mutlak Input Manual Petugas — Tanpa Potong Paksa 2 Jam)
  hitungBatasHadir(acara: Partial<ItemAcaraGPM>): string {
    const jamMulai = this.normalisasiJam(acara?.jam_mulai, '08:00');
    const jamSelesai = this.normalisasiJam(acara?.jam_selesai, '14:00');
    const keMenit = (jam: string) => {
      const [h, m] = jam.split(':').map((n) => parseInt(n, 10) || 0);
      return h * 60 + m;
    };

    const mMulai = keMenit(jamMulai);
    const mSelesai = keMenit(jamSelesai);
    const meta = this.ekstrakMetadataAcara(acara);
    const inputBatas = meta.batas_hadir || this.normalisasiJam(acara?.batas_hadir || '', '');
    if (inputBatas) {
      const mBatas = keMenit(inputBatas);
      if (mBatas > mMulai && mBatas <= mSelesai) return inputBatas;
    }
    return jamSelesai;
  }

  hitungStatusOperasional(acara: Partial<ItemAcaraGPM>, waktuSekarangMs: number = Date.now()): StatusOperasionalGPM {
    const kuotaMaks = Math.max(0, Number(acara?.kuota_maksimal) || 0);
    const terisi = Math.max(0, Number(acara?.antrean_terisi) || 0);
    const totalHadir = Math.max(0, Number(acara?.total_hadir) || 0);
    const totalHangus = Math.max(0, Number(acara?.total_hangus) || 0);
    const sisaKuota = Math.max(0, kuotaMaks - terisi);
    const persenTerisi = kuotaMaks > 0 ? Math.min(100, Math.round((terisi / kuotaMaks) * 100)) : 0;

    const meta = this.ekstrakMetadataAcara(acara);
    const modePendaftaran = meta.mode_pendaftaran;
    const infoModePendaftaran = this.ambilInfoModePendaftaran(modePendaftaran);
    const jamSelesaiNormal = this.normalisasiJam(acara?.jam_selesai, '14:00');
    const batasHadir = this.hitungBatasHadir(acara);
    const waktuMulaiMs = this.parseWaktuWITA(acara?.tanggal, acara?.jam_mulai, '08:00');
    const waktuSelesaiMs = this.parseWaktuWITA(acara?.tanggal, jamSelesaiNormal, '23:59');
    const waktuBatasHadirMs = this.parseWaktuWITA(acara?.tanggal, batasHadir, '23:59');
    const statusDB = String(acara?.status || 'Aktif').trim().toLowerCase();

    const lewatJadwal = waktuSelesaiMs > 0 && waktuSekarangMs >= waktuSelesaiMs;
    const sudahBerakhir = statusDB === 'selesai' || lewatJadwal;
    const punyaBatasDaringLebihAwal =
      modePendaftaran !== 'langsung' &&
      waktuBatasHadirMs > 0 &&
      waktuSelesaiMs > 0 &&
      waktuBatasHadirMs < waktuSelesaiMs;
    const lewatBatasHadir =
      !sudahBerakhir &&
      punyaBatasDaringLebihAwal &&
      waktuSekarangMs >= waktuBatasHadirMs;
    const kuotaPenuh = !sudahBerakhir && (kuotaMaks === 0 || sisaKuota <= 0);
    const sedangBerlangsung =
      !sudahBerakhir &&
      waktuMulaiMs > 0 &&
      waktuSekarangMs >= waktuMulaiMs &&
      waktuSekarangMs < waktuSelesaiMs;

    let kode: KodeStatusOperasionalGPM = 'Akan Datang';
    let label = '🔵 Pendaftaran Dibuka';
    let keteranganWaktu = waktuMulaiMs > waktuSekarangMs
      ? `Mulai dalam ${this.formatDurasiRingkas(waktuMulaiMs - waktuSekarangMs)}`
      : 'Jadwal aktif';

    if (sudahBerakhir) {
      kode = 'Selesai';
      label = lewatJadwal && statusDB === 'aktif' ? '🔒 Berakhir Otomatis' : '✓ Terlaksana / Selesai';
      keteranganWaktu = `Ditutup ${jamSelesaiNormal} WITA`;
    } else if (kuotaPenuh) {
      kode = 'Penuh';
      label = '🚫 Kuota Habis';
      keteranganWaktu = `Penuh (${terisi}/${kuotaMaks} antrean)`;
    } else if (lewatBatasHadir) {
      kode = 'Berlangsung';
      label = '🔄 Dialihkan ke Lokasi';
      keteranganWaktu = `Batas daring ${batasHadir} lewat • Tutup ${jamSelesaiNormal} WITA`;
    } else if (sedangBerlangsung) {
      kode = 'Berlangsung';
      label = '🟢 Sedang Berlangsung';
      keteranganWaktu = `Tutup dalam ${this.formatDurasiRingkas(waktuSelesaiMs - waktuSekarangMs)}`;
    }

    let labelAntusiasme = '📋 Terlaksana';
    let kelasAntusiasme: StatusOperasionalGPM['kelasAntusiasme'] = 'normal';
    if (persenTerisi >= 90) {
      labelAntusiasme = '🔥 Sangat Ramai';
      kelasAntusiasme = 'sangat-ramai';
    } else if (persenTerisi >= 65) {
      labelAntusiasme = '👥 Ramai';
      kelasAntusiasme = 'ramai';
    } else if (persenTerisi >= 30) {
      labelAntusiasme = '🙂 Cukup Ramai';
      kelasAntusiasme = 'cukup';
    } else if (terisi === 0) {
      labelAntusiasme = '📭 Belum Ada Pendaftar';
      kelasAntusiasme = 'sepi';
    }

    return {
      kode,
      label,
      bisaDaftar: !sudahBerakhir && !kuotaPenuh,
      bisaDaftarDaring: !sudahBerakhir && !kuotaPenuh && !lewatBatasHadir && modePendaftaran !== 'langsung',
      bisaDaftarLangsung: !sudahBerakhir && !kuotaPenuh,
      bisaVerifikasiQR: !sudahBerakhir,
      sudahBerakhir,
      lewatJadwal,
      punyaBatasDaringLebihAwal,
      lewatBatasHadir,
      batasHadir,
      waktuBatasHadirMs,
      modePendaftaran,
      infoModePendaftaran,
      kuotaPenuh,
      sedangBerlangsung,
      kuotaMaks,
      terisi,
      totalHadir,
      totalHangus,
      sisaKuota,
      persenTerisi,
      labelAntusiasme,
      kelasAntusiasme,
      keteranganWaktu,
      waktuMulaiMs,
      waktuSelesaiMs
    };
  }

  hitungJarakKm(lat1?: number, lng1?: number, lat2?: number, lng2?: number): number | null {
    const a1 = Number(lat1);
    const o1 = Number(lng1);
    const a2 = Number(lat2);
    const o2 = Number(lng2);
    if (![a1, o1, a2, o2].every(Number.isFinite)) return null;

    const R = 6371;
    const dLat = ((a2 - a1) * Math.PI) / 180;
    const dLng = ((o2 - o1) * Math.PI) / 180;
    const sinLat = Math.sin(dLat / 2);
    const sinLng = Math.sin(dLng / 2);
    const h =
      sinLat * sinLat +
      Math.cos((a1 * Math.PI) / 180) * Math.cos((a2 * Math.PI) / 180) * sinLng * sinLng;
    const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
    return Math.round(R * c * 10) / 10;
  }

  urutkanAcaraAktif(
    daftarAcara: ItemAcaraGPM[] = [],
    opsi: {
      modeUrutan?: ModeUrutanGPM;
      kecamatan?: string;
      posisiUser?: { lat: number; lng: number } | null;
      waktuSekarangMs?: number;
    } = {}
  ): AcaraGPMTeranalisis[] {
    const { modeUrutan = 'otomatis', kecamatan = 'Semua', posisiUser = null, waktuSekarangMs = Date.now() } = opsi;
    const kecFilter = String(kecamatan || 'Semua').toLowerCase();
    const skorTier: Record<KodeStatusOperasionalGPM, number> = {
      Berlangsung: 0,
      'Akan Datang': 1,
      Penuh: 2,
      Selesai: 3
    };

    const diperkaya: AcaraGPMTeranalisis[] = (Array.isArray(daftarAcara) ? daftarAcara : [])
      .map((acara) => {
        const statusOperasional = this.hitungStatusOperasional(acara, waktuSekarangMs);
        const jarakKm = posisiUser
          ? this.hitungJarakKm(posisiUser.lat, posisiUser.lng, acara.latitude, acara.longitude)
          : null;
        return { ...acara, statusOperasional, jarakKm };
      })
      .filter((acara) => {
        if (acara.statusOperasional.sudahBerakhir) return false;
        if (kecFilter !== 'semua' && String(acara.kecamatan || '').toLowerCase() !== kecFilter) {
          return false;
        }
        return true;
      });

    diperkaya.sort((a, b) => {
      const stA = a.statusOperasional;
      const stB = b.statusOperasional;

      if (stA.kuotaPenuh !== stB.kuotaPenuh) {
        return stA.kuotaPenuh ? 1 : -1;
      }

      if (modeUrutan === 'terdekat' && a.jarakKm !== null && a.jarakKm !== undefined && b.jarakKm !== null && b.jarakKm !== undefined) {
        if (a.jarakKm !== b.jarakKm) return a.jarakKm - b.jarakKm;
      } else if (modeUrutan === 'kuota-terbanyak') {
        if (stB.sisaKuota !== stA.sisaKuota) return stB.sisaKuota - stA.sisaKuota;
      } else {
        if (skorTier[stA.kode] !== skorTier[stB.kode]) {
          return skorTier[stA.kode] - skorTier[stB.kode];
        }
      }

      if (stA.waktuMulaiMs !== stB.waktuMulaiMs) {
        return stA.waktuMulaiMs - stB.waktuMulaiMs;
      }

      if (stB.sisaKuota !== stA.sisaKuota) {
        return stB.sisaKuota - stA.sisaKuota;
      }

      const dibuatA = new Date(a.dibuat_pada || 0).getTime();
      const dibuatB = new Date(b.dibuat_pada || 0).getTime();
      if (dibuatA !== dibuatB) return dibuatA - dibuatB;

      return String(a.nama_acara || '').localeCompare(String(b.nama_acara || ''), 'id-ID');
    });

    return diperkaya;
  }

  urutkanRiwayatSelesai(
    daftarSemuaAcara: ItemAcaraGPM[] = [],
    opsi: { kecamatan?: string; waktuSekarangMs?: number } = {}
  ): AcaraGPMTeranalisis[] {
    const { kecamatan = 'Semua', waktuSekarangMs = Date.now() } = opsi;
    const kecFilter = String(kecamatan || 'Semua').toLowerCase();

    return (Array.isArray(daftarSemuaAcara) ? daftarSemuaAcara : [])
      .map((acara) => ({
        ...acara,
        statusOperasional: this.hitungStatusOperasional(acara, waktuSekarangMs)
      }))
      .filter((acara) => {
        if (!acara.statusOperasional.sudahBerakhir) return false;
        if (kecFilter !== 'semua' && String(acara.kecamatan || '').toLowerCase() !== kecFilter) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const sB = b.statusOperasional.waktuSelesaiMs || 0;
        const sA = a.statusOperasional.waktuSelesaiMs || 0;
        if (sB !== sA) return sB - sA;
        return new Date(b.dibuat_pada || 0).getTime() - new Date(a.dibuat_pada || 0).getTime();
      });
  }

  ekstrakKecamatanUnik(daftarAcara: ItemAcaraGPM[] = []): string[] {
    const set = new Set<string>();
    (Array.isArray(daftarAcara) ? daftarAcara : []).forEach((a) => {
      const k = String(a?.kecamatan || '').trim();
      if (k) set.add(k);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id-ID'));
  }

  validasiFormAcaraBaru<T extends Partial<ItemAcaraGPM>>(form: T): T {
    if (!String(form?.nama_acara || '').trim()) {
      throw new Error('Nama acara GPM wajib diisi!');
    }
    if (!String(form?.lokasi || '').trim()) {
      throw new Error('Lokasi / alamat pelaksanaan GPM wajib diisi!');
    }
    if (!String(form?.tanggal || '').trim()) {
      throw new Error('Tanggal pelaksanaan GPM wajib diisi!');
    }

    const jamMulai = this.normalisasiJam(form.jam_mulai, '');
    const jamSelesai = this.normalisasiJam(form.jam_selesai, '');
    if (!jamMulai || !jamSelesai) {
      throw new Error('Format Jam Mulai dan Jam Selesai harus valid (contoh: 08:00 dan 16:00).');
    }

    const mulaiMs = this.parseWaktuWITA(form.tanggal, jamMulai);
    const selesaiMs = this.parseWaktuWITA(form.tanggal, jamSelesai);
    if (!mulaiMs || !selesaiMs) {
      throw new Error('Tanggal atau jam pelaksanaan tidak valid.');
    }
    if (selesaiMs <= mulaiMs) {
      throw new Error('Jam Selesai harus lebih akhir daripada Jam Mulai!');
    }
    if (selesaiMs <= Date.now()) {
      throw new Error('Jadwal selesai acara sudah berlalu! Pilih tanggal/jam yang masih akan berlangsung (WITA).');
    }

    const kuota = parseInt(String(form.kuota_maksimal || 0), 10);
    if (!Number.isFinite(kuota) || kuota < 1) {
      throw new Error('Kuota maksimal antrean minimal 1 orang.');
    }

    const modePendaftaranValid = ['online', 'keduanya', 'langsung'].includes(String(form.mode_pendaftaran || '').toLowerCase())
      ? (String(form.mode_pendaftaran).toLowerCase() as 'online' | 'keduanya' | 'langsung')
      : 'online';
    const modePenerimaValid = ['individu', 'keluarga'].includes(String(form.mode_penerima || '').toLowerCase())
      ? (String(form.mode_penerima).toLowerCase() as 'individu' | 'keluarga')
      : 'individu';

    let batasHadirValid: string | null = null;
    if (modePendaftaranValid !== 'langsung') {
      const rawBatas = String(form.batas_hadir || '').trim();
      if (rawBatas) {
        const jamBatas = this.normalisasiJam(rawBatas, '');
        const batasMs = jamBatas ? this.parseWaktuWITA(form.tanggal, jamBatas) : 0;
        if (!batasMs || batasMs <= mulaiMs || batasMs > selesaiMs) {
          throw new Error(`Batas Hadir Daring harus lebih dari Jam Mulai (${jamMulai}) dan maksimal sampai Jam Selesai (${jamSelesai}) WITA!`);
        }
        batasHadirValid = jamBatas;
      } else {
        batasHadirValid = jamSelesai;
      }
    }

    return {
      ...form,
      jam_mulai: jamMulai,
      jam_selesai: jamSelesai,
      batas_hadir: batasHadirValid,
      kuota_maksimal: kuota,
      mode_pendaftaran: modePendaftaranValid,
      mode_penerima: modePenerimaValid
    };
  }

  // // Modul: Validasi Ubah Kuota, Batas Hadir & Mode Pendaftaran Acara Aktif (Kabid & Superadmin)
  validasiPengaturanAcara(
    acara: Partial<ItemAcaraGPM>,
    perubahan: { kuota_maksimal?: number | string; batas_hadir?: string | null; mode_pendaftaran?: string } = {}
  ): { kuota_maksimal: number; batas_hadir: string | null; mode_pendaftaran: 'online' | 'keduanya' | 'langsung' } {
    const kuota = parseInt(String(perubahan?.kuota_maksimal ?? acara?.kuota_maksimal ?? 0), 10);
    if (!Number.isFinite(kuota) || kuota < 1) {
      throw new Error('Kuota maksimal antrean minimal 1 orang.');
    }

    const jamMulai = this.normalisasiJam(acara?.jam_mulai, '08:00');
    const jamSelesai = this.normalisasiJam(acara?.jam_selesai, '14:00');
    const mulaiMs = this.parseWaktuWITA(acara?.tanggal, jamMulai);
    const selesaiMs = this.parseWaktuWITA(acara?.tanggal, jamSelesai);

    const modeInput = String(perubahan?.mode_pendaftaran ?? acara?.mode_pendaftaran ?? 'keduanya').toLowerCase();
    const modePendaftaranValid = (['online', 'keduanya', 'langsung'].includes(modeInput)
      ? modeInput
      : 'keduanya') as 'online' | 'keduanya' | 'langsung';

    let batasHadirValid: string | null = null;
    if (modePendaftaranValid !== 'langsung') {
      const rawBatas = String(perubahan?.batas_hadir ?? '').trim();
      if (rawBatas) {
        const jamBatas = this.normalisasiJam(rawBatas, '');
        const batasMs = jamBatas ? this.parseWaktuWITA(acara?.tanggal, jamBatas) : 0;
        if (!batasMs || (mulaiMs && batasMs <= mulaiMs) || (selesaiMs && batasMs > selesaiMs)) {
          throw new Error(`Batas Hadir Daring harus lebih dari Jam Mulai (${jamMulai}) dan maksimal sampai Jam Selesai (${jamSelesai}) WITA!`);
        }
        batasHadirValid = jamBatas;
      } else {
        batasHadirValid = jamSelesai;
      }
    }

    return {
      kuota_maksimal: kuota,
      batas_hadir: batasHadirValid,
      mode_pendaftaran: modePendaftaranValid
    };
  }
}

export const jadwalGPMMobileService = new JadwalGPMMobileService();
