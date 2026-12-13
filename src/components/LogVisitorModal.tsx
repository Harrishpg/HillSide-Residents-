import React, { useState } from 'react';
import { X } from 'lucide-react';
import { doc, serverTimestamp, setDoc, Timestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  ApartmentUnit,
  SCHEMA_LIMITS,
  SCHEMA_PATTERNS,
  VisitorPurpose,
  VisitorStatus,
} from '../types';
import { clampString, generatePassCode, PURPOSE_LABELS } from '../utils/validation';

interface LogVisitorModalProps {
  ownerUid: string;
  units: ApartmentUnit[];
  defaultUnitId?: string;
  onClose: () => void;
}

export function LogVisitorModal({
  ownerUid,
  units,
  defaultUnitId,
  onClose,
}: LogVisitorModalProps) {
  const [unitId, setUnitId] = useState(defaultUnitId || units[0]?.id || '');
  const [visitorName, setVisitorName] = useState('');
  const [visitorPhone, setVisitorPhone] = useState('');
  const [purpose, setPurpose] = useState<VisitorPurpose>('guest');
  const [vehiclePlate, setVehiclePlate] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<'checked_in' | 'expected'>('checked_in');
  const [expectedDateTime, setExpectedDateTime] = useState(() => {
    const d = new Date(Date.now() + 60 * 60 * 1000);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  const [passCode, setPassCode] = useState(() => generatePassCode());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedUnit = units.find((u) => u.id === unitId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!selectedUnit) {
      setError('Please select a valid apartment unit.');
      return;
    }

    const cleanName = clampString(visitorName, SCHEMA_LIMITS.visitorNameMaxLength);
    if (!cleanName) {
      setError('Visitor full name is required.');
      return;
    }

    const cleanPass = passCode.trim().toUpperCase().slice(0, SCHEMA_LIMITS.passCodeMaxLength);
    if (
      cleanPass.length < SCHEMA_LIMITS.passCodeMinLength ||
      !SCHEMA_PATTERNS.passCode.test(cleanPass)
    ) {
      setError('Pass code must be 4–20 uppercase letters, numbers, or hyphens.');
      return;
    }

    const visitorId = `vis_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const checkInAt =
      status === 'checked_in'
        ? serverTimestamp()
        : Timestamp.fromDate(new Date(expectedDateTime || Date.now()));

    setSubmitting(true);
    try {
      await setDoc(doc(db, 'visitors', visitorId), {
        ownerUid,
        unitId: selectedUnit.id,
        unitNumber: clampString(selectedUnit.unitNumber, SCHEMA_LIMITS.unitNumberMaxLength),
        residentName: clampString(selectedUnit.residentName, SCHEMA_LIMITS.residentNameMaxLength),
        residentEmail: clampString(selectedUnit.residentEmail, SCHEMA_LIMITS.emailMaxLength),
        visitorName: cleanName,
        visitorPhone: clampString(visitorPhone, SCHEMA_LIMITS.phoneMaxLength),
        purpose,
        passCode: cleanPass,
        vehiclePlate: clampString(vehiclePlate.toUpperCase(), SCHEMA_LIMITS.vehiclePlateMaxLength),
        notes: clampString(notes, SCHEMA_LIMITS.notesMaxLength),
        status: status as VisitorStatus,
        checkInAt,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      onClose();
    } catch (err) {
      setSubmitting(false);
      handleFirestoreError(err, OperationType.CREATE, `visitors/${visitorId}`);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="log-visitor-title"
        className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden text-slate-100"
      >
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
          <h2 id="log-visitor-title" className="font-display text-base font-semibold text-slate-50">
            Log Apartment Visitor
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Entry Type
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => setStatus('checked_in')}
                  className={`py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    status === 'checked_in'
                      ? 'bg-slate-800 text-slate-50'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  Check In Now
                </button>
                <button
                  type="button"
                  onClick={() => setStatus('expected')}
                  className={`py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    status === 'expected'
                      ? 'bg-slate-800 text-slate-50'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  Pre-Register
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="visitor-unit" className="block text-xs font-medium text-slate-300 mb-1.5">
                Destination Unit
              </label>
              <select
                id="visitor-unit"
                value={unitId}
                onChange={(e) => setUnitId(e.target.value)}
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="visitor-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                Visitor Full Name
              </label>
              <input
                id="visitor-name"
                type="text"
                required
                maxLength={SCHEMA_LIMITS.visitorNameMaxLength}
                value={visitorName}
                onChange={(e) => setVisitorName(e.target.value)}
                placeholder="e.g. Jordan Mercer"
                className="w-full h-10 px-3 text-sm bg-slate-950 text-slate-100 placeholder:text-slate-500 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
              />
            </div>

            <div>
              <label htmlFor="visitor-phone" className="block text-xs font-medium text-slate-300 mb-1.5">
                Contact Phone
              </label>
              <input
                id="visitor-phone"
                type="tel"
                maxLength={SCHEMA_LIMITS.phoneMaxLength}
                value={visitorPhone}
                onChange={(e) => setVisitorPhone(e.target.value)}
                placeholder="(415) 555-0199"
                className="w-full h-10 px-3 text-sm bg-slate-950 text-slate-100 placeholder:text-slate-500 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="visitor-purpose" className="block text-xs font-medium text-slate-300 mb-1.5">
                Visit Purpose
              </label>
              <select
                id="visitor-purpose"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value as VisitorPurpose)}
                className="w-full h-10 px-3 text-sm bg-slate-950 text-slate-100 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
              >
                {(Object.keys(PURPOSE_LABELS) as VisitorPurpose[]).map((key) => (
                  <option key={key} value={key}>
                    {PURPOSE_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="visitor-plate" className="block text-xs font-medium text-slate-300 mb-1.5">
                Vehicle Plate
              </label>
              <input
                id="visitor-plate"
                type="text"
                maxLength={SCHEMA_LIMITS.vehiclePlateMaxLength}
                value={vehiclePlate}
                onChange={(e) => setVehiclePlate(e.target.value)}
                placeholder="Optional"
                className="w-full h-10 px-3 text-sm font-mono uppercase bg-slate-950 text-slate-100 placeholder:text-slate-500 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
              />
            </div>

            <div>
              <label htmlFor="visitor-pass" className="block text-xs font-medium text-slate-300 mb-1.5">
                Pass Code
              </label>
              <div className="flex gap-1.5">
                <input
                  id="visitor-pass"
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.passCodeMaxLength}
                  value={passCode}
                  onChange={(e) => setPassCode(e.target.value.toUpperCase())}
                  className="w-full h-10 px-3 text-sm font-mono uppercase bg-slate-950 text-slate-100 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
                />
                <button
                  type="button"
                  onClick={() => setPassCode(generatePassCode())}
                  className="px-2.5 h-10 text-xs font-medium text-slate-200 bg-slate-800 rounded-lg hover:bg-slate-700 transition-colors shrink-0"
                >
                  New
                </button>
              </div>
            </div>
          </div>

          {status === 'expected' && (
            <div>
              <label htmlFor="visitor-eta" className="block text-xs font-medium text-slate-300 mb-1.5">
                Expected Arrival Time
              </label>
              <input
                id="visitor-eta"
                type="datetime-local"
                value={expectedDateTime}
                onChange={(e) => setExpectedDateTime(e.target.value)}
                required
                className="w-full h-10 px-3 text-sm bg-slate-950 text-slate-100 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
              />
            </div>
          )}

          <div>
            <label htmlFor="visitor-notes" className="block text-xs font-medium text-slate-300 mb-1.5">
              Concierge Notes
            </label>
            <textarea
              id="visitor-notes"
              rows={2}
              maxLength={SCHEMA_LIMITS.notesMaxLength}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Fob issued, courier drop-off instructions, or ID verification note"
              className="w-full px-3 py-2 text-sm bg-slate-950 text-slate-100 placeholder:text-slate-500 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25 focus:border-teal-400"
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
              disabled={submitting || units.length === 0}
              className="px-4 py-2 text-xs font-semibold text-slate-950 bg-teal-400 rounded-lg hover:bg-teal-300 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {submitting
                ? 'Saving...'
                : status === 'checked_in'
                  ? 'Issue Pass & Check In'
                  : 'Save Pre-Registration'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
