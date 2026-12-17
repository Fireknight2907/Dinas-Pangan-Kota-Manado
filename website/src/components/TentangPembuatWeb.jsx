// ===================================================================================
// HALAMAN TENTANG PEMBUAT APLIKASI SIPATOKAAN (WEBSITE — TAMPILAN UMUM)
// Universitas Katolik De La Salle — Kelompok 14 MPPL
// ===================================================================================

import React from 'react';
import './TentangPembuatWeb.css';

const ANGGOTA_TIM = [
  { nama: 'Edrick', inisial: 'E' },
  { nama: 'Effrend', inisial: 'E' },
  { nama: 'Regina', inisial: 'R' },
  { nama: 'Mareta', inisial: 'M' }
];

export default function TentangPembuatWeb({ onKembali, labelKembali = 'Kembali' }) {
  return (
    <main className="tentang-pembuat-page">
      <div className="tentang-pembuat-container">
        <button
          type="button"
          className="tentang-btn-kembali"
          onClick={onKembali}
        >
          ← {labelKembali}
        </button>

        <section className="tentang-hero-card" aria-label="Informasi Pembuat Website">
          <div className="tentang-top-accent" aria-hidden="true" />

          <div className="tentang-logo-wrap">
            <img
              src="/logo-delasalle.png"
              alt="Logo Universitas Katolik De La Salle Manado"
              className="tentang-logo-img"
            />
          </div>

          <span className="tentang-eyebrow">Tentang Pengembang</span>

          <h2 className="tentang-title">
            Dibuat oleh Universitas Katolik De La Salle
          </h2>

          <div className="tentang-group-pill">
            Kelompok 14 MPPL
          </div>

          <div className="tentang-divider" aria-hidden="true" />

          <p className="tentang-members-label">Anggota Tim</p>

          <div className="tentang-members-grid">
            {ANGGOTA_TIM.map((anggota) => (
              <div key={anggota.nama} className="tentang-member-card">
                <span className="tentang-member-avatar" aria-hidden="true">
                  {anggota.inisial}
                </span>
                <span className="tentang-member-name">{anggota.nama}</span>
              </div>
            ))}
          </div>

          <p className="tentang-app-footnote">
            SIPATOKAAN — Sistem Informasi Pangan Kota Manado • Dinas Pangan Pemerintah Kota Manado
          </p>
        </section>
      </div>
    </main>
  );
}
