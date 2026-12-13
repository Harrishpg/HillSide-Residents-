import React, { useState } from 'react';
import { X } from 'lucide-react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { ApartmentUnit, OccupancyStatus, SCHEMA_LIMITS } from '../types';
import { clampString, OCCUPANCY_LABELS, sanitizeId, validateUnitInput } from '../utils/validation';

interface UnitModalProps {
  ownerUid: string;
  unit?: ApartmentUnit | null;
  onClose: () => void;
}

export function UnitModal({ ownerUid, unit, onClose }: UnitModalProps) {
  const isEditing = Boolean(unit);
  const [unitNumber, setUnitNumber] = useState(unit?.unitNumber || '');
  const [floor, setFloor] = useState(String(unit?.floor ?? 1));
  const [tower, setTower] = useState(unit?.tower || 'North Wing');
  const [residentName, setResidentName] = useState(unit?.residentName || '');
  const [residentEmail, setResidentEmail] = useState(unit?.residentEmail || '');
  const [residentPhone, setResidentPhone] = useState(unit?.residentPhone || '');
  const [monthlyDuesDollars, setMonthlyDuesDollars] = useState(
    unit ? (unit.monthlyDuesCents / 100).toFixed(2) : '650.00'
  );
  const [occupancyStatus, setOccupancyStatus] = useState<OccupancyStatus>(
    unit?.occupancyStatus || 'occupied'
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsedFloor = Number.parseInt(floor, 10);
    const validationErr = validateUnitInput({
      unitNumber,
      floor: parsedFloor,
      tower,
      residentName,
      residentEmail,
      residentPhone,
      monthlyDuesDollars,
    });
    if (validationErr) {
      setError(validationErr);
      return;
    }

    const monthlyDuesCents = Math.round(Number(monthlyDuesDollars) * 100);
    const cleanUnitNumber = clampString(unitNumber, SCHEMA_LIMITS.unitNumberMaxLength);

    setSubmitting(true);
    if (isEditing && unit) {
      try {
        await updateDoc(doc(db, 'units', unit.id), {
          unitNumber: cleanUnitNumber,
          floor: parsedFloor,
          tower: clampString(tower, SCHEMA_LIMITS.towerMaxLength),
          residentName: clampString(residentName, SCHEMA_LIMITS.residentNameMaxLength),
          residentEmail: clampString(residentEmail, SCHEMA_LIMITS.emailMaxLength),
          residentPhone: clampString(residentPhone, SCHEMA_LIMITS.phoneMaxLength),
          monthlyDuesCents,
          occupancyStatus,
          updatedAt: serverTimestamp(),
        });
        onClose();
      } catch (err) {
        setSubmitting(false);
        handleFirestoreError(err, OperationType.UPDATE, `units/${unit.id}`);
      }
      return;
    }

    const unitId = sanitizeId(`unit_${ownerUid.slice(0, 10)}_${cleanUnitNumber}_${Date.now().toString(36)}`);
    try {
      await setDoc(doc(db, 'units', unitId), {
        ownerUid,
        unitNumber: cleanUnitNumber,
        floor: parsedFloor,
        tower: clampString(tower, SCHEMA_LIMITS.towerMaxLength),
        residentName: clampString(residentName, SCHEMA_LIMITS.residentNameMaxLength),
        residentEmail: clampString(residentEmail, SCHEMA_LIMITS.emailMaxLength),
        residentPhone: clampString(residentPhone, SCHEMA_LIMITS.phoneMaxLength),
        monthlyDuesCents,
        occupancyStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      onClose();
    } catch (err) {
      setSubmitting(false);
      handleFirestoreError(err, OperationType.CREATE, `units/${unitId}`);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="unit-modal-title"
        className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden text-slate-100"
      >
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
          <h2 id="unit-modal-title" className="font-display text-base font-semibold text-slate-50">
            {isEditing ? `Edit Unit ${unit?.unitNumber}` : 'Register Apartment Unit'}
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="unit-number" className="block text-xs font-medium text-slate-300 mb-1.5">
                Unit Number
              </label>
              <input
                id="unit-number"
                type="text"
                required
                maxLength={SCHEMA_LIMITS.unitNumberMaxLength}
                value={unitNumber}
                onChange={(e) => setUnitNumber(e.target.value)}
                placeholder="e.g. 10A"
                className="w-full h-10 px-3 text-sm font-mono bg-slate-950 text-slate-100 placeholder:text-slate-500 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
              />
            </div>

            <div>
              <label htmlFor="unit-floor" className="block text-xs font-medium text-slate-300 mb-1.5">
                Floor
              </label>
              <input
                id="unit-floor"
                type="number"
                min={1}
                max={SCHEMA_LIMITS.maxFloor}
                required
                value={floor}
                onChange={(e) => setFloor(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-slate-950 text-slate-100 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
              />
            </div>

            <div>
              <label htmlFor="unit-tower" className="block text-xs font-medium text-slate-300 mb-1.5">
                Wing / Tower
              </label>
              <input
                id="unit-tower"
                type="text"
                required
                maxLength={SCHEMA_LIMITS.towerMaxLength}
                value={tower}
                onChange={(e) => setTower(e.target.value)}
                placeholder="North Wing"
                className="w-full h-10 px-3 text-sm bg-slate-950 text-slate-100 placeholder:text-slate-500 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="resident-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                Primary Resident / Owner
              </label>
              <input
                id="resident-name"
                type="text"
                required
                maxLength={SCHEMA_LIMITS.residentNameMaxLength}
                value={residentName}
                onChange={(e) => setResidentName(e.target.value)}
                placeholder="Full name"
                className="w-full h-10 px-3 text-sm bg-slate-950 text-slate-100 placeholder:text-slate-500 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
              />
            </div>

            <div>
              <label htmlFor="unit-occupancy" className="block text-xs font-medium text-slate-300 mb-1.5">
                Occupancy Status
              </label>
              <select
                id="unit-occupancy"
                value={occupancyStatus}
                onChange={(e) => setOccupancyStatus(e.target.value as OccupancyStatus)}
                className="w-full h-10 px-3 text-sm bg-slate-950 text-slate-100 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
              >
                {(Object.keys(OCCUPANCY_LABELS) as OccupancyStatus[]).map((key) => (
                  <option key={key} value={key}>
                    {OCCUPANCY_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="resident-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                Resident Email
              </label>
              <input
                id="resident-email"
                type="email"
                maxLength={SCHEMA_LIMITS.emailMaxLength}
                value={residentEmail}
                onChange={(e) => setResidentEmail(e.target.value)}
                placeholder="resident@example.com"
                className="w-full h-10 px-3 text-sm bg-slate-950 text-slate-100 placeholder:text-slate-500 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
              />
            </div>

            <div>
              <label htmlFor="unit-dues" className="block text-xs font-medium text-slate-300 mb-1.5">
                Monthly Dues (USD)
              </label>
              <input
                id="unit-dues"
                type="number"
                step="0.01"
                min="1"
                required
                value={monthlyDuesDollars}
                onChange={(e) => setMonthlyDuesDollars(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-slate-950 text-slate-100 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
              />
            </div>
          </div>

          <div>
            <label htmlFor="resident-phone" className="block text-xs font-medium text-slate-300 mb-1.5">
              Intercom / Contact Phone
            </label>
            <input
              id="resident-phone"
              type="tel"
              maxLength={SCHEMA_LIMITS.phoneMaxLength}
              value={residentPhone}
              onChange={(e) => setResidentPhone(e.target.value)}
              placeholder="(415) 555-0100"
              className="w-full h-10 px-3 text-sm bg-slate-950 text-slate-100 placeholder:text-slate-500 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
            />
          </div>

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
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-slate-950 bg-teal-400 rounded-lg hover:bg-teal-300 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Add Unit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
