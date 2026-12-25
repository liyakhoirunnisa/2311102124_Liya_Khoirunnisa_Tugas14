# cinemetrics. — Dashboard Visualisasi Data Film (2024–2026)

Dashboard visualisasi data berbasis web satu halaman (*single-page*) untuk menganalisis performa bisnis, tren rilis bulanan, dan distribusi klasifikasi usia industri film Amerika Serikat periode **2024–2026**.

## Tujuan Dashboard

* Menyajikan perbandingan efisiensi modal produksi (*Budget*) terhadap pendapatan kotor (*Box Office*) lintas genre.
* Mengidentifikasi pola musiman (*seasonality*) jumlah rilis dan pendapatan film sepanjang tahun.
* Menampilkan komposisi target penonton berdasarkan klasifikasi usia (*content rating*) secara interaktif.

## Tautan Aplikasi (Deployment)

* **Live Dashboard (Vercel):** `[Ganti dengan URL Vercel kamu, misal: https://cinemetrics-dashboard.vercel.app]`

## Sumber & Deskripsi Dataset

* **Sumber:** [Movies & Entertainment Dataset (2024–2026) — Kaggle](https://www.kaggle.com/datasets/rewantbhriguvanshi/recent-movies-and-entertainment-dataset-20242026)
* **Deskripsi Singkat:** Dataset berisi metadata film rilis Amerika Serikat tahun 2024–2026 mencakup judul, tahun dan bulan rilis, genre, rating, durasi, studio produksi, klasifikasi usia, anggaran produksi (`budget_usd`), dan pendapatan (`box_office_usd`).
* **Ringkasan Pemrosesan Data:**
  * Data mentah terdiri dari **916 baris** dan dibersihkan menjadi **914 film unik** (menghapus 2 entri duplikat: *The Long Game* dan *Don't Move*).
  * Kolom yang tidak dipakai dipangkas, `genres` dinormalisasi ke format *array*, serta ditambahkan kolom turunan `profit_usd`, `roi_pct`, dan `month_num` (1–12) sebelum diekspor ke `movies_2024_2026_clean.json` agar ringan saat dimuat di browser.
  * **Ringkasan Metrik (914 Film):** Total Box Office **\$37,61 miliar**, Total Budget **\$22,40 miliar**, Rata-rata Rating **7,59/10**, dan Rata-rata ROI **59,91%**.

## Penjelasan Visualisasi (Chart.js)

### 1. Bar Chart — Total Box Office vs Total Budget per Genre (Top 10)

Membandingkan total pendapatan (*Box Office*) dan total anggaran produksi (*Budget*) secara berdampingan pada 10 genre teratas. Grafik ini memudahkan pembaca melihat genre mana yang paling besar modalnya sekaligus paling tinggi selisih keuntungannya.

### 2. Line Chart — Tren Box Office & Jumlah Rilis Film per Bulan (Jan–Des)

Menampilkan perubahan total pendapatan *Box Office* (sumbu kiri) bersama jumlah film yang dirilis (sumbu kanan) secara kronologis dari Januari hingga Desember. Visualisasi ini memperlihatkan pola musiman industri bioskop, seperti lonjakan pendapatan pada musim panas (Juli) dan akhir tahun (November).

### 3. Pie Chart — Proporsi Klasifikasi Usia (`Content Rating`)

Menunjukkan komposisi persentase film berdasarkan tiga kategori usia tunggal: **PG-13 (88,0%)**, **R (11,5%)**, dan **PG (0,5%)**. Grafik ini menjelaskan dominasi segmen penonton umum (*PG-13*) terhadap pasar film 2024–2026.

## Fitur Interaktif Pendukung

* **Filter Global:** Filter berdasarkan **Tahun Rilis**, **Genre**, dan **Klasifikasi Usia** (+ tombol *Reset*) yang langsung memperbarui seluruh KPI, ketiga grafik, dan tabel secara *real-time*.
* **4 KPI Summary Cards:** Ringkasan cepat Total Film, Total Box Office, Rata-rata Rating, dan Rata-rata ROI sesuai filter aktif.
* **Hero Top 3 & Tabel Top 10 Film Terlaris:** Menampilkan judul film, studio produksi, tahun, rating, budget, box office, dan ROI sebagai detail di balik angka grafik.

## Teknologi & Struktur Proyek

* **Teknologi:** HTML5, CSS3, Vanilla JavaScript, Chart.js (CDN), dan Vercel (Static Hosting).

```text
/
├── index.html
├── style.css
├── app.js
├── movies_2024_2026_clean.json
├── README.md
└── assets/
    └── (poster film & gambar latar)
```