import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, RefreshCw, Search, ShieldCheck, Terminal } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import type { AdminSystemLogsResponse } from '../../types/gratoz';

const LEVEL_STYLES: Record<string, string> = {
  EMERGENCY: 'bg-rose-600 text-white',
  ALERT: 'bg-rose-600 text-white',
  CRITICAL: 'bg-rose-600 text-white',
  ERROR: 'bg-rose-100 text-rose-800 border border-rose-200',
  WARNING: 'bg-amber-100 text-amber-800 border border-amber-200',
  NOTICE: 'bg-blue-100 text-blue-800 border border-blue-200',
  INFO: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
  DEBUG: 'bg-slate-200 text-slate-700',
};

export function AdminSystemLogsView() {
  const { showToast } = useToast();
  const [data, setData] = useState<AdminSystemLogsResponse | null>(null);
  const [level, setLevel] = useState('ALL');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ level, limit: '100' });
      if (q.trim()) qs.set('q', q.trim());
      const res = await apiRequest<AdminSystemLogsResponse>(`/admin/system-logs?${qs.toString()}`);
      setData(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat system logs', 'error');
    } finally {
      setLoading(false);
    }
  }, [level, q, showToast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadLogs();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [loadLogs]);

  return (
    <div className="space-y-3">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-900 text-emerald-300 text-[11px] font-bold">
            <Terminal className="w-3.5 h-3.5" />
            Developer &amp; System Log Monitor (Redacted)
          </div>
          <h3 className="text-sm sm:text-base font-extrabold text-slate-900 mt-1">
            Log Error &amp; Aktivitas Backend (laravel.log)
          </h3>
          <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0B7A4B]" />
            Token, password, secret, dan cookie otomatis disensor sebelum ditampilkan.
          </p>
        </div>

        <button
          type="button"
          onClick={loadLogs}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Segarkan Log
        </button>
      </div>

      {data && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="bg-white rounded-2xl border border-rose-200 p-3">
            <p className="text-[11px] font-semibold text-rose-700">Error / Critical</p>
            <p className="text-xl font-extrabold text-rose-700">{data.error_count}</p>
          </div>
          <div className="bg-white rounded-2xl border border-amber-200 p-3">
            <p className="text-[11px] font-semibold text-amber-700">Warning</p>
            <p className="text-xl font-extrabold text-amber-700">{data.warning_count}</p>
          </div>
          <div className="bg-white rounded-2xl border border-emerald-200 p-3">
            <p className="text-[11px] font-semibold text-emerald-700">Info / Lainnya</p>
            <p className="text-xl font-extrabold text-[#0B7A4B]">{data.info_count}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-3">
            <p className="text-[11px] font-semibold text-slate-500">Ukuran File Log</p>
            <p className="text-xl font-extrabold text-slate-900">
              {(data.file_size_bytes / 1024).toFixed(1)} KB
            </p>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 p-3 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari pesan error, exception, endpoint, atau tanggal..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs"
          />
        </div>
        <div className="flex gap-1.5">
          {['ALL', 'ERROR', 'WARNING', 'INFO'].map((lv) => (
            <button
              key={lv}
              type="button"
              onClick={() => setLevel(lv)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                level === lv ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {lv}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-slate-950 rounded-2xl border border-slate-800 p-3.5 text-slate-100 font-mono text-[11px] space-y-2 max-h-[480px] overflow-y-auto">
        {loading && !data?.entries.length ? (
          <p className="text-slate-400 py-4 text-center">Membaca log sistem...</p>
        ) : !data?.entries.length ? (
          <div className="py-8 text-center text-slate-400 space-y-1">
            <AlertTriangle className="w-5 h-5 mx-auto text-emerald-400" />
            <p>Tidak ada entri log untuk filter ini.</p>
          </div>
        ) : (
          data.entries.map((entry, idx) => (
            <div
              key={`${entry.timestamp}-${idx}`}
              className="rounded-xl bg-slate-900/90 border border-slate-800 p-2.5 space-y-1"
            >
              <div className="flex items-center flex-wrap gap-2">
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                    LEVEL_STYLES[entry.level] || 'bg-slate-700 text-slate-200'
                  }`}
                >
                  {entry.level}
                </span>
                <span className="text-slate-400">{entry.timestamp}</span>
                <span className="text-slate-500">[{entry.environment}]</span>
              </div>
              <p className="text-slate-200 break-words leading-relaxed">{entry.message}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
