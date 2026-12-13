import { useMemo, useState } from 'react';
import { Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { ApartmentUnit, MaintenanceFee, OccupancyStatus, VisitorEntry } from '../types';
import { formatCurrency, OCCUPANCY_LABELS } from '../utils/validation';

interface UnitsDirectoryViewProps {
  units: ApartmentUnit[];
  visitors: VisitorEntry[];
  fees: MaintenanceFee[];
  loading: boolean;
  onAddUnit: () => void;
  onEditUnit: (unit: ApartmentUnit) => void;
  onDeleteUnit: (unit: ApartmentUnit) => Promise<void>;
}

export function UnitsDirectoryView({
  units,
  visitors,
  fees,
  loading,
  onAddUnit,
  onEditUnit,
  onDeleteUnit,
}: UnitsDirectoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [occupancyFilter, setOccupancyFilter] = useState<'all' | OccupancyStatus>('all');

  const filteredUnits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return units.filter((u) => {
      if (occupancyFilter !== 'all' && u.occupancyStatus !== occupancyFilter) return false;
      if (!q) return true;
      return (
        u.unitNumber.toLowerCase().includes(q) ||
        u.residentName.toLowerCase().includes(q) ||
        u.tower.toLowerCase().includes(q) ||
        u.residentEmail.toLowerCase().includes(q)
      );
    });
  }, [units, searchQuery, occupancyFilter]);

  return (
    <div className="space-y-5">
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg self-start">
          {(
            [
              ['all', 'All Units'],
              ['occupied', 'Occupied'],
              ['owner_away', 'Owner Away'],
              ['vacant', 'Vacant'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setOccupancyFilter(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                occupancyFilter === key
                  ? 'bg-slate-800 text-slate-50'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search unit, resident, tower..."
            className="w-full h-9 pl-8 pr-3 text-xs bg-slate-950 text-slate-100 placeholder:text-slate-500 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
          />
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3, 4].map((r) => (
              <div key={r} className="h-10 bg-slate-800/70 rounded animate-pulse" />
            ))}
          </div>
        ) : filteredUnits.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-slate-100">No units registered</p>
            <p className="text-xs text-slate-400 mt-1">
              Add an apartment unit to track resident contacts, visitor passes, and monthly maintenance dues.
            </p>
            <button
              type="button"
              onClick={onAddUnit}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-teal-400 rounded-lg hover:bg-teal-300 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Unit
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/70 text-xs font-medium text-slate-400">
                  <th className="py-3 px-4">Unit</th>
                  <th className="py-3 px-3">Wing / Floor</th>
                  <th className="py-3 px-3">Primary Resident</th>
                  <th className="py-3 px-3">Contact</th>
                  <th className="py-3 px-3">Occupancy</th>
                  <th className="py-3 px-3 text-right">Monthly Rate</th>
                  <th className="py-3 px-3 text-right">Active Guests</th>
                  <th className="py-3 px-3 text-right">Open Balance</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-xs">
                {filteredUnits.map((u) => {
                  const activeGuestCount = visitors.filter(
                    (v) => v.unitId === u.id && v.status === 'checked_in'
                  ).length;
                  const openBalanceCents = fees
                    .filter((f) => f.unitId === u.id && f.status !== 'waived')
                    .reduce((sum, f) => sum + Math.max(0, f.amountCents - f.paidCents), 0);

                  return (
                    <tr key={u.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-slate-100 whitespace-nowrap">
                        {u.unitNumber}
                      </td>
                      <td className="py-3 px-3 text-slate-300 whitespace-nowrap">
                        {u.tower} · Fl {u.floor}
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-100">
                        {u.residentName}
                      </td>
                      <td className="py-3 px-3 text-slate-300">
                        {u.residentEmail && <span className="block">{u.residentEmail}</span>}
                        {u.residentPhone && (
                          <span className="font-mono text-slate-400">{u.residentPhone}</span>
                        )}
                        {!u.residentEmail && !u.residentPhone && <span className="text-slate-500">—</span>}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={
                            u.occupancyStatus === 'occupied'
                              ? 'font-medium text-emerald-400'
                              : u.occupancyStatus === 'owner_away'
                                ? 'font-medium text-amber-400'
                                : 'font-medium text-slate-400'
                          }
                        >
                          {OCCUPANCY_LABELS[u.occupancyStatus]}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-200 tabular-nums whitespace-nowrap">
                        {formatCurrency(u.monthlyDuesCents)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-200 tabular-nums whitespace-nowrap">
                        {activeGuestCount}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                        <span className={openBalanceCents > 0 ? 'text-rose-400' : 'text-emerald-400'}>
                          {formatCurrency(openBalanceCents)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            aria-label={`Edit unit ${u.unitNumber}`}
                            onClick={() => onEditUnit(u)}
                            className="p-1.5 text-slate-400 hover:text-slate-100 rounded-md hover:bg-slate-800 transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete unit ${u.unitNumber}`}
                            onClick={() => void onDeleteUnit(u)}
                            className="p-1.5 text-slate-500 hover:text-rose-400 rounded-md hover:bg-rose-950/50 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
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
