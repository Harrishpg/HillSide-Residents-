import { doc, serverTimestamp, Timestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { OccupancyStatus } from '../types';

export async function seedBuildingWorkspace(ownerUid: string): Promise<void> {
  const prefix = ownerUid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12) || 'mgr';
  const now = Date.now();
  const minsAgo = (m: number) => Timestamp.fromMillis(now - m * 60 * 1000);
  const minsAhead = (m: number) => Timestamp.fromMillis(now + m * 60 * 1000);
  const daysAgo = (d: number) => Timestamp.fromMillis(now - d * 24 * 60 * 60 * 1000);

  const sampleUnits: Array<{
    code: string;
    unitNumber: string;
    floor: number;
    tower: string;
    residentName: string;
    residentEmail: string;
    residentPhone: string;
    monthlyDuesCents: number;
    occupancyStatus: OccupancyStatus;
  }> = [
    {
      code: '2A',
      unitNumber: '2A',
      floor: 2,
      tower: 'North Wing',
      residentName: 'Elena Rostova',
      residentEmail: 'elena.rostova@hillsideresidences.example',
      residentPhone: '(415) 555-0142',
      monthlyDuesCents: 64000,
      occupancyStatus: 'occupied',
    },
    {
      code: '3B',
      unitNumber: '3B',
      floor: 3,
      tower: 'North Wing',
      residentName: 'Marcus Vance',
      residentEmail: 'marcus.vance@hillsideresidences.example',
      residentPhone: '(415) 555-0188',
      monthlyDuesCents: 68500,
      occupancyStatus: 'occupied',
    },
    {
      code: '4C',
      unitNumber: '4C',
      floor: 4,
      tower: 'South Tower',
      residentName: 'Priya Nair',
      residentEmail: 'priya.nair@hillsideresidences.example',
      residentPhone: '(415) 555-0127',
      monthlyDuesCents: 72000,
      occupancyStatus: 'occupied',
    },
    {
      code: '5A',
      unitNumber: '5A',
      floor: 5,
      tower: 'North Wing',
      residentName: 'Julian Mercer',
      residentEmail: 'julian.mercer@hillsideresidences.example',
      residentPhone: '(415) 555-0164',
      monthlyDuesCents: 64000,
      occupancyStatus: 'owner_away',
    },
    {
      code: '6D',
      unitNumber: '6D',
      floor: 6,
      tower: 'South Tower',
      residentName: 'Hannah Lindqvist',
      residentEmail: 'hannah.lindqvist@hillsideresidences.example',
      residentPhone: '(415) 555-0193',
      monthlyDuesCents: 79000,
      occupancyStatus: 'occupied',
    },
    {
      code: '7B',
      unitNumber: '7B',
      floor: 7,
      tower: 'South Tower',
      residentName: 'David & Claire Chen',
      residentEmail: 'chen.household@hillsideresidences.example',
      residentPhone: '(415) 555-0115',
      monthlyDuesCents: 75000,
      occupancyStatus: 'occupied',
    },
    {
      code: '8A',
      unitNumber: '8A',
      floor: 8,
      tower: 'North Wing',
      residentName: 'Unassigned Lease',
      residentEmail: '',
      residentPhone: '',
      monthlyDuesCents: 64000,
      occupancyStatus: 'vacant',
    },
    {
      code: '9C',
      unitNumber: '9C',
      floor: 9,
      tower: 'South Tower',
      residentName: 'Samuel Okafor',
      residentEmail: 'samuel.okafor@hillsideresidences.example',
      residentPhone: '(415) 555-0171',
      monthlyDuesCents: 84500,
      occupancyStatus: 'occupied',
    },
  ];

  // Phase 1: Commit units first so referential integrity checks (`exists(/units/unitId)`) succeed
  const unitsBatch = writeBatch(db);
  const unitIdMap: Record<string, (typeof sampleUnits)[number] & { id: string }> = {};

  for (const u of sampleUnits) {
    const unitId = `unit_${prefix}_${u.code}`;
    unitIdMap[u.code] = { ...u, id: unitId };
    unitsBatch.set(doc(db, 'units', unitId), {
      ownerUid,
      unitNumber: u.unitNumber,
      floor: u.floor,
      tower: u.tower,
      residentName: u.residentName,
      residentEmail: u.residentEmail,
      residentPhone: u.residentPhone,
      monthlyDuesCents: u.monthlyDuesCents,
      occupancyStatus: u.occupancyStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await unitsBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'units');
  }

  // Phase 2: Commit visitor logs and maintenance fees linked to those units
  const recordsBatch = writeBatch(db);

  const visitors = [
    {
      id: `vis_${prefix}_01`,
      unitCode: '4C',
      visitorName: 'Aarav Patel',
      visitorPhone: '(415) 555-0211',
      purpose: 'guest',
      passCode: 'HIL-4182',
      vehiclePlate: 'CA-8TRJ291',
      notes: 'Evening dinner guest; key fob 14 issued at lobby desk.',
      status: 'checked_in',
      checkInAt: minsAgo(48),
    },
    {
      id: `vis_${prefix}_02`,
      unitCode: '6D',
      visitorName: 'Apex HVAC Services (R. Morales)',
      visitorPhone: '(415) 555-0349',
      purpose: 'contractor',
      passCode: 'HIL-7720',
      vehiclePlate: 'CA-49201M',
      notes: 'Annual heat pump filter calibration; COI verified on file.',
      status: 'checked_in',
      checkInAt: minsAgo(115),
    },
    {
      id: `vis_${prefix}_03`,
      unitCode: '2A',
      visitorName: 'FedEx Freight Courier',
      visitorPhone: '',
      purpose: 'delivery',
      passCode: 'HIL-1044',
      vehiclePlate: 'CA-90122F',
      notes: 'Signed crate delivery held in North Wing package room.',
      status: 'checked_in',
      checkInAt: minsAgo(19),
    },
    {
      id: `vis_${prefix}_04`,
      unitCode: '9C',
      visitorName: 'Nadia Alvarez',
      visitorPhone: '(650) 555-0190',
      purpose: 'realtor',
      passCode: 'HIL-5531',
      vehiclePlate: '',
      notes: 'Pre-registered appraisal walkthrough with owner consent.',
      status: 'expected',
      checkInAt: minsAhead(45),
    },
    {
      id: `vis_${prefix}_05`,
      unitCode: '3B',
      visitorName: 'Lucas Meyer',
      visitorPhone: '(415) 555-0277',
      purpose: 'guest',
      passCode: 'HIL-3098',
      vehiclePlate: 'CA-7KLP402',
      notes: 'Weekend visitor; garage bay G-04 assigned.',
      status: 'checked_out',
      checkInAt: minsAgo(420),
      checkOutAt: minsAgo(190),
    },
    {
      id: `vis_${prefix}_06`,
      unitCode: '7B',
      visitorName: 'Bayview Plumbing Co.',
      visitorPhone: '(415) 555-0402',
      purpose: 'maintenance',
      passCode: 'HIL-8840',
      vehiclePlate: 'CA-31884P',
      notes: 'Riser valve inspection completed on 7th floor.',
      status: 'checked_out',
      checkInAt: minsAgo(640),
      checkOutAt: minsAgo(520),
    },
  ];

  for (const v of visitors) {
    const unit = unitIdMap[v.unitCode];
    const payload: Record<string, unknown> = {
      ownerUid,
      unitId: unit.id,
      unitNumber: unit.unitNumber,
      residentName: unit.residentName,
      residentEmail: unit.residentEmail,
      visitorName: v.visitorName,
      visitorPhone: v.visitorPhone,
      purpose: v.purpose,
      passCode: v.passCode,
      vehiclePlate: v.vehiclePlate,
      notes: v.notes,
      status: v.status,
      checkInAt: v.checkInAt,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (v.checkOutAt) {
      payload.checkOutAt = v.checkOutAt;
    }
    recordsBatch.set(doc(db, 'visitors', v.id), payload);
  }

  const fees = [
    {
      id: `fee_${prefix}_2A_202611`,
      unitCode: '2A',
      billingPeriod: '2026-11',
      category: 'monthly_hoa',
      description: 'November 2026 Standard HOA & Concierge Dues',
      amountCents: 64000,
      paidCents: 64000,
      dueDate: '2026-11-01',
      status: 'paid',
      paymentMethod: 'ach',
      receiptNumber: 'RCP-202611-4410',
      paidAt: daysAgo(27),
    },
    {
      id: `fee_${prefix}_3B_202611`,
      unitCode: '3B',
      billingPeriod: '2026-11',
      category: 'monthly_hoa',
      description: 'November 2026 Standard HOA & Concierge Dues',
      amountCents: 68500,
      paidCents: 0,
      dueDate: '2026-11-01',
      status: 'overdue',
      paymentMethod: 'none',
      receiptNumber: '',
    },
    {
      id: `fee_${prefix}_4C_202611`,
      unitCode: '4C',
      billingPeriod: '2026-11',
      category: 'monthly_hoa',
      description: 'November 2026 Standard HOA & Concierge Dues',
      amountCents: 72000,
      paidCents: 72000,
      dueDate: '2026-11-01',
      status: 'paid',
      paymentMethod: 'card',
      receiptNumber: 'RCP-202611-4418',
      paidAt: daysAgo(24),
    },
    {
      id: `fee_${prefix}_5A_202611`,
      unitCode: '5A',
      billingPeriod: '2026-11',
      category: 'monthly_hoa',
      description: 'November 2026 Standard HOA & Concierge Dues',
      amountCents: 64000,
      paidCents: 32000,
      dueDate: '2026-11-01',
      status: 'partial',
      paymentMethod: 'wire',
      receiptNumber: 'RCP-202611-4452',
      paidAt: daysAgo(12),
    },
    {
      id: `fee_${prefix}_6D_202611`,
      unitCode: '6D',
      billingPeriod: '2026-11',
      category: 'monthly_hoa',
      description: 'November 2026 Standard HOA & Concierge Dues',
      amountCents: 79000,
      paidCents: 79000,
      dueDate: '2026-11-01',
      status: 'paid',
      paymentMethod: 'ach',
      receiptNumber: 'RCP-202611-4405',
      paidAt: daysAgo(28),
    },
    {
      id: `fee_${prefix}_7B_202611`,
      unitCode: '7B',
      billingPeriod: '2026-11',
      category: 'monthly_hoa',
      description: 'November 2026 Standard HOA & Concierge Dues',
      amountCents: 75000,
      paidCents: 0,
      dueDate: '2026-12-05',
      status: 'pending',
      paymentMethod: 'none',
      receiptNumber: '',
    },
    {
      id: `fee_${prefix}_9C_202611`,
      unitCode: '9C',
      billingPeriod: '2026-11',
      category: 'monthly_hoa',
      description: 'November 2026 Standard HOA & Concierge Dues',
      amountCents: 84500,
      paidCents: 84500,
      dueDate: '2026-11-01',
      status: 'paid',
      paymentMethod: 'check',
      receiptNumber: 'RCP-202611-4431',
      paidAt: daysAgo(19),
    },
    {
      id: `fee_${prefix}_4C_PARK`,
      unitCode: '4C',
      billingPeriod: '2026-11',
      category: 'parking_bay',
      description: 'Subterranean EV Bay P2-14 Monthly Allocation',
      amountCents: 18500,
      paidCents: 0,
      dueDate: '2026-12-05',
      status: 'pending',
      paymentMethod: 'none',
      receiptNumber: '',
    },
    {
      id: `fee_${prefix}_3B_WATER`,
      unitCode: '3B',
      billingPeriod: '2026-10',
      category: 'water_utility',
      description: 'October Sub-Metered Hot Water & Sewer Share',
      amountCents: 9400,
      paidCents: 0,
      dueDate: '2026-10-20',
      status: 'overdue',
      paymentMethod: 'none',
      receiptNumber: '',
    },
    {
      id: `fee_${prefix}_6D_ASSESS`,
      unitCode: '6D',
      billingPeriod: '2026-10',
      category: 'special_assessment',
      description: 'Courtyard Limestone Resurfacing Reserve Installment',
      amountCents: 35000,
      paidCents: 35000,
      dueDate: '2026-10-15',
      status: 'paid',
      paymentMethod: 'ach',
      receiptNumber: 'RCP-202610-3981',
      paidAt: daysAgo(44),
    },
  ];

  for (const f of fees) {
    const unit = unitIdMap[f.unitCode];
    const payload: Record<string, unknown> = {
      ownerUid,
      unitId: unit.id,
      unitNumber: unit.unitNumber,
      residentName: unit.residentName,
      residentEmail: unit.residentEmail,
      billingPeriod: f.billingPeriod,
      category: f.category,
      description: f.description,
      amountCents: f.amountCents,
      paidCents: f.paidCents,
      dueDate: f.dueDate,
      status: f.status,
      paymentMethod: f.paymentMethod,
      receiptNumber: f.receiptNumber,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (f.paidAt) {
      payload.paidAt = f.paidAt;
    }
    recordsBatch.set(doc(db, 'maintenanceFees', f.id), payload);
  }

  try {
    await recordsBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'visitors_and_maintenanceFees');
  }
}
