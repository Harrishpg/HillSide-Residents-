import React, { useState } from 'react';
import { X } from 'lucide-react';
import { doc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  ApartmentUnit,
  FeeCategory,
  MaintenanceFee,
  SCHEMA_LIMITS,
  SCHEMA_PATTERNS,
} from '../types';
import { CATEGORY_LABELS, clampString, formatBillingPeriod } from '../utils/validation';

interface FeeInvoiceModalProps {
  ownerUid: string;
  units: ApartmentUnit[];
  existingFees: MaintenanceFee[];
  onClose: () => void;
}

export function FeeInvoiceModal({
  ownerUid,
  units,
  existingFees,
  onClose,
}: FeeInvoiceModalProps) {
  const [mode, setMode] = useState<'single' | 'batch'>('single');
  const [unitId, setUnitId] = useState(units[0]?.id || '');
  const [billingPeriod, setBillingPeriod] = useState('2026-12');
  const [category, setCategory] = useState<FeeCategory>('monthly_hoa');
  const [description, setDescription] = useState('December 2026 Standard HOA & Concierge Dues');
  const [amountDollars, setAmountDollars] = useState(() =>
    units[0] ? (units[0].monthlyDuesCents / 100).toFixed(2) : '650.00'
  );
  const [dueDate, setDueDate] = useState('2026-12-05');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedUnit = units.find((u) => u.id === unitId);

  function handleUnitChange(newUnitId: string) {
    setUnitId(newUnitId);
    const u = units.find((item) => item.id === newUnitId);
    if (u && category === 'monthly_hoa') {
      setAmountDollars((u.monthlyDuesCents / 100).toFixed(2));
    }
  }

  function handlePeriodChange(newPeriod: string) {
    setBillingPeriod(newPeriod);
    if (SCHEMA_PATTERNS.billingPeriod.test(newPeriod)) {
      setDueDate(`${newPeriod}-05`);
      if (category === 'monthly_hoa') {
        setDescription(`${formatBillingPeriod(newPeriod)} Standard HOA & Concierge Dues`);
      }
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!SCHEMA_PATTERNS.billingPeriod.test(billingPeriod)) {
      setError('Billing period must follow YYYY-MM format (e.g. 2026-12).');
      return;
    }
    if (!SCHEMA_PATTERNS.dueDate.test(dueDate)) {
      setError('Due date must follow YYYY-MM-DD format.');
      return;
    }

    const cleanDesc = clampString(description, SCHEMA_LIMITS.descriptionMaxLength);
    if (!cleanDesc) {
      setError('Description is required.');
      return;
    }

    if (mode === 'single') {
      if (!selectedUnit) {
        setError('Please select a unit.');
        return;
      }
      const amountCents = Math.round(Number(amountDollars) * 100);
      if (!Number.isFinite(amountCents) || amountCents <= 0 || amountCents > SCHEMA_LIMITS.maxFeeCents) {
        setError('Invoice amount must be greater than $0.00.');
        return;
      }

      const feeId = `fee_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setSubmitting(true);
      try {
        await setDoc(doc(db, 'maintenanceFees', feeId), {
          ownerUid,
          unitId: selectedUnit.id,
          unitNumber: clampString(selectedUnit.unitNumber, SCHEMA_LIMITS.unitNumberMaxLength),
          residentName: clampString(selectedUnit.residentName, SCHEMA_LIMITS.residentNameMaxLength),
          residentEmail: clampString(selectedUnit.residentEmail, SCHEMA_LIMITS.emailMaxLength),
          billingPeriod,
          category,
          description: cleanDesc,
          amountCents,
          paidCents: 0,
          dueDate,
          status: 'pending',
          paymentMethod: 'none',
          receiptNumber: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        onClose();
      } catch (err) {
        setSubmitting(false);
        handleFirestoreError(err, OperationType.CREATE, `maintenanceFees/${feeId}`);
      }
      return;
    }

    const eligibleUnits = units.filter((u) => {
      if (u.occupancyStatus === 'vacant') return false;
      return !existingFees.some(
        (f) =>
          f.unitId === u.id &&
          f.billingPeriod === billingPeriod &&
          f.category === 'monthly_hoa'
      );
    });

    if (eligibleUnits.length === 0) {
      setError(`All occupied units already have a Monthly HOA invoice for ${formatBillingPeriod(billingPeriod)}.`);
      return;
    }

    setSubmitting(true);
    try {
      const batch = writeBatch(db);
      for (const u of eligibleUnits) {
        const feeId = `fee_${u.unitNumber.replace(/[^a-zA-Z0-9]/g, '')}_${billingPeriod.replace('-', '')}_${Math.random().toString(36).slice(2, 6)}`;
        batch.set(doc(db, 'maintenanceFees', feeId), {
          ownerUid,
          unitId: u.id,
          unitNumber: clampString(u.unitNumber, SCHEMA_LIMITS.unitNumberMaxLength),
          residentName: clampString(u.residentName, SCHEMA_LIMITS.residentNameMaxLength),
          residentEmail: clampString(u.residentEmail, SCHEMA_LIMITS.emailMaxLength),
          billingPeriod,
          category: 'monthly_hoa',
          description: `${formatBillingPeriod(billingPeriod)} Standard HOA & Concierge Dues`,
          amountCents: u.monthlyDuesCents,
          paidCents: 0,
          dueDate,
          status: 'pending',
          paymentMethod: 'none',
          receiptNumber: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      onClose();
    } catch (err) {
      setSubmitting(false);
      handleFirestoreError(err, OperationType.WRITE, 'maintenanceFees');
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="fee-invoice-title"
        className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden text-slate-100"
      >
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
          <h2 id="fee-invoice-title" className="font-display text-base font-semibold text-slate-50">
            Create Maintenance Fee Invoice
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

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-rose-950/60 border border-rose-800 rounded-lg text-xs text-rose-200">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Billing Scope
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setMode('single')}
                className={`py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === 'single'
                    ? 'bg-slate-800 text-slate-50'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                Single Unit Charge
              </button>
              <button
                type="button"
                onClick={() => setMode('batch')}
                className={`py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === 'batch'
                    ? 'bg-slate-800 text-slate-50'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                Monthly HOA Batch Run
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="fee-period" className="block text-xs font-medium text-slate-300 mb-1.5">
                Billing Period (YYYY-MM)
              </label>
              <input
                id="fee-period"
                type="month"
                required
                value={billingPeriod}
                onChange={(e) => handlePeriodChange(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono bg-slate-950 text-slate-100 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
              />
            </div>

            <div>
              <label htmlFor="fee-due-date" className="block text-xs font-medium text-slate-300 mb-1.5">
                Payment Due Date
              </label>
              <input
                id="fee-due-date"
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono bg-slate-950 text-slate-100 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
              />
            </div>
          </div>

          {mode === 'single' ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="fee-unit" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Apartment Unit
                  </label>
                  <select
                    id="fee-unit"
                    value={unitId}
                    onChange={(e) => handleUnitChange(e.target.value)}
                    required
                    className="w-full h-10 px-3 text-sm bg-slate-950 text-slate-100 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
                  >
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        Unit {u.unitNumber} · {u.residentName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="fee-category" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Fee Category
                  </label>
                  <select
                    id="fee-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as FeeCategory)}
                    className="w-full h-10 px-3 text-sm bg-slate-950 text-slate-100 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
                  >
                    {(Object.keys(CATEGORY_LABELS) as FeeCategory[]).map((key) => (
                      <option key={key} value={key}>
                        {CATEGORY_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="fee-amount" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Invoice Amount (USD)
                </label>
                <input
                  id="fee-amount"
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  value={amountDollars}
                  onChange={(e) => setAmountDollars(e.target.value)}
                  className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-slate-950 text-slate-100 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
                />
              </div>

              <div>
                <label htmlFor="fee-description" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Line Item Description
                </label>
                <input
                  id="fee-description"
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.descriptionMaxLength}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-slate-950 text-slate-100 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
                />
              </div>
            </>
          ) : (
            <div className="p-4 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-300 leading-relaxed">
              This batch run will automatically generate Monthly HOA dues invoices using each occupied unit&apos;s configured rate for{' '}
              <span className="font-semibold text-slate-50">
                {formatBillingPeriod(billingPeriod)}
              </span>
              , skipping vacant units and units already billed for this period.
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-300 bg-slate-900 border border-slate-700 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || units.length === 0}
              className="px-4 py-2 text-xs font-semibold text-slate-950 bg-teal-400 rounded-lg hover:bg-teal-300 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {submitting
                ? 'Issuing...'
                : mode === 'single'
                  ? 'Issue Invoice'
                  : 'Run Monthly Billing'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
