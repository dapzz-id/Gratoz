export type LegalLang = 'id' | 'en';

export interface LegalSection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface LegalDocumentContent {
  badge: string;
  title: string;
  subtitle: string;
  versionLabel: string;
  effectiveDate: string;
  controllerNote: string;
  sections: LegalSection[];
}

export const LEGAL_POLICY_VERSION = '2026-12-v2';

export const TERMS_CONTENT: Record<LegalLang, LegalDocumentContent> = {
  id: {
    badge: 'Dokumen Legal Resmi GRATOZ',
    title: 'Syarat & Ketentuan Layanan',
    subtitle:
      'Ketentuan penggunaan aplikasi web, aplikasi mobile (iOS & Android), serta portal mitra dan operasional di ekosistem GRATOZ.',
    versionLabel: `Versi ${LEGAL_POLICY_VERSION}`,
    effectiveDate: 'Berlaku sejak 28 Desember 2026',
    controllerNote:
      'Dioperasikan oleh GRATOZ (Transforma Alam Kreasi) • Domain resmi: gratoz.com & api.gratoz.com',
    sections: [
      {
        id: 'ruang-lingkup',
        heading: '1. Penerimaan & Ruang Lingkup Layanan',
        paragraphs: [
          'Dengan mendaftar, masuk menggunakan email dan kata sandi atau akun Google/Facebook, atau menggunakan layanan web maupun aplikasi mobile GRATOZ, Anda menyatakan telah membaca, memahami, dan menyetujui Syarat & Ketentuan ini beserta Kebijakan Privasi GRATOZ.',
          'GRATOZ menyediakan platform penawaran manfaat konsumen lintas gerai makanan & minuman (GRATOZ FOOD) dan hiburan/rekreasi (GRATOZ FUN), layanan saldo dompet digital (top-up melalui mitra payment gateway FluxPay), serta portal GRATOZ Business untuk mitra usaha.',
        ],
      },
      {
        id: 'akun-keamanan',
        heading: '2. Pendaftaran Akun Tanpa KTP & Keamanan',
        paragraphs: [
          'GRATOZ menerapkan prinsip minimalisasi data (Privacy by Design) sehingga pendaftaran member tidak mewajibkan unggah KTP/NIK. Anda cukup memberikan nama tampilan, email aktif (atau akun Google/Facebook), serta kota utama.',
        ],
        bullets: [
          'Anda bertanggung jawab menjaga kerahasiaan kata sandi serta token sesi pada perangkat Anda.',
          'Akun operasional internal, mitra usaha (owner), dan kasir cabang wajib menggunakan autentikasi kata sandi yang kuat dan dilarang membagikan kredensial kepada pihak tidak berwenang.',
          'Setiap penyalahgunaan akun, pembuatan akun ganda/fiktif untuk memanipulasi kuota voucher, atau percobaan peretasan berhak mengakibatkan pembatasan atau penangguhan akun secara sepihak.',
        ],
      },
      {
        id: 'klaim-voucher',
        heading: '3. Klaim Penawaran, Reservasi Slot & Penukaran QR',
        paragraphs: [
          'Setiap penawaran di GRATOZ memiliki rincian transparansi manfaat (GRATIS murni atau syarat pembelian tertentu jika dicantumkan secara eksplisit), batas kuota harian/total, serta batas klaim per member.',
        ],
        bullets: [
          'Untuk penawaran kategori GRATOZ FUN yang membutuhkan reservasi slot waktu, persetujuan mitra dan kehadiran sesuai jadwal bersifat wajib.',
          'Voucher berlaku 24 jam sejak diklaim, atau sampai penawaran berakhir jika lebih cepat. Voucher reservasi berlaku sampai akhir hari reservasi. Voucher yang lewat masa berlakunya hangus dan biaya klaim tidak dikembalikan.',
          'Setiap voucher memiliki satu QR yang tetap sama selama masa berlakunya dan hanya dapat ditukar satu kali. Jangan membagikan QR atau kode voucher Anda kepada orang lain.',
          'Mitra usaha berhak menolak penukaran apabila kode tidak valid, sudah kedaluwarsa, melewati kuota periode, atau terindikasi penyalahgunaan.',
        ],
      },
      {
        id: 'dompet-fluxpay',
        heading: '4. Saldo Dompet GRATOZ & Pembayaran Top-Up',
        paragraphs: [
          'Fitur top-up saldo GRATOZ diproses secara aman melalui payment gateway FluxPay (QRIS, Virtual Account, E-Wallet, atau gerai ritel) sesuai batas minimum dan maksimum transaksi yang berlaku di aplikasi.',
          'Setiap klaim voucher dikenai biaya klaim Rp1.000 yang dipotong dari saldo GRATOZ. Biaya ini adalah biaya layanan GRATOZ dan terpisah dari menu atau layanan gratis yang diberikan mitra. Biaya klaim dikembalikan otomatis ke saldo apabila mitra menolak reservasi atau voucher, dan tidak dikembalikan apabila member membatalkan sendiri, tidak hadir, atau voucher kedaluwarsa.',
          'Status transaksi top-up hanya diselesaikan berdasarkan konfirmasi webhook kriptografis yang terverifikasi. GRATOZ tidak menyimpan nomor kartu kredit atau PIN e-wallet/perbankan Anda secara langsung.',
        ],
      },
      {
        id: 'mitra-larangan',
        heading: '5. Kewajiban Mitra Usaha & Aktivitas yang Dilarang',
        paragraphs: [
          'Mitra usaha yang tergabung dalam GRATOZ Business wajib menyediakan manfaat sesuai informasi menu, jam operasional, dan deskripsi penawaran yang dipublikasikan secara jujur tanpa biaya tersembunyi.',
        ],
        bullets: [
          'Dilarang melakukan scraping otomatis, brute-force, injeksi skrip, manipulasi parameter API, atau mengunggah konten berbahaya/melanggar hukum.',
          'Dilarang menyalahgunakan data klaim atau reservasi pelanggan di luar keperluan verifikasi layanan gerai.',
        ],
      },
      {
        id: 'hukum-kontak',
        heading: '6. Hukum yang Berlaku, Perubahan & Kontak',
        paragraphs: [
          'Syarat & Ketentuan ini tunduk pada hukum Republik Indonesia. GRATOZ dapat memperbarui ketentuan ini sewaktu-waktu dan akan menandai versi pembaruan pada halaman ini serta meminta persetujuan ulang apabila diperlukan oleh regulasi.',
          'Pertanyaan mengenai layanan atau pelanggaran ketentuan dapat dikirimkan melalui Pusat Bantuan di aplikasi atau email resmi support@gratoz.com.',
        ],
      },
    ],
  },
  en: {
    badge: 'GRATOZ Official Legal Document',
    title: 'Terms & Conditions of Service',
    subtitle:
      'Terms governing your use of the GRATOZ web platform, mobile applications (iOS & Android), and merchant/operations portals.',
    versionLabel: `Version ${LEGAL_POLICY_VERSION}`,
    effectiveDate: 'Effective December 28, 2026',
    controllerNote:
      'Operated by GRATOZ (Transforma Alam Kreasi) • Official domains: gratoz.com & api.gratoz.com',
    sections: [
      {
        id: 'scope',
        heading: '1. Acceptance & Scope of Services',
        paragraphs: [
          'By registering, signing in via email and password or Google/Facebook, or using the GRATOZ web or mobile applications, you confirm that you have read, understood, and agreed to these Terms & Conditions and the GRATOZ Privacy Policy.',
          'GRATOZ operates a consumer benefits discovery and voucher redemption platform across food & beverage partners (GRATOZ FOOD) and leisure/entertainment venues (GRATOZ FUN), wallet top-up services processed via FluxPay, and the GRATOZ Business portal for partner merchants.',
        ],
      },
      {
        id: 'account-security',
        heading: '2. Account Registration Without ID Card & Security',
        paragraphs: [
          'GRATOZ follows data minimization (Privacy by Design) and never requires national ID card (KTP/NIK) uploads for standard member registration. We only collect your display name, active email address (or Google/Facebook account), and primary city.',
        ],
        bullets: [
          'You are responsible for safeguarding your password and authenticated device sessions.',
          'Partner owners, branch cashiers, and internal operations personnel must authenticate using strong passwords and must never share credentials.',
          'Abuse of promotions, automated account farming, quota manipulation, or unauthorized security probing may result in immediate account restriction or suspension.',
        ],
      },
      {
        id: 'vouchers',
        heading: '3. Offer Claims, Slot Reservations & QR Redemption',
        paragraphs: [
          'Every GRATOZ offer clearly discloses whether the benefit is purely free or requires an accompanying purchase, along with remaining quota and per-member claim limits.',
        ],
        bullets: [
          'For GRATOZ FUN offers requiring time-slot reservations, timely attendance and partner confirmation rules apply.',
          'Vouchers are valid for 24 hours after claiming, or until the offer ends if sooner. Reservation vouchers are valid until the end of the reserved day. Expired vouchers are forfeited and the claim fee is not refunded.',
          'Each voucher has a single QR code that stays the same while the voucher is valid and can be redeemed only once. Do not share your QR or voucher code with others.',
          'Partner cashiers may decline redemption if a voucher is expired, already used, outside valid branch hours, or flagged for fraud.',
        ],
      },
      {
        id: 'wallet',
        heading: '4. GRATOZ Wallet & FluxPay Top-Ups',
        paragraphs: [
          'Wallet top-ups are securely processed through our licensed payment gateway partner FluxPay (QRIS, Virtual Account, E-Wallet, or retail channels) within configured minimum and maximum limits.',
          'Each voucher claim costs a Rp1,000 claim fee deducted from your GRATOZ balance. This is a GRATOZ service fee, separate from the free item or service provided by the partner. The fee is automatically returned to your balance if the partner rejects the reservation or voucher, and is not refunded if you cancel, do not show up, or let the voucher expire.',
          'Wallet balances are credited strictly upon cryptographically verified payment gateway callbacks or verified status queries. GRATOZ never directly stores your banking PIN, card number, or e-wallet password.',
        ],
      },
      {
        id: 'prohibited',
        heading: '5. Merchant Obligations & Prohibited Conduct',
        paragraphs: [
          'Merchants using GRATOZ Business agree to honor published offer benefits accurately and transparently without hidden mandatory charges.',
        ],
        bullets: [
          'Automated scraping, credential stuffing, API parameter tampering, malicious file uploads, and unauthorized penetration testing are strictly prohibited.',
          'Customer booking or voucher verification information may only be used for fulfilling the corresponding in-store benefit.',
        ],
      },
      {
        id: 'governing-law',
        heading: '6. Governing Law, Updates & Contact',
        paragraphs: [
          'These Terms & Conditions are governed by the laws of the Republic of Indonesia. We may update these terms periodically and will indicate the active version number above.',
          'For support inquiries or policy questions, please contact us via the in-app Help Center or email support@gratoz.com.',
        ],
      },
    ],
  },
};

export const PRIVACY_CONTENT: Record<LegalLang, LegalDocumentContent> = {
  id: {
    badge: 'Kepatuhan UU No. 27 Tahun 2022 (UU PDP)',
    title: 'Kebijakan Privasi & Pelindungan Data Pribadi',
    subtitle:
      'Penjelasan transparan mengenai cara GRATOZ mengumpulkan, memproses, melindungi, dan memberi kendali penuh atas data pribadi Anda sesuai UU PDP Indonesia serta kebijakan privasi Google Play & Apple App Store.',
    versionLabel: `Versi ${LEGAL_POLICY_VERSION}`,
    effectiveDate: 'Berlaku sejak 28 Desember 2026',
    controllerNote:
      'Pengendali Data Pribadi: GRATOZ (Transforma Alam Kreasi) • Kontak DPO: privacy@gratoz.com',
    sections: [
      {
        id: 'dasar-hukum',
        heading: '1. Komitmen Privasi & Dasar Pemrosesan (UU PDP)',
        paragraphs: [
          'GRATOZ berkomitmen penuh melindungi data pribadi pengguna sesuai Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP). Pemrosesan data dilakukan secara sah, terbatas, dan transparan berdasarkan:',
        ],
        bullets: [
          'Persetujuan eksplisit yang sah dari Anda saat mendaftar atau mengaktifkan akun (dibuktikan dengan pencatatan waktu, versi kebijakan, dan konfirmasi opt-in).',
          'Pelaksanaan perjanjian layanan saat Anda mengklaim voucher, memesan slot reservasi, atau melakukan top-up saldo.',
          'Pemenuhan kewajiban hukum serta kepentingan sah untuk pencegahan penipuan, audit sistem, dan keamanan transaksi.',
        ],
      },
      {
        id: 'data-dikumpulkan',
        heading: '2. Data Pribadi & Izin Perangkat yang Dikumpulkan',
        paragraphs: [
          'Sesuai prinsip Privacy by Design, GRATOZ tidak meminta atau menyimpan foto KTP maupun NIK untuk penggunaan member standar. Data yang kami kumpulkan meliputi:',
        ],
        bullets: [
          'Data Identitas & Kontak: Nama tampilan, alamat email dan/atau nomor telepon aktif, kota utama, serta foto profil opsional yang Anda unggah.',
          'Data Transaksi & Aktivitas: Riwayat klaim voucher, reservasi slot, favorit, ulasan mitra, tiket bantuan, dan riwayat top-up/mutasi saldo dompet.',
          'Lokasi / GPS (Izin Perangkat Opsional): Digunakan hanya atas izin Anda untuk menampilkan penawaran terdekat dan menghitung rute peta mitra (melalui layanan peta OpenStreetMap/OSRM/Nominatim).',
          'Kamera & Galeri (Izin Perangkat Opsional): Kamera hanya digunakan pada portal mitra/kasir untuk memindai QR voucher member. Galeri hanya diakses ketika Anda memilih foto avatar atau foto gerai secara manual.',
          'Data Teknis & Audit Keamanan: Alamat IP pada log persetujuan/keamanan, cap waktu permintaan reset kata sandi (disimpan dalam bentuk hash HMAC-SHA256), serta jejak audit aktivitas sensitif.',
        ],
      },
      {
        id: 'keamanan-data',
        heading: '3. Standar Keamanan Teknis & Pemisahan Infrastruktur',
        paragraphs: [
          'Arsitektur GRATOZ memisahkan secara ketat layanan API Backend, Web Frontend, dan Aplikasi Mobile pada domain terpisah dengan kontrol keamanan berlapis sesuai praktik terbaik industri & OWASP Top 10:',
        ],
        bullets: [
          'Seluruh komunikasi lintas domain (web, mobile, dan API) dienkripsi penuh menggunakan HTTPS/TLS dengan kebijakan HSTS, Strict CORS origin allowlist, dan header keamanan HTTP (CSP, X-Frame-Options DENY, nosniff).',
          'Kata sandi di-hash dengan algoritma standar modern dan kode verifikasi reset kata sandi disimpan menggunakan HMAC-SHA256 yang langsung kedaluwarsa dalam 10 menit serta dilindungi rate limiter dan lockout anti-brute-force.',
          'Pemisahan otorisasi berbasis peran (RBAC) dan validasi kepemilikan data di sisi server untuk mencegah akses lintas akun atau lintas mitra (IDOR).',
          'Validasi signature kriptografis dan verifikasi idempotensi pada webhook pembayaran FluxPay.',
        ],
      },
      {
        id: 'pihak-ketiga',
        heading: '4. Pengungkapan Terbatas kepada Pihak Ketiga',
        paragraphs: [
          'GRATOZ tidak pernah menjual, menyewakan, atau memperdagangkan data pribadi Anda kepada pialang data maupun pengiklan pihak ketiga. Data hanya dibagikan secara minimal kepada:',
        ],
        bullets: [
          'Mitra Usaha GRATOZ terkait: Hanya nama tampilan dan kode/status voucher saat Anda menukarkan voucher atau melakukan reservasi di gerai mitra tersebut.',
          'FluxPay (Payment Gateway): Informasi transaksi top-up (nomor referensi, nominal, kontak yang Anda berikan) untuk memproses pembayaran secara sah.',
          'Otoritas Hukum yang Berwenang: Apabila diwajibkan secara sah berdasarkan perintah pengadilan atau ketentuan perundang-undangan Indonesia.',
        ],
      },
      {
        id: 'hak-subjek-data',
        heading: '5. Hak Anda sebagai Subjek Data Pribadi (UU PDP)',
        paragraphs: [
          'Berdasarkan UU PDP, Anda memegang kendali penuh atas data pribadi Anda dan dapat menjalankan hak-hak berikut langsung dari menu Akun di aplikasi web maupun mobile:',
        ],
        bullets: [
          'Hak Akses & Portabilitas Data: Anda dapat mengunduh salinan lengkap data pribadi Anda dalam format JSON melalui tombol "Unduh Salinan Data Pribadi (UU PDP)" di halaman Akun.',
          'Hak Perbaikan (Rektifikasi): Anda dapat memperbarui nama tampilan, kota, kata sandi, dan foto profil kapan saja.',
          'Hak Penghapusan Data Permanen (Right to Erasure): Anda dapat menghapus akun secara permanen melalui menu "Hapus Akun Permanen" di halaman Akun. Proses ini langsung menganonimkan identitas (nama, email, nomor HP, foto, dan catatan persetujuan) serta mencabut seluruh token sesi aktif.',
          'Retensi Data: Data akun disimpan selama akun aktif. Catatan pembukuan transaksi keuangan yang diwajibkan oleh hukum perpajakan/keuangan Indonesia tetap disimpan secara terisolasi dalam jangka waktu sesuai peraturan yang berlaku.',
        ],
      },
      {
        id: 'anak-dpo',
        heading: '6. Privasi Anak & Kontak Petugas Pelindungan Data (DPO)',
        paragraphs: [
          'Layanan GRATOZ ditujukan bagi pengguna berusia minimal 17 tahun atau telah cakap hukum sesuai peraturan perundang-undangan yang berlaku, atau menggunakan layanan dengan pengawasan orang tua/wali.',
          'Untuk permintaan penghapusan data di luar aplikasi, penarikan persetujuan, atau keluhan terkait pelindungan data pribadi, hubungi Petugas Pelindungan Data (DPO) GRATOZ melalui email: privacy@gratoz.com.',
        ],
      },
    ],
  },
  en: {
    badge: 'Indonesia PDP Law (UU No. 27/2022) & App Store Compliance',
    title: 'Privacy Policy & Personal Data Protection',
    subtitle:
      'Transparent explanation of how GRATOZ collects, processes, secures, and empowers you to control your personal data under Indonesia UU PDP, Google Play Data Safety, and Apple App Store guidelines.',
    versionLabel: `Version ${LEGAL_POLICY_VERSION}`,
    effectiveDate: 'Effective December 28, 2026',
    controllerNote:
      'Personal Data Controller: GRATOZ (Transforma Alam Kreasi) • DPO Contact: privacy@gratoz.com',
    sections: [
      {
        id: 'legal-basis',
        heading: '1. Privacy Commitment & Lawful Basis',
        paragraphs: [
          'GRATOZ is committed to protecting personal data in compliance with Indonesia Law No. 27 of 2022 on Personal Data Protection (UU PDP). We process personal data lawfully, fairly, and transparently based on:',
        ],
        bullets: [
          'Your explicit, recorded opt-in consent when registering or activating an account (stored with timestamp and policy version).',
          'Contractual necessity to fulfill voucher claims, time-slot reservations, and wallet top-up transactions.',
          'Legal obligations and legitimate interests in fraud prevention, rate limiting, and platform security.',
        ],
      },
      {
        id: 'data-collected',
        heading: '2. Personal Data & Device Permissions Collected',
        paragraphs: [
          'Following Privacy by Design, GRATOZ never requires national ID card (KTP/NIK) uploads for member accounts. We collect only minimal necessary data:',
        ],
        bullets: [
          'Identity & Contact Data: Display name, active email address and/or phone number, primary city, and optional profile avatar uploaded by you.',
          'Transaction & Usage Data: Voucher claims, slot bookings, saved favorites, partner reviews, support tickets, and wallet top-up/ledger history.',
          'Location / GPS (Optional Permission): Accessed only when granted by you to sort nearby deals and display directions on interactive maps (powered by OpenStreetMap/OSRM/Nominatim).',
          'Camera & Photo Library (Optional Permission): Camera is used solely within the Business cashier portal to scan member QR vouchers. Photo library is accessed only when you manually select an image to upload.',
          'Security & Audit Logs: Consent IP timestamp, HMAC-SHA256 hashed password-reset verification records (auto-expiring in 10 minutes), and security audit trails.',
        ],
      },
      {
        id: 'security-controls',
        heading: '3. Technical Security Controls & Cross-Domain Architecture',
        paragraphs: [
          'GRATOZ enforces defense-in-depth across its separated Backend API, Web Frontend, and Mobile Application services following industry best practices and OWASP Top 10:',
        ],
        bullets: [
          'All communication between Web, Mobile, and API domains is encrypted in transit via HTTPS/TLS with HSTS, strict allowlisted CORS origins, and hardened security headers (CSP, X-Frame-Options DENY, nosniff).',
          'Passwords are securely hashed and password-reset verification codes are protected with HMAC-SHA256 hashing, per-identifier lockouts, and strict rate limiting.',
          'Server-side Role-Based Access Control (RBAC) and strict ownership checks prevent cross-tenant or cross-account access (IDOR).',
          'FluxPay payment callbacks are protected by cryptographic HMAC signature verification, timestamp validation, and idempotency locking.',
        ],
      },
      {
        id: 'third-party-sharing',
        heading: '4. Limited Third-Party Sharing',
        paragraphs: [
          'GRATOZ never sells, rents, or trades your personal data to advertisers or data brokers. Data is shared strictly as needed with:',
        ],
        bullets: [
          'Participating GRATOZ Partner Merchants: Limited to your display name and voucher/reservation verification details when you redeem an offer at their branch.',
          'FluxPay Payment Gateway: Required payment reference and amount details to process your wallet top-up.',
          'Competent Authorities: When legally compelled under applicable Indonesian law.',
        ],
      },
      {
        id: 'your-rights',
        heading: '5. Your Personal Data Rights',
        paragraphs: [
          'Under UU PDP and mobile app store standards, you have direct self-service control over your data from the Account screen on both Web and Mobile:',
        ],
        bullets: [
          'Right of Access & Data Portability: Download a complete JSON copy of your profile, consent metadata, vouchers, wallet records, and tickets via "Download My Personal Data".',
          'Right to Rectification: Update your display name, primary city, password, or avatar at any time.',
          'Right to Erasure (Permanent Account Deletion): Delete your account permanently via "Delete Account Permanently" in Account settings. This immediately anonymizes personal identifiers (name, email, phone, avatar, consent markers) and revokes all active access tokens.',
          'Retention: Account data is retained while your account remains active. Financial ledger records required by applicable accounting or tax law are retained securely for the statutory period.',
        ],
      },
      {
        id: 'children-contact',
        heading: '6. Children’s Privacy & Data Protection Officer (DPO)',
        paragraphs: [
          'GRATOZ services are intended for individuals aged 17 and above (or legally competent users under applicable law, or under parental/guardian supervision).',
          'To exercise privacy rights, withdraw consent, or contact our Data Protection Officer (DPO), please email privacy@gratoz.com.',
        ],
      },
    ],
  },
};
