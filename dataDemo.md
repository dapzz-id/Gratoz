# Data Demo & Akun Pengujian GRATOZ

Dokumen ini berisi seluruh data contoh (*seed data*) yang tersedia di database aplikasi **GRATOZ** untuk keperluan pengujian lokal dan presentasi. Data demo sengaja **tidak ditampilkan di dalam antarmuka aplikasi** agar tampilan produksi tetap bersih dan rapi.

---

## 1. Akun Demo Siap Pakai
Semua akun demo di bawah ini menggunakan kata sandi default: **`password`**

| Peran | Nama | Email | Nomor HP | Keterangan & Hak Akses |
|---|---|---|---|---|
| **Member** | Budi Santoso | `budi@gmail.com` | `081234567890` | Memiliki voucher aktif FOOD (`GRZ-7834-XX`), FUN (`GRZ-7834-FN`), & riwayat penukaran di Resto Sejahtera |
| **Member Baru** | Siti Aminah | `siti@gratoz.id` | `081298765432` | Member baru di sebagian besar mitra (cocok untuk menguji klaim baru & reservasi FUN) |
| **Pemilik Mitra** | Raka Wijaya | `mitra@gratoz.id` | `081311223344` | Akses penuh **GRATOZ Business** (`/business`) untuk Warung Kita, Kopi Kita, Resto Sejahtera, Kedai Matcha, Happy Time Karaoke, Biliar Star, Taman Hiburan Ceria, & Zen Oasis |
| **Kasir Cabang** | Dina | `kasir@gratoz.id` | `081355667788` | Akses **terbatas** (`partner_staff`) hanya dapat memverifikasi voucher cabang *Warung Kita — Jl. Melati*, tidak dapat membuat/mengubah penawaran atau mengakses mitra lain |
| **Marketing Ops** | Nadia | `marketing@gratoz.id` | `081122334455` | Akses **Portal Marketing & Partnership** (`/marketing`) untuk pipeline prospek mitra, relasi mitra aktif, & kampanye promosi |
| **Management** | Hendra | `management@gratoz.id` | `081188776655` | Akses **Portal Executive Management** (`/management`) untuk KPI lintas kategori/kota, dampak program, & pencatatan keputusan strategis |
| **Admin GRATOZ** | Admin Operasional | `admin@gratoz.id` | `081100009999` | Akses **Konsol Admin** (`/admin`) untuk kontrol aktivasi kategori terpusat, moderasi penawaran/mitra/member, monitoring voucher, pengaduan, & audit log |

---

## 2. Pengujian Login OTP Ringan (Tanpa KTP)
- Pada tab **Masuk OTP** (`/login`), Anda dapat memasukkan nomor HP atau email baru apa saja (misal `081900001122`).
- Endpoint `POST /api/v1/auth/otp/request` di lingkungan lokal (`APP_ENV=local`) mengembalikan field `demo_otp` di JSON response API (dapat dilihat melalui tab Network DevTools) agar pengujian OTP dapat dilakukan tanpa gateway SMS eksternal.

---

## 3. Kode Voucher & Kode Cabang Mitra (Hasil Seeder)

### Kode Voucher Sampel
| Kode Voucher | Penawaran | Mitra & Cabang | Status Awal | Pemilik |
|---|---|---|---|---|
| `GRZ-7834-XX` | Nasi Ayam Geprek Spesial | Warung Kita — Jl. Melati | `active` | Budi Santoso |
| `GRZ-7834-FN` | Karaoke Happy Time (1 jam) | Happy Time Karaoke — Jl. Melati | `active` (dengan slot reservasi) | Budi Santoso |
| `GRZ-5542-XX` | Mie Ayam Jamur Komplit | Resto Sejahtera — Galaxy | `used` | Budi Santoso |
| `GRZ-6610-XX` | Es Teh Manis Segar | Kopi Kita — Ahmad Yani | `used` | Siti Aminah |

### Kode Cabang Mitra
| Kode Cabang | Nama Mitra & Cabang | Kota |
|---|---|---|
| `GRZ-00101` | Warung Kita — Jl. Melati | Bekasi |
| `GRZ-00102` | Warung Kita — Summarecon | Bekasi |
| `GRZ-00103` | Kopi Kita — Ahmad Yani | Bekasi |
| `GRZ-00104` | Resto Sejahtera — Galaxy | Bekasi |
| `GRZ-00105` | Kedai Matcha — Kemang | Jakarta |
| `GRZ-00123` | Happy Time Karaoke — Jl. Melati | Bekasi |
| `GRZ-00124` | Biliar Star — Kalimalang | Bekasi |
| `GRZ-00125` | Taman Hiburan Ceria — Harapan Indah | Bekasi |
| `GRZ-00126` | Zen Oasis — Grand Metropolitan | Bekasi |

---

## 4. Skenario Pengujian End-to-End yang Disarankan
1. **Klaim Lintas Kategori (Member)**: Login dengan `siti@gratoz.id`, klaim penawaran FOOD (*Nasi Ayam Geprek Spesial*) dan reservasi FUN (*Karaoke Happy Time*) di hari yang sama.
2. **Pencegahan Bentrok Jadwal (FUN)**: Coba pesan penawaran FUN lain (*Biliar Star*) pada tanggal & slot jam yang sama persis — sistem akan menolak karena bentrok jadwal member.
3. **Verifikasi Kasir Cabang Terbatas**: Login ke `/business` memakai `kasir@gratoz.id`, masukkan kode `GRZ-7834-XX` pada tab **Verifikasi QR / Kasir**, lalu klik **Verifikasi & Serahkan Manfaat** (dengan atau tanpa nominal tambahan sukarela). Coba masukkan `GRZ-7834-FN` — sistem akan menolak karena bukan cabang tugasnya.
4. **Moderasi Admin**: Login ke `/admin` memakai `admin@gratoz.id`, buka tab **Moderasi Penawaran** untuk menyetujui atau meminta revisi pada penawaran berstatus `review` (*Dimsum Ayam Kukus Sore*), lalu cek hasilnya di tab **Jejak Audit**.

---

## 5. Reset Ulang Data Demo
Jalankan perintah berikut di folder `backend/` untuk mengembalikan seluruh data contoh ke kondisi awal:
```powershell
php artisan migrate:fresh --seed
```
