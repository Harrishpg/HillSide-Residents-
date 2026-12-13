import { ArrowRight, LogIn, LogOut, Receipt, UserPlus } from 'lucide-react';
import { ApartmentUnit, MaintenanceFee, VisitorEntry } from '../types';
import {
  CATEGORY_LABELS,
  FEE_STATUS_LABELS,
  formatCurrency,
  formatTimestamp,
  PURPOSE_LABELS,
} from '../utils/validation';

interface OverviewViewProps {
  units: ApartmentUnit[];
  visitors: VisitorEntry[];
  fees: MaintenanceFee[];
  loading: boolean;
  onNavigate: (tab: 'visitors' | 'fees' | 'units') => void;
  onOpenLogVisitor: () => void;
  onInspectPass: (visitor: VisitorEntry) => void;
  onQuickCheckIn: (visitor: VisitorEntry) => Promise<void>;
  onQuickCheckOut: (visitor: VisitorEntry) => Promise<void>;
  onSelectFee: (fee: MaintenanceFee) => void;
  onSeedSampleData: () => Promise<void>;
  isSeeding: boolean;
}

export function OverviewView({
  units,
  visitors,
  fees,
  loading,
  onNavigate,
  onOpenLogVisitor,
  onInspectPass,
  onQuickCheckIn,
  onQuickCheckOut,
  onSelectFee,
  onSeedSampleData,
  isSeeding,
}: OverviewViewProps) {
  const activeVisitors = visitors.filter((v) => v.status === 'checked_in');
  const expectedVisitors = visitors.filter((v) => v.status === 'expected');

  const totalBilledCents = fees
    .filter((f) => f.status !== 'waived')
    .reduce((sum, f) => sum + f.amountCents, 0);
  const totalCollectedCents = fees
    .filter((f) => f.status !== 'waived')
    .reduce((sum, f) => sum + f.paidCents, 0);
  const outstandingCents = Math.max(0, totalBilledCents - totalCollectedCents);
  const overdueFees = fees.filter((f) => f.status === 'overdue');
  const overdueCents = overdueFees.reduce(
    (sum, f) => sum + Math.max(0, f.amountCents - f.paidCents),
    0
  );
  const collectionRate =
    totalBilledCents > 0 ? Math.round((totalCollectedCents / totalBilledCents) * 100) : 0;

  const occupiedCount = units.filter((u) => u.occupancyStatus === 'occupied').length;
  const attentionFees = fees
    .filter((f) => f.status === 'overdue' || f.status === 'partial' || f.status === 'pending')
    .slice(0, 6);

  if (!loading && units.length === 0) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-10 text-center max-w-2xl mx-auto mt-8">
        <h2 className="font-display text-lg font-semibold text-slate-50">
          Initialize Your Building Operations Ledger
        </h2>
        <p className="text-sm text-slate-400 mt-2 leading-relaxed">
          Your building directory has no apartment units yet. Load the sample Hillside Residences directory (8 units, active visitor passes, and monthly maintenance fee invoices) or register your first unit manually.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            disabled={isSeeding}
            onClick={() => void onSeedSampleData()}
            className="px-4 py-2.5 text-xs font-semibold text-slate-950 bg-teal-400 rounded-lg hover:bg-teal-300 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {isSeeding ? 'Initializing Ledger...' : 'Load Sample Building Data'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('units')}
            className="px-4 py-2.5 text-xs font-medium text-slate-200 bg-slate-950 border border-slate-700 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            Add Unit Manually
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 4-column summary strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-slate-900 border border-slate-800 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-800">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-400">Visitors On Premises</p>
          <p className="font-mono text-2xl font-bold text-slate-50 mt-1.5 tabular-nums">
            {loading ? '—' : activeVisitors.length}
          </p>
          <p className="text-xs text-slate-400 mt-1 tabular-nums">
            {expectedVisitors.length} pre-registered expected
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-400">Maintenance Collected</p>
          <p className="font-mono text-2xl font-bold text-slate-50 mt-1.5 tabular-nums">
            {loading ? '—' : formatCurrency(totalCollectedCents)}
          </p>
          <p className="text-xs text-emerald-400 font-medium mt-1 tabular-nums">
            {collectionRate}% of {formatCurrency(totalBilledCents)} billed
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-400">Outstanding Receivables</p>
          <p className="font-mono text-2xl font-bold text-slate-50 mt-1.5 tabular-nums">
            {loading ? '—' : formatCurrency(outstandingCents)}
          </p>
          <p className="text-xs text-rose-400 font-medium mt-1 tabular-nums">
            {overdueFees.length} overdue ({formatCurrency(overdueCents)})
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-400">Registered Units</p>
          <p className="font-mono text-2xl font-bold text-slate-50 mt-1.5 tabular-nums">
            {loading ? '—' : units.length}
          </p>
          <p className="text-xs text-slate-400 mt-1 tabular-nums">
            {occupiedCount} occupied · {units.length - occupiedCount} vacant or away
          </p>
        </div>
      </div>

      {/* Two-column operational workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Active & Expected Visitors Queue */}
        <section className="xl:col-span-6 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-50">
                Active Lobby &amp; Expected Arrivals
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Current guests, contractors, and deliveries on site
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenLogVisitor}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-teal-400 rounded-lg hover:bg-teal-300 transition-colors whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Check In
              </button>
              <button
                type="button"
                onClick={() => onNavigate('visitors')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-slate-50 transition-colors whitespace-nowrap"
              >
                Full Log
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {loading ? (
            <div className="p-5 space-y-3">
              {[1, 2, 3, 4].map((row) => (
                <div key={row} className="h-10 bg-slate-800/70 rounded animate-pulse" />
              ))}
            </div>
          ) : activeVisitors.length + expectedVisitors.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-100">Lobby is clear</p>
              <p className="text-xs text-slate-400 mt-1">
                No active visitors or expected arrivals logged right now.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-950/60 text-xs font-medium text-slate-400">
                    <th className="py-2.5 px-4">Visitor</th>
                    <th className="py-2.5 px-3">Unit</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Time</th>
                    <th className="py-2.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-xs">
                  {[...activeVisitors, ...expectedVisitors].slice(0, 6).map((v) => (
                    <tr key={v.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-2.5 px-4">
                        <button
                          type="button"
                          onClick={() => onInspectPass(v)}
                          className="text-left font-medium text-slate-100 hover:text-teal-300 transition-colors block truncate max-w-[180px]"
                        >
                          {v.visitorName}
                        </button>
                        <span className="text-slate-400">
                          {PURPOSE_LABELS[v.purpose]} · <span className="font-mono text-slate-300">{v.passCode}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono font-medium text-slate-100 whitespace-nowrap">
                        {v.unitNumber}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={
                            v.status === 'checked_in'
                              ? 'font-medium text-emerald-400'
                              : 'font-medium text-amber-400'
                          }
                        >
                          {v.status === 'checked_in' ? 'On Premises' : 'Expected'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-300 tabular-nums whitespace-nowrap">
                        {formatTimestamp(v.checkInAt)}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        {v.status === 'checked_in' ? (
                          <button
                            type="button"
                            onClick={() => void onQuickCheckOut(v)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-200 bg-slate-950 border border-slate-700 rounded-md hover:bg-slate-800 transition-colors"
                          >
                            <LogOut className="w-3 h-3" />
                            Check Out
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void onQuickCheckIn(v)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-950 bg-teal-400 rounded-md hover:bg-teal-300 transition-colors"
                          >
                            <LogIn className="w-3 h-3" />
                            Check In
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Open & Overdue Maintenance Dues */}
        <section className="xl:col-span-6 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-50">
                Open &amp; Overdue Maintenance Dues
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Unsettled invoices prioritized for collection follow-up
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('fees')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              Full Ledger
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {loading ? (
            <div className="p-5 space-y-3">
              {[1, 2, 3, 4].map((row) => (
                <div key={row} className="h-10 bg-slate-800/70 rounded animate-pulse" />
              ))}
            </div>
          ) : attentionFees.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-100">All balances settled</p>
              <p className="text-xs text-slate-400 mt-1">
                Every issued maintenance fee invoice has been paid or waived.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-950/60 text-xs font-medium text-slate-400">
                    <th className="py-2.5 px-4">Unit / Resident</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Balance</th>
                    <th className="py-2.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-xs">
                  {attentionFees.map((f) => {
                    const balance = Math.max(0, f.amountCents - f.paidCents);
                    return (
                      <tr key={f.id} className="hover:bg-slate-800/40 transition-colors">
                        <td className="py-2.5 px-4">
                          <span className="font-mono font-semibold text-slate-100">
                            Unit {f.unitNumber}
                          </span>
                          <span className="text-slate-400 block truncate max-w-[160px]">
                            {f.residentName}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-300">
                          <span className="block truncate max-w-[140px]">
                            {CATEGORY_LABELS[f.category]}
                          </span>
                          <span className="font-mono text-slate-400">Due {f.dueDate}</span>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={
                              f.status === 'overdue'
                                ? 'font-semibold text-rose-400'
                                : f.status === 'partial'
                                  ? 'font-medium text-amber-400'
                                  : 'font-medium text-slate-200'
                            }
                          >
                            {FEE_STATUS_LABELS[f.status]}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-100 tabular-nums whitespace-nowrap">
                          {formatCurrency(balance)}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onSelectFee(f)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-200 bg-slate-950 border border-slate-700 rounded-md hover:bg-slate-800 transition-colors"
                          >
                            <Receipt className="w-3 h-3" />
                            Pay
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
