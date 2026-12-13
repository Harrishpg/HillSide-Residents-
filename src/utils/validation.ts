import { Timestamp } from 'firebase/firestore';
import {
  FeeCategory,
  FeeStatus,
  MaintenanceFee,
  OccupancyStatus,
  SCHEMA_LIMITS,
  SCHEMA_PATTERNS,
  VisitorEntry,
  VisitorPurpose,
} from '../types';

export function clampString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function formatCurrency(cents: number): string {
  const amount = cents / 100;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatTimestamp(ts?: Timestamp | null): string {
  if (!ts) return '—';
  const date = ts.toDate();
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatDateShort(ts?: Timestamp | null): string {
  if (!ts) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(ts.toDate());
}

export function formatBillingPeriod(period: string): string {
  if (!SCHEMA_PATTERNS.billingPeriod.test(period)) return period;
  const [year, month] = period.split('-').map(Number);
  const date = new Date(year, month - 1, 1);
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function generatePassCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `HIL-${suffix}`;
}

export function generateReceiptNumber(billingPeriod: string): string {
  const cleanPeriod = billingPeriod.replace('-', '');
  const randomDigits = Math.floor(1000 + Math.random() * 9000);
  return `RCP-${cleanPeriod}-${randomDigits}`;
}

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, SCHEMA_LIMITS.idMaxLength);
  return cleaned || `rec_${Date.now()}`;
}

export const PURPOSE_LABELS: Record<VisitorPurpose, string> = {
  guest: 'Resident Guest',
  delivery: 'Courier / Delivery',
  contractor: 'Contractor',
  maintenance: 'Building Maintenance',
  realtor: 'Leasing / Realtor',
};

export const CATEGORY_LABELS: Record<FeeCategory, string> = {
  monthly_hoa: 'Monthly HOA Dues',
  water_utility: 'Water & Common Utility',
  parking_bay: 'Reserved Parking Bay',
  special_assessment: 'Reserve Assessment',
  repair_levy: 'Unit Repair Levy',
};

export const OCCUPANCY_LABELS: Record<OccupancyStatus, string> = {
  occupied: 'Occupied',
  vacant: 'Vacant',
  owner_away: 'Owner Away',
};

export const FEE_STATUS_LABELS: Record<FeeStatus, string> = {
  pending: 'Pending',
  partial: 'Partial',
  paid: 'Paid',
  overdue: 'Overdue',
  waived: 'Waived',
};

export function validateUnitInput(input: {
  unitNumber: string;
  floor: number;
  tower: string;
  residentName: string;
  residentEmail: string;
  residentPhone: string;
  monthlyDuesDollars: string;
}): string | null {
  const unitNum = input.unitNumber.trim();
  if (!unitNum || unitNum.length > SCHEMA_LIMITS.unitNumberMaxLength) {
    return 'Unit number must be between 1 and 20 characters.';
  }
  if (!SCHEMA_PATTERNS.unitNumber.test(unitNum)) {
    return 'Unit number may only contain letters, numbers, spaces, and hyphens.';
  }
  if (!Number.isInteger(input.floor) || input.floor < 1 || input.floor > SCHEMA_LIMITS.maxFloor) {
    return 'Floor must be a whole number between 1 and 200.';
  }
  if (!input.tower.trim() || input.tower.trim().length > SCHEMA_LIMITS.towerMaxLength) {
    return 'Wing / Tower is required (max 40 characters).';
  }
  if (!input.residentName.trim() || input.residentName.trim().length > SCHEMA_LIMITS.residentNameMaxLength) {
    return 'Primary resident name is required (max 100 characters).';
  }
  const cents = Math.round(Number(input.monthlyDuesDollars) * 100);
  if (!Number.isFinite(cents) || cents <= 0 || cents > SCHEMA_LIMITS.maxDuesCents) {
    return 'Monthly dues must be greater than $0.00.';
  }
  return null;
}

export function exportVisitorsToCsv(visitors: VisitorEntry[]): void {
  const headers = [
    'Pass Code',
    'Visitor Name',
    'Phone',
    'Unit',
    'Host Resident',
    'Purpose',
    'Status',
    'Vehicle Plate',
    'Check-In',
    'Check-Out',
    'Notes',
  ];
  const rows = visitors.map((v) => [
    v.passCode,
    v.visitorName,
    v.visitorPhone,
    v.unitNumber,
    v.residentName,
    PURPOSE_LABELS[v.purpose],
    v.status,
    v.vehiclePlate,
    v.checkInAt ? v.checkInAt.toDate().toISOString() : '',
    v.checkOutAt ? v.checkOutAt.toDate().toISOString() : '',
    v.notes,
  ]);
  downloadCsv(`hillside-residences-visitors-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
}

export function exportFeesToCsv(fees: MaintenanceFee[]): void {
  const headers = [
    'Unit',
    'Resident',
    'Billing Period',
    'Category',
    'Description',
    'Amount Due',
    'Amount Paid',
    'Balance',
    'Due Date',
    'Status',
    'Method',
    'Receipt Number',
  ];
  const rows = fees.map((f) => [
    f.unitNumber,
    f.residentName,
    f.billingPeriod,
    CATEGORY_LABELS[f.category],
    f.description,
    (f.amountCents / 100).toFixed(2),
    (f.paidCents / 100).toFixed(2),
    ((f.amountCents - f.paidCents) / 100).toFixed(2),
    f.dueDate,
    f.status,
    f.paymentMethod,
    f.receiptNumber,
  ]);
  downloadCsv(`hillside-residences-maintenance-fees-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
}

function downloadCsv(filename: string, headers: string[], rows: string[][]): void {
  const escape = (cell: string) => `"${String(cell ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
