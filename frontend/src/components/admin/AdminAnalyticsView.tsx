import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Ban,
  BarChart3,
  Coins,
  Cpu,
  Database,
  Flag,
  Lock,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import type { AdminAnalyticsResponse } from '../../types/gratoz';
import { formatRupiah } from '../../utils/format';

interface AdminAnalyticsViewProps {
  onOpenUsers?: () => void;
  onOpenFeatureFlags?: () => void;
  onOpenLogs?: () => void;
}

const ROLE_LABELS: Record<string, string> = {
  superadmin: 'Super Admin',
  admin: 'Admin',
  management: 'Management',
  marketing: 'Marketing',
  partner_owner: 'Pemilik Mitra',
  partner_staff: 'Kasir Mitra',
  member: 'Member',
};

export function AdminAnalyticsView({
  onOpenUsers,
  onOpenFeatureFlags,
  onOpenLogs,
}: AdminAnalyticsViewProps) {
  const { showToast } = useToast();
  const [granularity, setGranularity] = useState<'monthly' | 'yearly'>('monthly');
  const [data, setData] = useState<AdminAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedMetric, setSelectedMetric] = useState<'profit' | 'users' | 'vouchers'>('profit');

  const loadAnalytics = useCallback(
    async (mode: 'monthly' | 'yearly') => {
      setLoading(true);
      try {
        const res = await apiRequest<AdminAnalyticsResponse>(
          `/admin/analytics?granularity=${mode}`
        );
        setData(res);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Gagal memuat analitik & grafik',
          'error'
        );
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    loadAnalytics(granularity);
  }, [granularity, loadAnalytics]);

  const maxProfit = useMemo(() => {
    if (!data?.series.length) return 1;
    return Math.max(
      1,
      ...data.series.map((s) => Math.max(s.voucher_profit_net, s.topup_net, s.topup_gross))
    );
  }, [data]);

  const maxNewUsers = useMemo(() => {
    if (!data?.series.length) return 1;
    return Math.max(1, ...data.series.map((s) => s.new_users));
  }, [data]);

  const maxVouchers = useMemo(() => {
    if (!data?.series.length) return 1;
    return Math.max(1, ...data.series.map((s) => Math.max(s.voucher_claims, s.voucher_redeemed)));
  }, [data]);

  if (loading && !data) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        Memuat grafik pertumbuhan, profit voucher, top-up net, dan telemetri sistem...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-3">
        <p className="text-sm text-slate-600">Data analitik belum tersedia.</p>
        <button
          type="button"
          onClick={() => loadAnalytics(granularity)}
          className="px-4 py-2 rounded-xl bg-[#0B7A4B] text-white text-xs font-bold cursor-pointer"
        >
          Muat Ulang
        </button>
      </div>
    );
  }

  const { kpi, developer_telemetry: dev, series, role_breakdown } = data;

  return (
    <div className="space-y-4">
      {/* Header & Granularity Switch */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#0B7A4B] text-[11px] font-bold">
            <TrendingUp className="w-3.5 h-3.5" />
            Analitik Pertumbuhan &amp; Keuangan GRATOZ
          </div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 mt-1">
            Perkembangan User, Profit Voucher &amp; Top-up Saldo (Net)
          </h2>
          <p className="text-xs text-slate-500">
            Pantau pertumbuhan aplikasi secara bulanan/tahunan serta kesehatan sistem untuk Admin &amp; Developer.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setGranularity('monthly')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                granularity === 'monthly'
                  ? 'bg-[#044B2F] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Per Bulan (12 Bln)
            </button>
            <button
              type="button"
              onClick={() => setGranularity('yearly')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                granularity === 'yearly'
                  ? 'bg-[#044B2F] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Per Tahun (5 Thn)
            </button>
          </div>
          <button
            type="button"
            onClick={() => loadAnalytics(granularity)}
            disabled={loading}
            className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
            title="Segarkan analitik"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Explicit Non-Payout Closed-Loop Wallet Policy Banner */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 flex items-start gap-3">
        <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
          <Lock className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center flex-wrap gap-2">
            <p className="text-xs font-extrabold text-amber-900">
              Kebijakan Saldo Tertutup (Non-Payout / Tidak Menerima Penarikan User)
            </p>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-200 text-amber-900">
              PAYOUT: NONAKTIF
            </span>
          </div>
          <p className="text-xs text-amber-800 mt-0.5">{kpi.payout_policy_note}</p>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total Pengguna &amp; Pertumbuhan</span>
            <Users className="w-4 h-4 text-[#0B7A4B]" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900">{kpi.total_users.toLocaleString('id-ID')}</p>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-[#0B7A4B] font-bold">
              +{kpi.new_users_this_month} bln ini ({kpi.user_growth_mom_pct >= 0 ? '+' : ''}
              {kpi.user_growth_mom_pct}% MoM)
            </span>
            <span className="text-slate-500">
              +{kpi.new_users_this_year} thn ini ({kpi.user_growth_yoy_pct >= 0 ? '+' : ''}
              {kpi.user_growth_yoy_pct}% YoY)
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Keuntungan Pembelian Voucher (Net)</span>
            <Coins className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-extrabold text-[#0B7A4B]">{formatRupiah(kpi.voucher_profit_net)}</p>
          <p className="text-[11px] text-slate-500">
            Bruto: {formatRupiah(kpi.voucher_revenue_gross)} · Refund: {formatRupiah(kpi.voucher_refunds)}
          </p>
          <p className="text-[11px] text-slate-500">
            {kpi.voucher_claims_total.toLocaleString('id-ID')} klaim · {kpi.voucher_redeemed_total.toLocaleString('id-ID')} ditebus
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Keuntungan Top-up Saldo (Net)</span>
            <Wallet className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-extrabold text-blue-700">{formatRupiah(kpi.topup_net_total)}</p>
          <p className="text-[11px] text-slate-500">
            Bruto: {formatRupiah(kpi.topup_gross_total)} · Fee Gateway: {formatRupiah(kpi.topup_gateway_fee_total)}
          </p>
          <p className="text-[11px] text-slate-500">
            {kpi.topup_paid_count} lunas · {kpi.topup_pending_count} menunggu bayar
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total Saldo Member Terkunci</span>
            <Lock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900">
            {formatRupiah(kpi.total_user_wallet_balance)}
          </p>
          <p className="text-[11px] text-amber-700 font-semibold">
            Non-payout · Khusus belanja/klaim voucher
          </p>
          <p className="text-[11px] text-slate-500">
            Mitra aktif: {kpi.active_partners} / {kpi.total_partners}
          </p>
        </div>
      </div>

      {/* Interactive Chart Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#0B7A4B]" />
            <h3 className="text-sm font-extrabold text-slate-900">
              Grafik Data ({granularity === 'monthly' ? 'Bulanan' : 'Tahunan'})
            </h3>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'profit' as const, label: 'Profit Voucher & Top-up Net' },
              { id: 'users' as const, label: 'Pertumbuhan User' },
              { id: 'vouchers' as const, label: 'Klaim & Tebus Voucher' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMetric(m.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer transition ${
                  selectedMetric === m.id
                    ? 'bg-[#044B2F] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 text-[11px] font-semibold text-slate-600">
          {selectedMetric === 'profit' && (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-[#0B7A4B]" /> Profit Voucher (Net)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-blue-500" /> Top-up Saldo (Net)
              </span>
            </>
          )}
          {selectedMetric === 'users' && (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-emerald-500" /> User Baru per Periode
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-slate-800" /> Kumulatif Total User
              </span>
            </>
          )}
          {selectedMetric === 'vouchers' && (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-amber-400" /> Total Klaim
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-[#0B7A4B]" /> Voucher Ditebus
              </span>
            </>
          )}
        </div>

        {/* Responsive Visual Bar Chart */}
        <div className="overflow-x-auto pb-2">
          <div className="min-w-[560px] h-56 flex items-end gap-2 pt-6 px-2 border-b border-slate-200">
            {series.map((point) => {
              if (selectedMetric === 'profit') {
                const voucherH = Math.max(4, Math.round((point.voucher_profit_net / maxProfit) * 168));
                const topupH = Math.max(4, Math.round((point.topup_net / maxProfit) * 168));
                return (
                  <div
                    key={point.key}
                    className="flex-1 flex flex-col items-center justify-end gap-1.5 group"
                    title={`${point.label} — Profit Voucher: ${formatRupiah(point.voucher_profit_net)} | Top-up Net: ${formatRupiah(point.topup_net)}`}
                  >
                    <div className="w-full flex items-end justify-center gap-1 h-[172px]">
                      <div
                        className="w-3.5 sm:w-4 rounded-t-md bg-[#0B7A4B] group-hover:bg-[#065F3B] transition-all"
                        style={{ height: `${point.voucher_profit_net > 0 ? voucherH : 3}px` }}
                      />
                      <div
                        className="w-3.5 sm:w-4 rounded-t-md bg-blue-500 group-hover:bg-blue-600 transition-all"
                        style={{ height: `${point.topup_net > 0 ? topupH : 3}px` }}
                      />
                    </div>
                    <span className="text-[10px] font-bold text-slate-600 whitespace-nowrap">
                      {point.label}
                    </span>
                  </div>
                );
              }

              if (selectedMetric === 'users') {
                const h = Math.max(4, Math.round((point.new_users / maxNewUsers) * 150));
                return (
                  <div
                    key={point.key}
                    className="flex-1 flex flex-col items-center justify-end gap-1 group"
                    title={`${point.label} — User Baru: ${point.new_users} | Kumulatif: ${point.cumulative_users}`}
                  >
                    <span className="text-[10px] font-extrabold text-slate-700">
                      +{point.new_users}
                    </span>
                    <div className="w-full flex items-end justify-center h-[152px]">
                      <div
                        className="w-6 sm:w-7 rounded-t-lg bg-emerald-500 group-hover:bg-[#0B7A4B] transition-all"
                        style={{ height: `${point.new_users > 0 ? h : 4}px` }}
                      />
                    </div>
                    <span className="text-[10px] font-bold text-slate-600 whitespace-nowrap">
                      {point.label}
                    </span>
                    <span className="text-[9px] text-slate-400">({point.cumulative_users})</span>
                  </div>
                );
              }

              const claimH = Math.max(4, Math.round((point.voucher_claims / maxVouchers) * 168));
              const redeemH = Math.max(4, Math.round((point.voucher_redeemed / maxVouchers) * 168));
              return (
                <div
                  key={point.key}
                  className="flex-1 flex flex-col items-center justify-end gap-1.5 group"
                  title={`${point.label} — Klaim: ${point.voucher_claims} | Ditebus: ${point.voucher_redeemed}`}
                >
                  <div className="w-full flex items-end justify-center gap-1 h-[172px]">
                    <div
                      className="w-3.5 sm:w-4 rounded-t-md bg-amber-400 group-hover:bg-amber-500 transition-all"
                      style={{ height: `${point.voucher_claims > 0 ? claimH : 3}px` }}
                    />
                    <div
                      className="w-3.5 sm:w-4 rounded-t-md bg-[#0B7A4B] group-hover:bg-[#044B2F] transition-all"
                      style={{ height: `${point.voucher_redeemed > 0 ? redeemH : 3}px` }}
                    />
                  </div>
                  <span className="text-[10px] font-bold text-slate-600 whitespace-nowrap">
                    {point.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Detailed Period Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3 font-bold">Periode</th>
                <th className="py-2 px-3 font-bold text-right">User Baru</th>
                <th className="py-2 px-3 font-bold text-right">Total User</th>
                <th className="py-2 px-3 font-bold text-right">Klaim / Tebus</th>
                <th className="py-2 px-3 font-bold text-right">Profit Voucher (Net)</th>
                <th className="py-2 px-3 font-bold text-right">Top-up Bruto</th>
                <th className="py-2 px-3 font-bold text-right">Fee Gateway</th>
                <th className="py-2 pl-3 font-bold text-right">Top-up Net</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...series].reverse().map((row) => (
                <tr key={row.key} className="hover:bg-slate-50/70">
                  <td className="py-2 pr-3 font-bold text-slate-800">{row.label}</td>
                  <td className="py-2 px-3 text-right font-semibold text-emerald-700">
                    +{row.new_users}
                  </td>
                  <td className="py-2 px-3 text-right text-slate-700">
                    {row.cumulative_users.toLocaleString('id-ID')}
                  </td>
                  <td className="py-2 px-3 text-right text-slate-700">
                    {row.voucher_claims} / {row.voucher_redeemed}
                  </td>
                  <td className="py-2 px-3 text-right font-bold text-[#0B7A4B]">
                    {formatRupiah(row.voucher_profit_net)}
                  </td>
                  <td className="py-2 px-3 text-right text-slate-600">
                    {formatRupiah(row.topup_gross)}
                  </td>
                  <td className="py-2 px-3 text-right text-rose-600">
                    {formatRupiah(row.topup_fee)}
                  </td>
                  <td className="py-2 pl-3 text-right font-bold text-blue-700">
                    {formatRupiah(row.topup_net)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Developer & Security Telemetry + Role Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#0B7A4B]" />
              <h3 className="text-sm font-extrabold text-slate-900">
                Telemetri Keamanan &amp; Developer
              </h3>
            </div>
            {onOpenLogs && (
              <button
                type="button"
                onClick={onOpenLogs}
                className="text-xs font-bold text-[#0B7A4B] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                Buka Log <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
              <div className="flex items-center gap-1.5 text-slate-500">
                <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                <span>Blokir Keamanan (30h)</span>
              </div>
              <p className="text-lg font-extrabold text-slate-900 mt-1">{dev.security_blocks_30d}</p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
              <div className="flex items-center gap-1.5 text-slate-500">
                <Activity className="w-3.5 h-3.5 text-emerald-600" />
                <span>Sesi Login Aktif</span>
              </div>
              <p className="text-lg font-extrabold text-slate-900 mt-1">{dev.active_sessions_count}</p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
              <div className="flex items-center gap-1.5 text-slate-500">
                <Ban className="w-3.5 h-3.5 text-amber-600" />
                <span>Suspend / Banned</span>
              </div>
              <p className="text-lg font-extrabold text-slate-900 mt-1">
                {kpi.suspended_users} / {kpi.banned_users}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
              <div className="flex items-center gap-1.5 text-slate-500">
                <Flag className="w-3.5 h-3.5 text-indigo-600" />
                <span>Fitur Off / Beta</span>
              </div>
              <p className="text-lg font-extrabold text-slate-900 mt-1">
                {dev.disabled_features_count} / {dev.allowlist_features_count}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
              <div className="flex items-center gap-1.5 text-slate-500">
                <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                <span>Error Log Terbaru</span>
              </div>
              <p className="text-lg font-extrabold text-rose-700 mt-1">
                {dev.recent_error_logs_count}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
              <div className="flex items-center gap-1.5 text-slate-500">
                <Database className="w-3.5 h-3.5 text-blue-600" />
                <span>Runtime</span>
              </div>
              <p className="text-xs font-extrabold text-slate-900 mt-1 uppercase">
                {dev.db_driver} · {dev.app_env}
              </p>
              <p className="text-[10px] text-slate-500">
                PHP {dev.php_version} · Laravel {dev.laravel_version}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            {onOpenUsers && (
              <button
                type="button"
                onClick={onOpenUsers}
                className="px-3 py-1.5 rounded-xl bg-emerald-50 text-[#0B7A4B] text-xs font-bold hover:bg-emerald-100 cursor-pointer"
              >
                Kelola Semua User
              </button>
            )}
            {onOpenFeatureFlags && (
              <button
                type="button"
                onClick={onOpenFeatureFlags}
                className="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100 cursor-pointer"
              >
                Atur Izin Fitur (Feature Flags)
              </button>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#0B7A4B]" />
            <h3 className="text-sm font-extrabold text-slate-900">Komposisi Role Pengguna</h3>
          </div>
          <div className="space-y-2.5">
            {Object.entries(ROLE_LABELS).map(([roleKey, label]) => {
              const count = role_breakdown[roleKey] || 0;
              const pct = kpi.total_users > 0 ? Math.round((count / kpi.total_users) * 100) : 0;
              return (
                <div key={roleKey} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-700">{label}</span>
                    <span className="font-semibold text-slate-500">
                      {count.toLocaleString('id-ID')} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#0B7A4B]"
                      style={{ width: `${Math.max(count > 0 ? 3 : 0, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
