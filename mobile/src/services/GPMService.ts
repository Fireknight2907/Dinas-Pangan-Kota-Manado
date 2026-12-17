// ===================================================================================
// Modul Layanan Gerakan Pangan Murah (GPM) dan Antrean QR Code (OOP - Mobile)
// Fungsi: Mengelola sinkronisasi jadwal acara GPM 100% dari basis data Supabase
//         (tanpa data dummy), auto-close otomatis berbasis waktu WITA, pendaftaran
//         antrean atomik anti-tembus kuota & anti-NIK ganda, tambah acara langsung
//         ke Supabase, ubah kuota oleh Kabid, serta kunci verifikasi QR saat selesai.
// ===================================================================================

import { getApiRoot, onServerUrlChanged } from './ServerConfig';
import { supabaseClient } from './SupabaseClient';
import { jadwalGPMMobileService } from './JadwalGPMService';
import { excelResmiMobileService, BarisExcelResmi } from './ExcelResmiService';

export interface ItemAcaraGPM {
    id: string;
    nama_acara: string;
    lokasi: string;
    kecamatan: string;
    tanggal: string;
    jam_mulai: string;
    jam_selesai: string;
    batas_hadir?: string | null;
    latitude: number;
    longitude: number;
    kuota_maksimal: number;
    antrean_terisi?: number;
    total_hadir?: number;
    total_menunggu?: number;
    total_hangus?: number;
    sisa_kuota?: number;
    komoditas_tersedia: string;
    deskripsi?: string;
    mode_pendaftaran?: 'online' | 'keduanya' | 'langsung';
    mode_penerima?: 'individu' | 'keluarga';
    status: string;
    dibuat_pada?: string | null;
    diperbarui_pada?: string | null;
}

export interface ItemPendaftarGPM {
    id: string;
    acara_id: string;
    nama_pendaftar: string;
    nama_bersih?: string;
    nik?: string;
    no_kk?: string | null;
    nama_kepala_keluarga?: string | null;
    jumlah_anggota?: number | null;
    jalur_pendaftaran?: 'Daring' | 'Langsung';
    nomor_telepon: string;
    nomor_antrean: number;
    kode_barcode: string;
    status_kehadiran: 'Menunggu' | 'Hadir' | 'Hangus' | 'Batal';
    status_pengambilan?: 'Belum Diambil' | 'Sudah Diambil';
    waktu_kehadiran?: string | null;
    waktu_pengambilan?: string | null;
    waktu_mendaftar?: string;
    acara?: {
        id?: string;
        nama_acara: string;
        lokasi: string;
        tanggal: string;
        jam_mulai?: string;
        jam_selesai?: string;
        batas_hadir?: string | null;
        lewat_batas_hadir?: boolean;
        status?: string;
        terkunci_waktu?: boolean;
    } | null;
}

export interface OpsiKeluargaGPM {
    no_kk?: string | null;
    nama_kepala_keluarga?: string | null;
    jumlah_anggota?: number | null;
}

export interface HasilTiketGPM {
    tiket: ItemPendaftarGPM;
    acara: {
        nama_acara: string;
        lokasi: string;
        kecamatan: string;
        tanggal: string;
        jam: string;
        batas_hadir?: string | null;
        mode_penerima?: 'individu' | 'keluarga';
    };
}

export interface StatistikGPM {
    total_gpm: number;
    gpm_aktif: number;
    gpm_selesai: number;
    total_antrean: number;
    total_hadir: number;
    total_menunggu: number;
}

class GPMMobileApiService {
    private apiRoot: string;
    private baseUrl: string;
    private cacheAcara: ItemAcaraGPM[] = [];
    private cachePendaftar: ItemPendaftarGPM[] = [];

    constructor() {
        this.apiRoot = getApiRoot();
        this.baseUrl = `${this.apiRoot}/gpm`;

        onServerUrlChanged((baruApi) => {
            this.apiRoot = baruApi;
            this.baseUrl = `${baruApi}/gpm`;
        });
    }

    private adalahErrorRpcBelumAda(err: any): boolean {
        const msg = String(err?.message || '').toLowerCase();
        return (
            msg.includes('could not find the function') ||
            msg.includes('pgrst202') ||
            msg.includes('status 404') ||
            msg.includes('does not exist')
        );
    }

    // 1. Mengambil semua jadwal acara GPM RIIL dari Supabase (0% data dummy) + Auto-Close WITA + Hitung Kuota Akurat
    async ambilSemuaAcara(status = '', kecamatan = ''): Promise<ItemAcaraGPM[]> {
        await supabaseClient.sinkronStatusGPMOtomatis();

        const [dataCloud, ringkasanCloud] = await Promise.all([
            supabaseClient.getAcaraGPM(),
            supabaseClient.getRingkasanPendaftarGPM()
        ]);

        if (!Array.isArray(dataCloud)) {
            throw new Error('Respon jadwal acara GPM dari basis data tidak valid.');
        }

        const petaRingkasan = new Map<string, { total_terdaftar: number; total_hadir: number; total_menunggu: number; total_hangus: number }>();
        (Array.isArray(ringkasanCloud) ? ringkasanCloud : []).forEach((r) => {
            if (r?.acara_id) {
                petaRingkasan.set(String(r.acara_id).toLowerCase(), {
                    total_terdaftar: Number(r.total_terdaftar) || 0,
                    total_hadir: Number(r.total_hadir) || 0,
                    total_menunggu: Number(r.total_menunggu) || 0,
                    total_hangus: Number(r.total_hangus) || 0
                });
            }
        });

        const sekarangMs = Date.now();
        const perluAutoCloseIds: string[] = [];
        const perluHangusIds: string[] = [];

        const bangunDaftar = (peta: Map<string, { total_terdaftar: number; total_hadir: number; total_menunggu: number; total_hangus: number }>): ItemAcaraGPM[] =>
            dataCloud.map((item: any) => {
                const idStr = String(item.id);
                const ringkasan = peta.get(idStr.toLowerCase()) || {
                    total_terdaftar: 0,
                    total_hadir: 0,
                    total_menunggu: 0,
                    total_hangus: 0
                };

                const tanggalBersih = item.tanggal ? String(item.tanggal).split('T')[0] : '';
                const jamMulai = jadwalGPMMobileService.normalisasiJam(item.jam_mulai, '08:00');
                const jamSelesai = jadwalGPMMobileService.normalisasiJam(item.jam_selesai, '14:00');
                // // Modul: Ekstraksi Metadata Acara GPM Mobile (Prioritas Input Manual batas_hadir & mode_pendaftaran)
                const metaAcara = jadwalGPMMobileService.ekstrakMetadataAcara(item);
                const modePendaftaran = metaAcara.mode_pendaftaran;
                const batasHadir =
                    modePendaftaran === 'langsung'
                        ? null
                        : jadwalGPMMobileService.hitungBatasHadir({
                            jam_mulai: jamMulai,
                            jam_selesai: jamSelesai,
                            batas_hadir: metaAcara.batas_hadir,
                            deskripsi: item.deskripsi
                        });
                const waktuSelesaiMs = jadwalGPMMobileService.parseWaktuWITA(tanggalBersih, jamSelesai, '23:59');
                const waktuBatasMs = batasHadir ? jadwalGPMMobileService.parseWaktuWITA(tanggalBersih, batasHadir, '23:59') : 0;
                const punyaBatasLebihAwal = Boolean(
                    batasHadir && waktuBatasMs > 0 && waktuSelesaiMs > 0 && waktuBatasMs < waktuSelesaiMs
                );

                let statusFinal = item.status || 'Aktif';
                if (statusFinal.toLowerCase() === 'aktif' && waktuSelesaiMs > 0 && sekarangMs >= waktuSelesaiMs) {
                    statusFinal = 'Selesai';
                    perluAutoCloseIds.push(idStr);
                } else if (
                    statusFinal.toLowerCase() === 'aktif' &&
                    punyaBatasLebihAwal &&
                    sekarangMs >= waktuBatasMs &&
                    ringkasan.total_menunggu > 0
                ) {
                    perluHangusIds.push(idStr);
                }

                const kuotaMaks = Math.max(0, Number(item.kuota_maksimal) || 0);
                const terisi = ringkasan.total_terdaftar;

                return {
                    id: idStr,
                    nama_acara: item.nama_acara || 'Acara GPM Manado',
                    lokasi: item.lokasi || 'Kota Manado',
                    kecamatan: item.kecamatan || 'Wenang',
                    tanggal: tanggalBersih,
                    jam_mulai: jamMulai,
                    jam_selesai: jamSelesai,
                    batas_hadir: batasHadir,
                    latitude: Number(item.latitude) || 1.4883,
                    longitude: Number(item.longitude) || 124.8436,
                    kuota_maksimal: kuotaMaks,
                    antrean_terisi: terisi,
                    total_hadir: ringkasan.total_hadir,
                    total_menunggu: ringkasan.total_menunggu,
                    total_hangus: ringkasan.total_hangus,
                    sisa_kuota: Math.max(0, kuotaMaks - terisi),
                    komoditas_tersedia: item.komoditas_tersedia || '',
                    deskripsi: metaAcara.deskripsiBersih,
                    mode_pendaftaran: modePendaftaran,
                    mode_penerima: metaAcara.mode_penerima,
                    status: statusFinal,
                    dibuat_pada: item.dibuat_pada || null,
                    diperbarui_pada: item.diperbarui_pada || null
                };
            });

        let mapped: ItemAcaraGPM[] = bangunDaftar(petaRingkasan);

        if (perluHangusIds.length > 0) {
            const hasilHangus = await Promise.allSettled(
                Array.from(new Set(perluHangusIds)).map((id) => supabaseClient.tandaiHangusPendaftarDaring(id))
            );
            const adaBerubah = hasilHangus.some((r) => r.status === 'fulfilled' && Array.isArray(r.value) && r.value.length > 0);
            if (adaBerubah) {
                const ringkasanBaru = await supabaseClient.getRingkasanPendaftarGPM();
                const petaBaru = new Map<string, { total_terdaftar: number; total_hadir: number; total_menunggu: number; total_hangus: number }>();
                (Array.isArray(ringkasanBaru) ? ringkasanBaru : []).forEach((r) => {
                    if (r?.acara_id) {
                        petaBaru.set(String(r.acara_id).toLowerCase(), {
                            total_terdaftar: Number(r.total_terdaftar) || 0,
                            total_hadir: Number(r.total_hadir) || 0,
                            total_menunggu: Number(r.total_menunggu) || 0,
                            total_hangus: Number(r.total_hangus) || 0
                        });
                    }
                });
                mapped = bangunDaftar(petaBaru);
            }
        }

        if (perluAutoCloseIds.length > 0) {
            Promise.allSettled(
                perluAutoCloseIds.map((id) => supabaseClient.updateAcaraGPM(id, { status: 'Selesai' }))
            ).catch(() => {});
        }

        this.cacheAcara = mapped;

        return mapped.filter((item) => {
            const cocokStatus = !status || status === 'Semua' || item.status.toLowerCase() === status.toLowerCase();
            const cocokKecamatan = !kecamatan || kecamatan === 'Semua' || item.kecamatan.toLowerCase() === kecamatan.toLowerCase();
            return cocokStatus && cocokKecamatan;
        });
    }

    parseDataPendaftar(item: any): ItemPendaftarGPM {
        if (!item) return item;
        let nama = item.nama_pendaftar || '';
        let nik = item.nik || '';
        let jalur: 'Daring' | 'Langsung' = item.jalur_pendaftaran || 'Daring';

        const nikMatch = nama.match(/\[NIK:?\s*(\d{16})\]/i);
        if (nikMatch) {
            nik = nikMatch[1];
            nama = nama.replace(nikMatch[0], '').trim();
        }

        const jalurMatch = nama.match(/\[(Daring|Langsung)\]/i);
        if (jalurMatch) {
            jalur = jalurMatch[1] as 'Daring' | 'Langsung';
            nama = nama.replace(jalurMatch[0], '').trim();
        }

        return {
            ...item,
            nama_pendaftar: nama || item.nama_pendaftar,
            nama_bersih: nama || item.nama_pendaftar,
            nik: nik || item.nik || '-',
            jalur_pendaftaran: jalur
        };
    }

    // 2. Masyarakat / Walk-In Ambil Antrean & Kode QR (Atomik RPC -> Anti-Tembus Kuota, Anti-Lewat Jam WITA, Anti-NIK/KK Ganda)
    async ambilNomorAntrean(
        acara_id: string,
        nama_lengkap: string,
        nomor_telepon: string,
        nik: string,
        jalur_pendaftaran: 'Daring' | 'Langsung' = 'Daring',
        langsung_hadir: boolean = false,
        opsiKeluarga: OpsiKeluargaGPM | null = null
    ): Promise<HasilTiketGPM> {
        const nikBersih = String(nik || '').replace(/[^0-9]/g, '').trim();
        if (nikBersih.length !== 16) {
            throw new Error(`NIK wajib terdiri dari tepat 16 digit angka! (Saat ini: ${nikBersih.length} digit)`);
        }

        const namaBersih = String(nama_lengkap || '').trim();
        if (namaBersih.length < 3) {
            throw new Error('Nama lengkap minimal 3 karakter!');
        }

        const telpBersih = String(nomor_telepon || '').trim() || '-';
        const prefixKode = jalur_pendaftaran === 'Langsung' ? 'GPM-DIR' : 'GPM-MOB';

        let acara = this.cacheAcara.find((a) => String(a.id) === String(acara_id));
        if (!acara) {
            const semua = await this.ambilSemuaAcara('Semua');
            acara = semua.find((a) => String(a.id) === String(acara_id));
        }
        if (!acara) {
            throw new Error('Jadwal acara GPM tidak ditemukan di basis data.');
        }

        if (jalur_pendaftaran !== 'Langsung' && String(acara.mode_pendaftaran || 'online').toLowerCase() === 'langsung') {
            throw new Error(`Kegiatan GPM "${acara.nama_acara}" hanya melayani pendaftaran langsung di lokasi acara (tanpa pendaftaran daring).`);
        }

        const noKkBersih = opsiKeluarga?.no_kk ? String(opsiKeluarga.no_kk).replace(/[^0-9]/g, '').trim() : '';
        const namaKepalaBersih = opsiKeluarga?.nama_kepala_keluarga ? String(opsiKeluarga.nama_kepala_keluarga).trim() : '';
        const jumlahAnggota = opsiKeluarga?.jumlah_anggota ? Math.max(1, parseInt(String(opsiKeluarga.jumlah_anggota), 10) || 1) : 1;

        if (String(acara.mode_penerima || 'individu').toLowerCase() === 'keluarga') {
            if (jalur_pendaftaran === 'Daring' && noKkBersih.length !== 16) {
                throw new Error(`Kegiatan ini berbasis Keluarga (1 KK = 1 Antrean). Nomor Kartu Keluarga (KK) wajib tepat 16 digit! (Saat ini: ${noKkBersih.length} digit)`);
            }
            if (noKkBersih && noKkBersih.length !== 16) {
                throw new Error(`Nomor Kartu Keluarga (KK) harus tepat 16 digit angka! (Saat ini: ${noKkBersih.length} digit)`);
            }
        }

        const statusOp = jadwalGPMMobileService.hitungStatusOperasional(acara);
        if (statusOp.sudahBerakhir) {
            throw new Error(`Pendaftaran ditutup: Kegiatan GPM "${acara.nama_acara}" telah berakhir sesuai jadwal (${acara.jam_selesai} WITA).`);
        }
        if (jalur_pendaftaran !== 'Langsung' && statusOp.lewatBatasHadir) {
            throw new Error(`Pendaftaran daring sudah ditutup karena melewati batas hadir (${statusOp.batasHadir} WITA). Sisa kuota kini dialihkan untuk warga yang datang langsung ke lokasi.`);
        }
        if (statusOp.kuotaPenuh) {
            throw new Error(`Kuota antrean telah habis (${statusOp.terisi} / ${statusOp.kuotaMaks} kuota terisi). Silakan pilih lokasi GPM lain.`);
        }

        try {
            const tiketRow = await supabaseClient.daftarAntreanGPMViaRPC({
                acara_id: acara.id,
                nama_pendaftar: namaBersih,
                nomor_telepon: telpBersih,
                nik: nikBersih,
                jalur_pendaftaran,
                prefix_kode: prefixKode,
                langsung_hadir: Boolean(langsung_hadir),
                no_kk: noKkBersih || null,
                nama_kepala_keluarga: namaKepalaBersih || (noKkBersih ? namaBersih : null),
                jumlah_anggota: jumlahAnggota
            });

            return {
                tiket: this.parseDataPendaftar(tiketRow),
                acara: {
                    nama_acara: acara.nama_acara,
                    lokasi: acara.lokasi,
                    kecamatan: acara.kecamatan,
                    tanggal: acara.tanggal,
                    jam: `${acara.jam_mulai} - ${acara.jam_selesai} WITA`,
                    batas_hadir: acara.batas_hadir || statusOp.batasHadir,
                    mode_penerima: acara.mode_penerima || 'individu'
                }
            };
        } catch (errRpc: any) {
            const pesanRpc = String(errRpc?.message || '').toLowerCase();
            const bolehFallbackHangus =
                jalur_pendaftaran === 'Langsung' &&
                (Number(acara.total_hangus) || 0) > 0 &&
                statusOp.sisaKuota > 0 &&
                pesanRpc.includes('kuota antrean telah habis');
            // // Modul: Perlindungan Input Manual batas_hadir Mobile (Bila RPC lama masih memakai default 2 jam)
            const bolehFallbackBatasManual =
                jalur_pendaftaran !== 'Langsung' &&
                !statusOp.lewatBatasHadir &&
                !statusOp.sudahBerakhir &&
                (pesanRpc.includes('melewati batas hadir') || pesanRpc.includes('batas hadir'));
            if (!this.adalahErrorRpcBelumAda(errRpc) && !bolehFallbackHangus && !bolehFallbackBatasManual) {
                throw new Error(String(errRpc?.message || 'Gagal mendaftar antrean GPM.').replace(/^Supabase Error:\s*/i, ''));
            }
        }

        // Fallback jika RPC belum dimigrasi / masih memakai default 2 jam
        const [semuaSegar, sudahAdaNIK, nomorTerakhir] = await Promise.all([
            this.ambilSemuaAcara('Semua'),
            supabaseClient.cekNikTerdaftar(acara.id, nikBersih),
            supabaseClient.getNomorAntreanTerakhir(acara.id)
        ]);
        const acaraSegar = semuaSegar.find((a) => String(a.id) === String(acara!.id));
        if (!acaraSegar) throw new Error('Jadwal acara GPM tidak ditemukan.');

        const stSegar = jadwalGPMMobileService.hitungStatusOperasional(acaraSegar);
        if (stSegar.sudahBerakhir) {
            throw new Error(`Pendaftaran ditutup: Kegiatan GPM "${acaraSegar.nama_acara}" telah berakhir.`);
        }
        if (jalur_pendaftaran !== 'Langsung' && stSegar.lewatBatasHadir) {
            throw new Error(`Pendaftaran daring sudah ditutup karena melewati batas hadir (${stSegar.batasHadir} WITA).`);
        }
        if (stSegar.kuotaPenuh) {
            throw new Error(`Kuota antrean telah habis (${stSegar.terisi} / ${stSegar.kuotaMaks} kuota terisi).`);
        }
        if (sudahAdaNIK) {
            throw new Error(`Pendaftaran ditolak: NIK (${nikBersih}) sudah terdaftar pada kegiatan GPM ini! Satu NIK hanya berlaku untuk 1 nomor antrean.`);
        }

        const nomorBaru = nomorTerakhir + 1;
        const kodeBarcode = `${prefixKode}-${String(nomorBaru).padStart(3, '0')}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
        const payloadDaftar: any = {
            acara_id: acaraSegar.id,
            nama_pendaftar: namaBersih,
            nik: nikBersih,
            jalur_pendaftaran,
            nomor_telepon: telpBersih,
            nomor_antrean: nomorBaru,
            kode_barcode: kodeBarcode,
            status_kehadiran: langsung_hadir ? 'Hadir' : 'Menunggu'
        };
        if (noKkBersih) {
            payloadDaftar.no_kk = noKkBersih;
            payloadDaftar.nama_kepala_keluarga = namaKepalaBersih || namaBersih;
            payloadDaftar.jumlah_anggota = jumlahAnggota;
        }
        let dataMasuk: any;
        try {
            dataMasuk = await supabaseClient.daftarAntreanGPM(payloadDaftar);
        } catch (errKolom: any) {
            const msg = String(errKolom?.message || '').toLowerCase();
            if (noKkBersih && (msg.includes('column') || msg.includes('schema cache'))) {
                delete payloadDaftar.no_kk;
                delete payloadDaftar.nama_kepala_keluarga;
                delete payloadDaftar.jumlah_anggota;
                dataMasuk = await supabaseClient.daftarAntreanGPM(payloadDaftar);
            } else {
                throw errKolom;
            }
        }

        return {
            tiket: this.parseDataPendaftar(dataMasuk),
            acara: {
                nama_acara: acaraSegar.nama_acara,
                lokasi: acaraSegar.lokasi,
                kecamatan: acaraSegar.kecamatan,
                tanggal: acaraSegar.tanggal,
                jam: `${acaraSegar.jam_mulai} - ${acaraSegar.jam_selesai} WITA`,
                batas_hadir: acaraSegar.batas_hadir || stSegar.batasHadir,
                mode_penerima: acaraSegar.mode_penerima || 'individu'
            }
        };
    }

    // 3. Pendaftaran Manual di Lokasi oleh Petugas (Walk-In — Menyerap Kuota Normal & Kuota Hangus yang Dialihkan)
    async tambahPendaftarManual(
        acara_id: string,
        nama_lengkap: string,
        nomor_telepon: string,
        nik: string,
        langsungHadir: boolean = true,
        opsiKeluarga: OpsiKeluargaGPM | null = null
    ): Promise<HasilTiketGPM> {
        return this.ambilNomorAntrean(acara_id, nama_lengkap, nomor_telepon, nik, 'Langsung', Boolean(langsungHadir), opsiKeluarga);
    }

    // 3B. Sinkronisasi & Alihkan Kuota Tiket Daring yang Melewati Batas Hadir Menjadi Hangus
    async alihkanKuotaHangus(acara_id: string): Promise<number> {
        if (!acara_id) return 0;
        const hasil = await supabaseClient.tandaiHangusPendaftarDaring(acara_id);
        return Array.isArray(hasil) ? hasil.length : 0;
    }

    // 4. Petugas Scan Barcode / QR Code (Sertakan status acara & cek apakah tiket Hangus lewat batas hadir)
    async scanBarcode(kodeBarcode: string): Promise<ItemPendaftarGPM> {
        const kode = String(kodeBarcode || '').trim().toUpperCase();
        if (!kode) throw new Error('Kode tiket QR tidak boleh kosong!');

        const pendaftarCloud = await supabaseClient.cariPendaftarByBarcode(kode);
        if (!pendaftarCloud) {
            throw new Error(`Tiket dengan kode QR "${kodeBarcode}" tidak ditemukan di basis data.`);
        }

        if (this.cacheAcara.length === 0) {
            await this.ambilSemuaAcara('Semua').catch(() => []);
        }
        const acara = this.cacheAcara.find((a) => String(a.id) === String(pendaftarCloud.acara_id)) || null;
        const statusOp = acara ? jadwalGPMMobileService.hitungStatusOperasional(acara) : null;
        const parsed = this.parseDataPendaftar(pendaftarCloud);

        let statusKehadiran = parsed.status_kehadiran || 'Menunggu';
        if (
            String(statusKehadiran).toLowerCase() === 'menunggu' &&
            String(parsed.jalur_pendaftaran || 'Daring').toLowerCase() === 'daring' &&
            statusOp?.lewatBatasHadir
        ) {
            statusKehadiran = 'Hangus';
            await supabaseClient.tandaiHangusPendaftarDaring(pendaftarCloud.acara_id).catch(() => []);
        }

        return {
            ...parsed,
            status_kehadiran: statusKehadiran as ItemPendaftarGPM['status_kehadiran'],
            acara: acara
                ? {
                    id: acara.id,
                    nama_acara: acara.nama_acara,
                    lokasi: acara.lokasi,
                    tanggal: acara.tanggal,
                    jam_mulai: acara.jam_mulai,
                    jam_selesai: acara.jam_selesai,
                    batas_hadir: statusOp?.batasHadir || acara.batas_hadir || null,
                    lewat_batas_hadir: Boolean(statusOp?.lewatBatasHadir),
                    status: statusOp?.sudahBerakhir ? 'Selesai' : acara.status,
                    terkunci_waktu: Boolean(statusOp?.sudahBerakhir)
                }
                : null
        };
    }

    // 5. Petugas Verifikasi / Batalkan Kehadiran (TERKUNCI JIKA ACARA SELESAI ATAU TIKET SUDAH HANGUS)
    async verifikasiKehadiran(kodeBarcode: string, statusBaru: 'Hadir' | 'Menunggu' = 'Hadir', petugasId: string | null = null): Promise<ItemPendaftarGPM> {
        const kode = String(kodeBarcode || '').trim().toUpperCase();
        if (!kode) throw new Error('Kode tiket QR tidak boleh kosong!');
        const statusFinal: 'Hadir' | 'Menunggu' = String(statusBaru).toLowerCase() === 'menunggu' ? 'Menunggu' : 'Hadir';

        const cekTiket = await this.scanBarcode(kode);
        if (String(cekTiket?.status_kehadiran || '').toLowerCase() === 'hangus') {
            throw new Error(
                `Tiket antrean #${cekTiket.nomor_antrean} sudah HANGUS karena melewati batas hadir daring (${cekTiket.acara?.batas_hadir || '-'} WITA). Kuota telah dialihkan ke antrean langsung di lokasi.`
            );
        }

        try {
            const resRpc = await supabaseClient.verifikasiPendaftarGPMViaRPC(kode, statusFinal, petugasId);
            return Array.isArray(resRpc) ? resRpc[0] : resRpc;
        } catch (errRpc: any) {
            const pesanRpc = String(errRpc?.message || '').toLowerCase();
            const bolehFallbackBatasManual =
                !cekTiket?.acara?.lewat_batas_hadir &&
                !cekTiket?.acara?.terkunci_waktu &&
                (pesanRpc.includes('melewati batas hadir') || pesanRpc.includes('batas hadir'));
            if (!this.adalahErrorRpcBelumAda(errRpc) && !bolehFallbackBatasManual) {
                throw new Error(String(errRpc?.message || 'Gagal memverifikasi tiket QR.').replace(/^Supabase Error:\s*/i, ''));
            }
        }

        if (cekTiket?.acara?.terkunci_waktu || String(cekTiket?.acara?.status || '').toLowerCase() === 'selesai') {
            throw new Error(`Verifikasi QR dikunci: Jadwal kegiatan GPM "${cekTiket.acara?.nama_acara || 'GPM'}" telah berakhir.`);
        }

        const payload: any = {
            status_kehadiran: statusFinal,
            waktu_kehadiran: statusFinal === 'Hadir' ? new Date().toISOString() : null
        };
        if (petugasId && statusFinal === 'Hadir') {
            payload.petugas_verifikasi = petugasId;
        }
        const res = await supabaseClient.request<any[]>(`pendaftar_gpm?kode_barcode=eq.${encodeURIComponent(kode)}`, 'PATCH', payload);
        return Array.isArray(res) && res.length > 0 ? res[0] : (res as any);
    }

    // 5B. Petugas Konfirmasi Pengambilan Bahan Pangan oleh Warga (Setelah Diverifikasi Hadir)
    async konfirmasiPengambilanPangan(pendaftarId: string, petugasId: string | null = null): Promise<any> {
        if (!pendaftarId) throw new Error('ID pendaftar tidak valid.');
        return supabaseClient.konfirmasiPengambilanPanganGPM(pendaftarId, petugasId);
    }

    // 6. Mengambil Daftar Pendaftar untuk Petugas (Data Riil DB)
    async ambilPendaftarAcara(acara_id?: string) {
        const dataCloud = await supabaseClient.getPendaftarGPM(acara_id);
        const list = Array.isArray(dataCloud) ? dataCloud : [];
        const hadir = list.filter((p) => String(p.status_kehadiran || '').toLowerCase() === 'hadir').length;
        const hangus = list.filter((p) => String(p.status_kehadiran || '').toLowerCase() === 'hangus').length;
        const menunggu = Math.max(0, list.length - hadir - hangus);
        this.cachePendaftar = list;
        return {
            sukses: true,
            total: list.length,
            statistik: {
                total_antrean: hadir + menunggu,
                total_hadir: hadir,
                total_menunggu: menunggu,
                total_hangus: hangus
            },
            data: list
        };
    }

    // 7. Petugas Tambah Acara GPM Baru (FIX BUG FATAL: LANGSUNG SIMPAN KE SUPABASE!)
    async tambahAcara(dataAcara: Partial<ItemAcaraGPM>): Promise<ItemAcaraGPM> {
        const tervalidasi = jadwalGPMMobileService.validasiFormAcaraBaru(dataAcara);
        const itemMasuk = await supabaseClient.tambahAcaraGPM({
            ...tervalidasi,
            status: 'Aktif'
        });
        return itemMasuk;
    }

    // 8. Kepala Bidang / Superadmin Mengubah / Menambah Kuota Acara GPM Aktif
    async ubahKuotaAcara(acaraId: string, kuotaBaru: number): Promise<any> {
        const angka = parseInt(String(kuotaBaru || 0), 10);
        if (!Number.isFinite(angka) || angka < 1) {
            throw new Error('Kuota maksimal harus berupa angka minimal 1.');
        }

        try {
            const resRpc = await supabaseClient.ubahKuotaAcaraGPMViaRPC(acaraId, angka);
            return Array.isArray(resRpc) ? resRpc[0] : resRpc;
        } catch (errRpc: any) {
            if (!this.adalahErrorRpcBelumAda(errRpc)) {
                throw new Error(String(errRpc?.message || 'Gagal mengubah kuota acara GPM.').replace(/^Supabase Error:\s*/i, ''));
            }
        }

        const semua = await this.ambilSemuaAcara('Semua');
        const acara = semua.find((a) => String(a.id) === String(acaraId));
        if (!acara) throw new Error('Acara GPM tidak ditemukan.');
        const st = jadwalGPMMobileService.hitungStatusOperasional(acara);
        if (st.sudahBerakhir) {
            throw new Error('Kuota tidak dapat diubah karena kegiatan GPM sudah berakhir/selesai.');
        }
        if (angka < st.terisi) {
            throw new Error(`Kuota baru (${angka}) tidak boleh lebih kecil dari jumlah warga yang sudah terdaftar (${st.terisi}).`);
        }

        return supabaseClient.updateAcaraGPM(acaraId, {
            kuota_maksimal: angka,
            diperbarui_pada: new Date().toISOString()
        });
    }

    // // Modul: Perbarui Pengaturan Acara GPM Mobile (Kuota, Batas Hadir Daring & Mode Pendaftaran — Khusus Kabid & Superadmin)
    async perbaruiPengaturanAcara(
        acaraId: string,
        pengaturan: { kuota_maksimal?: number | string; batas_hadir?: string | null; mode_pendaftaran?: string } = {}
    ): Promise<any> {
        const semua = await this.ambilSemuaAcara('Semua');
        const acara = semua.find((a) => String(a.id) === String(acaraId));
        if (!acara) throw new Error('Acara GPM tidak ditemukan.');

        const st = jadwalGPMMobileService.hitungStatusOperasional(acara);
        if (st.sudahBerakhir) {
            throw new Error('Pengaturan tidak dapat diubah karena kegiatan GPM sudah berakhir/selesai.');
        }

        const valid = jadwalGPMMobileService.validasiPengaturanAcara(acara, pengaturan);
        if (valid.kuota_maksimal < st.terisi) {
            throw new Error(`Kuota baru (${valid.kuota_maksimal}) tidak boleh lebih kecil dari jumlah warga yang sudah terdaftar (${st.terisi}).`);
        }

        if (valid.kuota_maksimal !== st.kuotaMaks) {
            try {
                await supabaseClient.ubahKuotaAcaraGPMViaRPC(acaraId, valid.kuota_maksimal);
            } catch (errRpc: any) {
                if (!this.adalahErrorRpcBelumAda(errRpc)) {
                    throw new Error(String(errRpc?.message || 'Gagal memperbarui kuota acara GPM.').replace(/^Supabase Error:\s*/i, ''));
                }
            }
        }

        return supabaseClient.updateAcaraGPM(
            acaraId,
            {
                kuota_maksimal: valid.kuota_maksimal,
                batas_hadir: valid.batas_hadir,
                mode_pendaftaran: valid.mode_pendaftaran,
                diperbarui_pada: new Date().toISOString()
            },
            acara.deskripsi || ''
        );
    }

    // 9. Selesaikan Lebih Awal & Kunci Kegiatan GPM (Khusus Kepala Bidang / Superadmin)
    async selesaikanAcara(id: string): Promise<boolean> {
        await supabaseClient.updateAcaraGPM(id, {
            status: 'Selesai',
            diperbarui_pada: new Date().toISOString()
        });
        return true;
    }

    // 10. Hapus Acara GPM & Seluruh Riwayat Antrean (Khusus Kepala Bidang / Superadmin)
    async hapusAcara(id: string): Promise<boolean> {
        await supabaseClient.hapusAcaraGPM(id);
        return true;
    }

    // 11. Mengambil Riwayat Acara yang Sudah Selesai (Terurut Terbaru)
    async ambilRiwayatAcara(): Promise<ItemAcaraGPM[]> {
        const semua = await this.ambilSemuaAcara('Semua');
        return jadwalGPMMobileService.urutkanRiwayatSelesai(semua);
    }

    // 12A. Ekspor Rekapitulasi Pendaftar Acara GPM ke File Excel Resmi (.xlsx) — Anti-Scientific-Notation NIK/KK
    eksporKeExcel(
        acara: ItemAcaraGPM | any,
        daftarPendaftar: ItemPendaftarGPM[] | any[],
        penandatangan: { nama?: string; nip?: string; jabatan?: string } = {}
    ): boolean {
        if (!acara) return false;
        const pendaftar = (Array.isArray(daftarPendaftar) ? daftarPendaftar : []).map((p) => this.parseDataPendaftar(p));
        const totalPendaftar = pendaftar.length;
        const totalHadir = pendaftar.filter((p) => String(p.status_kehadiran || '').toLowerCase() === 'hadir').length;
        const totalHangus = pendaftar.filter((p) => String(p.status_kehadiran || '').toLowerCase() === 'hangus').length;
        const totalMenunggu = Math.max(0, totalPendaftar - totalHadir - totalHangus);
        const totalSudahAmbil = pendaftar.filter((p) => String(p.status_pengambilan || '').toLowerCase() === 'sudah diambil').length;
        const batasHadir = acara.batas_hadir || jadwalGPMMobileService.hitungBatasHadir(acara);
        const kuotaMaks = Number(acara.kuota_maksimal || acara.target_kuota || 0) || 0;
        const serapan = kuotaMaks > 0 ? `${((totalHadir / kuotaMaks) * 100).toFixed(1)}%` : '0.0%';

        const skrg = new Date();
        const waktuUnduh = `${skrg.toLocaleString('id-ID', {
            timeZone: 'Asia/Makassar',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        })} WITA`;
        const tanggalTtd = skrg.toLocaleDateString('id-ID', {
            timeZone: 'Asia/Makassar',
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        });

        const namaPejabat = String(penandatangan?.nama || '').trim();
        const nipPejabat = String(penandatangan?.nip || '').trim();
        const barisNama = namaPejabat ? `( ${namaPejabat} )` : '( ........................................ )';
        const barisNip = nipPejabat ? `NIP. ${nipPejabat}` : 'NIP. ........................................';
        const modePenerimaLabel = String(acara.mode_penerima || 'individu').toLowerCase() === 'keluarga'
            ? 'Berbasis Keluarga (1 KK = 1 Antrean)'
            : 'Berbasis Individu (1 NIK = 1 Antrean)';

        const baris: BarisExcelResmi[] = [
            { tinggi: 24, sel: [{ v: 'PEMERINTAH KOTA MANADO', s: 1 }] },
            { tinggi: 20, sel: [{ v: 'DINAS PANGAN KOTA MANADO', s: 2 }] },
            { tinggi: 19, sel: [{ v: 'BIDANG CADANGAN DAN DISTRIBUSI PANGAN', s: 2 }] },
            { tinggi: 17, sel: [{ v: 'Jl. Balai Kota No. 1, Tikala, Kota Manado, Sulawesi Utara — Portal Resmi SIPATOKAAN', s: 3 }] },
            { tinggi: 8, sel: [] },
            { tinggi: 22, sel: [{ v: 'REKAPITULASI DAFTAR HADIR & ANTREAN GERAKAN PANGAN MURAH (GPM)', s: 4 }] },
            {
                tinggi: 20,
                sel: [
                    { v: 'Nama Kegiatan GPM', s: 5 }, null,
                    { v: acara.nama_acara || '-', s: 6 }, null, null, null,
                    { v: 'Jadwal & Batas Hadir', s: 5 }, null,
                    { v: `${String(acara.tanggal || '-').split('T')[0]} (${acara.jam_mulai || '08:00'} - ${acara.jam_selesai || '14:00'} WITA • Batas Daring ${batasHadir} WITA)`, s: 6 }, null, null, null
                ]
            },
            {
                tinggi: 20,
                sel: [
                    { v: 'Lokasi & Kecamatan', s: 5 }, null,
                    { v: `${acara.lokasi || '-'} (Kec. ${acara.kecamatan || '-'})`, s: 6 }, null, null, null,
                    { v: 'Status & Mode Penerima', s: 5 }, null,
                    { v: `${acara.status || 'Aktif'} • ${modePenerimaLabel}`, s: 6 }, null, null, null
                ]
            },
            {
                tinggi: 20,
                sel: [
                    { v: 'Komoditas Tersedia', s: 5 }, null,
                    { v: acara.komoditas_tersedia || '-', s: 6 }, null, null, null,
                    { v: 'Ringkasan Kehadiran', s: 5 }, null,
                    { v: `Kuota ${kuotaMaks} • Daftar ${totalPendaftar} • Hadir ${totalHadir} (${serapan}) • Ambil Pangan ${totalSudahAmbil}`, s: 6 }, null, null, null
                ]
            },
            {
                tinggi: 19,
                sel: [
                    { v: 'Waktu Unduh Rekap', s: 5 }, null,
                    { v: waktuUnduh, s: 6 }, null, null, null,
                    { v: 'Menunggu / Hangus', s: 5 }, null,
                    { v: `${totalMenunggu} Menunggu • ${totalHangus} Hangus (Dialihkan)`, s: 6 }, null, null, null
                ]
            },
            { tinggi: 10, sel: [] },
            {
                tinggi: 28,
                sel: [
                    { v: 'No', s: 7 },
                    { v: 'No. Antrean', s: 7 },
                    { v: 'Nama Lengkap', s: 7 },
                    { v: 'NIK (16 Digit)', s: 7 },
                    { v: 'No. KK (16 Digit)', s: 7 },
                    { v: 'Jalur', s: 7 },
                    { v: 'No. Telepon / WA', s: 7 },
                    { v: 'Kode Tiket QR', s: 7 },
                    { v: 'Status Kehadiran', s: 7 },
                    { v: 'Pengambilan Pangan', s: 7 },
                    { v: 'Waktu Daftar', s: 7 },
                    { v: 'Waktu Hadir', s: 7 }
                ]
            }
        ];

        const merges = [
            'A1:L1', 'A2:L2', 'A3:L3', 'A4:L4', 'A6:L6',
            'A7:B7', 'C7:F7', 'G7:H7', 'I7:L7',
            'A8:B8', 'C8:F8', 'G8:H8', 'I8:L8',
            'A9:B9', 'C9:F9', 'G9:H9', 'I9:L9',
            'A10:B10', 'C10:F10', 'G10:H10', 'I10:L10'
        ];

        if (pendaftar.length === 0) {
            const emptyRow = baris.length + 1;
            baris.push({
                tinggi: 24,
                sel: [{ v: 'Belum ada warga yang terdaftar pada kegiatan GPM ini.', s: 9 }]
            });
            merges.push(`A${emptyRow}:L${emptyRow}`);
        } else {
            pendaftar.forEach((p, idx) => {
                const zebra = idx % 2 === 1;
                const sTeks = zebra ? 12 : 8;
                const sTengah = zebra ? 13 : 9;
                const isHadir = String(p.status_kehadiran || '').toLowerCase() === 'hadir';
                const isHangus = String(p.status_kehadiran || '').toLowerCase() === 'hangus';
                const isDiambil = String(p.status_pengambilan || '').toLowerCase() === 'sudah diambil';
                const rawTelp = String(p.nomor_telepon || '').trim() || '-';
                const waktuDaftar = p.waktu_mendaftar
                    ? new Date(p.waktu_mendaftar).toLocaleString('id-ID', { timeZone: 'Asia/Makassar' })
                    : '-';
                const waktuHadir = p.waktu_kehadiran
                    ? new Date(p.waktu_kehadiran).toLocaleString('id-ID', { timeZone: 'Asia/Makassar' })
                    : (isHadir ? 'Hadir di Lokasi' : (isHangus ? 'Hangus (Dialihkan)' : '-'));

                baris.push({
                    tinggi: 21,
                    sel: [
                        { v: idx + 1, t: 'n', s: sTengah },
                        { v: `#${String(p.nomor_antrean || idx + 1).padStart(3, '0')}`, t: 's', s: sTengah },
                        { v: p.nama_bersih || p.nama_pendaftar || '-', t: 's', s: sTeks },
                        { v: p.nik && p.nik !== '-' ? String(p.nik) : '-', t: 's', s: sTengah },
                        { v: p.no_kk ? String(p.no_kk) : '-', t: 's', s: sTengah },
                        { v: p.jalur_pendaftaran || 'Daring', t: 's', s: sTengah },
                        { v: rawTelp, t: 's', s: sTengah },
                        { v: p.kode_barcode || '-', t: 's', s: sTengah },
                        { v: isHangus ? 'Hangus (Dialihkan)' : (p.status_kehadiran || 'Menunggu'), t: 's', s: isHadir ? 21 : 22 },
                        { v: p.status_pengambilan || 'Belum Diambil', t: 's', s: isDiambil ? 21 : sTengah },
                        { v: waktuDaftar, t: 's', s: sTengah },
                        { v: waktuHadir, t: 's', s: sTengah }
                    ]
                });
            });
        }

        const rowTotal = baris.length + 1;
        baris.push({
            tinggi: 24,
            sel: [
                { v: `RINGKASAN: ${totalPendaftar} TOTAL  |  ${totalHadir} HADIR (${serapan})  |  ${totalSudahAmbil} SUDAH AMBIL  |  ${totalMenunggu} MENUNGGU  |  ${totalHangus} HANGUS (DIALIHKAN)`, s: 16 }
            ]
        });
        merges.push(`A${rowTotal}:L${rowTotal}`);

        const jabatanTtd = String((penandatangan as any)?.jabatan || 'Kepala Bidang Cadangan dan Distribusi Pangan').trim() || 'Kepala Bidang Cadangan dan Distribusi Pangan';
        const ttdStart = baris.length + 2;
        baris.push(
            { tinggi: 14, sel: [] },
            { tinggi: 19, sel: [null, null, null, null, null, null, null, null, { v: `Manado, ${tanggalTtd}`, s: 18 }] },
            { tinggi: 19, sel: [null, null, null, null, null, null, null, null, { v: 'Mengetahui dan Mengesahkan,', s: 18 }] },
            { tinggi: 19, sel: [null, null, null, null, null, null, null, null, { v: jabatanTtd, s: 19 }] },
            { tinggi: 19, sel: [null, null, null, null, null, null, null, null, { v: 'Dinas Pangan Kota Manado', s: 18 }] },
            { tinggi: 18, sel: [] },
            { tinggi: 18, sel: [] },
            { tinggi: 18, sel: [] },
            { tinggi: 20, sel: [null, null, null, null, null, null, null, null, { v: barisNama, s: 19 }] },
            { tinggi: 19, sel: [null, null, null, null, null, null, null, null, { v: barisNip, s: 18 }] }
        );

        merges.push(
            `I${ttdStart}:L${ttdStart}`,
            `I${ttdStart + 1}:L${ttdStart + 1}`,
            `I${ttdStart + 2}:L${ttdStart + 2}`,
            `I${ttdStart + 3}:L${ttdStart + 3}`,
            `I${ttdStart + 7}:L${ttdStart + 7}`,
            `I${ttdStart + 8}:L${ttdStart + 8}`
        );

        const namaFileBersih = (acara.nama_acara || 'GPM').replace(/[^a-zA-Z0-9_-]/g, '_');
        const tglBersih = String(acara.tanggal || 'arsip').split('T')[0];

        return excelResmiMobileService.unduhWorkbookXlsx(
            `Rekap_GPM_${namaFileBersih}_${tglBersih}.xlsx`,
            [
                {
                    namaSheet: 'Daftar Hadir GPM',
                    lebarKolom: [6, 13, 25, 20, 20, 12, 17, 22, 16, 18, 20, 20],
                    merges,
                    baris
                }
            ]
        );
    }

    // 12A-2. Penyaring Rentang Tanggal Kegiatan GPM (YYYY-MM-DD, Inklusif)
    saringAcaraRentangTanggal<T extends { tanggal?: string }>(
        daftarAcara: T[] = [],
        tanggalMulai = '',
        tanggalAkhir = ''
    ): T[] {
        const list = Array.isArray(daftarAcara) ? daftarAcara : [];
        const mulai = String(tanggalMulai || '').trim().slice(0, 10);
        const akhir = String(tanggalAkhir || '').trim().slice(0, 10);
        if (!mulai && !akhir) return list;

        const batasAwal = mulai && akhir && mulai > akhir ? akhir : mulai;
        const batasAkhir = mulai && akhir && mulai > akhir ? mulai : akhir;

        return list.filter((acara) => {
            const tgl = String(acara?.tanggal || '').split('T')[0].trim();
            if (!tgl) return false;
            if (batasAwal && tgl < batasAwal) return false;
            if (batasAkhir && tgl > batasAkhir) return false;
            return true;
        });
    }

    // 12A-3. Preset Rentang Tanggal Cepat WITA ('semua' | '7hari' | '30hari' | 'bulan_ini')
    hitungRentangPresetWITA(preset: 'semua' | '7hari' | '30hari' | 'bulan_ini' = 'semua'): { tanggalMulai: string; tanggalAkhir: string } {
        if (!preset || preset === 'semua') {
            return { tanggalMulai: '', tanggalAkhir: '' };
        }
        const skrg = new Date();
        const akhirISO = skrg.toLocaleDateString('sv-SE', { timeZone: 'Asia/Makassar' });
        const [thn, bln] = akhirISO.split('-');
        if (preset === 'bulan_ini') {
            return { tanggalMulai: `${thn}-${bln}-01`, tanggalAkhir: akhirISO };
        }
        const hari = preset === '7hari' ? 7 : 30;
        const awalHariIni = new Date(`${akhirISO}T00:00:00+08:00`);
        const mulaiDate = new Date(awalHariIni.getTime() - Math.max(0, hari - 1) * 86400000);
        const mulaiISO = mulaiDate.toLocaleDateString('sv-SE', { timeZone: 'Asia/Makassar' });
        return { tanggalMulai: mulaiISO, tanggalAkhir: akhirISO };
    }

    // 12A-4. Ekspor Massal / Rentang Waktu Riwayat GPM ke 1 File Excel Resmi (.xlsx) Multi-Sheet
    eksporBanyakAcaraKeExcel(
        daftarAcara: any[] = [],
        petaPendaftarPerAcara: Record<string, any[]> = {},
        opsi: {
            penandatangan?: { nama?: string; nip?: string; jabatan?: string };
            tanggalMulai?: string;
            tanggalAkhir?: string;
            judulDokumen?: string;
        } = {}
    ): boolean {
        const listAcara = Array.isArray(daftarAcara) ? daftarAcara : [];
        if (listAcara.length === 0) return false;

        const penandatangan = opsi?.penandatangan || {};
        const mulaiRaw = String(opsi?.tanggalMulai || '').trim().slice(0, 10);
        const akhirRaw = String(opsi?.tanggalAkhir || '').trim().slice(0, 10);
        const mulai = mulaiRaw && akhirRaw && mulaiRaw > akhirRaw ? akhirRaw : mulaiRaw;
        const akhir = mulaiRaw && akhirRaw && mulaiRaw > akhirRaw ? mulaiRaw : akhirRaw;
        const judulDokumen = String(opsi?.judulDokumen || 'REKAPITULASI RIWAYAT KEGIATAN GERAKAN PANGAN MURAH (GPM)').trim();

        const labelPeriode = mulai && akhir
            ? `${jadwalGPMMobileService.formatTanggalID(mulai)} s.d. ${jadwalGPMMobileService.formatTanggalID(akhir)}`
            : mulai
                ? `Mulai ${jadwalGPMMobileService.formatTanggalID(mulai)}`
                : akhir
                    ? `Sampai ${jadwalGPMMobileService.formatTanggalID(akhir)}`
                    : 'Semua Periode (Seluruh Riwayat)';

        const skrg = new Date();
        const waktuUnduh = `${skrg.toLocaleString('id-ID', {
            timeZone: 'Asia/Makassar',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        })} WITA`;
        const tanggalTtd = skrg.toLocaleDateString('id-ID', {
            timeZone: 'Asia/Makassar',
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        });
        const slugHariIni = skrg.toLocaleDateString('sv-SE', { timeZone: 'Asia/Makassar' });

        const namaPejabat = String(penandatangan?.nama || '').trim();
        const nipPejabat = String(penandatangan?.nip || '').trim();
        const jabatanTtd = String(penandatangan?.jabatan || 'Kepala Bidang Cadangan dan Distribusi Pangan').trim() || 'Kepala Bidang Cadangan dan Distribusi Pangan';
        const barisNama = namaPejabat ? `( ${namaPejabat} )` : '( ........................................ )';
        const barisNip = nipPejabat ? `NIP. ${nipPejabat}` : 'NIP. ........................................';

        const terurut = [...listAcara].sort((a, b) =>
            String(b.tanggal || '').localeCompare(String(a.tanggal || ''))
        );

        let totalKuotaSemua = 0;
        let totalDaftarSemua = 0;
        let totalHadirSemua = 0;
        let totalHangusSemua = 0;
        let totalAmbilSemua = 0;
        const semuaBarisWarga: { acara: any; p: ItemPendaftarGPM }[] = [];

        const dataRingkas = terurut.map((acara) => {
            const mentah = Array.isArray(petaPendaftarPerAcara?.[String(acara.id)])
                ? petaPendaftarPerAcara[String(acara.id)]
                : [];
            const pendaftar = mentah.map((p) => this.parseDataPendaftar(p));
            const kuota = Math.max(0, Number(acara.kuota_maksimal ?? acara.target_kuota ?? 0) || 0);
            const jmlDaftar = pendaftar.length > 0 ? pendaftar.length : Math.max(0, Number(acara.antrean_terisi ?? acara.terdaftar ?? 0) || 0);
            const jmlHadir = pendaftar.length > 0
                ? pendaftar.filter((p) => String(p.status_kehadiran || '').toLowerCase() === 'hadir').length
                : Math.max(0, Number(acara.total_hadir ?? acara.terlayani ?? 0) || 0);
            const jmlHangus = pendaftar.length > 0
                ? pendaftar.filter((p) => String(p.status_kehadiran || '').toLowerCase() === 'hangus').length
                : Math.max(0, Number(acara.total_hangus ?? 0) || 0);
            const jmlAmbil = pendaftar.filter((p) => String(p.status_pengambilan || '').toLowerCase() === 'sudah diambil').length;
            const serapan = kuota > 0 ? `${((jmlHadir / kuota) * 100).toFixed(1)}%` : '0.0%';

            totalKuotaSemua += kuota;
            totalDaftarSemua += jmlDaftar;
            totalHadirSemua += jmlHadir;
            totalHangusSemua += jmlHangus;
            totalAmbilSemua += jmlAmbil;

            pendaftar.forEach((p) => {
                semuaBarisWarga.push({ acara, p });
            });

            return { acara, kuota, jmlDaftar, jmlHadir, jmlHangus, jmlAmbil, serapan };
        });

        const serapanTotal = totalKuotaSemua > 0 ? `${((totalHadirSemua / totalKuotaSemua) * 100).toFixed(1)}%` : '0.0%';

        const baris1: BarisExcelResmi[] = [
            { tinggi: 24, sel: [{ v: 'PEMERINTAH KOTA MANADO', s: 1 }] },
            { tinggi: 20, sel: [{ v: 'DINAS PANGAN KOTA MANADO', s: 2 }] },
            { tinggi: 19, sel: [{ v: 'BIDANG CADANGAN DAN DISTRIBUSI PANGAN', s: 2 }] },
            { tinggi: 17, sel: [{ v: 'Jl. Balai Kota No. 1, Tikala, Kota Manado, Sulawesi Utara — Portal Resmi SIPATOKAAN', s: 3 }] },
            { tinggi: 8, sel: [] },
            { tinggi: 22, sel: [{ v: judulDokumen, s: 4 }] },
            {
                tinggi: 20,
                sel: [
                    { v: 'Periode / Rentang Waktu', s: 5 }, null,
                    { v: labelPeriode, s: 6 }, null, null, null,
                    { v: 'Waktu Unduh (WITA)', s: 5 }, null,
                    { v: waktuUnduh, s: 6 }, null, null, null
                ]
            },
            {
                tinggi: 20,
                sel: [
                    { v: 'Total Kegiatan GPM', s: 5 }, null,
                    { v: `${terurut.length} Kegiatan GPM`, s: 6 }, null, null, null,
                    { v: 'Akumulasi Realisasi', s: 5 }, null,
                    { v: `Kuota ${totalKuotaSemua} • Daftar ${totalDaftarSemua} • Hadir ${totalHadirSemua} (${serapanTotal}) • Hangus ${totalHangusSemua}`, s: 6 }, null, null, null
                ]
            },
            { tinggi: 10, sel: [] },
            {
                tinggi: 28,
                sel: [
                    { v: 'No', s: 7 },
                    { v: 'Nama Kegiatan GPM', s: 7 },
                    { v: 'Lokasi Pelaksanaan', s: 7 },
                    { v: 'Kecamatan', s: 7 },
                    { v: 'Tanggal', s: 7 },
                    { v: 'Jam (WITA)', s: 7 },
                    { v: 'Kuota', s: 7 },
                    { v: 'Mendaftar', s: 7 },
                    { v: 'Hadir', s: 7 },
                    { v: 'Serapan', s: 7 },
                    { v: 'Hangus', s: 7 },
                    { v: 'Status', s: 7 }
                ]
            }
        ];

        const merges1 = [
            'A1:L1', 'A2:L2', 'A3:L3', 'A4:L4', 'A6:L6',
            'A7:B7', 'C7:F7', 'G7:H7', 'I7:L7',
            'A8:B8', 'C8:F8', 'G8:H8', 'I8:L8'
        ];

        dataRingkas.forEach((item, idx) => {
            const zebra = idx % 2 === 1;
            const sTeks = zebra ? 12 : 8;
            const sTengah = zebra ? 13 : 9;
            const sAngka = zebra ? 14 : 10;
            const statusTeks = item.acara.status || 'Selesai';
            const isSelesai = String(statusTeks).toLowerCase() !== 'aktif';
            baris1.push({
                tinggi: 22,
                sel: [
                    { v: idx + 1, t: 'n', s: sTengah },
                    { v: item.acara.nama_acara || '-', t: 's', s: sTeks },
                    { v: item.acara.lokasi || '-', t: 's', s: sTeks },
                    { v: item.acara.kecamatan || '-', t: 's', s: sTengah },
                    { v: String(item.acara.tanggal || '-').split('T')[0], t: 's', s: sTengah },
                    { v: `${item.acara.jam_mulai || '08:00'} - ${item.acara.jam_selesai || '14:00'}`, t: 's', s: sTengah },
                    { v: item.kuota, t: 'n', s: sAngka },
                    { v: item.jmlDaftar, t: 'n', s: sAngka },
                    { v: item.jmlHadir, t: 'n', s: sAngka },
                    { v: item.serapan, t: 's', s: sTengah },
                    { v: item.jmlHangus, t: 'n', s: sAngka },
                    { v: statusTeks, t: 's', s: isSelesai ? 21 : 22 }
                ]
            });
        });

        const rowTot1 = baris1.length + 1;
        baris1.push({
            tinggi: 24,
            sel: [
                { v: `TOTAL KESELURUHAN (${terurut.length} KEGIATAN GPM)`, s: 16 }, null, null, null, null, null,
                { v: totalKuotaSemua, t: 'n', s: 20 },
                { v: totalDaftarSemua, t: 'n', s: 20 },
                { v: totalHadirSemua, t: 'n', s: 20 },
                { v: serapanTotal, t: 's', s: 16 },
                { v: totalHangusSemua, t: 'n', s: 20 },
                { v: `${totalAmbilSemua} Ambil`, t: 's', s: 16 }
            ]
        });
        merges1.push(`A${rowTot1}:F${rowTot1}`);

        const ttd1 = baris1.length + 2;
        baris1.push(
            { tinggi: 14, sel: [] },
            { tinggi: 19, sel: [null, null, null, null, null, null, null, null, { v: `Manado, ${tanggalTtd}`, s: 18 }] },
            { tinggi: 19, sel: [null, null, null, null, null, null, null, null, { v: 'Mengetahui dan Mengesahkan,', s: 18 }] },
            { tinggi: 19, sel: [null, null, null, null, null, null, null, null, { v: jabatanTtd, s: 19 }] },
            { tinggi: 19, sel: [null, null, null, null, null, null, null, null, { v: 'Dinas Pangan Kota Manado', s: 18 }] },
            { tinggi: 18, sel: [] },
            { tinggi: 18, sel: [] },
            { tinggi: 18, sel: [] },
            { tinggi: 20, sel: [null, null, null, null, null, null, null, null, { v: barisNama, s: 19 }] },
            { tinggi: 19, sel: [null, null, null, null, null, null, null, null, { v: barisNip, s: 18 }] }
        );
        merges1.push(
            `I${ttd1}:L${ttd1}`, `I${ttd1 + 1}:L${ttd1 + 1}`, `I${ttd1 + 2}:L${ttd1 + 2}`,
            `I${ttd1 + 3}:L${ttd1 + 3}`, `I${ttd1 + 7}:L${ttd1 + 7}`, `I${ttd1 + 8}:L${ttd1 + 8}`
        );

        const baris2: BarisExcelResmi[] = [
            { tinggi: 24, sel: [{ v: 'RINCIAN SELURUH PENDAFTAR & KEHADIRAN GERAKAN PANGAN MURAH (GPM)', s: 1 }] },
            { tinggi: 18, sel: [{ v: `Dinas Pangan Kota Manado • Periode: ${labelPeriode} • Diunduh: ${waktuUnduh}`, s: 3 }] },
            { tinggi: 8, sel: [] },
            {
                tinggi: 28,
                sel: [
                    { v: 'No', s: 7 },
                    { v: 'Nama Kegiatan GPM', s: 7 },
                    { v: 'Tanggal GPM', s: 7 },
                    { v: 'Kecamatan', s: 7 },
                    { v: 'No. Antrean', s: 7 },
                    { v: 'Nama Lengkap', s: 7 },
                    { v: 'NIK (16 Digit)', s: 7 },
                    { v: 'No. KK (16 Digit)', s: 7 },
                    { v: 'Jalur', s: 7 },
                    { v: 'No. Telepon / WA', s: 7 },
                    { v: 'Kode Tiket QR', s: 7 },
                    { v: 'Status Kehadiran', s: 7 },
                    { v: 'Pengambilan Pangan', s: 7 },
                    { v: 'Waktu Daftar', s: 7 },
                    { v: 'Waktu Hadir', s: 7 }
                ]
            }
        ];
        const merges2 = ['A1:O1', 'A2:O2'];

        if (semuaBarisWarga.length === 0) {
            const emptyR2 = baris2.length + 1;
            baris2.push({
                tinggi: 24,
                sel: [{ v: 'Belum ada data warga pendaftar pada daftar kegiatan GPM terpilih.', s: 9 }]
            });
            merges2.push(`A${emptyR2}:O${emptyR2}`);
        } else {
            semuaBarisWarga.forEach(({ acara, p }, idx) => {
                const zebra = idx % 2 === 1;
                const sTeks = zebra ? 12 : 8;
                const sTengah = zebra ? 13 : 9;
                const isHadir = String(p.status_kehadiran || '').toLowerCase() === 'hadir';
                const isHangus = String(p.status_kehadiran || '').toLowerCase() === 'hangus';
                const isDiambil = String(p.status_pengambilan || '').toLowerCase() === 'sudah diambil';
                const waktuDaftar = p.waktu_mendaftar
                    ? new Date(p.waktu_mendaftar).toLocaleString('id-ID', { timeZone: 'Asia/Makassar' })
                    : '-';
                const waktuHadir = p.waktu_kehadiran
                    ? new Date(p.waktu_kehadiran).toLocaleString('id-ID', { timeZone: 'Asia/Makassar' })
                    : (isHadir ? 'Hadir di Lokasi' : (isHangus ? 'Hangus (Dialihkan)' : '-'));

                baris2.push({
                    tinggi: 21,
                    sel: [
                        { v: idx + 1, t: 'n', s: sTengah },
                        { v: acara.nama_acara || '-', t: 's', s: sTeks },
                        { v: String(acara.tanggal || '-').split('T')[0], t: 's', s: sTengah },
                        { v: acara.kecamatan || '-', t: 's', s: sTengah },
                        { v: `#${String(p.nomor_antrean || idx + 1).padStart(3, '0')}`, t: 's', s: sTengah },
                        { v: p.nama_bersih || p.nama_pendaftar || '-', t: 's', s: sTeks },
                        { v: p.nik && p.nik !== '-' ? String(p.nik) : '-', t: 's', s: sTengah },
                        { v: p.no_kk ? String(p.no_kk) : '-', t: 's', s: sTengah },
                        { v: p.jalur_pendaftaran || 'Daring', t: 's', s: sTengah },
                        { v: String(p.nomor_telepon || '').trim() || '-', t: 's', s: sTengah },
                        { v: p.kode_barcode || '-', t: 's', s: sTengah },
                        { v: isHangus ? 'Hangus (Dialihkan)' : (p.status_kehadiran || 'Menunggu'), t: 's', s: isHadir ? 21 : 22 },
                        { v: p.status_pengambilan || 'Belum Diambil', t: 's', s: isDiambil ? 21 : sTengah },
                        { v: waktuDaftar, t: 's', s: sTengah },
                        { v: waktuHadir, t: 's', s: sTengah }
                    ]
                });
            });
        }

        const slugRentang = mulai && akhir
            ? `${mulai}_sd_${akhir}`
            : mulai
                ? `dari_${mulai}`
                : akhir
                    ? `sampai_${akhir}`
                    : `Semua_${slugHariIni}`;

        return excelResmiMobileService.unduhWorkbookXlsx(
            `Rekap_Riwayat_GPM_${slugRentang}.xlsx`,
            [
                {
                    namaSheet: 'Ringkasan Riwayat GPM',
                    lebarKolom: [6, 28, 26, 15, 13, 16, 10, 12, 10, 11, 10, 13],
                    merges: merges1,
                    baris: baris1
                },
                {
                    namaSheet: 'Rincian Pendaftar GPM',
                    lebarKolom: [6, 26, 13, 14, 12, 24, 20, 20, 11, 16, 22, 16, 17, 20, 20],
                    merges: merges2,
                    baris: baris2
                }
            ]
        );
    }

    // 12B. Ekspor Rekapitulasi Data Pendaftar Acara ke File CSV (Cadangan — Delimiter Titik Koma Excel ID)
    eksporKeCSV(acara: ItemAcaraGPM, daftarPendaftar: ItemPendaftarGPM[] | any[]): boolean {
        if (!acara) return false;
        const pendaftar = Array.isArray(daftarPendaftar) ? daftarPendaftar : [];
        const totalPendaftar = pendaftar.length;
        const totalHadir = pendaftar.filter((p) => String(p.status_kehadiran || '').toLowerCase() === 'hadir').length;
        const totalHangus = pendaftar.filter((p) => String(p.status_kehadiran || '').toLowerCase() === 'hangus').length;
        const totalMenunggu = Math.max(0, totalPendaftar - totalHadir - totalHangus);
        const batasHadir = acara.batas_hadir || jadwalGPMMobileService.hitungBatasHadir(acara);

        let csv = '\uFEFFsep=;\n';
        csv += 'LAPORAN REKAPITULASI RESMI GERAKAN PANGAN MURAH (GPM)\n';
        csv += 'DINAS PANGAN PEMERINTAH KOTA MANADO\n\n';

        csv += 'RINGKASAN KEGIATAN\n';
        csv += `Nama Kegiatan;"${(acara.nama_acara || '').replace(/"/g, '""')}"\n`;
        csv += `Lokasi Pelaksanaan;"${(acara.lokasi || '').replace(/"/g, '""')} (Kec. ${(acara.kecamatan || '').replace(/"/g, '""')})"\n`;
        csv += `Jadwal Pelaksanaan;"${acara.tanggal || '-'} (${acara.jam_mulai || '08:00'} - ${acara.jam_selesai || '13:00'} WITA)"\n`;
        csv += `Batas Hadir Daring;"${batasHadir} WITA"\n`;
        csv += `Komoditas Disediakan;"${(acara.komoditas_tersedia || '').replace(/"/g, '""')}"\n`;
        csv += `Status Kegiatan;"${acara.status || 'Selesai'}"\n\n`;

        csv += 'DATA KUOTA & KEHADIRAN WARGA\n';
        csv += `Total Kuota Maksimal;${acara.kuota_maksimal || 0}\n`;
        csv += `Total Warga Mendaftar;${totalPendaftar}\n`;
        csv += `Total Warga Hadir (Terverifikasi);${totalHadir}\n`;
        csv += `Total Belum Hadir / Menunggu;${totalMenunggu}\n`;
        csv += `Total Tiket Hangus (Dialihkan);${totalHangus}\n`;
        csv += `Waktu Unduh Rekapitulasi;"${new Date().toLocaleString('id-ID')}"\n\n`;

        csv += 'DATA DETAIL PENDAFTAR & ANTREAN\n';
        csv += 'No Urut;Nomor Antrean;Nama Lengkap;NIK (16 Digit);No. KK (16 Digit);Jalur Pendaftaran;Nomor Telepon / WhatsApp;Kode Tiket QR;Status Kehadiran;Pengambilan Pangan;Waktu Pendaftaran;Waktu Hadir\n';

        pendaftar.forEach((p, index) => {
            const parsed = this.parseDataPendaftar(p);
            const noUrut = index + 1;
            const noAntrean = `="#${String(parsed.nomor_antrean || index + 1).padStart(3, '0')}"`;
            const nama = `"${(parsed.nama_bersih || '').replace(/"/g, '""')}"`;
            const nik = parsed.nik && parsed.nik !== '-' ? `="${parsed.nik}"` : '"-"';
            const kk = parsed.no_kk ? `="${parsed.no_kk}"` : '"-"';
            const jalur = `"${parsed.jalur_pendaftaran || 'Daring'}"`;
            const rawTelp = String(parsed.nomor_telepon || '').replace(/[^0-9]/g, '');
            const telp = rawTelp ? `="${rawTelp}"` : '"-"';
            const kode = `"${(parsed.kode_barcode || '').replace(/"/g, '""')}"`;
            const status = `"${parsed.status_kehadiran || 'Menunggu'}"`;
            const pengambilan = `"${parsed.status_pengambilan || 'Belum Diambil'}"`;
            const waktuDaftar = `"${parsed.waktu_mendaftar ? new Date(parsed.waktu_mendaftar).toLocaleString('id-ID') : '-'}"`;
            const waktuHadir = `"${parsed.waktu_kehadiran ? new Date(parsed.waktu_kehadiran).toLocaleString('id-ID') : (parsed.status_kehadiran === 'Hadir' ? 'Hadir di Lokasi' : '-')}"`;
            csv += `${noUrut};${noAntrean};${nama};${nik};${kk};${jalur};${telp};${kode};${status};${pengambilan};${waktuDaftar};${waktuHadir}\n`;
        });

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        const namaFileBersih = (acara.nama_acara || 'GPM').replace(/[^a-zA-Z0-9_-]/g, '_');
        link.setAttribute('href', url);
        link.setAttribute('download', `Rekap_GPM_${namaFileBersih}_${acara.tanggal || 'arsip'}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return true;
    }

    // 13. Statistik Global GPM Murni dari Basis Data (Tanpa Fallback Dummy)
    async ambilStatistik(): Promise<StatistikGPM> {
        const semuaAcara = await this.ambilSemuaAcara('Semua');
        const totalAntrean = semuaAcara.reduce((acc, a) => acc + (Number(a.antrean_terisi) || 0), 0);
        const totalHadir = semuaAcara.reduce((acc, a) => acc + (Number(a.total_hadir) || 0), 0);
        const gpmAktif = semuaAcara.filter((a) => !jadwalGPMMobileService.hitungStatusOperasional(a).sudahBerakhir).length;
        const gpmSelesai = semuaAcara.length - gpmAktif;

        return {
            total_gpm: semuaAcara.length,
            gpm_aktif: gpmAktif,
            gpm_selesai: gpmSelesai,
            total_antrean: totalAntrean,
            total_hadir: totalHadir,
            total_menunggu: Math.max(0, totalAntrean - totalHadir)
        };
    }
}

export const gpmMobileService = new GPMMobileApiService();
