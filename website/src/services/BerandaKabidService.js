// ===================================================================================
// MODUL LAYANAN ANALITIK BERANDA KEPALA BIDANG (OOP - WEBSITE)
// Bidang: Cadangan dan Distribusi Pangan - Dinas Pangan Kota Manado
// Fungsi: Menyajikan ringkasan kinerja & pengawasan strategis Kepala Bidang secara
//         100% riil dari basis data Supabase (0% dummy), dilengkapi filter periode
//         (Bulan Ini / Tahun Berjalan / Semua Periode) agar angka GPM Terlaksana dan
//         serapan kuota selalu relevan dengan periode anggaran dinas.
// ===================================================================================

import { jadwalGPMService } from './JadwalGPMService.js';
import { berandaStafService } from './BerandaStafService.js';

export class BerandaKabidService {
    ambilInfoWaktuWITA() {
        const skrg = new Date();
        const wita = new Date(skrg.toLocaleString('en-US', { timeZone: 'Asia/Makassar' }));
        const tahun = wita.getFullYear();
        const bulan = wita.getMonth() + 1;
        const namaBulan = wita.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
        return {
            tahun,
            bulan,
            namaBulan,
            hariIniID: berandaStafService.formatTanggalHariIniID()
        };
    }

    apakahAcaraMasukPeriode(acara, periode = 'tahun_ini') {
        if (periode === 'semua') return true;
        const tglStr = String(acara?.tanggal || '').split('T')[0].trim();
        if (!tglStr) return false;
        const bagian = tglStr.split('-');
        if (bagian.length < 2) return false;
        const thnAcara = Number(bagian[0]);
        const blnAcara = Number(bagian[1]);
        const { tahun, bulan } = this.ambilInfoWaktuWITA();
        if (periode === 'bulan_ini') {
            return thnAcara === tahun && blnAcara === bulan;
        }
        return thnAcara === tahun;
    }

    labelPeriode(periode = 'tahun_ini') {
        const { tahun, namaBulan } = this.ambilInfoWaktuWITA();
        if (periode === 'bulan_ini') return `Bulan ${namaBulan}`;
        if (periode === 'semua') return 'Semua Periode';
        return `Tahun ${tahun}`;
    }

    hitungRingkasanKabid({
        daftarPasarLengkap = [],
        daftarHarga = [],
        daftarMasterKomoditas = [],
        daftarPengajuan = [],
        daftarAcaraGPM = [],
        daftarPendaftarGPM = [],
        periode = 'tahun_ini',
        waktuSekarangMs = Date.now()
    } = {}) {
        const infoWaktu = this.ambilInfoWaktuWITA();
        const labelPeriodeAktif = this.labelPeriode(periode);

        // 1. Evaluasi antrean verifikasi & kepatuhan pasar (hanya tampilkan Diajukan ke Kabid, bukan Draft pribadi Staf)
        const semuaPengajuan = Array.isArray(daftarPengajuan) ? daftarPengajuan : [];
        const pengajuanMenunggu = semuaPengajuan.filter((p) => p && p.status === 'Diajukan');
        const pengajuanDisetujui = semuaPengajuan.filter((p) => p && p.status === 'Diverifikasi');
        const pengajuanDitolak = semuaPengajuan.filter((p) => p && p.status === 'Ditolak');

        const semuaHarga = Array.isArray(daftarHarga) ? daftarHarga : [];
        const hargaTerbitList = semuaHarga.filter((h) => String(h.status || '').toLowerCase() === 'terbit');

        const stafOps = berandaStafService.hitungRingkasanOperasional({
            daftarPasarLengkap,
            daftarHarga: semuaHarga,
            daftarMasterKomoditas,
            // Jangan hitung Draft pribadi Staf sebagai sudah diupdate di mata Kabid
            daftarPengajuan: semuaPengajuan.filter((p) => p && p.status !== 'Draft'),
            daftarAcaraGPM,
            waktuSekarangMs
        });

        // 2. Evaluasi GPM berbasis periode (Bulan Ini / Tahun Ini / Semua)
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
            return {
                ...a,
                statusOperasional: st,
                terdaftarRiil: terdaftar,
                hadirRiil: hadir,
                hangusRiil: hangus,
                kuotaRiil: kuota,
                persenSerapan: kuota > 0 ? Math.min(100, Math.round((hadir / kuota) * 100)) : 0
            };
        });

        const acaraPeriode = acaraTeranalisis.filter((a) => this.apakahAcaraMasukPeriode(a, periode));
        const gpmAktifSemua = acaraTeranalisis
            .filter((a) => !a.statusOperasional.sudahBerakhir)
            .sort((a, b) => (a.statusOperasional.waktuMulaiMs || 0) - (b.statusOperasional.waktuMulaiMs || 0));
        const gpmSelesaiSemua = acaraTeranalisis.filter((a) => a.statusOperasional.sudahBerakhir);
        const gpmSelesaiPeriode = acaraPeriode.filter((a) => a.statusOperasional.sudahBerakhir);
        const gpmAktifPeriode = acaraPeriode.filter((a) => !a.statusOperasional.sudahBerakhir);

        // // Modul: Ringkasan Agenda GPM Aktif Terdekat untuk Kartu KPI Beranda Kabid (100% Data Riil)
        const gpmBerlangsungSekarang = gpmAktifSemua.filter((a) => a.statusOperasional.sedangBerlangsung).length;
        const gpmAkanDatangSekarang = gpmAktifSemua.length - gpmBerlangsungSekarang;
        const terdekat = gpmAktifSemua[0] || null;
        const agendaGpmAktifTerdekat = terdekat
            ? {
                id: terdekat.id,
                nama_acara: terdekat.nama_acara || 'GPM Manado',
                tanggal: terdekat.tanggal || '',
                tanggalID: jadwalGPMService.formatTanggalID(terdekat.tanggal),
                jam_mulai: terdekat.jam_mulai || '08:00',
                jam_selesai: terdekat.jam_selesai || '15:00',
                sedangBerlangsung: Boolean(terdekat.statusOperasional.sedangBerlangsung),
                sisaKuota: Number(terdekat.statusOperasional.sisaKuota) || 0
            }
            : null;

        const totalKuotaPeriode = acaraPeriode.reduce((acc, a) => acc + a.kuotaRiil, 0);
        const totalTerdaftarPeriode = acaraPeriode.reduce((acc, a) => acc + a.terdaftarRiil, 0);
        const totalHadirPeriode = acaraPeriode.reduce((acc, a) => acc + a.hadirRiil, 0);
        const persenSerapanPeriode = totalKuotaPeriode > 0
            ? Math.min(100, Math.round((totalHadirPeriode / totalKuotaPeriode) * 100))
            : 0;

        // 3. Rekap ringkas harga per pasar
        const rataRataHargaTerbit = hargaTerbitList.length > 0
            ? Math.round(hargaTerbitList.reduce((acc, h) => acc + (Number(h.harga) || 0), 0) / hargaTerbitList.length)
            : 0;

        return {
            hariIniID: infoWaktu.hariIniID,
            periode,
            labelPeriode: labelPeriodeAktif,
            tahunBerjalan: infoWaktu.tahun,
            kpi: {
                menungguVerifikasiPaket: pengajuanMenunggu.length,
                menungguVerifikasiSatuan: 0,
                totalMenungguVerifikasi: pengajuanMenunggu.length,
                disetujuiTotal: pengajuanDisetujui.length,
                ditolakTotal: pengajuanDitolak.length,
                totalHargaTerbit: hargaTerbitList.length,
                rataRataHargaTerbit,
                pasarSelesaiHariIni: stafOps.kpi.pasarSelesaiHariIni,
                totalPasar: stafOps.kpi.totalPasar,
                persenKepatuhanPasar: stafOps.kpi.persenProgresPasar,
                gpmAktifSekarang: gpmAktifSemua.length,
                gpmBerlangsungSekarang,
                gpmAkanDatangSekarang,
                agendaGpmAktifTerdekat,
                gpmAktifPeriode: gpmAktifPeriode.length,
                gpmTerlaksanaPeriode: gpmSelesaiPeriode.length,
                gpmTerlaksanaTotalArsip: gpmSelesaiSemua.length,
                totalKuotaPeriode,
                totalTerdaftarPeriode,
                totalHadirPeriode,
                persenSerapanPeriode
            },
            antreanPengajuanTerbaru: pengajuanMenunggu.slice(0, 5),
            riwayatKeputusanTerbaru: [...pengajuanDisetujui, ...pengajuanDitolak]
                .sort((a, b) => new Date(b.diperbarui_pada || b.dibuat_pada || 0).getTime() - new Date(a.diperbarui_pada || a.dibuat_pada || 0).getTime())
                .slice(0, 6),
            kepatuhanPerPasar: stafOps.statusPerPasar,
            gpmPeriodeList: acaraPeriode.sort((a, b) => String(b.tanggal || '').localeCompare(String(a.tanggal || ''))).slice(0, 5)
        };
    }
}

export const berandaKabidService = new BerandaKabidService();
