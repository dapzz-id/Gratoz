import type { UserRole } from '../types/gratoz';

export interface RoleGuideStep {
  title: string;
  description: string;
}

export interface RoleGuideSection {
  title: string;
  items: string[];
}

export interface RoleGuideShortcut {
  label: string;
  to: string;
}

export interface RoleGuide {
  role: UserRole;
  shortLabel: string;
  title: string;
  subtitle: string;
  badgeLabel: string;
  accentHex: string;
  headerGradient: string;
  overview: string;
  quickSteps: RoleGuideStep[];
  sections: RoleGuideSection[];
  tips: string[];
  shortcuts: RoleGuideShortcut[];
}

export const ROLE_GUIDES: Record<UserRole, RoleGuide> = {
  member: {
    role: 'member',
    shortLabel: 'Pengguna Umum',
    title: 'Panduan Pengguna Umum (Member GRATOZ)',
    subtitle: 'Cara menemukan promo gratis, klaim voucher QR, atur lokasi peta, dan kelola saldo & akun.',
    badgeLabel: 'MEMBER',
    accentHex: '#0B7A4B',
    headerGradient: 'linear-gradient(135deg, #045A38 0%, #097A4B 55%, #13A765 100%)',
    overview:
      'Sebagai Member GRATOZ, Anda dapat menjelajahi penawaran 100% GRATIS dari mitra FOOD (makanan & minuman) dan FUN (karaoke, biliar, wahana) di seluruh kota, mengklaim voucher QR tanpa wajib membeli menu lain (biaya klaim Rp1.000 per voucher dari saldo), serta mengumpulkan Poin GRATOZ setiap kali menukarkan voucher.',
    quickSteps: [
      {
        title: 'Atur Lokasi atau Pilih di Peta',
        description:
          'Ketuk tombol lokasi di bagian atas layar untuk mengaktifkan Lokasi Real-Time GPS, memilih salah satu kota yang tersedia, atau menekan "Pilih & Sesuaikan di Peta" untuk mengetik alamat dan menggeser pin manual.',
      },
      {
        title: 'Jelajahi Penawaran FOOD & FUN',
        description:
          'Gunakan Beranda, menu Kategori, atau kolom pencarian untuk menemukan penawaran gratis terdekat. Anda bisa menyimpan gerai favorit melalui ikon hati agar mudah ditemukan kembali.',
      },
      {
        title: 'Klaim Voucher',
        description:
          'Buka halaman detail penawaran yang masih memiliki kuota, baca ketentuan jam pengambilan dan batas klaim, lalu tekan tombol "Klaim Voucher". Setiap klaim memotong saldo Rp1.000; isi saldo minimal Rp2.000 di menu Akun.',
      },
      {
        title: 'Tunjukkan QR di Kasir Mitra',
        description:
          'Masuk ke menu Voucher Saya dan buka voucher aktif Anda. Tunjukkan QR (atau sebutkan Kode Voucher GRZ-...) kepada kasir mitra untuk dipindai dan diverifikasi.',
      },
      {
        title: 'Kumpulkan Poin & Pantau Notifikasi',
        description:
          'Setiap voucher yang berhasil digunakan otomatis menambah +50 Poin GRATOZ. Aktifkan notifikasi agar info voucher, pengingat kedaluwarsa, dan balasan tiket bantuan selalu terpantau.',
      },
      {
        title: 'Kelola Profil, Saldo & Privasi Data',
        description:
          'Di menu Akun Anda dapat memperbarui nama, kota, foto profil, mengisi saldo Wallet (via FluxPay), mengunduh salinan data pribadi (UU PDP), atau mengirim pengaduan melalui Pusat Bantuan.',
      },
    ],
    sections: [
      {
        title: 'Jelajah & Pencarian',
        items: [
          'Filter penawaran berdasarkan kategori FOOD (hijau) dan FUN (ungu).',
          'Urutkan atau telusuri cabang mitra terdekat berdasarkan koordinat GPS atau pin peta kustom.',
          'Halaman Profil Publik Mitra menampilkan daftar menu gratis dan menu berbayar (khusus tampilan profil), lokasi peta, serta rute perjalanan.',
        ],
      },
      {
        title: 'Voucher Saya & QR',
        items: [
          'Tab Aktif menampilkan voucher siap pakai, lengkap dengan sisa masa berlakunya.',
          'Voucher berlaku 24 jam sejak diklaim; voucher reservasi berlaku sampai akhir hari reservasi. Setelah itu voucher hangus.',
          'Tab Riwayat mencatat voucher yang sudah terpakai atau kedaluwarsa.',
        ],
      },
      {
        title: 'Saldo Wallet & Bantuan',
        items: [
          'Menu Akun menyediakan fitur Top-up Saldo Wallet melalui FluxPay (QRIS, Virtual Account, E-Wallet, atau ritel) dengan pembaruan status otomatis.',
          'Gunakan menu Pusat Bantuan untuk membaca FAQ atau mengirim tiket pengaduan jika mengalami kendala penukaran di lokasi mitra.',
          'GRATOZ tidak pernah mewajibkan pembelian tambahan untuk menukarkan voucher berlabel GRATIS.',
        ],
      },
    ],
    tips: [
      'Gunakan QR langsung dari aplikasi (bukan screenshot) karena QR bersifat dinamis dan diperbarui berkala.',
      'Naikkan kecerahan layar ponsel saat kasir memindai QR agar pembacaan berlangsung cepat.',
      'Sesi login Anda tetap tersimpan saat refresh atau berganti tab. Tekan "Keluar dari Akun" jika memakai perangkat bersama.',
      'Jangan bagikan kata sandi, tautan reset, atau kode voucher aktif kepada pihak lain.',
    ],
    shortcuts: [
      { label: 'Buka Beranda', to: '/' },
      { label: 'Jelajahi Kategori', to: '/categories' },
      { label: 'Voucher Saya', to: '/vouchers' },
      { label: 'Pusat Bantuan', to: '/help' },
      { label: 'Profil & Akun', to: '/account' },
    ],
  },

  partner_owner: {
    role: 'partner_owner',
    shortLabel: 'Owner Mitra',
    title: 'Panduan Owner Mitra (Pemilik Usaha)',
    subtitle: 'Kelola profil gerai, menu, cabang, penawaran gratis, staf kasir, QR profil, dan laporan.',
    badgeLabel: 'OWNER MITRA',
    accentHex: '#065F3B',
    headerGradient: 'linear-gradient(135deg, #034B2F 0%, #065F3B 52%, #0B7A4B 100%)',
    overview:
      'Sebagai Pemilik Mitra (Owner), Anda mengelola penuh ekosistem GRATOZ Business untuk usaha Anda: mulai dari membuat program penawaran gratis, mengatur kuota per cabang, mengelola katalog menu, menambahkan akun kasir cabang, menyesuaikan logo QR profil mitra, hingga memantau analitik penukaran.',
    quickSteps: [
      {
        title: 'Lengkapi Profil Mitra & Pengaturan QR',
        description:
          'Masuk ke Portal GRATOZ Business (/business), perbarui nama usaha, deskripsi, foto sampul, logo, serta desain logo QR Profil Mitra. Hanya Owner Mitra yang berwenang mengubah tampilan logo QR tersebut.',
      },
      {
        title: 'Kelola Cabang & Titik Koordinat',
        description:
          'Tambahkan seluruh cabang aktif beserta alamat lengkap, jam operasional, nomor telepon, dan koordinat peta agar pelanggan mudah menemukan gerai terdekat.',
      },
      {
        title: 'Atur Katalog Menu (Gratis & Berbayar)',
        description:
          'Tambahkan item menu lengkap dengan harga, kategori, status ketersediaan, dan foto agar pelanggan dapat melihat pilihan menu saat memindai QR profil mitra.',
      },
      {
        title: 'Buat & Ajukan Program Penawaran Gratis',
        description:
          'Gunakan Wizard Buat Penawaran untuk menetapkan kategori (FOOD/FUN), kuota pelanggan baru vs lama, periode aktif, serta syarat penukaran. Penawaran akan ditinjau Admin sebelum tayang.',
      },
      {
        title: 'Buat & Kelola Akun Staff / Kasir Cabang',
        description:
          'Tambahkan akun kasir terbatas per cabang dan tentukan hak aksesnya (verifikasi voucher dan/atau pengelolaan penawaran). Staff masuk melalui halaman Login Staff Mitra.',
      },
      {
        title: 'Pantau Validasi, Laporan & Bantuan Mitra',
        description:
          'Periksa riwayat penggunaan voucher, performa tiap cabang, transaksi tambahan sukarela, serta hubungi tim GRATOZ melalui bagian Bantuan Bisnis bila membutuhkan dukungan.',
      },
    ],
    sections: [
      {
        title: 'Kontrol QR & Identitas Gerai',
        items: [
          'Unduh poster QR Profil Mitra tanpa teks URL yang mengganggu untuk ditempel di meja atau kasir.',
          'Pengunjung umum, member, dan staff tidak memiliki akses mengubah logo QR — kontrol penuh berada di akun Owner Mitra.',
          'Pastikan jam operasional dan nomor kontak cabang selalu akurat.',
        ],
      },
      {
        title: 'Manajemen Kuota & Penawaran',
        items: [
          'Tetapkan batas kuota harian/total agar stok dan kapasitas layanan gerai tetap terkendali.',
          'Pastikan seluruh program berlabel GRATIS benar-benar bebas kewajiban pembelian minimum.',
          'Pantau status penawaran (Menunggu Review, Aktif, Ditolak, atau Berakhir) beserta catatan revisi dari Admin.',
        ],
      },
      {
        title: 'Pengawasan Tim & Analitik',
        items: [
          'Gunakan akun terpisah untuk setiap kasir agar jejak verifikasi voucher tercatat jelas di laporan.',
          'Nonaktifkan atau cabut akses akun staff segera ketika petugas sudah tidak bertugas.',
          'Gunakan laporan performa untuk mengevaluasi jam ramai dan efektivitas program promosi.',
        ],
      },
    ],
    tips: [
      'Jangan pernah membagikan kata sandi akun Owner kepada kasir; selalu buatkan akun Staff Mitra terpisah.',
      'Periksa secara berkala kuota penawaran menjelang akhir pekan atau hari libur.',
      'Simpan poster QR Profil Mitra cetak di lokasi yang mudah dipindai namun tidak menghalangi antrean.',
      'Pastikan foto menu dan penawaran tajam serta mewakili produk asli yang diterima pelanggan.',
    ],
    shortcuts: [
      { label: 'Portal GRATOZ Business', to: '/business' },
      { label: 'Login Staff Mitra', to: '/business/staff-login' },
      { label: 'Profil & Akun', to: '/account' },
      { label: 'Pusat Bantuan', to: '/help' },
    ],
  },

  partner_staff: {
    role: 'partner_staff',
    shortLabel: 'Staff Mitra',
    title: 'Panduan Staff Mitra (Kasir & Petugas Cabang)',
    subtitle: 'Panduan cepat memindai QR voucher, verifikasi kode manual, dan menukar manfaat pelanggan.',
    badgeLabel: 'STAFF MITRA',
    accentHex: '#0F766E',
    headerGradient: 'linear-gradient(135deg, #064E3B 0%, #0F766E 55%, #14B8A6 100%)',
    overview:
      'Sebagai Staff Mitra (Kasir / Petugas Cabang), tugas utama Anda adalah memverifikasi voucher member GRATOZ secara cepat, akurat, dan ramah menggunakan pemindai kamera QR maupun pencarian kode manual GRZ-... serta mencatat penukaran di cabang yang ditugaskan.',
    quickSteps: [
      {
        title: 'Masuk Melalui Login Staff Mitra',
        description:
          'Buka halaman Login Staff Mitra (/business/staff-login) dan masuk menggunakan kredensial yang dibuat oleh Owner Mitra untuk cabang Anda.',
      },
      {
        title: 'Buka Pemindai QR Kamera',
        description:
          'Pada panel kasir, kamera akan siap memindai (di aplikasi Android pastikan izin kamera sudah disetujui). Pada desktop atau browser, tekan "Aktifkan Kamera" atau gunakan tombol "Upload Foto QR".',
      },
      {
        title: 'Arahkan QR Member ke Dalam Bingkai',
        description:
          'Posisikan QR di layar ponsel pelanggan ke dalam area garis laser hijau. Aktifkan lampu senter (torch) jika kondisi pencahayaan kasir redup.',
      },
      {
        title: 'Gunakan Pencarian Manual Bila Perlu',
        description:
          'Jika kamera gagal membaca karena layar redup atau koneksi HTTP lokal, ketik kode manual (format GRZ-...) di kolom pencarian lalu tekan "Cek".',
      },
      {
        title: 'Periksa Detail Validitas & Konfirmasi Penukaran',
        description:
          'Pastikan nama penawaran, cabang, status voucher (belum terpakai / belum kedaluwarsa), dan kesesuaian produk sebelum menekan konfirmasi penukaran.',
      },
      {
        title: 'Catat Pembelian Tambahan (Jika Ada)',
        description:
          'Penawaran GRATIS wajib diberikan tanpa syarat beli. Jika pelanggan secara sukarela membeli menu tambahan di luar voucher, catat secara terpisah sesuai prosedur gerai.',
      },
    ],
    sections: [
      {
        title: 'Mode Pemindaian QR',
        items: [
          'Pemindaian otomatis (live camera) berjalan langsung di HTTPS maupun aplikasi Android native.',
          'Jika membuka melalui jaringan lokal HTTP, gunakan tombol "Foto / Upload QR dari Galeri" atau input kode manual GRZ-....',
          'Voucher hanya dapat diverifikasi untuk gerai/mitra sesuai penugasan cabang Anda.',
        ],
      },
      {
        title: 'Menangani Kendala Umum di Kasir',
        items: [
          'Voucher kedaluwarsa: voucher sudah hangus dan tidak dapat ditukar. Pelanggan perlu mengklaim voucher baru.',
          'QR sudah terpakai: periksa waktu dan cabang penukaran yang tampil di hasil verifikasi, lalu jelaskan dengan sopan kepada pelanggan.',
          'Koneksi lambat: tunggu proses verifikasi selesai sebelum menyerahkan produk untuk mencegah klaim ganda.',
        ],
      },
    ],
    tips: [
      'Selalu pastikan Anda telah mengonfirmasi penukaran di sistem sebelum menyerahkan produk gratis.',
      'Jika menggunakan tablet/HP kasir bersama, selalu tekan Logout setelah shift berakhir.',
      'Dilarang meminta biaya tambahan atau mewajibkan pembelian minimum untuk menukar voucher GRATIS. Biaya klaim Rp1.000 sudah dibayar member ke GRATOZ lewat saldo, bukan di kasir.',
      'Laporkan segera ke Owner Mitra jika ditemukan upaya penggunaan ulang QR atau kendala akses.',
    ],
    shortcuts: [
      { label: 'Login Staff Mitra', to: '/business/staff-login' },
      { label: 'Portal Kasir / Business', to: '/business' },
      { label: 'Profil & Akun', to: '/account' },
    ],
  },

  marketing: {
    role: 'marketing',
    shortLabel: 'Marketing',
    title: 'Panduan Marketing & Partnership',
    subtitle: 'Kelola prospek mitra, relasi mitra aktif, sebaran kota, dan kampanye promosi FOOD & FUN.',
    badgeLabel: 'MARKETING OPS',
    accentHex: '#1D4ED8',
    headerGradient: 'linear-gradient(135deg, #064E3B 0%, #0B7A4B 48%, #15803D 100%)',
    overview:
      'Portal Marketing & Partnership dirancang untuk tim akuisisi dan pertumbuhan GRATOZ dalam mencatat prospek calon mitra FOOD & FUN, memantau progres onboarding hingga aktif, merawat relasi mitra aktif, serta mengelola kampanye promosi lintas kota.',
    quickSteps: [
      {
        title: 'Masuk ke Portal Marketing (/marketing)',
        description:
          'Gunakan akun tim Marketing terdaftar untuk mengakses dasbor akuisisi, daftar prospek, mitra aktif, dan modul kampanye.',
      },
      {
        title: 'Kelola Pipeline Prospek Mitra',
        description:
          'Tambahkan prospek usaha baru, catat kategori (FOOD/FUN), kota, kontak PIC, dan perbarui status tindak lanjut dari tahap kontak awal hingga siap diverifikasi Admin.',
      },
      {
        title: 'Pantau Daftar Mitra Aktif & Sebaran Kota',
        description:
          'Gunakan filter kategori, kota, dan pencarian untuk mengecek mitra yang sudah aktif, jumlah cabang, performa program, serta area yang masih membutuhkan penambahan gerai.',
      },
      {
        title: 'Rancang & Evaluasi Kampanye Promosi',
        description:
          'Susun kampanye tematik (FOOD, FUN, musiman, atau kota prioritas), pantau status tayang, dan evaluasi efektivitas keterlibatan mitra serta penukaran voucher.',
      },
      {
        title: 'Koordinasi Onboarding Bersama Admin',
        description:
          'Setelah mitra melengkapi pendaftaran di GRATOZ Business, pastikan data cabang dan program gratis sesuai standar agar cepat lolos verifikasi Admin Operasional.',
      },
    ],
    sections: [
      {
        title: 'Akuisisi & Prospek',
        items: [
          'Catat sumber prospek, estimasi kapasitas kuota, dan jadwal follow-up secara disiplin.',
          'Prioritaskan kualitas mitra dengan lokasi jelas serta komitmen 100% gratis tanpa pembelian wajib.',
        ],
      },
      {
        title: 'Relasi Mitra & Kampanye',
        items: [
          'Lakukan evaluasi berkala kepada mitra aktif yang kuotanya cepat habis atau performanya menurun.',
          'Pastikan setiap materi kampanye menggunakan aset visual resmi dan informasi periode promo yang akurat.',
        ],
      },
    ],
    tips: [
      'Jaga kerahasiaan data kontak PIC mitra dan jangan membagikan daftar prospek ke luar tim.',
      'Pastikan mitra memahami kebijakan 100% gratis sebelum diajukan ke tahap moderasi Admin.',
      'Perbarui status prospek segera setelah follow-up agar laporan lintas tim selalu sinkron.',
    ],
    shortcuts: [
      { label: 'Portal Marketing Ops', to: '/marketing' },
      { label: 'Lihat Katalog Publik', to: '/' },
      { label: 'Profil & Akun', to: '/account' },
    ],
  },

  management: {
    role: 'management',
    shortLabel: 'Management',
    title: 'Panduan Executive Management',
    subtitle: 'Pantau KPI nasional, pertumbuhan wilayah, efektivitas program, ekonomi platform, dan laporan strategis.',
    badgeLabel: 'EXECUTIVE',
    accentHex: '#B45309',
    headerGradient: 'linear-gradient(135deg, #044B2F 0%, #0B6A43 60%, #B45309 100%)',
    overview:
      'Portal Executive Management menyajikan pandangan strategis lintas ekosistem GRATOZ secara menyeluruh: mulai dari ringkasan KPI nasional, tren pertumbuhan kota dan kategori, efektivitas program & manfaat pengguna, hingga analisis ekonomi platform untuk mendukung keputusan bisnis.',
    quickSteps: [
      {
        title: 'Buka Portal Executive Management (/management)',
        description:
          'Masuk dengan akun Management terdaftar untuk memuat dasbor eksekutif dan ringkasan indikator kinerja utama.',
      },
      {
        title: 'Atur Rentang Periode Analisis',
        description:
          'Gunakan tombol filter periode pada setiap modul untuk membandingkan tren kinerja harian, mingguan, bulanan, atau rentang tertentu.',
      },
      {
        title: 'Tinjau Pertumbuhan Wilayah & Kategori',
        description:
          'Identifikasi kota dan kategori (FOOD/FUN) dengan tingkat klaim, penukaran, dan pertumbuhan mitra paling tinggi.',
      },
      {
        title: 'Analisis Efektivitas Program & Ekonomi Platform',
        description:
          'Pelajari distribusi nilai manfaat, dampak per pihak (member, mitra, platform), serta indikator ekonomi berdasarkan data aktual backend.',
      },
      {
        title: 'Unduh & Tindak Lanjuti Laporan Strategis',
        description:
          'Gunakan insight utama dan rekomendasi tindak lanjut sebagai bahan evaluasi bersama tim Marketing, Operasional, dan Mitra.',
      },
    ],
    sections: [
      {
        title: 'Modul Analitik Utama',
        items: [
          'Pertumbuhan (Growth): memantau penambahan member, mitra aktif, dan distribusi geografis.',
          'Efektivitas Program: mengukur rasio klaim vs penukaran nyata serta dampak nilai manfaat.',
          'Ekonomi Platform: menampilkan ringkasan kinerja ekonomi berdasarkan data aktual yang tercatat.',
          'Laporan Strategis: merangkum insight prioritas untuk rapat pengambilan keputusan.',
        ],
      },
      {
        title: 'Tata Kelola Data Eksekutif',
        items: [
          'Angka yang belum memiliki sumber data aktual di backend ditandai secara jujur tanpa estimasi fiktif.',
          'Anda juga dapat membuka dan mengunduh panduan PDF seluruh peran (Member hingga Admin) dari jendela panduan ini.',
        ],
      },
    ],
    tips: [
      'Gunakan perbandingan periode yang konsisten saat mengevaluasi tren kampanye.',
      'Lindungi tangkapan layar atau salinan laporan eksekutif yang memuat informasi strategis internal.',
      'Selalu keluar dari akun saat mengakses dasbor dari komputer bersama atau ruang rapat.',
    ],
    shortcuts: [
      { label: 'Portal Executive Management', to: '/management' },
      { label: 'Katalog Publik', to: '/' },
      { label: 'Profil & Akun', to: '/account' },
    ],
  },

  admin: {
    role: 'admin',
    shortLabel: 'Admin GRATOZ',
    title: 'Panduan Admin Operasional GRATOZ',
    subtitle: 'Moderasi mitra & penawaran, kelola banner, kategori, voucher, member, tiket bantuan, audit log, dan sistem.',
    badgeLabel: 'ADMIN OPS',
    accentHex: '#044B2F',
    headerGradient: 'linear-gradient(135deg, #022C1D 0%, #044B2F 55%, #0B7A4B 100%)',
    overview:
      'Sebagai Admin Operasional GRATOZ, Anda menjaga mutu, kepatuhan manfaat gratis, keamanan akun, dan kelancaran operasional di seluruh ekosistem: mulai dari verifikasi pendaftaran mitra, moderasi penawaran, pengelolaan banner & kategori, pemantauan voucher, manajemen member, penyelesaian tiket bantuan, hingga pengaturan sistem & audit log.',
    quickSteps: [
      {
        title: 'Verifikasi Pengajuan Mitra Baru',
        description:
          'Buka tab Pengajuan Mitra di /admin, periksa data usaha, cabang, dan kelengkapan daftar periksa aktual, lalu putuskan Setujui, Minta Perbaikan, atau Tolak beserta catatan yang jelas.',
      },
      {
        title: 'Moderasi Program & Penawaran Gratis',
        description:
          'Periksa setiap penawaran baru agar benar-benar 100% gratis tanpa kewajiban pembelian tersembunyi, kuota realistis, masa berlaku jelas, serta visual sesuai standar.',
      },
      {
        title: 'Kelola Banner Beranda & Kategori',
        description:
          'Atur banner carousel untuk tampilan mobile/desktop, urutan tayang, status aktif, serta konfigurasi kategori aktif (FOOD & FUN) maupun kategori segera hadir.',
      },
      {
        title: 'Pantau Voucher, Member & Tiket Bantuan',
        description:
          'Gunakan modul Monitoring Voucher untuk mendeteksi anomali penukaran, Manajemen Member untuk status akun & loyalitas, serta Pengaduan untuk merespons kendala pengguna.',
      },
      {
        title: 'Audit Keamanan, Hak Akses & Pengaturan Sistem',
        description:
          'Periksa Audit Log secara berkala, pastikan peran akun (RBAC) sesuai tugas masing-masing staf, dan pantau status kesehatan server serta versi aplikasi di Pengaturan Sistem.',
      },
    ],
    sections: [
      {
        title: 'Moderasi & Operasional Harian',
        items: [
          'Tindak lanjuti pengajuan mitra dan review penawaran berstatus Menunggu sesuai SLA tim.',
          'Catat alasan penolakan atau permintaan revisi secara spesifik agar mitra mudah memperbaiki.',
          'Pantau tiket pengaduan terkait penolakan manfaat gratis di lokasi mitra sebagai prioritas utama.',
        ],
      },
      {
        title: 'Konten, Pengguna & Keamanan',
        items: [
          'Pastikan gambar banner yang diunggah proporsional (rasio lebar untuk desktop) dan bebas teks terpotong.',
          'Gunakan fitur tangguhkan akun hanya berdasarkan bukti pelanggaran dan catat alasan dalam sistem.',
          'Rutin memeriksa Audit Log untuk perubahan konfigurasi penting, moderasi, dan manajemen akses.',
        ],
      },
      {
        title: 'Distribusi Panduan PDF Lintas Peran',
        items: [
          'Sebagai Admin, Anda dapat beralih tab ke seluruh 6 peran di modal panduan ini dan mengunduh PDF satuan maupun 1 dokumen PDF gabungan semua peran untuk pelatihan tim.',
        ],
      },
    ],
    tips: [
      'Gunakan prinsip hak akses minimum (least privilege) saat menetapkan role akun tim atau mitra.',
      'Jangan menyimpan atau mengirim kredensial admin lewat chat yang tidak terenkripsi.',
      'Cek menu Status Sistem & Audit Log setelah melakukan pembaruan konfigurasi atau deployment.',
      'Selalu Logout setelah selesai bekerja di perangkat bersama.',
    ],
    shortcuts: [
      { label: 'Portal Admin Operasional', to: '/admin' },
      { label: 'Portal Business', to: '/business' },
      { label: 'Portal Marketing', to: '/marketing' },
      { label: 'Portal Management', to: '/management' },
      { label: 'Pusat Bantuan', to: '/help' },
    ],
  },

  superadmin: {
    role: 'superadmin',
    shortLabel: 'Super Admin',
    title: 'Panduan Super Admin GRATOZ',
    subtitle: 'Otoritas tertinggi untuk kontrol user lintas role, feature flags (publik/tester/maintenance), analitik profit & log sistem.',
    badgeLabel: 'SUPER ADMIN',
    accentHex: '#6D28D9',
    headerGradient: 'linear-gradient(135deg, #2E1065 0%, #044B2F 60%, #0B7A4B 100%)',
    overview:
      'Super Admin memegang kendali penuh atas ekosistem GRATOZ, termasuk pengelolaan seluruh akun (termasuk Admin & Super Admin), pengaturan izin fitur (Feature Flags) untuk publik maupun tim tester/developer, pemantauan grafik pertumbuhan user, profit voucher & top-up net, serta audit dan system error logs.',
    quickSteps: [
      {
        title: 'Pantau Grafik Pertumbuhan & Profit Net',
        description:
          'Buka tab Laporan > Grafik & Profit untuk melihat penambahan user per bulan/tahun, keuntungan pembelian voucher, keuntungan top-up saldo (net), saldo terkunci non-payout, serta telemetri developer.',
      },
      {
        title: 'Kelola Semua User (CRUD, Suspend Waktu, Ban, Hapus)',
        description:
          'Buka tab Transaksi > Semua User untuk menambah, mengedit role, menerapkan penangguhan berjangka waktu (otomatis aktif kembali saat selesai), memblokir permanen, atau menghapus akun secara aman tanpa merusak ledger.',
      },
      {
        title: 'Atur Feature Flags (Publik / Tester & Dev / Nonaktif)',
        description:
          'Buka tab Laporan > Izin Fitur untuk menonaktifkan fitur yang bermasalah bagi publik atau membuka fitur baru secara eksklusif bagi akun tester & developer tertentu sebelum rilis massal.',
      },
      {
        title: 'Audit Jejak Aktivitas & System Logs',
        description:
          'Pantau Jejak Audit dan Log Sistem (laravel.log tersensor) untuk mendeteksi anomali keamanan, blokir anti-fraud, dan error teknis secara cepat.',
      },
    ],
    sections: [
      {
        title: 'Hierarki Keamanan & Kebijakan Saldo',
        items: [
          'Hanya Super Admin yang dapat membuat, mengubah, memoderasi, atau menghapus akun Admin & Super Admin lain.',
          'Saldo member bersifat tertutup (non-payout / tidak dapat dicairkan) dan hanya digunakan untuk klaim voucher GRATOZ.',
          'Penghapusan akun dilakukan dengan anonimisasi PII sambil mempertahankan immutability ledger transaksi & audit log.',
        ],
      },
    ],
    tips: [
      'Uji fitur baru pada mode Tester/Dev Only terlebih dahulu sebelum mengubahnya menjadi Publik.',
      'Simpan minimal 2 akun Super Admin aktif atau gunakan password manager terenkripsi untuk mencegah kehilangan akses.',
    ],
    shortcuts: [
      { label: 'Portal Super Admin', to: '/admin' },
      { label: 'Portal Business', to: '/business' },
      { label: 'Portal Marketing', to: '/marketing' },
      { label: 'Portal Management', to: '/management' },
    ],
  },
};

export const ALL_ROLE_ORDER: UserRole[] = [
  'member',
  'partner_owner',
  'partner_staff',
  'marketing',
  'management',
  'admin',
  'superadmin',
];

export function getAllowedGuideRoles(role: UserRole): UserRole[] {
  switch (role) {
    case 'superadmin':
    case 'admin':
    case 'management':
      return ALL_ROLE_ORDER;
    case 'partner_owner':
      return ['partner_owner', 'partner_staff', 'member'];
    case 'marketing':
      return ['marketing', 'partner_owner', 'member'];
    case 'partner_staff':
      return ['partner_staff', 'member'];
    default:
      return ['member'];
  }
}
