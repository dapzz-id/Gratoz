# GRATOZ — Manfaat Nyata. Peluang Bersama.

Aplikasi ekosistem **GRATOZ** yang menghubungkan member lintas gerai makanan (**GRATOZ FOOD**) dan penyedia jasa hiburan (**GRATOZ FUN**), dibangun dengan arsitektur **terpisah (decoupled)**:

- **`backend/`** — **Laravel 13 (PHP 8.3) API-Only + Sanctum + SQLite/MySQL**
- **`frontend/`** — **React 19 + TypeScript + Vite + Tailwind CSS v4** (mendukung tampilan **Web Desktop penuh** maupun **Mobile App UI + Pratinjau Mobile**)

---

## Fitur Utama (Sesuai Blueprint Sistem v1.1 & Mockup UI)

### 1. Kategori Aktif & Coming Soon
- **Aktif Penuh**: `FOOD` (Makanan & Minuman) dan `FUN` (Karaoke, Biliar, Wahana, Spa & Relaksasi).
- **Segera Hadir (`Coming Soon`)**: `DAILY`, `CARE`, `TRAVEL`, `SERVICES`, dan `LEARN & EVENTS`.

### 2. Prinsip Manfaat Gratis & Aturan Klaim
- Penawaran berlabel **GRATIS** (`free_product` / `free_service`) dilarang mensyaratkan pembelian menu lain (divalidasi oleh backend saat mitra membuat penawaran).
- Pembelian tambahan di lokasi mitra murni bersifat **sukarela**.
- Satu akun member (login ringan via OTP / password tanpa wajib unggah KTP) dapat mengklaim **FOOD** dan **FUN** di hari yang sama.
- Deteksi **Pelanggan Baru vs Pelanggan Lama** per mitra + kuota alokasi terpisah (misal 70/30).
- Reservasi slot waktu untuk **GRATOZ FUN** dilengkapi pengecekan kapasitas slot dan **pencegahan bentrok jadwal** pada member yang sama.
- **QR Dinamis (anti-screenshot)** dengan masa aktif 5 menit yang dapat diperbarui dari menu **Voucher Saya**.

### 3. Tiga Portal Terintegrasi dalam Satu Ekosistem
1. **Aplikasi Member (Web Desktop & Mobile)**: Beranda, Splash (`/welcome`), Kategori, Daftar Penawaran FOOD/FUN, Detail Penawaran + Peta Lokasi Mitra, Klaim & Reservasi, Voucher Saya + QR Dinamis, Ulasan, Favorit, Notifikasi, Pusat Bantuan.
2. **GRATOZ Business (`/business`)**: Dashboard KPI mitra, Kelola Penawaran (+ Buat Penawaran sesuai kepatuhan Blueprint), Verifikasi QR/Kode di kasir (dengan input opsional penjualan tambahan sukarela), Manajemen Reservasi (`Setujui` / `Tolak` / `No-Show`), serta pembatasan hak akses **Petugas Cabang (`partner_staff`)**.
3. **Admin GRATOZ (`/admin`)**: KPI seluruh ekosistem, Moderasi Penawaran (`Setujui & Publikasikan` / `Minta Revisi`), Daftar Mitra, Penanganan Tiket Komplain, dan Jejak Audit Sistem (`audit_logs`).

---

## Cara Menjalankan Secara Terpisah

### 1. Menjalankan Backend API (`backend/`)
```powershell
cd backend
php artisan migrate --seed
php artisan serve --host=127.0.0.1 --port=8000
```
API tersedia di `http://127.0.0.1:8000/api/v1`.
*(Secara default memakai SQLite `backend/database/database.sqlite` agar langsung jalan. Untuk memakai MySQL Laragon, ubah pengaturan `DB_*` pada `backend/.env`.)*

### 2. Menjalankan Frontend Web (`frontend/`)
```powershell
cd frontend
npm run dev
```
Aplikasi Web Desktop & Mobile tersedia di `http://127.0.0.1:5173`.

---

## Akun & Data Pengujian
Seluruh akun demo, kode voucher sampel, kode cabang mitra, dan skenario pengujian didokumentasikan secara terpisah pada berkas [dataDemo.md](./dataDemo.md) agar antarmuka aplikasi tetap bersih.

---

## Menjalankan Pengujian Backend
```powershell
cd backend
php artisan test
```
