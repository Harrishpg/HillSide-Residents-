import { useMemo, useState } from 'react';
import { Download, LogIn, LogOut, QrCode, Search, Trash2, UserPlus } from 'lucide-react';
import { VisitorEntry, VisitorPurpose, VisitorStatus } from '../types';
import {
  exportVisitorsToCsv,
  formatTimestamp,
  PURPOSE_LABELS,
} from '../utils/validation';

interface VisitorLogViewProps {
  visitors: VisitorEntry[];
  loading: boolean;
  isResidentMode: boolean;
  onOpenLogVisitor: () => void;
  onInspectPass: (visitor: VisitorEntry) => void;
  onCheckIn: (visitor: VisitorEntry) => Promise<void>;
  onCheckOut: (visitor: VisitorEntry) => Promise<void>;
  onDeleteVisitor: (visitor: VisitorEntry) => Promise<void>;
}

export function VisitorLogView({
  visitors,
  loading,
  isResidentMode,
  onOpenLogVisitor,
  onInspectPass,
  onCheckIn,
  onCheckOut,
  onDeleteVisitor,
}: VisitorLogViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | VisitorStatus>('all');
  const [purposeFilter, setPurposeFilter] = useState<'all' | VisitorPurpose>('all');

  const filteredVisitors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visitors.filter((v) => {
      if (statusFilter !== 'all' && v.status !== statusFilter) return false;
      if (purposeFilter !== 'all' && v.purpose !== purposeFilter) return false;
      if (!q) return true;
      return (
        v.visitorName.toLowerCase().includes(q) ||
        v.unitNumber.toLowerCase().includes(q) ||
        v.residentName.toLowerCase().includes(q) ||
        v.passCode.toLowerCase().includes(q) ||
        v.vehiclePlate.toLowerCase().includes(q)
      );
    });
  }, [visitors, searchQuery, statusFilter, purposeFilter]);

  const counts = useMemo(
    () => ({
      all: visitors.length,
      checked_in: visitors.filter((v) => v.status === 'checked_in').length,
      expected: visitors.filter((v) => v.status === 'expected').length,
      checked_out: visitors.filter((v) => v.status === 'checked_out').length,
    }),
    [visitors]
  );

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
            {(
              [
                ['all', `All (${counts.all})`],
                ['checked_in', `On Premises (${counts.checked_in})`],
                ['expected', `Expected (${counts.expected})`],
                ['checked_out', `Departed (${counts.checked_out})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  statusFilter === key
                    ? 'bg-slate-800 text-slate-50'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by visit purpose"
            value={purposeFilter}
            onChange={(e) => setPurposeFilter(e.target.value as 'all' | VisitorPurpose)}
            className="h-9 px-3 text-xs font-medium text-slate-200 bg-slate-950 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
          >
            <option value="all">All Purposes</option>
            {(Object.keys(PURPOSE_LABELS) as VisitorPurpose[]).map((key) => (
              <option key={key} value={key}>
                {PURPOSE_LABELS[key]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search visitor, unit, pass..."
              className="w-full h-9 pl-8 pr-3 text-xs bg-slate-950 text-slate-100 placeholder:text-slate-500 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
            />
          </div>

          <button
            type="button"
            onClick={() => exportVisitorsToCsv(filteredVisitors)}
            disabled={filteredVisitors.length === 0}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-slate-200 bg-slate-950 border border-slate-700 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Data Grid */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3, 4, 5].map((r) => (
              <div key={r} className="h-10 bg-slate-800/70 rounded animate-pulse" />
            ))}
          </div>
        ) : filteredVisitors.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-slate-100">No matching visitor records</p>
            <p className="text-xs text-slate-400 mt-1">
              {visitors.length === 0
                ? 'Log your first guest, courier delivery, or maintenance contractor to start the registry.'
                : 'Try adjusting your search term or status filter.'}
            </p>
            <button
              type="button"
              onClick={onOpenLogVisitor}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-teal-400 rounded-lg hover:bg-teal-300 transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Log Visitor
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/70 text-xs font-medium text-slate-400">
                  <th className="py-3 px-4">Pass</th>
                  <th className="py-3 px-4">Visitor</th>
                  <th className="py-3 px-3">Unit &amp; Resident</th>
                  <th className="py-3 px-3">Purpose</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Check-In</th>
                  <th className="py-3 px-3">Check-Out</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-xs">
                {filteredVisitors.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onInspectPass(v)}
                        className="inline-flex items-center gap-1.5 font-mono font-medium text-teal-400 hover:text-teal-300 transition-colors"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        {v.passCode}
                      </button>
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-medium text-slate-100 block">{v.visitorName}</span>
                      {(v.visitorPhone || v.vehiclePlate) && (
                        <span className="text-slate-400 font-mono">
                          {[v.visitorPhone, v.vehiclePlate].filter(Boolean).join(' · ')}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <span className="font-mono font-semibold text-slate-100">
                        Unit {v.unitNumber}
                      </span>
                      <span className="text-slate-400 block">{v.residentName}</span>
                    </td>
                    <td className="py-3 px-3 text-slate-300 whitespace-nowrap">
                      {PURPOSE_LABELS[v.purpose]}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={
                          v.status === 'checked_in'
                            ? 'font-semibold text-emerald-400'
                            : v.status === 'expected'
                              ? 'font-semibold text-amber-400'
                              : 'font-medium text-slate-400'
                        }
                      >
                        {v.status === 'checked_in'
                          ? 'On Premises'
                          : v.status === 'expected'
                            ? 'Expected'
                            : 'Checked Out'}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-300 tabular-nums whitespace-nowrap">
                      {formatTimestamp(v.checkInAt)}
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-400 tabular-nums whitespace-nowrap">
                      {formatTimestamp(v.checkOutAt)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-2">
                        {v.status === 'expected' && !isResidentMode && (
                          <button
                            type="button"
                            onClick={() => void onCheckIn(v)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-950 bg-teal-400 rounded-md hover:bg-teal-300 transition-colors"
                          >
                            <LogIn className="w-3 h-3" />
                            Check In
                          </button>
                        )}
                        {v.status === 'checked_in' && !isResidentMode && (
                          <button
                            type="button"
                            onClick={() => void onCheckOut(v)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-200 bg-slate-950 border border-slate-700 rounded-md hover:bg-slate-800 transition-colors"
                          >
                            <LogOut className="w-3 h-3" />
                            Check Out
                          </button>
                        )}
                        {!isResidentMode && (
                          <button
                            type="button"
                            aria-label={`Delete visitor ${v.visitorName}`}
                            onClick={() => void onDeleteVisitor(v)}
                            className="p-1.5 text-slate-500 hover:text-rose-400 rounded-md hover:bg-rose-950/50 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
