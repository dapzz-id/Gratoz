import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { applySeoMeta, getSiteUrl, type SeoMetaOptions } from '../utils/seo';

const PRIVATE_PREFIXES = [
  '/admin',
  '/business',
  '/marketing',
  '/management',
  '/account',
  '/vouchers',
  '/favorites',
  '/notifications',
  '/login',
  '/register',
];

function resolveRouteSeo(pathname: string): SeoMetaOptions {
  const path = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
  const isPrivate = PRIVATE_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`)
  );

  if (isPrivate) {
    return {
      title: 'GRATOZ — Portal & Akun Member',
      description: 'Kelola akun, voucher QR, atau operasional mitra resmi GRATOZ.',
      canonicalPath: path,
      robots: 'noindex, nofollow',
      jsonLd: null,
    };
  }

  if (path === '/categories') {
    return {
      title: 'Semua Kategori Penawaran Gratis | GRATOZ',
      description:
        'Jelajahi kategori Food, Fun, dan layanan mitra GRATOZ terdekat. Klaim penawaran gratis via QR secara praktis.',
      canonicalPath: '/categories',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'Semua Kategori Penawaran GRATOZ',
        url: `${getSiteUrl()}/categories`,
      },
    };
  }

  if (path === '/category/food') {
    return {
      title: 'Makanan & Minuman Gratis di Sekitar Anda | GRATOZ Food',
      description:
        'Temukan penawaran makanan, minuman, kopi, dan camilan gratis dari restoran dan kafe mitra GRATOZ. Klaim mudah pakai QR.',
      canonicalPath: '/category/food',
    };
  }

  if (path === '/category/fun') {
    return {
      title: 'Hiburan, Karaoke, Biliar & Wahana Gratis | GRATOZ Fun',
      description:
        'Nikmati promo dan sesi hiburan gratis untuk karaoke, biliar, wahana, hingga relaksasi dari mitra resmi GRATOZ.',
      canonicalPath: '/category/fun',
    };
  }

  if (path.startsWith('/category/')) {
    const slug = decodeURIComponent(path.replace('/category/', ''));
    const label = slug.charAt(0).toUpperCase() + slug.slice(1);
    return {
      title: `Kategori ${label} | GRATOZ`,
      description: `Lihat daftar penawaran ${label} dari mitra GRATOZ di sekitar Anda.`,
      canonicalPath: path,
    };
  }

  if (path === '/help') {
    return {
      title: 'Pusat Bantuan & FAQ | GRATOZ',
      description:
        'Panduan klaim voucher QR, verifikasi akun, dan informasi lengkap penggunaan aplikasi GRATOZ.',
      canonicalPath: '/help',
    };
  }

  if (path === '/terms' || path === '/terms-and-conditions') {
    return {
      title: 'Syarat & Ketentuan | GRATOZ',
      description:
        'Syarat dan Ketentuan resmi penggunaan platform GRATOZ bagi member dan mitra usaha.',
      canonicalPath: '/terms',
    };
  }

  if (path === '/privacy' || path === '/privacy-policy') {
    return {
      title: 'Kebijakan Privasi & Pelindungan Data (UU PDP) | GRATOZ',
      description:
        'Kebijakan Privasi GRATOZ terkait pemrosesan, keamanan, dan hak perlindungan data pribadi sesuai UU PDP.',
      canonicalPath: '/privacy',
    };
  }

  if (path.startsWith('/offers/')) {
    return {
      title: 'Detail Penawaran Gratis | GRATOZ',
      description: 'Klaim penawaran gratis resmi dari mitra GRATOZ menggunakan voucher QR.',
      canonicalPath: path,
    };
  }

  if (path.startsWith('/mitra/')) {
    return {
      title: 'Profil Mitra Resmi | GRATOZ',
      description: 'Lihat menu, cabang, jam operasional, dan penawaran gratis dari mitra resmi GRATOZ.',
      canonicalPath: path,
    };
  }

  return {
    title: 'GRATOZ — Manfaat Nyata. Peluang Bersama. | Cari Gratis? Gratoz Aja',
    description:
      'GRATOZ adalah platform gaya hidup & pengalaman gratis pertama di Indonesia. Klaim makanan, minuman, hiburan, dan layanan gratis via QR.',
    canonicalPath: '/',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'GRATOZ — Manfaat Nyata. Peluang Bersama.',
      url: `${getSiteUrl()}/`,
      description:
        'Platform gaya hidup & pengalaman gratis pertama di Indonesia untuk klaim penawaran makanan dan hiburan via QR.',
    },
  };
}

export function SeoManager() {
  const { pathname } = useLocation();

  useEffect(() => {
    applySeoMeta(resolveRouteSeo(pathname));
  }, [pathname]);

  return null;
}
