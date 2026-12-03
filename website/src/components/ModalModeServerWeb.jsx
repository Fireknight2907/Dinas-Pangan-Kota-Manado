// Modul: Modal Pengaturan Dual-Mode Server Website (Cloud Supabase <-> PostgreSQL Lokal OOP)
// Memungkinkan peralihan cepat 1-klik antara Cloud Supabase dan Server PostgreSQL Lokal
// lengkap dengan uji koneksi langsung (/api/kesehatan) dan aktivasi otomatis SSE realtime.

import React, { useState, useEffect } from 'react';
import { konfigurasiServerService } from '../services/KonfigurasiServerService';
import './ModalModeServerWeb.css';

export default function ModalModeServerWeb({ terbuka, onTutup, onBerubah }) {
  const [mode, setMode] = useState(() => konfigurasiServerService.ambilMode());
  const [urlLokal, setUrlLokal] = useState(() => konfigurasiServerService.ambilUrlLokal());
  const [sedangUji, setSedangUji] = useState(false);
  const [hasilUji, setHasilUji] = useState(null);

  useEffect(() => {
    if (!terbuka) return;
    const id = setTimeout(() => {
      setMode(konfigurasiServerService.ambilMode());
      setUrlLokal(konfigurasiServerService.ambilUrlLokal());
      setHasilUji(null);
    }, 0);
    return () => clearTimeout(id);
  }, [terbuka]);

  if (!terbuka) return null;

  const handleUjiKoneksi = async () => {
    setSedangUji(true);
    setHasilUji(null);
    try {
      const res = await konfigurasiServerService.ujiKoneksi(mode, urlLokal);
      setHasilUji(res);
    } finally {
      setSedangUji(false);
    }
  };

  const handleSimpan = async () => {
    setSedangUji(true);
    try {
      const konfig = konfigurasiServerService.aturKonfigurasi({ mode, urlLokal });
      const res = await konfigurasiServerService.ujiKoneksi(konfig.mode, konfig.baseUrlServer);
      setHasilUji(res);
      if (typeof onBerubah === 'function') {
        onBerubah(konfig, res);
      }
      if (res.sukses && typeof onTutup === 'function') {
        setTimeout(() => onTutup(), 450);
      }
    } finally {
      setSedangUji(false);
    }
  };

  return (
    <div className="mms-overlay" onClick={onTutup}>
      <div className="mms-card" onClick={(e) => e.stopPropagation()}>
        <div className="mms-header">
          <div>
            <h3>⚙️ Sumber Basis Data PostgreSQL</h3>
            <p>Beralih mudah antara Cloud Supabase &amp; Server Lokal Mandiri (Realtime)</p>
          </div>
          <button type="button" className="mms-close" onClick={onTutup} aria-label="Tutup">
            ✕
          </button>
        </div>

        <div className="mms-body">
          <div className="mms-mode-grid">
            <button
              type="button"
              className={`mms-mode-btn ${mode === 'supabase' ? 'active' : ''}`}
              onClick={() => {
                setMode('supabase');
                setHasilUji(null);
              }}
            >
              <span className="mms-mode-ico">☁️</span>
              <strong>Cloud Supabase</strong>
              <small>PostgreSQL Cloud · Akses Internet</small>
            </button>

            <button
              type="button"
              className={`mms-mode-btn ${mode === 'lokal' ? 'active' : ''}`}
              onClick={() => {
                setMode('lokal');
                setHasilUji(null);
              }}
            >
              <span className="mms-mode-ico">🏠</span>
              <strong>Server Lokal (PG)</strong>
              <small>PostgreSQL Mandiri · Realtime SSE</small>
            </button>
          </div>

          {mode === 'lokal' ? (
            <div className="mms-local-box">
              <label htmlFor="mms-url-lokal">Alamat Server Backend Lokal (Express + PostgreSQL)</label>
              <div className="mms-input-row">
                <input
                  id="mms-url-lokal"
                  type="text"
                  value={urlLokal}
                  onChange={(e) => setUrlLokal(e.target.value)}
                  placeholder="http://localhost:3000"
                />
                <button
                  type="button"
                  className="mms-btn-test"
                  disabled={sedangUji}
                  onClick={handleUjiKoneksi}
                >
                  {sedangUji ? 'Menguji...' : 'Uji Koneksi'}
                </button>
              </div>
              <div className="mms-presets">
                <button type="button" onClick={() => setUrlLokal('http://localhost:3000')}>
                  localhost:3000
                </button>
                <button type="button" onClick={() => setUrlLokal('http://127.0.0.1:3000')}>
                  127.0.0.1:3000
                </button>
                <button type="button" onClick={() => setUrlLokal('http://localhost:5000')}>
                  localhost:5000
                </button>
              </div>
              <p className="mms-hint">
                💡 Pastikan PostgreSQL lokal sudah mengimpor <code>setup_postgresql_mandiri.sql</code> dan server{' '}
                <code>npm --prefix backend start</code> sedang berjalan. Pembaruan data akan tersiar instan via SSE ke seluruh browser &amp; HP satu Wi-Fi.
              </p>
            </div>
          ) : (
            <div className="mms-cloud-box">
              <div>
                <strong>Mode Cloud Supabase Aktif</strong>
                <p>
                  Terhubung langsung ke PostgreSQL Cloud Supabase dengan sinkronisasi otomatis lintas-tab dan lintas-perangkat tanpa perlu tekan F5.
                </p>
              </div>
              <button
                type="button"
                className="mms-btn-test"
                disabled={sedangUji}
                onClick={handleUjiKoneksi}
              >
                {sedangUji ? 'Menguji...' : 'Uji Koneksi Cloud'}
              </button>
            </div>
          )}

          {hasilUji && (
            <div className={`mms-status ${hasilUji.sukses ? 'ok' : 'err'}`}>
              <span>{hasilUji.sukses ? '✅' : '⚠️'}</span>
              <div>
                <strong>{hasilUji.sukses ? 'Koneksi Berhasil' : 'Belum Terhubung'}</strong>
                <p>{hasilUji.pesan}</p>
              </div>
            </div>
          )}
        </div>

        <div className="mms-footer">
          <button type="button" className="mms-btn-cancel" onClick={onTutup}>
            Tutup
          </button>
          <button
            type="button"
            className="mms-btn-save"
            disabled={sedangUji}
            onClick={handleSimpan}
          >
            {sedangUji ? 'Menerapkan...' : '💾 Simpan & Aktifkan Mode'}
          </button>
        </div>
      </div>
    </div>
  );
}
