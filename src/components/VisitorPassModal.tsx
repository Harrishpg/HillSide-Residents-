import { Printer, X, LogOut, LogIn } from 'lucide-react';
import { VisitorEntry } from '../types';
import { formatTimestamp, PURPOSE_LABELS } from '../utils/validation';

interface VisitorPassModalProps {
  visitor: VisitorEntry;
  onClose: () => void;
  onCheckIn?: (visitor: VisitorEntry) => Promise<void>;
  onCheckOut?: (visitor: VisitorEntry) => Promise<void>;
  isUpdating: boolean;
}

export function VisitorPassModal({
  visitor,
  onClose,
  onCheckIn,
  onCheckOut,
  isUpdating,
}: VisitorPassModalProps) {
  const statusLabel =
    visitor.status === 'checked_in'
      ? 'On Premises'
      : visitor.status === 'expected'
        ? 'Expected Arrival'
        : 'Checked Out';

  const statusColor =
    visitor.status === 'checked_in'
      ? 'text-emerald-400'
      : visitor.status === 'expected'
        ? 'text-amber-400'
        : 'text-slate-400';

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="visitor-pass-title"
        className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden text-slate-100"
      >
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4 no-print">
          <h2 id="visitor-pass-title" className="font-display text-base font-semibold text-slate-50">
            Digital Lobby Pass
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pass"
            className="p-2 text-slate-400 hover:text-slate-100 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6">
          <div className="pb-5 border-b border-slate-800 flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-400">Hillside Residences</p>
              <h3 className="font-display text-xl font-bold text-slate-50 mt-1">
                {visitor.visitorName}
              </h3>
              <p className={`text-xs font-semibold mt-1 ${statusColor}`}>{statusLabel}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-400">Pass Code</p>
              <p className="font-mono text-lg font-semibold text-teal-400 mt-0.5 tabular-nums">
                {visitor.passCode}
              </p>
            </div>
          </div>

          <dl className="py-5 grid grid-cols-2 gap-y-4 gap-x-6 text-sm">
            <div>
              <dt className="text-xs text-slate-400">Destination Unit</dt>
              <dd className="font-mono font-medium text-slate-100 mt-0.5">Unit {visitor.unitNumber}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Host Resident</dt>
              <dd className="font-medium text-slate-100 mt-0.5">{visitor.residentName}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Purpose</dt>
              <dd className="text-slate-200 mt-0.5">{PURPOSE_LABELS[visitor.purpose]}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Vehicle Plate</dt>
              <dd className="font-mono text-slate-200 mt-0.5">
                {visitor.vehiclePlate || 'Walk-in / None'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">
                {visitor.status === 'expected' ? 'Scheduled Arrival' : 'Checked In'}
              </dt>
              <dd className="font-mono text-xs text-slate-200 mt-0.5 tabular-nums">
                {formatTimestamp(visitor.checkInAt)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Checked Out</dt>
              <dd className="font-mono text-xs text-slate-200 mt-0.5 tabular-nums">
                {formatTimestamp(visitor.checkOutAt)}
              </dd>
            </div>
          </dl>

          {visitor.notes && (
            <div className="pt-4 border-t border-slate-800">
              <p className="text-xs text-slate-400 mb-1">Concierge Notes</p>
              <p className="text-xs text-slate-300 leading-relaxed">{visitor.notes}</p>
            </div>
          )}

          <div className="pt-5 mt-5 border-t border-slate-800 flex items-center justify-between gap-3 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-slate-900 border border-slate-700 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Pass
            </button>

            <div className="flex items-center gap-2">
              {visitor.status === 'expected' && onCheckIn && (
                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={() => void onCheckIn(visitor)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-teal-400 rounded-lg hover:bg-teal-300 disabled:opacity-60 transition-colors whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Check In Now
                </button>
              )}
              {visitor.status === 'checked_in' && onCheckOut && (
                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={() => void onCheckOut(visitor)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-slate-100 rounded-lg hover:bg-white disabled:opacity-60 transition-colors whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Check Out Visitor
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
