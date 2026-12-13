import { useState } from 'react';
import { ArrowUpRight, Building2, KeyRound, Receipt, ShieldCheck } from 'lucide-react';

interface SignInViewProps {
  onSignIn: () => Promise<void>;
  errorMessage: string | null;
  isSigningIn: boolean;
}

export function SignInView({ onSignIn, errorMessage, isSigningIn }: SignInViewProps) {
  const [imageError, setImageError] = useState(false);

  return (
    <div className="min-h-screen bg-[#090E1A] text-slate-100 flex flex-col">
      <header className="w-full border-b border-slate-800/90 bg-[#090E1A]/95 px-6 lg:px-12 py-4 flex items-center justify-between gap-8">
        <span className="font-display text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0">
          Hillside Residences
        </span>
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400">
          <a href="#visitor-desk" className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0">
            Visitor Desk
          </a>
          <a href="#maintenance-ledger" className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0">
            Maintenance Ledger
          </a>
          <a href="#unit-directory" className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0">
            Unit Directory
          </a>
        </nav>
        <button
          type="button"
          onClick={() => void onSignIn()}
          disabled={isSigningIn}
          className="px-4 py-2 text-xs font-semibold text-slate-950 bg-teal-400 rounded-lg hover:bg-teal-300 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
        >
          {isSigningIn ? 'Signing In...' : 'Sign In'}
        </button>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 lg:px-12 py-10 lg:py-14 flex flex-col justify-between gap-10">
        {/* Top Editorial Hero + Architectural Visual Frame */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center py-4">
            <p className="text-xs font-medium tracking-wide text-teal-400 mb-3">
              Concierge Desk &amp; Financial Operations
            </p>
            <h1
              className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-50 leading-[1.08] max-w-xl"
              style={{ textWrap: 'balance' }}
            >
              Building access and maintenance dues, unified.
            </h1>
            <p className="mt-5 text-base text-slate-300 leading-relaxed max-w-lg">
              Manage lobby arrivals, issue digital visitor passes, and run monthly HOA maintenance billing from a single high-contrast operations console.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => void onSignIn()}
                disabled={isSigningIn}
                className="inline-flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-semibold text-slate-950 bg-teal-400 rounded-lg hover:bg-teal-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-400 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#0F172A"
                    d="M12 10.2v3.9h5.4c-.2 1.2-1.4 3.6-5.4 3.6-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.2 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z"
                  />
                </svg>
                {isSigningIn ? 'Connecting Account...' : 'Sign in with Google'}
                <ArrowUpRight className="w-4 h-4" />
              </button>
              <span className="text-xs text-slate-400">
                Property Manager &amp; Resident Portal Access
              </span>
            </div>

            {errorMessage && (
              <div className="mt-5 p-3.5 bg-rose-950/60 border border-rose-800 rounded-lg text-sm text-rose-200 max-w-lg">
                {errorMessage}
              </div>
            )}
          </div>

          <div className="lg:col-span-6 flex items-stretch">
            <div className="relative w-full min-h-[340px] lg:min-h-[460px] rounded-2xl overflow-hidden border border-slate-800 bg-slate-900">
              {!imageError ? (
                <img
                  src="/src/assets/images/belmont_lobby_architecture_1796099055647.jpg"
                  alt="Hillside Residences architectural lobby and concierge desk"
                  referrerPolicy="no-referrer"
                  onError={() => setImageError(true)}
                  className="w-full h-full object-cover brightness-90"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-slate-900 to-slate-950 flex flex-col items-center justify-center p-8 text-center">
                  <Building2 className="w-12 h-12 text-teal-400 mb-3" />
                  <p className="font-display text-lg font-semibold text-slate-100">
                    Hillside Residences
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Front Desk &amp; Property Ledger
                  </p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#090E1A]/95 via-[#090E1A]/55 to-transparent p-6 sm:p-8">
                <p className="font-display text-base font-semibold text-slate-50">
                  Hillside Residences Concierge Desk
                </p>
                <p className="text-xs text-slate-300 mt-1">
                  North Wing &amp; South Tower · 24/7 Visitor Registry &amp; Assessment Ledger
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width 3-Column Operational Band */}
        <div className="grid grid-cols-1 md:grid-cols-3 bg-slate-900 border border-slate-800 rounded-xl divide-y md:divide-y-0 md:divide-x divide-slate-800">
          <div id="visitor-desk" className="p-6">
            <div className="flex items-center gap-2.5 text-slate-100 font-display font-semibold text-sm mb-2">
              <KeyRound className="w-4 h-4 text-teal-400 shrink-0" />
              01. Digital Visitor Passes
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Check in walk-ins, couriers, and contractors or approve pre-registered arrivals with printable lobby passes.
            </p>
          </div>

          <div id="maintenance-ledger" className="p-6">
            <div className="flex items-center gap-2.5 text-slate-100 font-display font-semibold text-sm mb-2">
              <Receipt className="w-4 h-4 text-teal-400 shrink-0" />
              02. Maintenance Dues &amp; Receipts
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Run monthly HOA batch invoicing across occupied apartments, record partial or full payments, and flag overdue accounts.
            </p>
          </div>

          <div id="unit-directory" className="p-6">
            <div className="flex items-center gap-2.5 text-slate-100 font-display font-semibold text-sm mb-2">
              <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0" />
              03. Unit Directory &amp; Resident Portal
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Track tower occupancy, resident contacts, active guest counts, and individual unit statements in real time.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
