// ===================================================================================
// Modul Analisis & Penyaringan Harga Pangan Publik - Aplikasi Seluler (OOP)
// Fungsi: Menormalisasi satuan (terkunci per 1 unit Master Satuan), pencarian pintar
//         multi-kata & sinonim lokal, filter bertingkat 3 level (Kategori -> Kelompok
//         Induk -> Varian Komoditas), filter wilayah bertingkat (Kecamatan -> Pasar),
//         pengelompokan komoditas lintas pasar (Termurah -> Termahal), algoritma
//         popularitas "Paling Banyak Dicari", serta matriks perbandingan pasar dinamis.
// ===================================================================================

import type { ItemHargaPangan, StatistikKategori } from './HargaPanganService';
import type { ItemMasterKomoditas, ItemMasterPasar } from './MasterDataService';
import {
  pelacakPopularitasMobileService,
  type PelacakPopularitasMobileService
} from './PelacakPopularitasService';

export interface DeltaHarga {
  selisih: number;
  hargaLama: number | null;
  hargaBaru: number;
  namaPasar?: string;
  dicatatPada: string | null;
  keterangan?: string;
}

export interface PetaDeltaHarga {
  petaPasar: Map<string, DeltaHarga>;
  petaKomoditas: Map<string, DeltaHarga>;
}

export interface ItemPasarTersaring extends ItemHargaPangan {
  kelompok: string;
  kecamatanPasar: string;
  hargaStandar: number;
  labelStandar: string;
  perluKonversi: boolean;
  delta: DeltaHarga | null;
}

export interface GrupKomoditasAnalisis {
  id: string;
  kunci: string;
  kelompok: string;
  nama_komoditas: string;
  kategori: string;
  satuanUtama: string;
  labelStandar: string;
  jumlahDicari: number;
  skorPopularitas: number;
  totalDilihat: number;
  jumlahPasar: number;
  daftarPasarItem: ItemPasarTersaring[];
  pasarTermurah: ItemPasarTersaring;
  pasarTermahal: ItemPasarTersaring;
  hargaMin: number;
  hargaMax: number;
  hargaStandarMin: number;
  hargaStandarMax: number;
  hargaRataRata: number;
  hargaStandarRataRata: number;
  adaPerbedaanHarga: boolean;
  deltaTerbaru: DeltaHarga | null;
  tanggalPenetapanTerbaru: string;
  diperbaruiPadaTerbaru: string | null;
}

export interface ItemSemuaPasarAnalisis extends ItemPasarTersaring {
  jumlahDicari: number;
  skorPopularitas: number;
  totalDilihat: number;
  posisiPasar: 'termurah' | 'termahal' | 'tengah' | 'tunggal';
  grupKomoditas: GrupKomoditasAnalisis;
}

export interface KelompokIndukAnalisis {
  kelompok: string;
  kategori: string;
  jumlahVarian: number;
  jumlahData: number;
}

export interface SubVarianAnalisis {
  kunci: string;
  nama_komoditas: string;
  kelompok: string;
  satuan: string;
  hargaMin: number;
  jumlahPasar: number;
}

export interface KecamatanAktifAnalisis {
  kecamatan: string;
  daftarPasar: string[];
  jumlahPasar: number;
}

export interface PasarDiKecamatanAnalisis {
  nama_pasar: string;
  kecamatan: string;
}

export interface SelMatriksPasar {
  harga: number;
  satuan: string;
  hargaStandar: number;
  posisi: 'termurah' | 'termahal' | 'tengah' | 'tunggal';
  delta: DeltaHarga | null;
  item: ItemPasarTersaring;
}

export interface BarisMatriksPasar extends GrupKomoditasAnalisis {
  selPerPasar: Record<string, SelMatriksPasar>;
}

export interface HasilMatriksPerbandingan {
  daftarKolomPasar: string[];
  daftarKolomPasarMeta: PasarDiKecamatanAnalisis[];
  daftarBarisMatriks: BarisMatriksPasar[];
}

export type JenisUrutanHarga = 'termurah' | 'termahal' | 'terpopuler' | 'abjad';
export type ModeTampilanHarga = 'ringkasan' | 'matriks' | 'semua-pasar';

export class AnalisisHargaMobileService {
  private readonly pelacakPopularitas: PelacakPopularitasMobileService;
  private readonly kategoriBaku = ['Bahan Pokok', 'Hewani', 'Sayuran', 'Buah', 'Lainnya'];
  private readonly aturanSinonimLokal = [
    { cocok: ['medium'], tambah: 'biasa standar harian lokal rakyat' },
    { cocok: ['sphp'], tambah: 'bulog subsidi pemerintah murah biasa' },
    { cocok: ['premium'], tambah: 'super pulen kepala bagus kualitas atas' },
    { cocok: ['cabai', 'cabe'], tambah: 'rica lombok pedas' },
    { cocok: ['rica'], tambah: 'cabai cabe lombok pedas' },
    { cocok: ['minyakita'], tambah: 'minyak goreng subsidi pemerintah murah' },
    { cocok: ['curah'], tambah: 'biasa kiloan' },
    { cocok: ['terigu'], tambah: 'tepung gandum segitiga' },
    { cocok: ['telur'], tambah: 'baki ras ayam' },
    { cocok: ['gula'], tambah: 'putih kristal manis aren' },
    { cocok: ['ikan'], tambah: 'laut segar tongkol cakalang deho roa tuna' },
    { cocok: ['ayam'], tambah: 'daging potong ras broiler kampung' },
    { cocok: ['sapi'], tambah: 'daging segar murni paha' },
    { cocok: ['pisang'], tambah: 'goroho sepatu ambon' },
    { cocok: ['lemon cui'], tambah: 'jeruk nipis kalamansi dabu' }
  ];

  constructor(pelacakPopularitas: PelacakPopularitasMobileService = pelacakPopularitasMobileService) {
    this.pelacakPopularitas = pelacakPopularitas;
  }

  buatPetaMasterKomoditas(daftarMasterKomoditas: ItemMasterKomoditas[] = []): Map<string, ItemMasterKomoditas> {
    const peta = new Map<string, ItemMasterKomoditas>();
    (Array.isArray(daftarMasterKomoditas) ? daftarMasterKomoditas : []).forEach((mk) => {
      const kunci = this.kunciKomoditas(mk?.nama_komoditas);
      if (kunci) peta.set(kunci, mk);
    });
    return peta;
  }

  buatPetaPasarKeKecamatan(daftarPasarLengkap: ItemMasterPasar[] = []): Map<string, string> {
    const peta = new Map<string, string>();
    (Array.isArray(daftarPasarLengkap) ? daftarPasarLengkap : []).forEach((p) => {
      const nama = String(p?.nama_pasar || '').toLowerCase().trim();
      const kec = String(p?.kecamatan || '').trim();
      if (nama && kec) peta.set(nama, kec);
    });
    return peta;
  }

  ekstrakDaftarKecamatanAktif(
    daftarTerbit: ItemHargaPangan[] = [],
    daftarPasarLengkap: ItemMasterPasar[] = []
  ): KecamatanAktifAnalisis[] {
    const setPasarAktif = new Set(this.ekstrakDaftarPasarUnik(daftarTerbit).map((p) => p.toLowerCase()));
    const petaKec = new Map<string, Set<string>>();

    (Array.isArray(daftarPasarLengkap) ? daftarPasarLengkap : []).forEach((p) => {
      const namaPasar = String(p?.nama_pasar || '').trim();
      const kec = String(p?.kecamatan || '').trim();
      if (!namaPasar || !kec) return;
      if (setPasarAktif.size > 0 && !setPasarAktif.has(namaPasar.toLowerCase())) return;
      if (!petaKec.has(kec)) petaKec.set(kec, new Set<string>());
      petaKec.get(kec)!.add(namaPasar);
    });

    return Array.from(petaKec.entries())
      .map(([kecamatan, setPasar]) => ({
        kecamatan,
        daftarPasar: Array.from(setPasar).sort((a, b) => a.localeCompare(b, 'id-ID')),
        jumlahPasar: setPasar.size
      }))
      .sort((a, b) => a.kecamatan.localeCompare(b.kecamatan, 'id-ID'));
  }

  ekstrakPasarDiKecamatan(
    daftarTerbit: ItemHargaPangan[] = [],
    daftarPasarLengkap: ItemMasterPasar[] = [],
    kecamatanAktif: string = 'Semua'
  ): PasarDiKecamatanAnalisis[] {
    const daftarPasarAktif = this.ekstrakDaftarPasarUnik(daftarTerbit);
    const petaPasarKec = this.buatPetaPasarKeKecamatan(daftarPasarLengkap);
    const targetKec = String(kecamatanAktif || 'Semua').trim().toLowerCase();

    return daftarPasarAktif
      .map((namaPasar) => ({
        nama_pasar: namaPasar,
        kecamatan: petaPasarKec.get(namaPasar.toLowerCase()) || ''
      }))
      .filter((item) => {
        if (targetKec === 'semua') return true;
        return item.kecamatan.toLowerCase() === targetKec;
      })
      .sort((a, b) => a.nama_pasar.localeCompare(b.nama_pasar, 'id-ID'));
  }

  tentukanKelompokKomoditas(
    item: Partial<ItemHargaPangan>,
    petaMaster: Map<string, ItemMasterKomoditas> | null = null
  ): string {
    const nama = String(item?.nama_komoditas || '').trim();
    const kunci = this.kunciKomoditas(nama);
    const master = petaMaster?.get(kunci);
    if (master?.kelompok_komoditas && String(master.kelompok_komoditas).trim()) {
      return String(master.kelompok_komoditas).trim();
    }

    const rendah = nama.toLowerCase();
    if (!rendah) return 'Lainnya';
    if (rendah.includes('beras')) return 'Beras';
    if (rendah.includes('minyak')) return 'Minyak Goreng';
    if (rendah.includes('gula')) return 'Gula';
    if (rendah.includes('cabai') || rendah.includes('cabe') || rendah.includes('rica') || rendah.includes('lombok')) return 'Cabai';
    if (rendah.includes('bawang')) return 'Bawang';
    if (rendah.includes('telur')) return 'Telur';
    if (rendah.includes('daging') || rendah.includes('ayam') || rendah.includes('sapi')) return 'Daging';
    if (rendah.includes('ikan') || rendah.includes('tongkol') || rendah.includes('cakalang') || rendah.includes('tuna') || rendah.includes('deho') || rendah.includes('roa')) return 'Ikan';
    if (rendah.includes('tepung') || rendah.includes('terigu')) return 'Tepung';
    if (rendah.includes('pisang')) return 'Pisang';
    if (rendah.includes('jeruk') || rendah.includes('lemon')) return 'Jeruk';

    const kataPertama = nama.split(/\s+/)[0] || 'Lainnya';
    return kataPertama.charAt(0).toUpperCase() + kataPertama.slice(1).toLowerCase();
  }

  bangunTeksPencarian(
    item: Partial<ItemHargaPangan>,
    petaMaster: Map<string, ItemMasterKomoditas> | null = null,
    petaPasarKecamatan: Map<string, string> | null = null
  ): string {
    const nama = String(item?.nama_komoditas || '');
    const kunci = this.kunciKomoditas(nama);
    const master = petaMaster?.get(kunci);
    const kelompok = this.tentukanKelompokKomoditas(item, petaMaster);
    const kecPasar = petaPasarKecamatan?.get(String(item?.nama_pasar || '').toLowerCase().trim()) || '';
    const dasar = `${nama} ${kelompok} ${item?.kategori || ''} ${item?.nama_pasar || ''} ${kecPasar} ${master?.kata_kunci || ''}`.toLowerCase();

    const tambahanSinonim: string[] = [];
    this.aturanSinonimLokal.forEach((aturan) => {
      if (aturan.cocok.some((kata) => dasar.includes(kata))) {
        tambahanSinonim.push(aturan.tambah);
      }
    });

    return `${dasar} ${tambahanSinonim.join(' ')}`;
  }

  normalisasiSatuan(satuan?: string): string {
    if (!satuan) return '1 KG';
    const bersih = String(satuan).replace(/[/]+/g, '').trim();
    if (!bersih) return '1 KG';
    if (/^(1\s*)?(kg|kilogram)$/i.test(bersih)) return '1 KG';
    if (/^(1\s*)?(l|ltr|liter)$/i.test(bersih)) return '1 Liter';

    const cocokSatu = bersih.match(/^1\s+(.+)$/);
    if (cocokSatu) {
      const u = cocokSatu[1].trim();
      if (/^(kg|kilogram)$/i.test(u)) return '1 KG';
      if (/^(l|ltr|liter)$/i.test(u)) return '1 Liter';
      return `1 ${u.charAt(0).toUpperCase() + u.slice(1)}`;
    }

    if (!/^\d/.test(bersih)) {
      return `1 ${bersih.charAt(0).toUpperCase() + bersih.slice(1)}`;
    }
    return bersih;
  }

  hitungHargaStandar(harga: number, satuan?: string): { hargaStandar: number; labelStandar: string; perluKonversi: boolean } {
    const nominal = Math.round(Number(harga) || 0);
    const teksSatuan = this.normalisasiSatuan(satuan);
    return { hargaStandar: nominal, labelStandar: teksSatuan, perluKonversi: false };
  }

  kunciKomoditas(nama?: string): string {
    return String(nama || '').toLowerCase().replace(/\s+/g, ' ').trim();
  }

  kunciKomoditasPasar(namaKomoditas?: string, namaPasar?: string): string {
    return `${this.kunciKomoditas(namaKomoditas)}||${String(namaPasar || '').toLowerCase().trim()}`;
  }

  ekstrakDaftarPasarUnik(daftarTerbit: ItemHargaPangan[] = []): string[] {
    const setPasar = new Set<string>();
    (Array.isArray(daftarTerbit) ? daftarTerbit : []).forEach((item) => {
      const p = (item?.nama_pasar || '').trim();
      if (p) setPasar.add(p);
    });
    return Array.from(setPasar).sort((a, b) => a.localeCompare(b, 'id-ID'));
  }

  ambilPembaruanTerakhir(daftarTerbit: ItemHargaPangan[] = []): string {
    if (!Array.isArray(daftarTerbit) || daftarTerbit.length === 0) {
      return 'Belum ada data harga terbit';
    }

    let waktuTerbaruMs = 0;
    let tanggalTeksTerbaru = '';

    daftarTerbit.forEach((item) => {
      const kandidat = item?.diperbarui_pada || item?.dibuat_pada;
      if (kandidat) {
        const ms = new Date(kandidat).getTime();
        if (!Number.isNaN(ms) && ms > waktuTerbaruMs) {
          waktuTerbaruMs = ms;
          tanggalTeksTerbaru = item?.tanggal_penetapan || '';
        }
      } else if (!tanggalTeksTerbaru && item?.tanggal_penetapan) {
        tanggalTeksTerbaru = item.tanggal_penetapan;
      }
    });

    if (waktuTerbaruMs > 0) {
      const d = new Date(waktuTerbaruMs);
      const tgl = d.toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
      const jam = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
      return `${tgl} • ${jam} WITA`;
    }

    return tanggalTeksTerbaru || 'Data aktif dari basis data';
  }

  buatPetaDeltaTerbaru(daftarRiwayat: any[] = []): PetaDeltaHarga {
    const petaPasar = new Map<string, DeltaHarga>();
    const petaKomoditas = new Map<string, DeltaHarga>();

    if (!Array.isArray(daftarRiwayat)) return { petaPasar, petaKomoditas };

    const terurut = [...daftarRiwayat].sort(
      (a, b) => new Date(b.dicatat_pada || 0).getTime() - new Date(a.dicatat_pada || 0).getTime()
    );

    terurut.forEach((row) => {
      const kPasar = this.kunciKomoditasPasar(row.nama_komoditas, row.nama_pasar);
      if (!petaPasar.has(kPasar)) {
        petaPasar.set(kPasar, {
          selisih: Number(row.selisih) || 0,
          hargaLama: row.harga_lama !== null && row.harga_lama !== undefined ? Number(row.harga_lama) : null,
          hargaBaru: Number(row.harga_baru) || 0,
          dicatatPada: row.dicatat_pada || null,
          keterangan: row.keterangan || ''
        });
      }

      const kKom = this.kunciKomoditas(row.nama_komoditas);
      if (!petaKomoditas.has(kKom)) {
        petaKomoditas.set(kKom, {
          selisih: Number(row.selisih) || 0,
          hargaLama: row.harga_lama !== null && row.harga_lama !== undefined ? Number(row.harga_lama) : null,
          hargaBaru: Number(row.harga_baru) || 0,
          namaPasar: row.nama_pasar || '',
          dicatatPada: row.dicatat_pada || null
        });
      }
    });

    return { petaPasar, petaKomoditas };
  }

  hitungStatistikKategori(
    daftarTerbit: ItemHargaPangan[] = [],
    pasarTerpilih: string[] = [],
    modeTampilan: ModeTampilanHarga = 'ringkasan',
    kecamatanAktif: string = 'Semua',
    petaPasarKecamatan: Map<string, string> | null = null
  ): StatistikKategori {
    const hitungan: StatistikKategori = {
      Semua: 0,
      'Bahan Pokok': 0,
      Hewani: 0,
      Sayuran: 0,
      Buah: 0,
      Lainnya: 0
    };

    const tersaring = this.saringBarisDasar(daftarTerbit, {
      kategori: 'Semua',
      kelompokAktif: 'Semua',
      varianAktif: 'Semua',
      pencarian: '',
      kecamatanAktif,
      pasarTerpilih,
      petaPasarKecamatan
    });

    if (modeTampilan === 'ringkasan' || modeTampilan === 'matriks') {
      const unik = new Map<string, string>();
      tersaring.forEach((item) => {
        const k = this.kunciKomoditas(item.nama_komoditas);
        if (!unik.has(k)) unik.set(k, item.kategori || 'Lainnya');
      });
      hitungan.Semua = unik.size;
      unik.forEach((kat) => {
        const cocok = this.kategoriBaku.find((b) => b.toLowerCase() === String(kat).toLowerCase());
        if (cocok) hitungan[cocok] += 1;
        else hitungan.Lainnya += 1;
      });
    } else {
      hitungan.Semua = tersaring.length;
      tersaring.forEach((item) => {
        const kat = item.kategori || 'Lainnya';
        const cocok = this.kategoriBaku.find((b) => b.toLowerCase() === String(kat).toLowerCase());
        if (cocok) hitungan[cocok] += 1;
        else hitungan.Lainnya += 1;
      });
    }

    return hitungan;
  }

  saringBarisDasar(
    daftarTerbit: ItemHargaPangan[] = [],
    opsi: {
      kategori?: string;
      pencarian?: string;
      kecamatanAktif?: string;
      pasarTerpilih?: string[];
      kelompokAktif?: string;
      varianAktif?: string;
      petaMaster?: Map<string, ItemMasterKomoditas> | null;
      petaPasarKecamatan?: Map<string, string> | null;
    } = {}
  ): ItemHargaPangan[] {
    const {
      kategori = 'Semua',
      pencarian = '',
      kecamatanAktif = 'Semua',
      pasarTerpilih = [],
      kelompokAktif = 'Semua',
      varianAktif = 'Semua',
      petaMaster = null,
      petaPasarKecamatan = null
    } = opsi;
    const setPasar = new Set((pasarTerpilih || []).map((p) => String(p || '').toLowerCase().trim()));
    const kecFilter = String(kecamatanAktif || 'Semua').toLowerCase().trim();
    const tokenCari = String(pencarian || '')
      .toLowerCase()
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    const katFilter = String(kategori || 'Semua').toLowerCase().trim();
    const kelFilter = String(kelompokAktif || 'Semua').toLowerCase().trim();
    const varFilter = String(varianAktif || 'Semua').toLowerCase().trim();

    return (Array.isArray(daftarTerbit) ? daftarTerbit : []).filter((item) => {
      const namaPasarLower = String(item?.nama_pasar || '').toLowerCase().trim();
      if (kecFilter !== 'semua' && petaPasarKecamatan) {
        const kecItem = String(petaPasarKecamatan.get(namaPasarLower) || '').toLowerCase().trim();
        if (kecItem !== kecFilter) return false;
      }
      if (setPasar.size > 0 && !setPasar.has(namaPasarLower)) return false;
      if (katFilter !== 'semua') {
        const katItem = (item?.kategori || 'Lainnya').toLowerCase();
        if (katFilter === 'lainnya') {
          if (['bahan pokok', 'hewani', 'sayuran', 'buah'].includes(katItem)) return false;
        } else if (katItem !== katFilter) {
          return false;
        }
      }
      if (kelFilter !== 'semua') {
        const kelItem = this.tentukanKelompokKomoditas(item, petaMaster).toLowerCase();
        if (kelItem !== kelFilter) return false;
      }
      if (varFilter !== 'semua') {
        if (this.kunciKomoditas(item?.nama_komoditas) !== varFilter) return false;
      }
      if (tokenCari.length > 0) {
        const teksGabungan = this.bangunTeksPencarian(item, petaMaster, petaPasarKecamatan);
        if (!tokenCari.every((token) => teksGabungan.includes(token))) return false;
      }
      return true;
    });
  }

  ekstrakKelompokInduk(
    daftarTerbit: ItemHargaPangan[] = [],
    opsi: {
      kategori?: string;
      kecamatanAktif?: string;
      pasarTerpilih?: string[];
      petaMaster?: Map<string, ItemMasterKomoditas> | null;
      petaPasarKecamatan?: Map<string, string> | null;
    } = {}
  ): KelompokIndukAnalisis[] {
    const { kategori = 'Semua', kecamatanAktif = 'Semua', pasarTerpilih = [], petaMaster = null, petaPasarKecamatan = null } = opsi;
    const baris = this.saringBarisDasar(daftarTerbit, {
      kategori,
      kecamatanAktif,
      pasarTerpilih,
      kelompokAktif: 'Semua',
      varianAktif: 'Semua',
      pencarian: '',
      petaMaster,
      petaPasarKecamatan
    });

    const petaKelompok = new Map<string, { kelompok: string; kategori: string; varianSet: Set<string>; jumlahData: number }>();
    baris.forEach((item) => {
      const kelompok = this.tentukanKelompokKomoditas(item, petaMaster);
      const kunciVar = this.kunciKomoditas(item?.nama_komoditas);
      if (!petaKelompok.has(kelompok)) {
        petaKelompok.set(kelompok, {
          kelompok,
          kategori: item?.kategori || 'Bahan Pokok',
          varianSet: new Set([kunciVar]),
          jumlahData: 1
        });
      } else {
        const entri = petaKelompok.get(kelompok)!;
        entri.varianSet.add(kunciVar);
        entri.jumlahData += 1;
      }
    });

    return Array.from(petaKelompok.values())
      .map((e) => ({
        kelompok: e.kelompok,
        kategori: e.kategori,
        jumlahVarian: e.varianSet.size,
        jumlahData: e.jumlahData
      }))
      .sort((a, b) => a.kelompok.localeCompare(b.kelompok, 'id-ID'));
  }

  ekstrakSubVarian(
    daftarTerbit: ItemHargaPangan[] = [],
    opsi: {
      kategori?: string;
      pencarian?: string;
      kecamatanAktif?: string;
      pasarTerpilih?: string[];
      kelompokAktif?: string;
      petaMaster?: Map<string, ItemMasterKomoditas> | null;
      petaPasarKecamatan?: Map<string, string> | null;
    } = {}
  ): SubVarianAnalisis[] {
    const {
      kategori = 'Semua',
      pencarian = '',
      kecamatanAktif = 'Semua',
      pasarTerpilih = [],
      kelompokAktif = 'Semua',
      petaMaster = null,
      petaPasarKecamatan = null
    } = opsi;
    const baris = this.saringBarisDasar(daftarTerbit, {
      kategori,
      pencarian,
      kecamatanAktif,
      pasarTerpilih,
      kelompokAktif,
      varianAktif: 'Semua',
      petaMaster,
      petaPasarKecamatan
    });

    const petaVarian = new Map<
      string,
      { kunci: string; nama_komoditas: string; kelompok: string; satuan: string; hargaMin: number; pasarSet: Set<string> }
    >();
    baris.forEach((item) => {
      const kunci = this.kunciKomoditas(item?.nama_komoditas);
      if (!kunci) return;
      const harga = Number(item?.harga) || 0;
      const satuan = this.normalisasiSatuan(item?.satuan);
      const kelompok = this.tentukanKelompokKomoditas(item, petaMaster);
      const pasar = String(item?.nama_pasar || '').trim();

      if (!petaVarian.has(kunci)) {
        petaVarian.set(kunci, {
          kunci,
          nama_komoditas: item.nama_komoditas,
          kelompok,
          satuan,
          hargaMin: harga,
          pasarSet: new Set(pasar ? [pasar] : [])
        });
      } else {
        const entri = petaVarian.get(kunci)!;
        if (harga > 0 && (entri.hargaMin === 0 || harga < entri.hargaMin)) {
          entri.hargaMin = harga;
        }
        if (pasar) entri.pasarSet.add(pasar);
      }
    });

    return Array.from(petaVarian.values())
      .map((e) => ({
        kunci: e.kunci,
        nama_komoditas: e.nama_komoditas,
        kelompok: e.kelompok,
        satuan: e.satuan,
        hargaMin: e.hargaMin,
        jumlahPasar: e.pasarSet.size
      }))
      .sort((a, b) => {
        if (a.hargaMin !== b.hargaMin) return a.hargaMin - b.hargaMin;
        return a.nama_komoditas.localeCompare(b.nama_komoditas, 'id-ID');
      });
  }

  kelompokkanPerKomoditas(
    daftarTerbit: ItemHargaPangan[] = [],
    opsi: {
      kategori?: string;
      pencarian?: string;
      kecamatanAktif?: string;
      pasarTerpilih?: string[];
      kelompokAktif?: string;
      varianAktif?: string;
      urutkan?: JenisUrutanHarga;
      petaDelta?: PetaDeltaHarga | null;
      petaMaster?: Map<string, ItemMasterKomoditas> | null;
      petaPasarKecamatan?: Map<string, string> | null;
    } = {}
  ): GrupKomoditasAnalisis[] {
    const {
      kategori = 'Semua',
      pencarian = '',
      kecamatanAktif = 'Semua',
      pasarTerpilih = [],
      kelompokAktif = 'Semua',
      varianAktif = 'Semua',
      urutkan = 'termurah',
      petaDelta = null,
      petaMaster = null,
      petaPasarKecamatan = null
    } = opsi;
    const barisTersaring = this.saringBarisDasar(daftarTerbit, {
      kategori,
      pencarian,
      kecamatanAktif,
      pasarTerpilih,
      kelompokAktif,
      varianAktif,
      petaMaster,
      petaPasarKecamatan
    });
    const grupMap = new Map<
      string,
      { kunci: string; kelompok: string; nama_komoditas: string; kategori: string; daftarPasarItem: ItemPasarTersaring[] }
    >();

    barisTersaring.forEach((item) => {
      const kunci = this.kunciKomoditas(item.nama_komoditas);
      const satuanRapi = this.normalisasiSatuan(item.satuan);
      const norm = this.hitungHargaStandar(item.harga, satuanRapi);
      const deltaItem = petaDelta?.petaPasar?.get(this.kunciKomoditasPasar(item.nama_komoditas, item.nama_pasar)) || null;
      const kelompok = this.tentukanKelompokKomoditas(item, petaMaster);
      const kecamatanPasar = petaPasarKecamatan?.get(String(item.nama_pasar || '').toLowerCase().trim()) || '';

      const entri: ItemPasarTersaring = {
        ...item,
        kelompok,
        kecamatanPasar,
        harga: Number(item.harga) || 0,
        satuan: satuanRapi,
        hargaStandar: norm.hargaStandar,
        labelStandar: norm.labelStandar,
        perluKonversi: norm.perluKonversi,
        delta: deltaItem
      };

      if (!grupMap.has(kunci)) {
        grupMap.set(kunci, {
          kunci,
          kelompok,
          nama_komoditas: item.nama_komoditas,
          kategori: item.kategori || 'Bahan Pokok',
          daftarPasarItem: [entri]
        });
      } else {
        grupMap.get(kunci)!.daftarPasarItem.push(entri);
      }
    });

    const hasil: GrupKomoditasAnalisis[] = Array.from(grupMap.values()).map((grup) => {
      const pasarTerurut = [...grup.daftarPasarItem].sort((a, b) => {
        if (a.hargaStandar !== b.hargaStandar) return a.hargaStandar - b.hargaStandar;
        return a.harga - b.harga;
      });

      const termurah = pasarTerurut[0];
      const termahal = pasarTerurut[pasarTerurut.length - 1];
      const rataStandar = Math.round(pasarTerurut.reduce((acc, p) => acc + p.hargaStandar, 0) / pasarTerurut.length);
      const rataAsli = Math.round(pasarTerurut.reduce((acc, p) => acc + p.harga, 0) / pasarTerurut.length);
      const metrikPop = this.pelacakPopularitas.hitungMetrikPopularitas(grup.nama_komoditas, pasarTerurut);

      const terbaruItem = [...pasarTerurut].sort(
        (a, b) => new Date(b.diperbarui_pada || b.dibuat_pada || 0).getTime() -
          new Date(a.diperbarui_pada || a.dibuat_pada || 0).getTime()
      )[0];

      const deltaKandidat = pasarTerurut
        .map((p) => p.delta)
        .filter((d): d is DeltaHarga => Boolean(d))
        .sort((a, b) => new Date(b.dicatatPada || 0).getTime() - new Date(a.dicatatPada || 0).getTime());

      const deltaTerbaru = deltaKandidat[0] || petaDelta?.petaKomoditas?.get(grup.kunci) || null;
      const adaPerbedaanHarga = pasarTerurut.length > 1 && termurah.hargaStandar !== termahal.hargaStandar;

      return {
        id: String(termurah.id || grup.kunci),
        kunci: grup.kunci,
        kelompok: grup.kelompok,
        nama_komoditas: grup.nama_komoditas,
        kategori: grup.kategori,
        satuanUtama: termurah.satuan,
        labelStandar: termurah.labelStandar,
        jumlahDicari: metrikPop.jumlahDicari,
        skorPopularitas: metrikPop.skorPopularitas,
        totalDilihat: metrikPop.jumlahDicari,
        jumlahPasar: pasarTerurut.length,
        daftarPasarItem: pasarTerurut,
        pasarTermurah: termurah,
        pasarTermahal: termahal,
        hargaMin: termurah.harga,
        hargaMax: termahal.harga,
        hargaStandarMin: termurah.hargaStandar,
        hargaStandarMax: termahal.hargaStandar,
        hargaRataRata: rataAsli,
        hargaStandarRataRata: rataStandar,
        adaPerbedaanHarga,
        deltaTerbaru,
        tanggalPenetapanTerbaru: terbaruItem?.tanggal_penetapan || '-',
        diperbaruiPadaTerbaru: terbaruItem?.diperbarui_pada || terbaruItem?.dibuat_pada || null
      };
    });

    hasil.sort((a, b) => {
      if (urutkan === 'termahal') {
        if (a.hargaStandarMax !== b.hargaStandarMax) return b.hargaStandarMax - a.hargaStandarMax;
        return a.nama_komoditas.localeCompare(b.nama_komoditas, 'id-ID');
      }
      if (urutkan === 'terpopuler') {
        if (b.skorPopularitas !== a.skorPopularitas) return b.skorPopularitas - a.skorPopularitas;
        if (b.jumlahDicari !== a.jumlahDicari) return b.jumlahDicari - a.jumlahDicari;
        if (a.hargaStandarMin !== b.hargaStandarMin) return a.hargaStandarMin - b.hargaStandarMin;
        return a.nama_komoditas.localeCompare(b.nama_komoditas, 'id-ID');
      }
      if (urutkan === 'abjad') {
        return a.nama_komoditas.localeCompare(b.nama_komoditas, 'id-ID');
      }
      // Default ('termurah')
      if (a.hargaStandarMin !== b.hargaStandarMin) return a.hargaStandarMin - b.hargaStandarMin;
      return a.nama_komoditas.localeCompare(b.nama_komoditas, 'id-ID');
    });

    return hasil;
  }

  susunDaftarSemuaPasar(
    daftarTerbit: ItemHargaPangan[] = [],
    opsi: {
      kategori?: string;
      pencarian?: string;
      kecamatanAktif?: string;
      pasarTerpilih?: string[];
      kelompokAktif?: string;
      varianAktif?: string;
      urutkan?: JenisUrutanHarga;
      petaDelta?: PetaDeltaHarga | null;
      petaMaster?: Map<string, ItemMasterKomoditas> | null;
      petaPasarKecamatan?: Map<string, string> | null;
    } = {}
  ): ItemSemuaPasarAnalisis[] {
    const {
      kategori = 'Semua',
      pencarian = '',
      kecamatanAktif = 'Semua',
      pasarTerpilih = [],
      kelompokAktif = 'Semua',
      varianAktif = 'Semua',
      urutkan = 'termurah',
      petaDelta = null,
      petaMaster = null,
      petaPasarKecamatan = null
    } = opsi;
    const grupList = this.kelompokkanPerKomoditas(daftarTerbit, {
      kategori,
      pencarian,
      kecamatanAktif,
      pasarTerpilih,
      kelompokAktif,
      varianAktif,
      urutkan: 'termurah',
      petaDelta,
      petaMaster,
      petaPasarKecamatan
    });

    const datar: ItemSemuaPasarAnalisis[] = [];
    grupList.forEach((grup) => {
      grup.daftarPasarItem.forEach((item) => {
        let posisiPasar: 'termurah' | 'termahal' | 'tengah' | 'tunggal' = 'tunggal';
        if (grup.jumlahPasar > 1 && grup.adaPerbedaanHarga) {
          if (item.hargaStandar === grup.hargaStandarMin) posisiPasar = 'termurah';
          else if (item.hargaStandar === grup.hargaStandarMax) posisiPasar = 'termahal';
          else posisiPasar = 'tengah';
        }
        datar.push({
          ...item,
          kelompok: grup.kelompok,
          jumlahDicari: grup.jumlahDicari,
          skorPopularitas: grup.skorPopularitas,
          totalDilihat: grup.jumlahDicari,
          posisiPasar,
          grupKomoditas: grup
        });
      });
    });

    datar.sort((a, b) => {
      if (urutkan === 'termahal') {
        if (a.hargaStandar !== b.hargaStandar) return b.hargaStandar - a.hargaStandar;
        return a.nama_komoditas.localeCompare(b.nama_komoditas, 'id-ID');
      }
      if (urutkan === 'terpopuler') {
        if (b.skorPopularitas !== a.skorPopularitas) return b.skorPopularitas - a.skorPopularitas;
        if (b.jumlahDicari !== a.jumlahDicari) return b.jumlahDicari - a.jumlahDicari;
        return a.hargaStandar - b.hargaStandar;
      }
      if (urutkan === 'abjad') {
        const cmp = a.nama_komoditas.localeCompare(b.nama_komoditas, 'id-ID');
        return cmp !== 0 ? cmp : a.hargaStandar - b.hargaStandar;
      }
      if (a.hargaStandar !== b.hargaStandar) return a.hargaStandar - b.hargaStandar;
      return a.nama_komoditas.localeCompare(b.nama_komoditas, 'id-ID');
    });

    return datar;
  }

  susunMatriksPerbandinganPasar(
    daftarTerbit: ItemHargaPangan[] = [],
    opsi: {
      kategori?: string;
      pencarian?: string;
      kecamatanAktif?: string;
      pasarTerpilih?: string[];
      kelompokAktif?: string;
      varianAktif?: string;
      urutkan?: JenisUrutanHarga;
      petaDelta?: PetaDeltaHarga | null;
      petaMaster?: Map<string, ItemMasterKomoditas> | null;
      petaPasarKecamatan?: Map<string, string> | null;
    } = {}
  ): HasilMatriksPerbandingan {
    const {
      kategori = 'Semua',
      pencarian = '',
      kecamatanAktif = 'Semua',
      pasarTerpilih = [],
      kelompokAktif = 'Semua',
      varianAktif = 'Semua',
      urutkan = 'termurah',
      petaDelta = null,
      petaMaster = null,
      petaPasarKecamatan = null
    } = opsi;
    const grupList = this.kelompokkanPerKomoditas(daftarTerbit, {
      kategori,
      pencarian,
      kecamatanAktif,
      pasarTerpilih,
      kelompokAktif,
      varianAktif,
      urutkan,
      petaDelta,
      petaMaster,
      petaPasarKecamatan
    });

    let daftarKolomPasar: string[] = [];
    if (Array.isArray(pasarTerpilih) && pasarTerpilih.length > 0) {
      daftarKolomPasar = [...pasarTerpilih].sort((a, b) => a.localeCompare(b, 'id-ID'));
    } else {
      const setPasar = new Set<string>();
      grupList.forEach((g) => {
        g.daftarPasarItem.forEach((p) => {
          if (p?.nama_pasar) setPasar.add(p.nama_pasar);
        });
      });
      daftarKolomPasar =
        setPasar.size > 0
          ? Array.from(setPasar).sort((a, b) => a.localeCompare(b, 'id-ID'))
          : this.ekstrakDaftarPasarUnik(daftarTerbit);
    }

    const daftarKolomPasarMeta: PasarDiKecamatanAnalisis[] = daftarKolomPasar.map((namaPasar) => ({
      nama_pasar: namaPasar,
      kecamatan: petaPasarKecamatan?.get(namaPasar.toLowerCase().trim()) || ''
    }));

    const daftarBarisMatriks: BarisMatriksPasar[] = grupList.map((grup) => {
      const selPerPasar: Record<string, SelMatriksPasar> = {};
      grup.daftarPasarItem.forEach((item) => {
        const namaPasar = item.nama_pasar;
        if (!namaPasar) return;
        let posisi: 'termurah' | 'termahal' | 'tengah' | 'tunggal' = 'tunggal';
        if (grup.jumlahPasar > 1 && grup.adaPerbedaanHarga) {
          if (item.hargaStandar === grup.hargaStandarMin) posisi = 'termurah';
          else if (item.hargaStandar === grup.hargaStandarMax) posisi = 'termahal';
          else posisi = 'tengah';
        }
        const sudahAda = selPerPasar[namaPasar];
        const waktuBaru = new Date(item.diperbarui_pada || item.dibuat_pada || 0).getTime();
        const waktuLama = sudahAda
          ? new Date(sudahAda.item.diperbarui_pada || sudahAda.item.dibuat_pada || 0).getTime()
          : -1;
        if (!sudahAda || waktuBaru >= waktuLama) {
          selPerPasar[namaPasar] = {
            harga: item.harga,
            satuan: item.satuan,
            hargaStandar: item.hargaStandar,
            posisi,
            delta: item.delta,
            item
          };
        }
      });

      return {
        ...grup,
        selPerPasar
      };
    });

    return {
      daftarKolomPasar,
      daftarKolomPasarMeta,
      daftarBarisMatriks
    };
  }

  formatRupiah(angka: number): string {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0
    }).format(Number(angka) || 0).replace('IDR', 'Rp');
  }

  formatTanggalRingkas(isoString?: string | null): string {
    if (!isoString) return '-';
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return String(isoString);
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  formatTanggalWaktu(isoString?: string | null): string {
    if (!isoString) return '-';
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return String(isoString);
    return d.toLocaleString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }
}

export const analisisHargaMobileService = new AnalisisHargaMobileService();
