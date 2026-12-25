# GRATOZ Mobile (React Native + Expo)

Versi mobile native dari aplikasi **GRATOZ** yang mengikuti desain, palet warna, tipografi, alur fitur, dan API yang sama persis dengan folder `frontend/`.

## Fitur yang Tersedia
- **Aplikasi Member**: Beranda (GPS real-time / pilih kota, carousel unggulan, grid 2 kolom FOOD & FUN), Kategori (+ modal Segera Hadir), Daftar Penawaran + Filter & Urutkan, Detail Penawaran + Reservasi Slot FUN + Buka Peta, Voucher Saya + **QR Dinamis (timer 5 menit & anti-screenshot)**, Ulasan, Favorit, Notifikasi, Pusat Bantuan (FAQ + Tiket), dan Modal Masukan & Saran.
- **Autentikasi**: OTP Cepat, Password Login, Register Member Baru, dan Login Petugas Cabang.
- **Portal Mitra & Operasional**: GRATOZ Business (KPI, Verifikasi Kode Voucher, Approve/Reject Reservasi), Admin GRATOZ (KPI & Moderasi), Portal Marketing, dan Portal Management.

## Konfigurasi API
Secara default aplikasi terhubung ke:
```
https://api-gratos-dev.kreavana.com/api/v1
```
Untuk menggunakan backend lokal/kustom, salin `.env.example` menjadi `.env` lalu ubah `EXPO_PUBLIC_API_URL`.

## Cara Menjalankan
```bash
cd mobile
npm install
npx expo start
```
- Tekan `a` untuk emulator Android, `i` untuk simulator iOS, atau scan QR menggunakan aplikasi **Expo Go**.
