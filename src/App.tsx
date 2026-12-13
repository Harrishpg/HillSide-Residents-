/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  LogOut,
  Menu,
  Plus,
  UserPlus,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  ApartmentUnit,
  MaintenanceFee,
  SCHEMA_LIMITS,
  UserProfile,
  VisitorEntry,
  WorkspaceMode,
} from './types';
import { clampString } from './utils/validation';
import { seedBuildingWorkspace } from './data/seedBuildingData';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignInView } from './components/SignInView';
import { OverviewView } from './components/OverviewView';
import { VisitorLogView } from './components/VisitorLogView';
import { MaintenanceFeesView } from './components/MaintenanceFeesView';
import { UnitsDirectoryView } from './components/UnitsDirectoryView';
import { LogVisitorModal } from './components/LogVisitorModal';
import { VisitorPassModal } from './components/VisitorPassModal';
import { FeeInvoiceModal } from './components/FeeInvoiceModal';
import { RecordPaymentModal } from './components/RecordPaymentModal';
import { UnitModal } from './components/UnitModal';

type NavTab = 'overview' | 'visitors' | 'fees' | 'units';

interface PendingDelete {
  type: 'visitor' | 'fee' | 'unit';
  id: string;
  label: string;
}

function HillsideResidencesApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [units, setUnits] = useState<ApartmentUnit[]>([]);
  const [visitors, setVisitors] = useState<VisitorEntry[]>([]);
  const [fees, setFees] = useState<MaintenanceFee[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [isSeeding, setIsSeeding] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('manager');
  const [selectedResidentUnitId, setSelectedResidentUnitId] = useState<string>('');

  // Modal states
  const [showLogVisitorModal, setShowLogVisitorModal] = useState(false);
  const [inspectedVisitor, setInspectedVisitor] = useState<VisitorEntry | null>(null);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [selectedFee, setSelectedFee] = useState<MaintenanceFee | null>(null);
  const [editingUnit, setEditingUnit] = useState<ApartmentUnit | null>(null);
  const [showUnitModal, setShowUnitModal] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [isMutating, setIsMutating] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setProfile(null);
        setUnits([]);
        setVisitors([]);
        setFees([]);
        setDataLoading(false);
        setAuthReady(true);
        return;
      }

      setAuthReady(true);
      setDataLoading(true);
      const userRef = doc(db, 'users', nextUser.uid);

      try {
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          setProfile(data);
          setWorkspaceMode(data.workspaceMode || 'manager');
        } else {
          const newProfile = {
            uid: nextUser.uid,
            displayName: clampString(
              nextUser.displayName || nextUser.email?.split('@')[0] || 'Property Manager',
              SCHEMA_LIMITS.displayNameMaxLength
            ),
            email: clampString(nextUser.email || '', SCHEMA_LIMITS.emailMaxLength),
            buildingName: 'Hillside Residences',
            workspaceMode: 'manager' as WorkspaceMode,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, newProfile);
          setProfile({
            ...newProfile,
            createdAt: newProfile.createdAt as never,
            updatedAt: newProfile.updatedAt as never,
          });
          setIsSeeding(true);
          try {
            await seedBuildingWorkspace(nextUser.uid);
          } finally {
            setIsSeeding(false);
          }
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `users/${nextUser.uid}`);
      }
    });

    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;

    let unitsLoaded = false;
    let visitorsLoaded = false;
    let feesLoaded = false;
    const checkDone = () => {
      if (unitsLoaded && visitorsLoaded && feesLoaded) {
        setDataLoading(false);
      }
    };

    const unitsQuery = query(collection(db, 'units'), where('ownerUid', '==', user.uid));
    const unsubUnits = onSnapshot(
      unitsQuery,
      (snapshot) => {
        const nextUnits = snapshot.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ApartmentUnit, 'id'>) }))
          .sort((a, b) => a.unitNumber.localeCompare(b.unitNumber, undefined, { numeric: true }));
        setUnits(nextUnits);
        setSelectedResidentUnitId((prev) =>
          prev && nextUnits.some((u) => u.id === prev) ? prev : nextUnits[0]?.id || ''
        );
        unitsLoaded = true;
        checkDone();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'units');
      }
    );

    const visitorsQuery = query(collection(db, 'visitors'), where('ownerUid', '==', user.uid));
    const unsubVisitors = onSnapshot(
      visitorsQuery,
      (snapshot) => {
        const nextVisitors = snapshot.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<VisitorEntry, 'id'>) }))
          .sort((a, b) => {
            const ta = a.checkInAt?.toMillis() ?? 0;
            const tb = b.checkInAt?.toMillis() ?? 0;
            return tb - ta;
          });
        setVisitors(nextVisitors);
        visitorsLoaded = true;
        checkDone();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'visitors');
      }
    );

    const feesQuery = query(collection(db, 'maintenanceFees'), where('ownerUid', '==', user.uid));
    const unsubFees = onSnapshot(
      feesQuery,
      (snapshot) => {
        const nextFees = snapshot.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MaintenanceFee, 'id'>) }))
          .sort((a, b) => b.dueDate.localeCompare(a.dueDate) || a.unitNumber.localeCompare(b.unitNumber));
        setFees(nextFees);
        feesLoaded = true;
        checkDone();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'maintenanceFees');
      }
    );

    return () => {
      unsubUnits();
      unsubVisitors();
      unsubFees();
    };
  }, [authReady, user]);

  async function handleSignIn() {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to sign in with Google.';
      setAuthError(msg);
    } finally {
      setIsSigningIn(false);
    }
  }

  async function handleSignOut() {
    await signOut(auth);
  }

  async function handleWorkspaceModeSwitch(nextMode: WorkspaceMode) {
    setWorkspaceMode(nextMode);
    if (nextMode === 'resident' && activeTab === 'units') {
      setActiveTab('visitors');
    }
    if (user) {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          workspaceMode: nextMode,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
      }
    }
  }

  async function handleVisitorCheckIn(visitor: VisitorEntry) {
    setIsMutating(true);
    try {
      await updateDoc(doc(db, 'visitors', visitor.id), {
        status: 'checked_in',
        checkInAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setInspectedVisitor(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `visitors/${visitor.id}`);
    } finally {
      setIsMutating(false);
    }
  }

  async function handleVisitorCheckOut(visitor: VisitorEntry) {
    setIsMutating(true);
    try {
      await updateDoc(doc(db, 'visitors', visitor.id), {
        status: 'checked_out',
        checkOutAt: serverTimestamp(),
        notes: visitor.notes,
        updatedAt: serverTimestamp(),
      });
      setInspectedVisitor(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `visitors/${visitor.id}`);
    } finally {
      setIsMutating(false);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    setBannerError(null);

    if (pendingDelete.type === 'unit') {
      const hasLinkedRecords =
        visitors.some((v) => v.unitId === pendingDelete.id) ||
        fees.some((f) => f.unitId === pendingDelete.id);
      if (hasLinkedRecords) {
        setBannerError(
          `Cannot remove ${pendingDelete.label} while visitor logs or maintenance invoices remain linked to this unit.`
        );
        setPendingDelete(null);
        return;
      }
    }

    const col =
      pendingDelete.type === 'visitor'
        ? 'visitors'
        : pendingDelete.type === 'fee'
          ? 'maintenanceFees'
          : 'units';

    setIsMutating(true);
    try {
      await deleteDoc(doc(db, col, pendingDelete.id));
      setPendingDelete(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${col}/${pendingDelete.id}`);
    } finally {
      setIsMutating(false);
    }
  }

  async function handleSeedSampleData() {
    if (!user) return;
    setIsSeeding(true);
    try {
      await seedBuildingWorkspace(user.uid);
    } finally {
      setIsSeeding(false);
    }
  }

  const isResidentMode = workspaceMode === 'resident';
  const residentUnit = units.find((u) => u.id === selectedResidentUnitId) || null;

  const visibleVisitors = useMemo(() => {
    if (!isResidentMode || !residentUnit) return visitors;
    return visitors.filter((v) => v.unitId === residentUnit.id);
  }, [visitors, isResidentMode, residentUnit]);

  const visibleFees = useMemo(() => {
    if (!isResidentMode || !residentUnit) return fees;
    return fees.filter((f) => f.unitId === residentUnit.id);
  }, [fees, isResidentMode, residentUnit]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#090E1A] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <p className="font-display text-base font-semibold text-slate-100">
            Hillside Residences
          </p>
          <p className="text-xs text-slate-400">Connecting to property ledger...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <SignInView
        onSignIn={handleSignIn}
        errorMessage={authError}
        isSigningIn={isSigningIn}
      />
    );
  }

  const pageMeta: Record<NavTab, { title: string; ctaLabel: string; onCta: () => void }> = {
    overview: {
      title: 'Operations Overview',
      ctaLabel: 'Log Visitor',
      onCta: () => setShowLogVisitorModal(true),
    },
    visitors: {
      title: 'Visitor Log',
      ctaLabel: 'Log Visitor',
      onCta: () => setShowLogVisitorModal(true),
    },
    fees: {
      title: 'Maintenance Fees',
      ctaLabel: isResidentMode ? 'Log Visitor' : 'New Invoice',
      onCta: () =>
        isResidentMode ? setShowLogVisitorModal(true) : setShowInvoiceModal(true),
    },
    units: {
      title: 'Units & Residents',
      ctaLabel: 'Add Unit',
      onCta: () => {
        setEditingUnit(null);
        setShowUnitModal(true);
      },
    },
  };

  const navItems: Array<{ id: NavTab; label: string; hideInResident?: boolean }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'visitors', label: 'Visitor Log' },
    { id: 'fees', label: 'Maintenance Fees' },
    { id: 'units', label: 'Units', hideInResident: true },
  ];

  const visibleNavItems = navItems.filter((item) => !(isResidentMode && item.hideInResident));
  const currentMeta = pageMeta[activeTab];

  return (
    <div className="min-h-screen bg-[#090E1A] text-slate-100 flex flex-col">
      {/* Top Bar Contract: Wordmark — 4 single-line nav links — 1 primary CTA */}
      <header className="w-full bg-[#090E1A] border-b border-slate-800 px-6 lg:px-10 py-3.5 flex items-center justify-between gap-8 no-print">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-label="Toggle navigation"
            className="p-1.5 -ml-1.5 text-slate-400 hover:text-slate-100 md:hidden"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <span className="font-display text-lg font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0">
            Hillside Residences
          </span>
        </div>

        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
          {visibleNavItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'text-teal-400 border-teal-400'
                    : 'text-slate-400 border-transparent hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={currentMeta.onCta}
          disabled={activeTab !== 'units' && units.length === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-teal-400 rounded-lg hover:bg-teal-300 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
        >
          {activeTab === 'visitors' || activeTab === 'overview' ? (
            <UserPlus className="w-3.5 h-3.5" />
          ) : (
            <Plus className="w-3.5 h-3.5" />
          )}
          {currentMeta.ctaLabel}
        </button>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden bg-slate-900 border-b border-slate-800 px-6 py-3 flex flex-wrap gap-2 no-print"
        >
          {visibleNavItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-800 text-teal-400'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      )}

      {/* Workspace Control Strip (Breadcrumb + Perspective Toggle + Account) */}
      <div className="border-b border-slate-800/80 bg-slate-950/50 no-print">
        <div className="max-w-[1440px] w-full mx-auto px-6 lg:px-10 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400">
              {isResidentMode && residentUnit
                ? `Resident Portal · Unit ${residentUnit.unitNumber}`
                : 'Concierge Desk'}
            </span>
            <span className="text-slate-600" aria-hidden="true">
              /
            </span>
            <h1 className="font-display font-semibold text-slate-100 text-sm">
              {currentMeta.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => void handleWorkspaceModeSwitch('manager')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  workspaceMode === 'manager'
                    ? 'bg-slate-800 text-slate-50'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                Manager Desk
              </button>
              <button
                type="button"
                onClick={() => void handleWorkspaceModeSwitch('resident')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  workspaceMode === 'resident'
                    ? 'bg-slate-800 text-slate-50'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                Resident Portal
              </button>
            </div>

            {isResidentMode && units.length > 0 && (
              <select
                aria-label="Select resident unit"
                value={selectedResidentUnitId}
                onChange={(e) => setSelectedResidentUnitId(e.target.value)}
                className="h-8 px-2.5 text-xs bg-slate-900 text-slate-100 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400/25"
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    Unit {u.unitNumber} · {u.residentName}
                  </option>
                ))}
              </select>
            )}

            <div className="flex items-center gap-2 pl-2 border-l border-slate-800">
              <span className="text-xs text-slate-400 hidden lg:inline truncate max-w-[180px]">
                {profile?.displayName || user.displayName || user.email}
              </span>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                title="Sign out"
                aria-label="Sign out"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-slate-50 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 lg:px-10 py-6 lg:py-8 space-y-5">
        {bannerError && (
          <div className="p-3.5 bg-rose-950/60 border border-rose-800 rounded-xl flex items-center justify-between gap-4 text-xs text-rose-200">
            <span>{bannerError}</span>
            <button
              type="button"
              onClick={() => setBannerError(null)}
              className="font-semibold hover:underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeTab === 'overview' && (
          <OverviewView
            units={isResidentMode && residentUnit ? [residentUnit] : units}
            visitors={visibleVisitors}
            fees={visibleFees}
            loading={dataLoading || isSeeding}
            onNavigate={(tab) => setActiveTab(tab)}
            onOpenLogVisitor={() => setShowLogVisitorModal(true)}
            onInspectPass={(v) => setInspectedVisitor(v)}
            onQuickCheckIn={handleVisitorCheckIn}
            onQuickCheckOut={handleVisitorCheckOut}
            onSelectFee={(f) => setSelectedFee(f)}
            onSeedSampleData={handleSeedSampleData}
            isSeeding={isSeeding}
          />
        )}

        {activeTab === 'visitors' && (
          <VisitorLogView
            visitors={visibleVisitors}
            loading={dataLoading || isSeeding}
            isResidentMode={isResidentMode}
            onOpenLogVisitor={() => setShowLogVisitorModal(true)}
            onInspectPass={(v) => setInspectedVisitor(v)}
            onCheckIn={handleVisitorCheckIn}
            onCheckOut={handleVisitorCheckOut}
            onDeleteVisitor={async (v) =>
              setPendingDelete({
                type: 'visitor',
                id: v.id,
                label: `visitor entry for ${v.visitorName}`,
              })
            }
          />
        )}

        {activeTab === 'fees' && (
          <MaintenanceFeesView
            fees={visibleFees}
            loading={dataLoading || isSeeding}
            isResidentMode={isResidentMode}
            onOpenNewInvoice={() => setShowInvoiceModal(true)}
            onSelectFee={(f) => setSelectedFee(f)}
            onDeleteFee={async (f) =>
              setPendingDelete({
                type: 'fee',
                id: f.id,
                label: `invoice for Unit ${f.unitNumber} (${f.billingPeriod})`,
              })
            }
          />
        )}

        {activeTab === 'units' && !isResidentMode && (
          <UnitsDirectoryView
            units={units}
            visitors={visitors}
            fees={fees}
            loading={dataLoading || isSeeding}
            onAddUnit={() => {
              setEditingUnit(null);
              setShowUnitModal(true);
            }}
            onEditUnit={(u) => {
              setEditingUnit(u);
              setShowUnitModal(true);
            }}
            onDeleteUnit={async (u) =>
              setPendingDelete({
                type: 'unit',
                id: u.id,
                label: `Unit ${u.unitNumber}`,
              })
            }
          />
        )}
      </main>

      {/* Modals */}
      {showLogVisitorModal && (
        <LogVisitorModal
          ownerUid={user.uid}
          units={isResidentMode && residentUnit ? [residentUnit] : units}
          defaultUnitId={isResidentMode ? residentUnit?.id : undefined}
          onClose={() => setShowLogVisitorModal(false)}
        />
      )}

      {inspectedVisitor && (
        <VisitorPassModal
          visitor={inspectedVisitor}
          onClose={() => setInspectedVisitor(null)}
          onCheckIn={isResidentMode ? undefined : handleVisitorCheckIn}
          onCheckOut={isResidentMode ? undefined : handleVisitorCheckOut}
          isUpdating={isMutating}
        />
      )}

      {showInvoiceModal && (
        <FeeInvoiceModal
          ownerUid={user.uid}
          units={units}
          existingFees={fees}
          onClose={() => setShowInvoiceModal(false)}
        />
      )}

      {selectedFee && (
        <RecordPaymentModal
          fee={selectedFee}
          onClose={() => setSelectedFee(null)}
        />
      )}

      {showUnitModal && (
        <UnitModal
          ownerUid={user.uid}
          unit={editingUnit}
          onClose={() => {
            setShowUnitModal(false);
            setEditingUnit(null);
          }}
        />
      )}

      {pendingDelete && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-delete-title"
            className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-xl shadow-2xl p-6 space-y-4 text-slate-100"
          >
            <h2 id="confirm-delete-title" className="font-display text-base font-semibold text-slate-50">
              Confirm Removal
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Permanently remove <span className="font-semibold text-slate-50">{pendingDelete.label}</span> from the registry? This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={isMutating}
                onClick={() => setPendingDelete(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-300 bg-slate-900 border border-slate-700 rounded-lg hover:bg-slate-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isMutating}
                onClick={() => void handleConfirmDelete()}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-rose-600 rounded-lg hover:bg-rose-500 disabled:opacity-60 transition-colors"
              >
                {isMutating ? 'Removing...' : 'Remove Record'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <HillsideResidencesApp />
    </ErrorBoundary>
  );
}
