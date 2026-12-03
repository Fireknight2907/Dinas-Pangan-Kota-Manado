const express = require('express');
const cors = require('cors');

// Impor rute
const rutePengguna = require('./routes/PenggunaRoutes');
const ruteInformasiPangan = require('./routes/InformasiPanganRoutes');
// Rute Bidang Cadangan dan Distribusi Pangan (Harga Pangan & Pemantauan Pasar)
const ruteHargaPangan = require('./routes/HargaPanganRoutes');
// Rute Gerakan Pangan Murah (GPM) & Pendaftaran Antrean Barcode
const ruteGPM = require('./routes/GPMRoutes');
// // Modul: Rute Pejabat Penandatangan Laporan Resmi (Admin & Superadmin)
const rutePenandatangan = require('./routes/PejabatPenandatanganRoutes');
// // Modul: Rute Dual-Mode PostgreSQL Lokal (/rest/v1/*) & Siaran Realtime SSE (/api/realtime/stream)
const { routerRestLokal, routerSistemLokal } = require('./routes/LocalRestAdapterRoutes');
const { postgresLocalPool } = require('./config/PostgresLocalPool');
const { realtimeStreamService } = require('./services/RealtimeStreamService');

class ServerUtama {
    constructor() {
        this.aplikasi = express();
        this.port = process.env.PORT || 3000;
        this.konfigurasi();
        this.muatRute();
    }

    konfigurasi() {
        // Mengaktifkan CORS agar dapat diakses oleh Website dan Mobile (Ionic/Capacitor) termasuk header PostgREST
        this.aplikasi.use(cors({
            origin: '*',
            methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
            allowedHeaders: ['Content-Type', 'Authorization', 'apikey', 'Prefer', 'Cache-Control', 'Accept']
        }));
        // Middleware parsing JSON body
        this.aplikasi.use(express.json({ limit: '5mb' }));
        // Middleware parsing URL-encoded body
        this.aplikasi.use(express.urlencoded({ extended: true }));
    }

    muatRute() {
        // // Modul: Endpoint Kompatibel Supabase REST/RPC (/rest/v1/*) untuk PostgreSQL Lokal
        this.aplikasi.use('/rest/v1', routerRestLokal);
        // // Modul: Endpoint Kesehatan Server Lokal (/api/kesehatan) & Stream Realtime SSE (/api/realtime/stream)
        this.aplikasi.use('/api', routerSistemLokal);

        // Mendaftarkan rute API Pengguna & Autentikasi
        this.aplikasi.use('/api/pengguna', rutePengguna);
        // Mendaftarkan rute Informasi Pangan
        this.aplikasi.use('/api/informasi-pangan', ruteInformasiPangan);
        // Mendaftarkan rute Harga Pangan (Bidang Cadangan dan Distribusi Pangan)
        this.aplikasi.use('/api/harga-pangan', ruteHargaPangan);
        // Mendaftarkan rute Gerakan Pangan Murah (GPM) & Antrean
        this.aplikasi.use('/api/gpm', ruteGPM);
        // Mendaftarkan rute Pejabat Penandatangan Laporan Resmi (Kadis & Kabid)
        this.aplikasi.use('/api/penandatangan', rutePenandatangan);

        this.aplikasi.get('/', (req, res) => {
            res.json({ 
                pesan: 'Selamat datang di API Dinas Pangan Kota Manado - SIPATOKAAN',
                bidang_aktif: 'Bidang Cadangan dan Distribusi Pangan',
                dukungan_lokal_postgres: true,
                endpoint_rest_lokal: '/rest/v1',
                endpoint_realtime_sse: '/api/realtime/stream',
                endpoint_kesehatan: '/api/kesehatan'
            });
        });
    }

    jalankan() {
        this.aplikasi.listen(this.port, '0.0.0.0', () => {
            console.log(`Server SIPATOKAAN jalan di http://localhost:${this.port} (LAN 0.0.0.0:${this.port})`);
            console.log(` -> Adapter PostgreSQL Lokal : http://localhost:${this.port}/rest/v1`);
            console.log(` -> Siaran Realtime SSE      : http://localhost:${this.port}/api/realtime/stream`);
            console.log(` -> Cek Kesehatan Database   : http://localhost:${this.port}/api/kesehatan`);
            // Hubungkan pendengar LISTEN/NOTIFY PostgreSQL lokal bila basis data lokal aktif
            realtimeStreamService.hubungkanDenganPostgresNotify(postgresLocalPool);
        });
    }
}

const server = new ServerUtama();
server.jalankan();
