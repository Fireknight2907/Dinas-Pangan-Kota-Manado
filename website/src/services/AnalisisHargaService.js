// ===================================================================================
// Modul Analisis & Penyaringan Harga Pangan Publik (OOP)
// Fungsi: Menormalisasi satuan (terkunci per 1 unit Master Satuan), pencarian pintar
//         multi-kata & sinonim lokal, filter bertingkat 3 level (Kategori -> Kelompok
//         Induk -> Varian Komoditas), filter wilayah bertingkat (Kecamatan -> Pasar),
//         pengelompokan komoditas lintas pasar (Termurah -> Termahal), algoritma
//         popularitas "Paling Banyak Dicari", serta matriks perbandingan pasar dinamis.
// ===================================================================================

import { pelacakPopularitasService } from './PelacakPopularitasService.js';

export class AnalisisHargaService {
    constructor(pelacakPopularitas = pelacakPopularitasService) {
        this.pelacakPopularitas = pelacakPopularitas;
        this.kategoriBaku = ['Bahan Pokok', 'Hewani', 'Sayuran', 'Buah', 'Lainnya'];
        // Kamus sinonim lokal Kota Manado & istilah umum masyarakat untuk pencarian pintar
        this.aturanSinonimLokal = [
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
    }

    // Membangun peta cepat Master Komoditas (induk, sinonim, satuan bawaan)
    buatPetaMasterKomoditas(daftarMasterKomoditas = []) {
        const peta = new Map();
        (Array.isArray(daftarMasterKomoditas) ? daftarMasterKomoditas : []).forEach((mk) => {
            const kunci = this.kunciKomoditas(mk?.nama_komoditas);
            if (kunci) peta.set(kunci, mk);
        });
        return peta;
    }

    // Membangun peta nama pasar (lowercase) -> nama kecamatan resmi dari Master Pasar
    buatPetaPasarKeKecamatan(daftarPasarLengkap = []) {
        const peta = new Map();
        (Array.isArray(daftarPasarLengkap) ? daftarPasarLengkap : []).forEach((p) => {
            const nama = String(p?.nama_pasar || '').toLowerCase().trim();
            const kec = String(p?.kecamatan || '').trim();
            if (nama && kec) peta.set(nama, kec);
        });
        return peta;
    }

    // Mengekstrak daftar kecamatan aktif yang memiliki pasar terverifikasi
    ekstrakDaftarKecamatanAktif(daftarTerbit = [], daftarPasarLengkap = []) {
        const setPasarAktif = new Set(this.ekstrakDaftarPasarUnik(daftarTerbit).map((p) => p.toLowerCase()));
        const petaKec = new Map();

        (Array.isArray(daftarPasarLengkap) ? daftarPasarLengkap : []).forEach((p) => {
            const namaPasar = String(p?.nama_pasar || '').trim();
            const kec = String(p?.kecamatan || '').trim();
            if (!namaPasar || !kec) return;
            if (setPasarAktif.size > 0 && !setPasarAktif.has(namaPasar.toLowerCase())) return;
            if (!petaKec.has(kec)) {
                petaKec.set(kec, new Set());
            }
            petaKec.get(kec).add(namaPasar);
        });

        return Array.from(petaKec.entries())
            .map(([kecamatan, setPasar]) => ({
                kecamatan,
                daftarPasar: Array.from(setPasar).sort((a, b) => a.localeCompare(b, 'id-ID')),
                jumlahPasar: setPasar.size
            }))
            .sort((a, b) => a.kecamatan.localeCompare(b.kecamatan, 'id-ID'));
    }

    // Mengekstrak pasar yang tersedia HANYA pada kecamatan terpilih (cascading Kecamatan -> Pasar)
    ekstrakPasarDiKecamatan(daftarTerbit = [], daftarPasarLengkap = [], kecamatanAktif = 'Semua') {
        const daftarPasarAktif = this.ekstrakDaftarPasarUnik(daftarTerbit);
        const petaPasarKec = this.buatPetaPasarKeKecamatan(daftarPasarLengkap);
        const targetKec = String(kecamatanAktif || 'Semua').trim().toLowerCase();

        const daftar = daftarPasarAktif
            .map((namaPasar) => ({
                nama_pasar: namaPasar,
                kecamatan: petaPasarKec.get(namaPasar.toLowerCase()) || ''
            }))
            .filter((item) => {
                if (targetKec === 'semua') return true;
                return item.kecamatan.toLowerCase() === targetKec;
            });

        return daftar.sort((a, b) => a.nama_pasar.localeCompare(b.nama_pasar, 'id-ID'));
    }

    // Menentukan komoditas induk (kelompok) untuk dropdown Level 2
    tentukanKelompokKomoditas(item, petaMaster = null) {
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

    // Membangun teks indeks gabungan (nama + induk + kategori + pasar + sinonim DB + sinonim lokal)
    bangunTeksPencarian(item, petaMaster = null, petaPasarKecamatan = null) {
        const nama = String(item?.nama_komoditas || '');
        const kunci = this.kunciKomoditas(nama);
        const master = petaMaster?.get(kunci);
        const kelompok = this.tentukanKelompokKomoditas(item, petaMaster);
        const kecPasar = petaPasarKecamatan?.get(String(item?.nama_pasar || '').toLowerCase().trim()) || '';
        const dasar = `${nama} ${kelompok} ${item?.kategori || ''} ${item?.nama_pasar || ''} ${kecPasar} ${master?.kata_kunci || ''}`.toLowerCase();

        const tambahanSinonim = [];
        this.aturanSinonimLokal.forEach((aturan) => {
            if (aturan.cocok.some((kata) => dasar.includes(kata))) {
                tambahanSinonim.push(aturan.tambah);
            }
        });

        return `${dasar} ${tambahanSinonim.join(' ')}`;
    }

    // Menormalisasi penulisan satuan agar seragam dan terkunci per 1 unit (1 KG, 1 Liter, 1 Baki, dst.)
    normalisasiSatuan(satuan) {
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

    // Harga standar langsung menggunakan harga resmi per 1 satuan Master Satuan Admin
    hitungHargaStandar(harga, satuan) {
        const nominal = Math.round(Number(harga) || 0);
        const teksSatuan = this.normalisasiSatuan(satuan);
        return {
            hargaStandar: nominal,
            labelStandar: teksSatuan,
            perluKonversi: false
        };
    }

    // Kunci unik nama komoditas untuk pengelompokan lintas pasar
    kunciKomoditas(nama) {
        return String(nama || '').toLowerCase().replace(/\s+/g, ' ').trim();
    }

    // Kunci unik pasangan komoditas + pasar untuk memetakan riwayat perubahan harga
    kunciKomoditasPasar(namaKomoditas, namaPasar) {
        return `${this.kunciKomoditas(namaKomoditas)}||${String(namaPasar || '').toLowerCase().trim()}`;
    }

    // Mengekstrak daftar pasar unik murni dari data harga pangan yang ada di DB
    ekstrakDaftarPasarUnik(daftarTerbit = []) {
        const setPasar = new Set();
        (Array.isArray(daftarTerbit) ? daftarTerbit : []).forEach((item) => {
            const p = (item?.nama_pasar || '').trim();
            if (p) setPasar.add(p);
        });
        return Array.from(setPasar).sort((a, b) => a.localeCompare(b, 'id-ID'));
    }

    // Mengambil stempel waktu pembaruan terakhir yang sebenarnya dari baris DB
    ambilPembaruanTerakhir(daftarTerbit = []) {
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
            const jam = d.toLocaleTimeString('id-ID', {
                hour: '2-digit',
                minute: '2-digit'
            });
            return `${tgl} • ${jam} WITA`;
        }

        return tanggalTeksTerbaru || 'Data aktif dari basis data';
    }

    // Membangun peta delta perubahan harga terbaru dari catatan riwayat_harga_pangan riil
    buatPetaDeltaTerbaru(daftarRiwayat = []) {
        const petaPasar = new Map();
        const petaKomoditas = new Map();

        if (!Array.isArray(daftarRiwayat)) {
            return { petaPasar, petaKomoditas };
        }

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

    // Menghitung jumlah komoditas riil per kategori (mengikuti filter Kecamatan, Pasar & mode tampilan)
    hitungStatistikKategori(
        daftarTerbit = [],
        pasarTerpilih = [],
        modeTampilan = 'ringkasan',
        kecamatanAktif = 'Semua',
        petaPasarKecamatan = null
    ) {
        const hitungan = {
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
            const unikPerKomoditas = new Map();
            tersaring.forEach((item) => {
                const k = this.kunciKomoditas(item.nama_komoditas);
                if (!unikPerKomoditas.has(k)) {
                    unikPerKomoditas.set(k, item.kategori || 'Lainnya');
                }
            });
            hitungan.Semua = unikPerKomoditas.size;
            unikPerKomoditas.forEach((kat) => {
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

    // Memfilter baris dasar berdasarkan 3-level kategori, 2-level wilayah (Kecamatan -> Pasar), & pencarian pintar
    saringBarisDasar(
        daftarTerbit = [],
        {
            kategori = 'Semua',
            pencarian = '',
            kecamatanAktif = 'Semua',
            pasarTerpilih = [],
            kelompokAktif = 'Semua',
            varianAktif = 'Semua',
            petaMaster = null,
            petaPasarKecamatan = null
        } = {}
    ) {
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
            if (setPasar.size > 0 && !setPasar.has(namaPasarLower)) {
                return false;
            }
            if (katFilter !== 'semua') {
                const katItem = (item?.kategori || 'Lainnya').toLowerCase();
                if (katFilter === 'lainnya') {
                    const dikenal = ['bahan pokok', 'hewani', 'sayuran', 'buah'].includes(katItem);
                    if (dikenal) return false;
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

    // Mengekstrak opsi Dropdown Level 2: Kelompok Komoditas Induk (Beras, Gula, Minyak Goreng, dll.)
    ekstrakKelompokInduk(
        daftarTerbit = [],
        {
            kategori = 'Semua',
            kecamatanAktif = 'Semua',
            pasarTerpilih = [],
            petaMaster = null,
            petaPasarKecamatan = null
        } = {}
    ) {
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

        const petaKelompok = new Map();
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
                const entri = petaKelompok.get(kelompok);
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

    // Mengekstrak opsi Dropdown Level 3: Jenis / Varian Komoditas (misal Beras -> SPHP, Medium, Premium, dll.)
    ekstrakSubVarian(
        daftarTerbit = [],
        {
            kategori = 'Semua',
            pencarian = '',
            kecamatanAktif = 'Semua',
            pasarTerpilih = [],
            kelompokAktif = 'Semua',
            petaMaster = null,
            petaPasarKecamatan = null
        } = {}
    ) {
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

        const petaVarian = new Map();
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
                const entri = petaVarian.get(kunci);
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

    // Mengelompokkan data harga pangan lintas pasar menjadi kartu ringkasan komoditas cerdas
    // Default urutan: Termurah -> Termahal; mendukung Paling Banyak Dicari (Algoritma PelacakPopularitasService)
    kelompokkanPerKomoditas(
        daftarTerbit = [],
        {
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
        } = {}
    ) {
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
        const grupMap = new Map();

        barisTersaring.forEach((item) => {
            const kunci = this.kunciKomoditas(item.nama_komoditas);
            const satuanRapi = this.normalisasiSatuan(item.satuan);
            const norm = this.hitungHargaStandar(item.harga, satuanRapi);
            const deltaItem = petaDelta?.petaPasar?.get(this.kunciKomoditasPasar(item.nama_komoditas, item.nama_pasar)) || null;
            const kelompok = this.tentukanKelompokKomoditas(item, petaMaster);
            const kecamatanPasar = petaPasarKecamatan?.get(String(item.nama_pasar || '').toLowerCase().trim()) || '';

            const entriPasar = {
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
                    daftarPasarItem: [entriPasar]
                });
            } else {
                grupMap.get(kunci).daftarPasarItem.push(entriPasar);
            }
        });

        const hasil = Array.from(grupMap.values()).map((grup) => {
            const pasarTerurut = [...grup.daftarPasarItem].sort((a, b) => {
                if (a.hargaStandar !== b.hargaStandar) return a.hargaStandar - b.hargaStandar;
                return a.harga - b.harga;
            });

            const termurah = pasarTerurut[0];
            const termahal = pasarTerurut[pasarTerurut.length - 1];
            const rataStandar = Math.round(
                pasarTerurut.reduce((acc, p) => acc + p.hargaStandar, 0) / pasarTerurut.length
            );
            const rataAsli = Math.round(
                pasarTerurut.reduce((acc, p) => acc + p.harga, 0) / pasarTerurut.length
            );

            // Algoritma Popularitas Adil (MAX server views + Exponential Decay interaksi terkini)
            const metrikPop = this.pelacakPopularitas.hitungMetrikPopularitas(grup.nama_komoditas, pasarTerurut);

            const terbaruItem = [...pasarTerurut].sort(
                (a, b) => new Date(b.diperbarui_pada || b.dibuat_pada || 0).getTime() -
                          new Date(a.diperbarui_pada || a.dibuat_pada || 0).getTime()
            )[0];

            const deltaKandidat = pasarTerurut
                .map((p) => p.delta)
                .filter(Boolean)
                .sort((a, b) => new Date(b.dicatatPada || 0).getTime() - new Date(a.dicatatPada || 0).getTime());

            const deltaTerbaru = deltaKandidat[0] || petaDelta?.petaKomoditas?.get(grup.kunci) || null;
            const adaPerbedaanHarga = pasarTerurut.length > 1 && termurah.hargaStandar !== termahal.hargaStandar;

            return {
                id: termurah.id,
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

        // Pengurutan multi-kriteria (DEFAULT: Termurah -> Termahal)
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
            // Default ('termurah'): Harga Termurah -> Termahal
            if (a.hargaStandarMin !== b.hargaStandarMin) return a.hargaStandarMin - b.hargaStandarMin;
            return a.nama_komoditas.localeCompare(b.nama_komoditas, 'id-ID');
        });

        return hasil;
    }

    // Menyusun daftar kartu datar (1 baris per pasar) dengan penanda otomatis Termurah/Termahal
    susunDaftarSemuaPasar(
        daftarTerbit = [],
        {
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
        } = {}
    ) {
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

        const datar = [];
        grupList.forEach((grup) => {
            grup.daftarPasarItem.forEach((item) => {
                let posisiPasar = 'tunggal';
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
            // Default ('termurah')
            if (a.hargaStandar !== b.hargaStandar) return a.hargaStandar - b.hargaStandar;
            return a.nama_komoditas.localeCompare(b.nama_komoditas, 'id-ID');
        });

        return datar;
    }

    // Menyusun Matriks Perbandingan Pasar Dinamis (mendukung 15+ pasar tanpa batas tetap)
    susunMatriksPerbandinganPasar(
        daftarTerbit = [],
        {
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
        } = {}
    ) {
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

        let daftarKolomPasar = [];
        if (Array.isArray(pasarTerpilih) && pasarTerpilih.length > 0) {
            daftarKolomPasar = [...pasarTerpilih].sort((a, b) => a.localeCompare(b, 'id-ID'));
        } else {
            const setPasar = new Set();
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

        const daftarKolomPasarMeta = daftarKolomPasar.map((namaPasar) => ({
            nama_pasar: namaPasar,
            kecamatan: petaPasarKecamatan?.get(namaPasar.toLowerCase().trim()) || ''
        }));

        const daftarBarisMatriks = grupList.map((grup) => {
            const selPerPasar = {};
            grup.daftarPasarItem.forEach((item) => {
                const namaPasar = item.nama_pasar;
                if (!namaPasar) return;
                let posisi = 'tunggal';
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

    // Format nominal ke Rupiah Indonesia
    formatRupiah(angka) {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            maximumFractionDigits: 0
        }).format(Number(angka) || 0).replace('IDR', 'Rp');
    }

    // Format stempel waktu ISO menjadi tanggal ringkas bahasa Indonesia
    formatTanggalRingkas(isoString) {
        if (!isoString) return '-';
        const d = new Date(isoString);
        if (Number.isNaN(d.getTime())) return String(isoString);
        return d.toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'short',
            year: 'numeric'
        });
    }

    // Format stempel waktu ISO lengkap beserta jam WITA
    formatTanggalWaktu(isoString) {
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

export const analisisHargaService = new AnalisisHargaService();
