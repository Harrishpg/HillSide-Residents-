import React, { useState } from 'react';
import { X, Printer } from 'lucide-react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { MaintenanceFee, PaymentMethod } from '../types';
import {
  CATEGORY_LABELS,
  formatBillingPeriod,
  formatCurrency,
  formatDateShort,
  generateReceiptNumber,
} from '../utils/validation';

interface RecordPaymentModalProps {
  fee: MaintenanceFee;
  onClose: () => void;
}

export function RecordPaymentModal({ fee, onClose }: RecordPaymentModalProps) {
  const remainingCents = Math.max(0, fee.amountCents - fee.paidCents);
  const [paymentDollars, setPaymentDollars] = useState((remainingCents / 100).toFixed(2));
  const [paymentMethod, setPaymentMethod] = useState<Exclude<PaymentMethod, 'none'>>('ach');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSettled = fee.status === 'paid' || fee.status === 'waived';

  async function handlePaymentSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const addedCents = Math.round(Number(paymentDollars) * 100);
    if (!Number.isFinite(addedCents) || addedCents <= 0) {
      setError('Payment amount must be greater than $0.00.');
      return;
    }
    if (addedCents > remainingCents) {
      setError(`Payment cannot exceed remaining balance (${formatCurrency(remainingCents)}).`);
      return;
    }

    const newPaidCents = fee.paidCents + addedCents;
    const newStatus = newPaidCents >= fee.amountCents ? 'paid' : 'partial';
    const receiptNumber = fee.receiptNumber || generateReceiptNumber(fee.billingPeriod);

    setSubmitting(true);
    try {
      await updateDoc(doc(db, 'maintenanceFees', fee.id), {
        paidCents: newPaidCents,
        status: newStatus,
        paymentMethod,
        receiptNumber,
        paidAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      onClose();
    } catch (err) {
      setSubmitting(false);
      handleFirestoreError(err, OperationType.UPDATE, `maintenanceFees/${fee.id}`);
    }
  }

  async function handleMarkOverdue() {
    setSubmitting(true);
    try {
      await updateDoc(doc(db, 'maintenanceFees', fee.id), {
        status: 'overdue',
        updatedAt: serverTimestamp(),
      });
      onClose();
    } catch (err) {
      setSubmitting(false);
      handleFirestoreError(err, OperationType.UPDATE, `maintenanceFees/${fee.id}`);
    }
  }

  async function handleWaive() {
    setSubmitting(true);
    try {
      await updateDoc(doc(db, 'maintenanceFees', fee.id), {
        status: 'waived',
        description: `${fee.description} (Waived)`.slice(0, 200),
        updatedAt: serverTimestamp(),
      });
      onClose();
    } catch (err) {
      setSubmitting(false);
      handleFirestoreError(err, OperationType.UPDATE, `maintenanceFees/${fee.id}`);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-modal-title"
        className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden text-slate-100"
      >
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4 no-print">
          <h2 id="payment-modal-title" className="font-display text-base font-semibold text-slate-50">
            {isSettled ? 'Payment Receipt' : 'Record Maintenance Payment'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-2 text-slate-400 hover:text-slate-100 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="pb-4 border-b border-slate-800 flex items-start justify-between gap-4">
            <div>
              <p className="text-xs text-slate-400">
                Unit {fee.unitNumber} · {fee.residentName}
              </p>
              <p className="font-display text-sm font-semibold text-slate-50 mt-1">
                {CATEGORY_LABELS[fee.category]}
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                {formatBillingPeriod(fee.billingPeriod)} · Due {fee.dueDate}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-400">Balance Due</p>
              <p className="font-mono text-lg font-bold text-slate-50 tabular-nums mt-0.5">
                {formatCurrency(remainingCents)}
              </p>
            </div>
          </div>

          <dl className="grid grid-cols-3 gap-4 text-xs">
            <div>
              <dt className="text-slate-400">Total Billed</dt>
              <dd className="font-mono font-medium text-slate-100 mt-0.5 tabular-nums">
                {formatCurrency(fee.amountCents)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Paid to Date</dt>
              <dd className="font-mono font-medium text-emerald-400 mt-0.5 tabular-nums">
                {formatCurrency(fee.paidCents)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Receipt</dt>
              <dd className="font-mono text-slate-200 mt-0.5 truncate">
                {fee.receiptNumber || 'Pending'}
              </dd>
            </div>
          </dl>

          {isSettled ? (
            <div className="space-y-4">
              <div className="p-4 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-300 space-y-1">
                <p className="font-semibold text-slate-50">
                  {fee.status === 'paid' ? 'Settled in Full' : 'Invoice Waived'}
                </p>
                {fee.paidAt && (
                  <p>
                    Recorded {formatDateShort(fee.paidAt)} via {fee.paymentMethod.toUpperCase()}
                  </p>
                )}
              </div>
              <div className="flex justify-end gap-3 no-print">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-200 bg-slate-900 border border-slate-700 rounded-lg hover:bg-slate-800 transition-colors"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Receipt
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-slate-950 bg-teal-400 rounded-lg hover:bg-teal-300 transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => void handlePaymentSubmit(e)} className="space-y-4">
              {error && (
                <div className="p-3 bg-rose-950/60 border border-rose-800 rounded-lg text-xs text-rose-200">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="pay-amount" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Payment Amount (USD)
                  </label>
                  <input
                    id="pay-amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={(remainingCents / 100).toFixed(2)}
                    required
                    value={paymentDollars}
                    onChange={(e) => setPaymentDollars(e.target.value)}
                    className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-slate-950 text-slate-100 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
                  />
                </div>

                <div>
                  <label htmlFor="pay-method" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Payment Method
                  </label>
                  <select
                    id="pay-method"
                    value={paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(e.target.value as Exclude<PaymentMethod, 'none'>)
                    }
                    className="w-full h-10 px-3 text-sm bg-slate-950 text-slate-100 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
                  >
                    <option value="ach">ACH Bank Transfer</option>
                    <option value="card">Credit / Debit Card</option>
                    <option value="check">Check</option>
                    <option value="wire">Wire Transfer</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {fee.status !== 'overdue' && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleMarkOverdue()}
                      className="px-2.5 py-2 text-xs font-medium text-amber-400 hover:bg-amber-950/50 rounded-lg transition-colors whitespace-nowrap"
                    >
                      Mark Overdue
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleWaive()}
                    className="px-2.5 py-2 text-xs font-medium text-slate-400 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
                  >
                    Waive
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold text-slate-950 bg-teal-400 rounded-lg hover:bg-teal-300 disabled:opacity-60 transition-colors whitespace-nowrap"
                >
                  {submitting ? 'Recording...' : 'Post Payment'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
