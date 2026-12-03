// Modul: Rute Dual-Mode REST/RPC PostgreSQL Lokal & Stream SSE (OOP - Backend)
// Menyediakan endpoint /rest/v1/* yang 100% kompatibel dengan klien Supabase Website & Mobile,
// endpoint /api/realtime/stream (SSE) untuk pembaruan instan lintas perangkat,
// serta endpoint /api/kesehatan untuk uji koneksi 1-klik dari Website & APK Android.

const express = require('express');
const { postgresLocalPool } = require('../config/PostgresLocalPool');
const { realtimeStreamService } = require('../services/RealtimeStreamService');
const { postgresRestAdapterService } = require('../services/PostgresRestAdapterService');

class LocalRestAdapterRouter {
  constructor() {
    this.routerRest = express.Router();
    this.routerSistem = express.Router();
    this.daftarkanRuteSistem();
    this.daftarkanRuteRest();
  }

  kirimError(res, err) {
    const status = err?.statusCode || (err?.code === '23505' ? 409 : err?.code ? 400 : 500);
    return res.status(status).json({
      message: err?.message || 'Terjadi kesalahan pada peladen PostgreSQL lokal.',
      code: err?.code || String(status)
    });
  }

  daftarkanRuteSistem() {
    // Uji kesehatan koneksi server lokal + PostgreSQL
    this.routerSistem.get('/kesehatan', async (req, res) => {
      const statusDb = await postgresLocalPool.ujiKoneksi();
      return res.status(statusDb.terhubung ? 200 : 503).json({
        ok: statusDb.terhubung,
        mode: 'postgres-lokal',
        database_terhubung: statusDb.terhubung,
        database: statusDb.database,
        host: statusDb.host,
        port: statusDb.port,
        latencyMs: statusDb.latencyMs,
        klien_realtime_aktif: realtimeStreamService.hitungKlienAktif(),
        pesan: statusDb.pesan
      });
    });

    // Kanal Server-Sent Events (SSE) untuk dorong pembaruan data instan ke Web & Mobile
    this.routerSistem.get('/realtime/stream', (req, res) => {
      realtimeStreamService.daftarkanKlienSSE(req, res);
    });
  }

  daftarkanRuteRest() {
    // RPC PostgreSQL (/rest/v1/rpc/:namaRpc)
    this.routerRest.post('/rpc/:namaRpc', async (req, res) => {
      try {
        const data = await postgresRestAdapterService.tanganiRpc(req.params.namaRpc, req.body || {});
        return res.status(200).json(data);
      } catch (err) {
        return this.kirimError(res, err);
      }
    });

    // SELECT (/rest/v1/:namaTabel)
    this.routerRest.get('/:namaTabel', async (req, res) => {
      try {
        const data = await postgresRestAdapterService.tanganiSelect(req.params.namaTabel, req.query || {});
        return res.status(200).json(data);
      } catch (err) {
        return this.kirimError(res, err);
      }
    });

    // INSERT (/rest/v1/:namaTabel)
    this.routerRest.post('/:namaTabel', async (req, res) => {
      try {
        const data = await postgresRestAdapterService.tanganiInsert(req.params.namaTabel, req.body);
        return res.status(201).json(data);
      } catch (err) {
        return this.kirimError(res, err);
      }
    });

    // UPDATE (/rest/v1/:namaTabel)
    this.routerRest.patch('/:namaTabel', async (req, res) => {
      try {
        const data = await postgresRestAdapterService.tanganiUpdate(
          req.params.namaTabel,
          req.query || {},
          req.body
        );
        return res.status(200).json(data);
      } catch (err) {
        return this.kirimError(res, err);
      }
    });

    // DELETE (/rest/v1/:namaTabel)
    this.routerRest.delete('/:namaTabel', async (req, res) => {
      try {
        const data = await postgresRestAdapterService.tanganiDelete(req.params.namaTabel, req.query || {});
        return res.status(200).json(data);
      } catch (err) {
        return this.kirimError(res, err);
      }
    });
  }
}

const localRestAdapterRouter = new LocalRestAdapterRouter();
module.exports = {
  LocalRestAdapterRouter,
  routerRestLokal: localRestAdapterRouter.routerRest,
  routerSistemLokal: localRestAdapterRouter.routerSistem
};
