import { CreditCard, Landmark, QrCode, Store, Wallet } from 'lucide-react';
import type { FluxPayMethodType } from '../types/gratoz';

interface PaymentMethodLogoProps {
  code?: string | null;
  type?: FluxPayMethodType | string | null;
  className?: string;
}

/**
 * Self-contained crisp inline SVG brand badges for FluxPay payment channels.
 * Keeps logos sharp on HiDPI screens and reliable offline/inside Android WebView.
 */
export function PaymentMethodLogo({
  code,
  type,
  className = '',
}: PaymentMethodLogoProps) {
  const normCode = (code || '').toUpperCase().replace(/[\s-]+/g, '_');
  const normType = (type || '').toLowerCase();

  const frameCls = `w-12 h-8 rounded-lg shrink-0 flex items-center justify-center overflow-hidden border shadow-[0_1px_2px_rgba(15,23,42,0.06)] select-none ${className}`;

  // QRIS
  if (normCode === 'QRIS' || normCode.includes('QRIS') || (normType === 'qris' && !normCode)) {
    return (
      <span className={`${frameCls} bg-white border-slate-200/90`} aria-hidden="true">
        <svg viewBox="0 0 64 40" className="w-full h-full" fill="none">
          {/* Corner scanner brackets */}
          <path d="M5 10V6H9" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M59 10V6H55" stroke="#111827" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M5 30V34H9" stroke="#111827" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M59 30V34H55" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          {/* Iconic QRIS geometric wordmark */}
          <text
            x="32"
            y="24.5"
            textAnchor="middle"
            fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
            fontSize="16.5"
            fontWeight="900"
            letterSpacing="0.4"
            fill="#111827"
          >
            QRIS
          </text>
          <rect x="48.5" y="13.5" width="3.5" height="3.5" rx="0.6" fill="#DC2626" />
          <rect x="13" y="27.5" width="38" height="2" rx="1" fill="#DC2626" />
        </svg>
      </span>
    );
  }

  // BCA
  if (normCode === 'BCA' || normCode.includes('BCA')) {
    return (
      <span className={`${frameCls} bg-[#0060AF] border-[#004D8C]`} aria-hidden="true">
        <svg viewBox="0 0 64 40" className="w-full h-full" fill="none">
          {/* Subtle top sheen */}
          <path d="M0 0H64V16C44 22 20 12 0 18V0Z" fill="#FFFFFF" fillOpacity="0.1" />
          {/* Stylized floral wing accent */}
          <path d="M8 21.5C9.5 16.5 13 14.5 15.5 16C13.5 19 13 21.5 14 24.5C11.2 24.5 8.8 23.4 8 21.5Z" fill="#FFFFFF" fillOpacity="0.92" />
          <text
            x="37"
            y="25.5"
            textAnchor="middle"
            fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
            fontSize="16.5"
            fontWeight="900"
            fontStyle="italic"
            letterSpacing="0.5"
            fill="#FFFFFF"
          >
            BCA
          </text>
        </svg>
      </span>
    );
  }

  // BNI
  if (normCode === 'BNI' || normCode.includes('BNI')) {
    return (
      <span className={`${frameCls} bg-white border-slate-200/90`} aria-hidden="true">
        <svg viewBox="0 0 64 40" className="w-full h-full" fill="none">
          <rect x="0" y="34" width="64" height="6" fill="#F15A24" />
          <rect x="0" y="31" width="32" height="3" fill="#005E6A" />
          {/* Numeric 46 badge */}
          <rect x="7" y="10" width="13" height="17" rx="3" fill="#F15A24" />
          <text
            x="13.5"
            y="22.5"
            textAnchor="middle"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
            fontSize="9.5"
            fontWeight="900"
            fill="#FFFFFF"
          >
            46
          </text>
          <text
            x="40.5"
            y="24.5"
            textAnchor="middle"
            fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
            fontSize="16"
            fontWeight="900"
            letterSpacing="0.2"
            fill="#005E6A"
          >
            BNI
          </text>
        </svg>
      </span>
    );
  }

  // BRI
  if (normCode === 'BRI' || normCode.includes('BRI')) {
    return (
      <span className={`${frameCls} bg-[#00529C] border-[#003F7A]`} aria-hidden="true">
        <svg viewBox="0 0 64 40" className="w-full h-full" fill="none">
          <rect x="0" y="34" width="64" height="6" fill="#F37021" />
          {/* Geometric BRI shield mark */}
          <rect x="8" y="11" width="12" height="15" rx="2.5" stroke="#FFFFFF" strokeWidth="2.1" />
          <path d="M11 16H17M11 21H17" stroke="#F37021" strokeWidth="2.2" strokeLinecap="round" />
          <text
            x="41"
            y="24.5"
            textAnchor="middle"
            fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
            fontSize="16"
            fontWeight="900"
            letterSpacing="0.6"
            fill="#FFFFFF"
          >
            BRI
          </text>
        </svg>
      </span>
    );
  }

  // Mandiri
  if (normCode === 'MANDIRI' || normCode.includes('MANDIRI')) {
    return (
      <span className={`${frameCls} bg-[#003D79] border-[#002D5A]`} aria-hidden="true">
        <svg viewBox="0 0 64 40" className="w-full h-full" fill="none">
          {/* Golden wave ribbon above wordmark */}
          <path
            d="M12 13.5C20 8.5 29 15 39 10.5C45 8 50 9.5 53 11.5"
            stroke="#FDB913"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <text
            x="32"
            y="28.5"
            textAnchor="middle"
            fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
            fontSize="12.5"
            fontWeight="800"
            letterSpacing="-0.2"
            fill="#FFFFFF"
          >
            mandiri
          </text>
        </svg>
      </span>
    );
  }

  // BSI (Bank Syariah Indonesia)
  if (normCode === 'BSI' || normCode.includes('BSI') || normCode.includes('SYARIAH')) {
    return (
      <span className={`${frameCls} bg-white border-teal-200/90`} aria-hidden="true">
        <svg viewBox="0 0 64 40" className="w-full h-full" fill="none">
          <rect x="0" y="34" width="64" height="6" fill="#00A39D" />
          <circle cx="48" cy="11" r="4" fill="#F59E0B" />
          <text
            x="29"
            y="26"
            textAnchor="middle"
            fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
            fontSize="17"
            fontWeight="900"
            letterSpacing="0.5"
            fill="#00A39D"
          >
            BSI
          </text>
        </svg>
      </span>
    );
  }

  // Permata
  if (normCode.includes('PERMATA')) {
    return (
      <span className={`${frameCls} bg-[#008B45] border-[#006F37]`} aria-hidden="true">
        <svg viewBox="0 0 64 40" className="w-full h-full" fill="none">
          <path d="M12 20L17 13L22 20L17 27L12 20Z" fill="#B5D334" />
          <text
            x="40"
            y="23.5"
            textAnchor="middle"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
            fontSize="9.5"
            fontWeight="800"
            fill="#FFFFFF"
          >
            Permata
          </text>
        </svg>
      </span>
    );
  }

  // CIMB Niaga
  if (normCode.includes('CIMB')) {
    return (
      <span className={`${frameCls} bg-[#B91C1C] border-[#991B1B]`} aria-hidden="true">
        <svg viewBox="0 0 64 40" className="w-full h-full" fill="none">
          <path d="M8 14L17 20L8 26V14Z" fill="#FFFFFF" fillOpacity="0.92" />
          <text
            x="38"
            y="24.5"
            textAnchor="middle"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
            fontSize="13.5"
            fontWeight="900"
            letterSpacing="0.4"
            fill="#FFFFFF"
          >
            CIMB
          </text>
        </svg>
      </span>
    );
  }

  // Danamon
  if (normCode.includes('DANAMON')) {
    return (
      <span className={`${frameCls} bg-[#F26522] border-[#D95314]`} aria-hidden="true">
        <svg viewBox="0 0 64 40" className="w-full h-full" fill="none">
          <rect x="0" y="33" width="64" height="7" fill="#004B87" />
          <text
            x="32"
            y="23.5"
            textAnchor="middle"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
            fontSize="10.2"
            fontWeight="900"
            fill="#FFFFFF"
          >
            Danamon
          </text>
        </svg>
      </span>
    );
  }

  // BTN
  if (normCode === 'BTN' || normCode.includes('BTN')) {
    return (
      <span className={`${frameCls} bg-[#00529C] border-[#003F7A]`} aria-hidden="true">
        <svg viewBox="0 0 64 40" className="w-full h-full" fill="none">
          <rect x="0" y="32" width="44" height="8" fill="#E31E24" />
          <rect x="44" y="32" width="20" height="8" fill="#FDB913" />
          <text
            x="32"
            y="24.5"
            textAnchor="middle"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
            fontSize="16"
            fontWeight="900"
            letterSpacing="0.6"
            fill="#FFFFFF"
          >
            BTN
          </text>
        </svg>
      </span>
    );
  }

  // Sahabat Sampoerna / BSS
  if (normCode.includes('SAMPOERNA') || normCode === 'BSS') {
    return (
      <span className={`${frameCls} bg-[#0B4F6C] border-[#083B52]`} aria-hidden="true">
        <span className="text-[11px] font-black tracking-wide text-white">BSS</span>
      </span>
    );
  }

  // Bank Neo Commerce / BNC
  if (normCode === 'BNC' || normCode.includes('NEO')) {
    return (
      <span className={`${frameCls} bg-[#FFD100] border-[#EAB308]`} aria-hidden="true">
        <span className="text-[12px] font-black tracking-tight text-slate-950">BNC</span>
      </span>
    );
  }

  // SeaBank
  if (normCode.includes('SEABANK')) {
    return (
      <span className={`${frameCls} bg-[#F97316] border-[#EA580C]`} aria-hidden="true">
        <span className="text-[9.5px] font-black tracking-tight text-white">SeaBank</span>
      </span>
    );
  }

  // OVO
  if (normCode === 'OVO' || normCode.includes('OVO')) {
    return (
      <span className={`${frameCls} bg-[#4C3494] border-[#3B2675]`} aria-hidden="true">
        <svg viewBox="0 0 64 40" className="w-full h-full" fill="none">
          <circle cx="17" cy="20" r="6.8" stroke="#FFFFFF" strokeWidth="3.2" />
          <path d="M27.5 14L32 25.5L36.5 14" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="47" cy="20" r="6.8" stroke="#FFFFFF" strokeWidth="3.2" />
        </svg>
      </span>
    );
  }

  // DANA
  if (normCode === 'DANA' || normCode.includes('DANA')) {
    return (
      <span className={`${frameCls} bg-[#118EEA] border-[#0E74C2]`} aria-hidden="true">
        <svg viewBox="0 0 64 40" className="w-full h-full" fill="none">
          <path d="M6 12C10 9.5 14 14 18 11.5C20 10.2 21.5 10.8 22 12V20C18 22.5 14 18 10 20.5C8 21.8 6.5 21.2 6 20V12Z" fill="#FFFFFF" fillOpacity="0.95" />
          <text
            x="40"
            y="24.5"
            textAnchor="middle"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
            fontSize="11.5"
            fontWeight="900"
            letterSpacing="0.3"
            fill="#FFFFFF"
          >
            DANA
          </text>
        </svg>
      </span>
    );
  }

  // GoPay
  if (normCode.includes('GOPAY') || normCode === 'GO_PAY') {
    return (
      <span className={`${frameCls} bg-[#00AED6] border-[#008FB0]`} aria-hidden="true">
        <svg viewBox="0 0 64 40" className="w-full h-full" fill="none">
          <rect x="7" y="13" width="12" height="14" rx="3" fill="#FFFFFF" />
          <circle cx="15" cy="20" r="2" fill="#00AED6" />
          <text
            x="40"
            y="24.5"
            textAnchor="middle"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
            fontSize="11.5"
            fontWeight="900"
            fill="#FFFFFF"
          >
            gopay
          </text>
        </svg>
      </span>
    );
  }

  // ShopeePay
  if (normCode.includes('SHOPEE') || normCode === 'SPAY') {
    return (
      <span className={`${frameCls} bg-[#EE4D2D] border-[#D03E22]`} aria-hidden="true">
        <svg viewBox="0 0 64 40" className="w-full h-full" fill="none">
          <path d="M9 16H21L20 27H10L9 16Z" fill="#FFFFFF" />
          <path d="M12.5 16C12.5 13 17.5 13 17.5 16" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" />
          <text
            x="41.5"
            y="24.5"
            textAnchor="middle"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
            fontSize="11.5"
            fontWeight="900"
            fill="#FFFFFF"
          >
            SPay
          </text>
        </svg>
      </span>
    );
  }

  // LinkAja
  if (normCode.includes('LINKAJA')) {
    return (
      <span className={`${frameCls} bg-[#E82529] border-[#C81E22]`} aria-hidden="true">
        <span className="text-[10px] font-black tracking-tight text-white">LinkAja</span>
      </span>
    );
  }

  // AstraPay
  if (normCode.includes('ASTRAPAY')) {
    return (
      <span className={`${frameCls} bg-[#004A99] border-[#003875]`} aria-hidden="true">
        <span className="text-[9.5px] font-black tracking-tight text-white">AstraPay</span>
      </span>
    );
  }

  // Alfamart
  if (normCode.includes('ALFA')) {
    return (
      <span className={`${frameCls} bg-white border-slate-200/90`} aria-hidden="true">
        <svg viewBox="0 0 64 40" className="w-full h-full" fill="none">
          <rect x="0" y="30" width="64" height="3.5" fill="#FFD100" />
          <rect x="0" y="33.5" width="64" height="6.5" fill="#ED1C24" />
          <text
            x="32"
            y="22.5"
            textAnchor="middle"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
            fontSize="10.2"
            fontWeight="900"
            fill="#005DAA"
          >
            Alfamart
          </text>
        </svg>
      </span>
    );
  }

  // Indomaret
  if (normCode.includes('INDOMARET') || normCode === 'IDM') {
    return (
      <span className={`${frameCls} bg-white border-slate-200/90`} aria-hidden="true">
        <svg viewBox="0 0 64 40" className="w-full h-full" fill="none">
          <rect x="0" y="0" width="64" height="5" fill="#005DAA" />
          <rect x="0" y="30" width="64" height="5" fill="#FFCC00" />
          <rect x="0" y="35" width="64" height="5" fill="#ED1C24" />
          <text
            x="32"
            y="22.5"
            textAnchor="middle"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
            fontSize="9.2"
            fontWeight="900"
            fill="#005DAA"
          >
            Indomaret
          </text>
        </svg>
      </span>
    );
  }

  // Generic typed fallback for any other FluxPay channel
  if (normType === 'qris') {
    return (
      <span className={`${frameCls} bg-emerald-50 border-emerald-200 text-[#044B2F]`}>
        <QrCode className="w-4 h-4" />
      </span>
    );
  }
  if (normType === 'va') {
    return (
      <span className={`${frameCls} bg-slate-100 border-slate-200 text-slate-700`}>
        <Landmark className="w-3.5 h-3.5 mr-0.5 shrink-0" />
        {normCode && normCode.length <= 4 && (
          <span className="text-[9px] font-black">{normCode}</span>
        )}
      </span>
    );
  }
  if (normType === 'ewallet') {
    return (
      <span className={`${frameCls} bg-violet-50 border-violet-200 text-violet-700`}>
        <Wallet className="w-4 h-4" />
      </span>
    );
  }
  if (normType === 'retail') {
    return (
      <span className={`${frameCls} bg-amber-50 border-amber-200 text-amber-700`}>
        <Store className="w-4 h-4" />
      </span>
    );
  }

  return (
    <span className={`${frameCls} bg-slate-100 border-slate-200 text-slate-600`}>
      <CreditCard className="w-4 h-4" />
    </span>
  );
}
