import { Timestamp } from 'firebase/firestore';

export type WorkspaceMode = 'manager' | 'resident';
export type OccupancyStatus = 'occupied' | 'vacant' | 'owner_away';
export type VisitorPurpose = 'guest' | 'delivery' | 'contractor' | 'maintenance' | 'realtor';
export type VisitorStatus = 'expected' | 'checked_in' | 'checked_out';
export type FeeCategory = 'monthly_hoa' | 'water_utility' | 'parking_bay' | 'special_assessment' | 'repair_levy';
export type FeeStatus = 'pending' | 'partial' | 'paid' | 'overdue' | 'waived';
export type PaymentMethod = 'none' | 'ach' | 'card' | 'check' | 'wire';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  buildingName: string;
  workspaceMode: WorkspaceMode;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ApartmentUnit {
  id: string;
  ownerUid: string;
  unitNumber: string;
  floor: number;
  tower: string;
  residentName: string;
  residentEmail: string;
  residentPhone: string;
  monthlyDuesCents: number;
  occupancyStatus: OccupancyStatus;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface VisitorEntry {
  id: string;
  ownerUid: string;
  unitId: string;
  unitNumber: string;
  residentName: string;
  residentEmail: string;
  visitorName: string;
  visitorPhone: string;
  purpose: VisitorPurpose;
  passCode: string;
  vehiclePlate: string;
  notes: string;
  status: VisitorStatus;
  checkInAt: Timestamp;
  checkOutAt?: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface MaintenanceFee {
  id: string;
  ownerUid: string;
  unitId: string;
  unitNumber: string;
  residentName: string;
  residentEmail: string;
  billingPeriod: string;
  category: FeeCategory;
  description: string;
  amountCents: number;
  paidCents: number;
  dueDate: string;
  status: FeeStatus;
  paymentMethod: PaymentMethod;
  receiptNumber: string;
  paidAt?: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// Synchronized verbatim with firebase-blueprint.json
export const SCHEMA_LIMITS = {
  idMaxLength: 128,
  displayNameMaxLength: 100,
  emailMaxLength: 150,
  buildingNameMaxLength: 100,
  unitNumberMaxLength: 20,
  towerMaxLength: 40,
  residentNameMaxLength: 100,
  phoneMaxLength: 30,
  visitorNameMaxLength: 100,
  passCodeMinLength: 4,
  passCodeMaxLength: 20,
  vehiclePlateMaxLength: 20,
  notesMaxLength: 300,
  descriptionMaxLength: 200,
  receiptNumberMaxLength: 40,
  maxFloor: 200,
  maxDuesCents: 10000000,
  maxFeeCents: 100000000,
} as const;

export const SCHEMA_PATTERNS = {
  id: /^[a-zA-Z0-9_\-]+$/,
  unitNumber: /^[a-zA-Z0-9\-\s]+$/,
  passCode: /^[A-Z0-9\-]+$/,
  billingPeriod: /^\d{4}-\d{2}$/,
  dueDate: /^\d{4}-\d{2}-\d{2}$/,
} as const;
