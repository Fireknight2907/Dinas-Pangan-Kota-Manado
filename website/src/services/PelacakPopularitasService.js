// ===================================================================================
// Modul Algoritma Popularitas Komoditas ("Paling Banyak Dicari") - Website (OOP)
// Fungsi: Melacak interaksi nyata masyarakat (klik kartu/baris, buka modal detail,
//         pilih varian spesifik, dan pencarian kata kunci) secara persisten ke
//         PostgreSQL/Supabase via RPC atomik, dikombinasikan dengan peluruhan waktu
//         (Exponential Time Decay, half-life 24 jam) dan normalisasi adil lintas pasar
//         (MAX alih-alih SUM) agar perangkingan "Paling Banyak Dicari" akurat & adil.
// ===================================================================================

import { supabaseClient } from './SupabaseClient.js';

const STORAGE_KEY_JEJAK = 'sipatokaan_jejak_popularitas_v1';
const HALF_LIFE_JAM = 24;
const COOLDOWN_MS = 2000;
const MAKS_EVENT_PER_KOMODITAS = 40;

const BOBOT_INTERAKSI = {
    klik_detail: 1.5,
    pilih_varian: 1.2,
    pencarian: 1.0
};

export class PelacakPopularitasService {
    constructor() {
        this.petaCooldown = new Map();
        this.jejakLokal = this.muatJejakLokal();
    }

    normalisasiKunci(namaKomoditas) {
        return String(namaKomoditas || '').toLowerCase().replace(/\s+/g, ' ').trim();
    }

    muatJejakLokal() {
        try {
            if (typeof localStorage === 'undefined') return {};
            const mentah = localStorage.getItem(STORAGE_KEY_JEJAK);
            if (!mentah) return {};
            const parsed = JSON.parse(mentah);
            return parsed && typeof parsed === 'object' ? parsed : {};
        } catch {
            return {};
        }
    }

    simpanJejakLokal() {
        try {
            if (typeof localStorage === 'undefined') return;
            localStorage.setItem(STORAGE_KEY_JEJAK, JSON.stringify(this.jejakLokal));
        } catch { }
    }

    // Catat interaksi nyata pengguna (klik detail / pilih varian dropdown / pencarian kata kunci)
    // Mengembalikan true jika interaksi baru tercatat (tidak sedang dalam jeda anti-double-click)
    catatInteraksi(namaKomoditas, jenis = 'klik_detail') {
        const namaBersih = String(namaKomoditas || '').trim();
        const kunci = this.normalisasiKunci(namaBersih);
        if (!kunci) return false;

        const sekarang = Date.now();
        const kunciCooldown = `${kunci}::${jenis}`;
        const terakhir = this.petaCooldown.get(kunciCooldown) || 0;
        if (sekarang - terakhir < COOLDOWN_MS) {
            return false;
        }
        this.petaCooldown.set(kunciCooldown, sekarang);

        // 1. Rekam jejak interaksi lokal bertanda waktu untuk perhitungan recency decay
        const bobot = BOBOT_INTERAKSI[jenis] || 1.0;
        const daftarLama = Array.isArray(this.jejakLokal[kunci]) ? this.jejakLokal[kunci] : [];
        const batasKadaluarsa = sekarang - 7 * 24 * 3600 * 1000; // simpan maksimal 7 hari
        const daftarBaru = daftarLama
            .filter((ev) => ev && Number(ev.ts) >= batasKadaluarsa)
            .slice(-(MAKS_EVENT_PER_KOMODITAS - 1));
        daftarBaru.push({ ts: sekarang, w: bobot, j: jenis });
        this.jejakLokal[kunci] = daftarBaru;
        this.simpanJejakLokal();

        // 2. Sinkronkan increment atomik (+1) ke PostgreSQL/Supabase (non-blocking)
        supabaseClient.tambahJumlahDilihat(namaBersih).catch(() => false);
        return true;
    }

    // Hitung bonus skor tren terkini dengan Exponential Time Decay (half-life = 24 jam)
    // Rumus: sum(bobot * 0.5 ^ (usiaJam / 24))
    hitungSkorPeluruhanLokal(namaKomoditas) {
        const kunci = this.normalisasiKunci(namaKomoditas);
        const daftar = this.jejakLokal[kunci];
        if (!Array.isArray(daftar) || daftar.length === 0) return 0;

        const sekarang = Date.now();
        let total = 0;
        for (const ev of daftar) {
            const usiaJam = Math.max(0, (sekarang - Number(ev.ts || 0)) / 3600000);
            if (usiaJam > 168) continue; // abaikan event > 7 hari
            const faktorPeluruhan = Math.pow(0.5, usiaJam / HALF_LIFE_JAM);
            total += (Number(ev.w) || 1.0) * faktorPeluruhan;
        }
        return Number(total.toFixed(3));
    }

    // Hitung metrik popularitas ADIL lintas pasar (menggunakan MAX alih-alih SUM)
    // Karena RPC rpc_tambah_lihat_komoditas menambah +1 pada semua baris pasar komoditas tsb.,
    // penggunaan MAX menjamin komoditas di 5 pasar dinilai seadil komoditas di 15 pasar.
    hitungMetrikPopularitas(namaKomoditas, daftarBarisPasar = []) {
        let jumlahDicariServer = 0;
        if (Array.isArray(daftarBarisPasar)) {
            for (const row of daftarBarisPasar) {
                const v = Number(row?.jumlah_dilihat) || 0;
                if (v > jumlahDicariServer) jumlahDicariServer = v;
            }
        }
        const skorTrenLokal = this.hitungSkorPeluruhanLokal(namaKomoditas);
        const skorPopularitas = Number((jumlahDicariServer + skorTrenLokal).toFixed(3));
        return {
            jumlahDicari: jumlahDicariServer,
            skorTrenLokal,
            skorPopularitas
        };
    }

    // Perbarui state daftar harga secara optimistik agar badge & ranking langsung berubah seketika
    terapkanIncrementOptimistik(daftarHarga = [], namaKomoditas = '') {
        const target = this.normalisasiKunci(namaKomoditas);
        if (!target || !Array.isArray(daftarHarga)) return daftarHarga;
        return daftarHarga.map((item) => {
            if (this.normalisasiKunci(item?.nama_komoditas) !== target) return item;
            return {
                ...item,
                jumlah_dilihat: (Number(item.jumlah_dilihat) || 0) + 1
            };
        });
    }
}

export const pelacakPopularitasService = new PelacakPopularitasService();
