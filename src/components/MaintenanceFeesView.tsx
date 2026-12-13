import { useMemo, useState } from 'react';
import { Download, Plus, Receipt, Search, Trash2 } from 'lucide-react';
import { FeeStatus, MaintenanceFee } from '../types';
import {
  CATEGORY_LABELS,
  exportFeesToCsv,
  FEE_STATUS_LABELS,
  formatBillingPeriod,
  formatCurrency,
} from '../utils/validation';

interface MaintenanceFeesViewProps {
  fees: MaintenanceFee[];
  loading: boolean;
  isResidentMode: boolean;
  onOpenNewInvoice: () => void;
  onSelectFee: (fee: MaintenanceFee) => void;
  onDeleteFee: (fee: MaintenanceFee) => Promise<void>;
}

export function MaintenanceFeesView({
  fees,
  loading,
  isResidentMode,
  onOpenNewInvoice,
  onSelectFee,
  onDeleteFee,
}: MaintenanceFeesViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | FeeStatus>('all');
  const [periodFilter, setPeriodFilter] = useState<'all' | string>('all');

  const billingPeriods = useMemo(() => {
    const set = new Set(fees.map((f) => f.billingPeriod));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [fees]);

  const filteredFees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return fees.filter((f) => {
      if (statusFilter !== 'all' && f.status !== statusFilter) return false;
      if (periodFilter !== 'all' && f.billingPeriod !== periodFilter) return false;
      if (!q) return true;
      return (
        f.unitNumber.toLowerCase().includes(q) ||
        f.residentName.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q) ||
        f.receiptNumber.toLowerCase().includes(q)
      );
    });
  }, [fees, searchQuery, statusFilter, periodFilter]);

  const totals = useMemo(() => {
    const active = filteredFees.filter((f) => f.status !== 'waived');
    const billed = active.reduce((s, f) => s + f.amountCents, 0);
    const collected = active.reduce((s, f) => s + f.paidCents, 0);
    const balance = Math.max(0, billed - collected);
    return { billed, collected, balance };
  }, [filteredFees]);

  return (
    <div className="space-y-5">
      {/* Ledger Totals Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 bg-slate-900 border border-slate-800 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-800">
        <div className="px-5 py-4">
          <p className="text-xs text-slate-400">Filtered Billed Total</p>
          <p className="font-mono text-lg font-bold text-slate-50 mt-1 tabular-nums">
            {formatCurrency(totals.billed)}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs text-slate-400">Collected Payments</p>
          <p className="font-mono text-lg font-bold text-emerald-400 mt-1 tabular-nums">
            {formatCurrency(totals.collected)}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs text-slate-400">Remaining Balance</p>
          <p className="font-mono text-lg font-bold text-slate-50 mt-1 tabular-nums">
            {formatCurrency(totals.balance)}
          </p>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg overflow-x-auto">
            {(
              [
                ['all', 'All'],
                ['overdue', 'Overdue'],
                ['pending', 'Pending'],
                ['partial', 'Partial'],
                ['paid', 'Paid'],
                ['waived', 'Waived'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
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
            aria-label="Filter by billing period"
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            className="h-9 px-3 text-xs font-medium text-slate-200 bg-slate-950 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
          >
            <option value="all">All Billing Periods</option>
            {billingPeriods.map((p) => (
              <option key={p} value={p}>
                {formatBillingPeriod(p)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:w-60">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search unit, resident, receipt..."
              className="w-full h-9 pl-8 pr-3 text-xs bg-slate-950 text-slate-100 placeholder:text-slate-500 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
            />
          </div>

          <button
            type="button"
            onClick={() => exportFeesToCsv(filteredFees)}
            disabled={filteredFees.length === 0}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-slate-200 bg-slate-950 border border-slate-700 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3, 4, 5].map((r) => (
              <div key={r} className="h-10 bg-slate-800/70 rounded animate-pulse" />
            ))}
          </div>
        ) : filteredFees.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-slate-100">No maintenance invoices found</p>
            <p className="text-xs text-slate-400 mt-1">
              {fees.length === 0
                ? 'Issue your first monthly HOA invoice or run batch billing for occupied units.'
                : 'Adjust your period, status, or search filter.'}
            </p>
            {!isResidentMode && (
              <button
                type="button"
                onClick={onOpenNewInvoice}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-teal-400 rounded-lg hover:bg-teal-300 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Issue Invoice
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/70 text-xs font-medium text-slate-400">
                  <th className="py-3 px-4">Unit &amp; Resident</th>
                  <th className="py-3 px-3">Period</th>
                  <th className="py-3 px-3">Fee Line Item</th>
                  <th className="py-3 px-3">Due Date</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Billed</th>
                  <th className="py-3 px-3 text-right">Paid</th>
                  <th className="py-3 px-3 text-right">Balance</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-xs">
                {filteredFees.map((f) => {
                  const balance = f.status === 'waived' ? 0 : Math.max(0, f.amountCents - f.paidCents);
                  const statusColor =
                    f.status === 'paid'
                      ? 'text-emerald-400 font-semibold'
                      : f.status === 'overdue'
                        ? 'text-rose-400 font-semibold'
                        : f.status === 'partial'
                          ? 'text-amber-400 font-semibold'
                          : f.status === 'waived'
                            ? 'text-slate-500 font-medium'
                            : 'text-slate-200 font-medium';

                  return (
                    <tr key={f.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4">
                        <span className="font-mono font-semibold text-slate-100">
                          Unit {f.unitNumber}
                        </span>
                        <span className="text-slate-400 block">{f.residentName}</span>
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-300 whitespace-nowrap">
                        {f.billingPeriod}
                      </td>
                      <td className="py-3 px-3">
                        <span className="font-medium text-slate-100 block">
                          {CATEGORY_LABELS[f.category]}
                        </span>
                        <span className="text-slate-400 block truncate max-w-[240px]">
                          {f.description}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-300 tabular-nums whitespace-nowrap">
                        {f.dueDate}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className={statusColor}>{FEE_STATUS_LABELS[f.status]}</span>
                        {f.receiptNumber && (
                          <span className="block font-mono text-[11px] text-slate-500">
                            {f.receiptNumber}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-300 tabular-nums whitespace-nowrap">
                        {formatCurrency(f.amountCents)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-emerald-400 tabular-nums whitespace-nowrap">
                        {formatCurrency(f.paidCents)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold text-slate-100 tabular-nums whitespace-nowrap">
                        {formatCurrency(balance)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectFee(f)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-200 bg-slate-950 border border-slate-700 rounded-md hover:bg-slate-800 transition-colors"
                          >
                            <Receipt className="w-3 h-3" />
                            {f.status === 'paid' || f.status === 'waived' ? 'Receipt' : 'Record Pay'}
                          </button>
                          {!isResidentMode && (
                            <button
                              type="button"
                              aria-label={`Delete invoice for unit ${f.unitNumber}`}
                              onClick={() => void onDeleteFee(f)}
                              className="p-1.5 text-slate-500 hover:text-rose-400 rounded-md hover:bg-rose-950/50 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
