// ===================================================================================
// MODUL LAYANAN ANALITIK BERANDA EKSEKUTIF KEPALA DINAS (OOP - WEBSITE)
// Instansi: Dinas Pangan Pemerintah Kota Manado
// Fungsi: Menyajikan ringkasan strategis tingkat pimpinan (100% data riil Supabase,
//         0% dummy) dengan filter periode (Bulan Ini / Tahun Berjalan / Semua Periode),
//         pemerataan GPM per kecamatan, serta sorotan stabilitas harga pangan terbit.
// ===================================================================================

import { jadwalGPMService } from './JadwalGPMService.js';
import { berandaKabidService } from './BerandaKabidService.js';

export class BerandaKadisService {
    labelPeriode(periode = 'tahun_ini') {
        return berandaKabidService.labelPeriode(periode);
    }

    apakahAcaraMasukPeriode(acara, periode = 'tahun_ini') {
        return berandaKabidService.apakahAcaraMasukPeriode(acara, periode);
    }

    // // Modul: Penyaringan Harga Terbit Sesuai Periode Filter Beranda Kadis (Bulan Ini / Tahun Ini / Semua)
    apakahHargaMasukPeriode(itemHarga, periode = 'tahun_ini') {
        if (periode === 'semua') return true;
        const bulanMap = {
            januari: 1, jan: 1, februari: 2, feb: 2, maret: 3, mar: 3,
            april: 4, apr: 4, mei: 5, juni: 6, jun: 6, juli: 7, jul: 7,
            agustus: 8, agu: 8, agt: 8, september: 9, sep: 9,
            oktober: 10, okt: 10, november: 11, nov: 11, desember: 12, des: 12
        };
        const { tahun, bulan } = berandaKabidService.ambilInfoWaktuWITA();
        const kandidat = [itemHarga?.tanggal_penetapan, itemHarga?.diperbarui_pada, itemHarga?.dibuat_pada];

        for (const mentah of kandidat) {
            if (!mentah) continue;
            const teks = String(mentah).trim();
            if (!teks) continue;

            let thnItem = 0;
            let blnItem = 0;

            const cocokIso = teks.match(/^(\d{4})-(\d{2})-(\d{2})/);
            if (cocokIso) {
                if (teks.includes('T')) {
                    const d = new Date(teks);
                    if (!Number.isNaN(d.getTime())) {
                        const isoWita = d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Makassar' });
                        const bag = isoWita.split('-');
                        thnItem = Number(bag[0]);
                        blnItem = Number(bag[1]);
                    }
                } else {
                    thnItem = Number(cocokIso[1]);
                    blnItem = Number(cocokIso[2]);
                }
            } else {
                const cocokId = teks.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
                if (cocokId && bulanMap[cocokId[2].toLowerCase()]) {
                    thnItem = Number(cocokId[3]);
                    blnItem = bulanMap[cocokId[2].toLowerCase()];
                } else {
                    const d = new Date(teks);
                    if (!Number.isNaN(d.getTime())) {
                        const isoWita = d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Makassar' });
                        const bag = isoWita.split('-');
                        thnItem = Number(bag[0]);
                        blnItem = Number(bag[1]);
                    }
                }
            }

            if (thnItem > 0 && blnItem > 0) {
                if (periode === 'bulan_ini') return thnItem === tahun && blnItem === bulan;
                return thnItem === tahun;
            }
        }
        return false;
    }

    hitungRingkasanKadis({
        daftarHarga = [],
        daftarPasarLengkap = [],
        daftarKecamatanMaster = [],
        daftarAcaraGPM = [],
        daftarPendaftarGPM = [],
        periode = 'tahun_ini',
        waktuSekarangMs = Date.now()
    } = {}) {
        const infoWaktu = berandaKabidService.ambilInfoWaktuWITA();
        const labelPeriodeAktif = this.labelPeriode(periode);

        // 1. Evaluasi Harga Pangan Terbit Sesuai Filter Periode Beranda (Read-Only Eksekutif)
        const semuaHarga = Array.isArray(daftarHarga) ? daftarHarga : [];
        const hargaTerbitSemua = semuaHarga.filter((h) => String(h.status || '').toLowerCase() === 'terbit');
        const hargaTerbitList = hargaTerbitSemua.filter((h) => this.apakahHargaMasukPeriode(h, periode));
        const komoditasUnik = new Set(
            hargaTerbitList.map((h) => String(h.nama_komoditas || '').trim().toLowerCase()).filter(Boolean)
        );
        const pasarAktifSet = new Set(
            hargaTerbitList.map((h) => String(h.nama_pasar || '').trim().toLowerCase()).filter(Boolean)
        );
        const totalPasarMaster = Array.isArray(daftarPasarLengkap) && daftarPasarLengkap.length > 0
            ? daftarPasarLengkap.length
            : pasarAktifSet.size;

        // Kelompokkan rata-rata & disparitas (selisih harga tertinggi - terendah antar pasar) per komoditas
        const petaKomoditas = new Map();
        hargaTerbitList.forEach((h) => {
            const nama = String(h.nama_komoditas || '').trim();
            const nilai = Number(h.harga) || 0;
            if (!nama || nilai <= 0) return;
            const kunci = nama.toLowerCase();
            if (!petaKomoditas.has(kunci)) {
                petaKomoditas.set(kunci, {
                    nama_komoditas: nama,
                    kategori: h.kategori || 'Bahan Pokok',
                    satuan: h.satuan || '1 KG',
                    daftarHarga: [],
                    pasarSet: new Set()
                });
            }
            const bucket = petaKomoditas.get(kunci);
            bucket.daftarHarga.push(nilai);
            if (h.nama_pasar) bucket.pasarSet.add(h.nama_pasar);
        });

        const sorotanDisparitasHarga = Array.from(petaKomoditas.values())
            .map((k) => {
                const minH = Math.min(...k.daftarHarga);
                const maxH = Math.max(...k.daftarHarga);
                const avgH = Math.round(k.daftarHarga.reduce((a, b) => a + b, 0) / k.daftarHarga.length);
                const disparitas = maxH - minH;
                const persenDisparitas = minH > 0 ? Number(((disparitas / minH) * 100).toFixed(1)) : 0;
                return {
                    nama_komoditas: k.nama_komoditas,
                    kategori: k.kategori,
                    satuan: k.satuan,
                    jumlahPasar: k.pasarSet.size,
                    terendah: minH,
                    rataRata: avgH,
                    tertinggi: maxH,
                    disparitas,
                    persenDisparitas
                };
            })
            .sort((a, b) => b.disparitas - a.disparitas || b.rataRata - a.rataRata)
            .slice(0, 6);

        // 2. Evaluasi Pelaksanaan GPM & Pemerataan Kecamatan berbasis Periode
        const semuaAcara = Array.isArray(daftarAcaraGPM) ? daftarAcaraGPM : [];
        const listPendaftar = Array.isArray(daftarPendaftarGPM) ? daftarPendaftarGPM : [];

        const acaraTeranalisis = semuaAcara.map((a) => {
            const st = jadwalGPMService.hitungStatusOperasional(a, waktuSekarangMs);
            const pendaftarAcara = listPendaftar.filter((p) => String(p.acara_id) === String(a.id));
            const terdaftarAktif = pendaftarAcara.filter(
                (p) => String(p.status_kehadiran || '').toLowerCase() !== 'hangus'
            ).length;
            const terdaftar = pendaftarAcara.length > 0 ? terdaftarAktif : (st.terisi || 0);
            const hadir = Math.max(
                pendaftarAcara.filter((p) => String(p.status_kehadiran || '').toLowerCase() === 'hadir').length,
                st.totalHadir || 0
            );
            const hangus = Math.max(
                pendaftarAcara.filter((p) => String(p.status_kehadiran || '').toLowerCase() === 'hangus').length,
                st.totalHangus || 0
            );
            const kuota = Number(st.kuotaMaks || a.kuota_maksimal) || 0;
            const satuanPenerima = String(a.mode_penerima || 'individu').toLowerCase() === 'keluarga' ? 'KK' : 'Warga';
            return {
                ...a,
                statusOperasional: st,
                terdaftarRiil: terdaftar,
                hadirRiil: hadir,
                hangusRiil: hangus,
                kuotaRiil: kuota,
                satuanPenerima,
                persenSerapan: kuota > 0 ? Math.min(100, Math.round((hadir / kuota) * 100)) : 0
            };
        });

        const acaraPeriode = acaraTeranalisis.filter((a) => this.apakahAcaraMasukPeriode(a, periode));
        const gpmAktifSemua = acaraTeranalisis.filter((a) => !a.statusOperasional.sudahBerakhir);
        const gpmSelesaiSemua = acaraTeranalisis.filter((a) => a.statusOperasional.sudahBerakhir);
        const gpmAktifPeriode = acaraPeriode.filter((a) => !a.statusOperasional.sudahBerakhir);
        const gpmSelesaiPeriode = acaraPeriode.filter((a) => a.statusOperasional.sudahBerakhir);

        const totalKuotaPeriode = acaraPeriode.reduce((acc, a) => acc + a.kuotaRiil, 0);
        const totalTerdaftarPeriode = acaraPeriode.reduce((acc, a) => acc + a.terdaftarRiil, 0);
        const totalHadirPeriode = acaraPeriode.reduce((acc, a) => acc + a.hadirRiil, 0);
        const persenSerapanPeriode = totalKuotaPeriode > 0
            ? Math.min(100, Math.round((totalHadirPeriode / totalKuotaPeriode) * 100))
            : 0;

        // Pemerataan per kecamatan (dinamis dari Master Kecamatan + kecamatan acara)
        const petaKecamatan = new Map();
        (Array.isArray(daftarKecamatanMaster) ? daftarKecamatanMaster : []).forEach((namaKec) => {
            const bersih = String(namaKec || '').trim();
            if (!bersih) return;
            petaKecamatan.set(bersih.toLowerCase(), {
                kecamatan: bersih,
                totalKegiatan: 0,
                selesai: 0,
                aktif: 0,
                kuota: 0,
                terdaftar: 0,
                hadir: 0
            });
        });

        acaraPeriode.forEach((a) => {
            const namaKec = String(a.kecamatan || 'Lainnya').trim() || 'Lainnya';
            const k = namaKec.toLowerCase();
            if (!petaKecamatan.has(k)) {
                petaKecamatan.set(k, {
                    kecamatan: namaKec,
                    totalKegiatan: 0,
                    selesai: 0,
                    aktif: 0,
                    kuota: 0,
                    terdaftar: 0,
                    hadir: 0
                });
            }
            const row = petaKecamatan.get(k);
            row.totalKegiatan += 1;
            if (a.statusOperasional.sudahBerakhir) row.selesai += 1;
            else row.aktif += 1;
            row.kuota += a.kuotaRiil;
            row.terdaftar += a.terdaftarRiil;
            row.hadir += a.hadirRiil;
        });

        const pemerataanKecamatan = Array.from(petaKecamatan.values())
            .map((r) => ({
                ...r,
                persenSerapan: r.kuota > 0 ? Math.min(100, Math.round((r.hadir / r.kuota) * 100)) : 0
            }))
            .sort((a, b) => b.totalKegiatan - a.totalKegiatan || a.kecamatan.localeCompare(b.kecamatan, 'id-ID'));

        const totalKecamatan = pemerataanKecamatan.length;
        const kecamatanTerjangkau = pemerataanKecamatan.filter((r) => r.totalKegiatan > 0).length;
        const persenCakupanWilayah = totalKecamatan > 0 ? Math.round((kecamatanTerjangkau / totalKecamatan) * 100) : 0;

        return {
            hariIniID: infoWaktu.hariIniID,
            periode,
            labelPeriode: labelPeriodeAktif,
            tahunBerjalan: infoWaktu.tahun,
            kpi: {
                totalHargaTerbit: hargaTerbitList.length,
                jumlahKomoditasUnik: komoditasUnik.size,
                pasarTerpantau: pasarAktifSet.size,
                totalPasarMaster,
                gpmTotalPeriode: acaraPeriode.length,
                gpmSelesaiPeriode: gpmSelesaiPeriode.length,
                gpmAktifPeriode: gpmAktifPeriode.length,
                gpmAktifSekarang: gpmAktifSemua.length,
                gpmSelesaiArsip: gpmSelesaiSemua.length,
                totalKuotaPeriode,
                totalTerdaftarPeriode,
                totalHadirPeriode,
                persenSerapanPeriode,
                kecamatanTerjangkau,
                totalKecamatan,
                persenCakupanWilayah
            },
            pemerataanKecamatan,
            sorotanDisparitasHarga,
            gpmPeriodeList: acaraPeriode.sort((a, b) => String(b.tanggal || '').localeCompare(String(a.tanggal || '')))
        };
    }
}

export const berandaKadisService = new BerandaKadisService();
