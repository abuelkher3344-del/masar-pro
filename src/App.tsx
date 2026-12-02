import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  Award,
  Car,
  ChevronDown,
  Globe,
  MapPin,
  MessageSquare,
  ShoppingBag,
  Store,
  X,
} from 'lucide-react';
import {
  ArabCity,
  ArabCountry,
  CartItem,
  MaintenanceAlert,
  RedeemedVoucher,
  RewardMission,
  RewardVoucher,
  SparePart,
  TabId,
  Vehicle,
  WorkshopBooking,
} from './types';
import { ARAB_COUNTRIES } from './data/arabCountries';
import { INITIAL_ALERTS, INITIAL_MISSIONS, INITIAL_VEHICLES } from './data/mockData';
import { MasarLogo } from './components/MasarLogo';
import { DashboardView } from './components/DashboardView';
import { WorkshopsMapView } from './components/WorkshopsMapView';
import { DiagnosticsView } from './components/DiagnosticsView';
import { StoreView } from './components/StoreView';
import { ExpertsView } from './components/ExpertsView';
import { RewardsView } from './components/RewardsView';
import { CartDrawer } from './components/CartDrawer';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

const STORAGE_KEY = 'masar_app_state_2027_v2';

interface PersistedState {
  countryCode: string;
  cityId: string;
  vehicles: Vehicle[];
  activeVehicleId: string;
  alerts: MaintenanceAlert[];
  bookings: WorkshopBooking[];
  rewardPoints: number;
  missions: RewardMission[];
  redeemedVouchers: RedeemedVoucher[];
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      const validCountry =
        ARAB_COUNTRIES.find((c) => c.code === parsed.countryCode) || ARAB_COUNTRIES[0];
      const validCity =
        validCountry.cities.find((ct) => ct.id === parsed.cityId) || validCountry.cities[0];
      return {
        countryCode: validCountry.code,
        cityId: validCity.id,
        vehicles: parsed.vehicles && parsed.vehicles.length > 0 ? parsed.vehicles : INITIAL_VEHICLES,
        activeVehicleId: parsed.activeVehicleId || INITIAL_VEHICLES[0].id,
        alerts: parsed.alerts && parsed.alerts.length > 0 ? parsed.alerts : INITIAL_ALERTS,
        bookings: parsed.bookings ?? [],
        rewardPoints: typeof parsed.rewardPoints === 'number' ? parsed.rewardPoints : 1240,
        missions: parsed.missions && parsed.missions.length > 0 ? parsed.missions : INITIAL_MISSIONS,
        redeemedVouchers: parsed.redeemedVouchers ?? [],
      };
    }
  } catch {
    // Ignore storage parse error
  }
  return {
    countryCode: ARAB_COUNTRIES[0].code,
    cityId: ARAB_COUNTRIES[0].cities[0].id,
    vehicles: INITIAL_VEHICLES,
    activeVehicleId: INITIAL_VEHICLES[0].id,
    alerts: INITIAL_ALERTS,
    bookings: [],
    rewardPoints: 1240,
    missions: INITIAL_MISSIONS,
    redeemedVouchers: [],
  };
}

const DESKTOP_NAV: { id: TabId; label: string }[] = [
  { id: 'dashboard', label: 'الرئيسية' },
  { id: 'workshops', label: 'المراكز' },
  { id: 'diagnostics', label: 'التقارير' },
  { id: 'store', label: 'المتجر' },
  { id: 'experts', label: 'الخبراء' },
];

const MOBILE_TABS: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'مركبتي', icon: Car },
  { id: 'workshops', label: 'المراكز', icon: MapPin },
  { id: 'diagnostics', label: 'التقارير', icon: Activity },
  { id: 'store', label: 'المتجر', icon: Store },
  { id: 'experts', label: 'الخبراء', icon: MessageSquare },
];

export default function App() {
  const [persisted, setPersisted] = useState<PersistedState>(() => loadInitialState());
  const [activeTab, setActiveTab] = useState<TabId>(() => {
    if (typeof window !== 'undefined') {
      const param = new URLSearchParams(window.location.search).get('tab');
      if (
        param === 'dashboard' ||
        param === 'workshops' ||
        param === 'diagnostics' ||
        param === 'store' ||
        param === 'experts' ||
        param === 'rewards'
      ) {
        return param;
      }
    }
    return 'dashboard';
  });
  const [prefillService, setPrefillService] = useState<string | undefined>(undefined);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [countryModalOpen, setCountryModalOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  // Sync state to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
    } catch {
      // Ignore quota errors
    }
  }, [persisted]);

  // Listen to Google Maps Platform Demo Key quota event
  useEffect(() => {
    const handler = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  const activeCountry: ArabCountry = useMemo(
    () => ARAB_COUNTRIES.find((c) => c.code === persisted.countryCode) || ARAB_COUNTRIES[0],
    [persisted.countryCode]
  );

  const activeCity: ArabCity = useMemo(
    () => activeCountry.cities.find((ct) => ct.id === persisted.cityId) || activeCountry.cities[0],
    [activeCountry, persisted.cityId]
  );

  const activeVehicle: Vehicle = useMemo(
    () =>
      persisted.vehicles.find((v) => v.id === persisted.activeVehicleId) || persisted.vehicles[0],
    [persisted.vehicles, persisted.activeVehicleId]
  );

  const totalCartItems = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const completeMission = (missionId: string) => {
    setPersisted((prev) => {
      const target = prev.missions.find((m) => m.id === missionId);
      if (!target || target.completed) return prev;
      return {
        ...prev,
        rewardPoints: prev.rewardPoints + target.points,
        missions: prev.missions.map((m) => (m.id === missionId ? { ...m, completed: true } : m)),
      };
    });
  };

  const handleNavigate = (tab: TabId, serviceHint?: string) => {
    setPrefillService(serviceHint);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectCountry = (country: ArabCountry) => {
    setPersisted((prev) => ({
      ...prev,
      countryCode: country.code,
      cityId: country.cities[0].id,
    }));
    setCountryModalOpen(false);
    setCountrySearch('');
  };

  const handleSelectCity = (city: ArabCity) => {
    setPersisted((prev) => ({
      ...prev,
      cityId: city.id,
    }));
  };

  const handleAddVehicle = (vehicle: Vehicle) => {
    const starterAlert: MaintenanceAlert = {
      id: `alt-${Date.now()}`,
      vehicleId: vehicle.id,
      title: `صيانة دورية مقبلة (${vehicle.nextServiceKm.toLocaleString('en-US')} كم)`,
      category: 'الصيانة الدورية',
      dueLabel: 'متبقي 10,000 كم',
      remainingKm: 10000,
      severity: 'nominal',
      reminderEnabled: true,
      completed: false,
      rewardPoints: 150,
      recommendedService: 'صيانة دورية وتغيير زيت وفلاتر',
    };
    setPersisted((prev) => ({
      ...prev,
      vehicles: [...prev.vehicles, vehicle],
      activeVehicleId: vehicle.id,
      alerts: [starterAlert, ...prev.alerts],
      rewardPoints: prev.rewardPoints + 100,
    }));
  };

  const handleUpdateOdometer = (vehicleId: string, newKm: number) => {
    setPersisted((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) => (v.id === vehicleId ? { ...v, odometerKm: newKm } : v)),
      rewardPoints: prev.rewardPoints + 25,
    }));
  };

  const handleToggleReminder = (alertId: string) => {
    setPersisted((prev) => ({
      ...prev,
      alerts: prev.alerts.map((a) =>
        a.id === alertId ? { ...a, reminderEnabled: !a.reminderEnabled } : a
      ),
    }));
  };

  const handleCompleteAlert = (alertId: string) => {
    setPersisted((prev) => {
      const target = prev.alerts.find((a) => a.id === alertId);
      if (!target || target.completed) return prev;
      return {
        ...prev,
        rewardPoints: prev.rewardPoints + target.rewardPoints,
        alerts: prev.alerts.map((a) => (a.id === alertId ? { ...a, completed: true } : a)),
      };
    });
  };

  const handleCreateBooking = (booking: WorkshopBooking) => {
    setPersisted((prev) => ({
      ...prev,
      bookings: [booking, ...prev.bookings],
      rewardPoints: prev.rewardPoints + 200,
    }));
    completeMission('mis-3');
  };

  const handleAddToCart = (part: SparePart) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.part.id === part.id);
      if (existing) {
        return prev.map((item) =>
          item.part.id === part.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { part, quantity: 1, includeInstallation: false }];
    });
  };

  const handleUpdateCartQty = (partId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.part.id === partId ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleToggleCartInstall = (partId: string) => {
    setCart((prev) =>
      prev.map((item) =>
        item.part.id === partId
          ? { ...item, includeInstallation: !item.includeInstallation }
          : item
      )
    );
  };

  const handleRemoveCartItem = (partId: string) => {
    setCart((prev) => prev.filter((item) => item.part.id !== partId));
  };

  const handleCheckoutComplete = (voucherCodeUsed?: string, totalSar = 0) => {
    const earned = Math.max(40, Math.round(totalSar * 0.25));
    setCart([]);
    setPersisted((prev) => ({
      ...prev,
      rewardPoints: prev.rewardPoints + earned,
      redeemedVouchers: voucherCodeUsed
        ? prev.redeemedVouchers.map((v) =>
            v.code === voucherCodeUsed ? { ...v, used: true } : v
          )
        : prev.redeemedVouchers,
    }));
  };

  const handleRedeemVoucher = (voucher: RewardVoucher) => {
    setPersisted((prev) => {
      if (prev.rewardPoints < voucher.pointsCost) return prev;
      const newRedeemed: RedeemedVoucher = {
        id: `rv-${Date.now()}`,
        voucherId: voucher.id,
        title: voucher.title,
        code: `${voucher.codePrefix}-${Math.floor(1000 + Math.random() * 9000)}`,
        discountPercent: voucher.discountPercent,
        discountSar: voucher.discountSar,
        redeemedAt: new Date().toLocaleDateString('ar-EG'),
        used: false,
      };
      return {
        ...prev,
        rewardPoints: prev.rewardPoints - voucher.pointsCost,
        redeemedVouchers: [newRedeemed, ...prev.redeemedVouchers],
      };
    });
  };

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return ARAB_COUNTRIES;
    return ARAB_COUNTRIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.cities.some((ct) => ct.name.toLowerCase().includes(q))
    );
  }, [countrySearch]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-slate-900">
      {/* Google Maps Platform Demo Key Quota Banner (Section 8 Case A) */}
      {quotaExceeded && (
        <div
          dir="ltr"
          className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm"
        >
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Clean 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/90 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-13 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded-lg"
            aria-label="العودة إلى الرئيسية"
          >
            <MasarLogo compact={false} />
          </button>

          {/* Zone 2: 5 Concise Single-Line Navigation Links */}
          <nav
            aria-label="التنقل الرئيسي"
            className="hidden md:flex items-center gap-7 text-sm font-semibold text-slate-600"
          >
            {DESKTOP_NAV.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    isActive
                      ? 'text-slate-950 border-amber-500'
                      : 'border-transparent hover:text-slate-950 hover:border-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => handleNavigate('workshops')}
              className="px-4 py-2 rounded-xl bg-slate-950 hover:bg-amber-600 text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0"
            >
              حجز فوري
            </button>
          </div>
        </div>
      </header>

      {/* Workspace Context Bar (Country / Vehicle / Rewards / Cart — outside Header) */}
      <div className="bg-white border-b border-slate-200/70 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setCountryModalOpen(true)}
              className="inline-flex items-center gap-1.5 text-slate-700 hover:text-slate-950 font-semibold transition-colors whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5 text-amber-600" />
              <span>
                {activeCountry.name} · {activeCity.name}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
              /
            </span>

            <button
              type="button"
              onClick={() => handleNavigate('dashboard')}
              className="hidden sm:inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-950 font-medium whitespace-nowrap"
            >
              <span>
                {activeVehicle.make} {activeVehicle.model} {activeVehicle.year}
              </span>
              <span className="text-slate-400 tabular-nums">({activeVehicle.healthScore}%)</span>
            </button>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <PWAInstallButton variant="toolbar" />

            <button
              type="button"
              onClick={() => handleNavigate('rewards')}
              className={`inline-flex items-center gap-1.5 font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'rewards' ? 'text-amber-700' : 'text-slate-700 hover:text-amber-700'
              }`}
            >
              <Award className="w-3.5 h-3.5 text-amber-600" />
              <span className="hidden sm:inline">المكافآت</span>
              <span className="font-mono tabular-nums text-amber-700">
                {persisted.rewardPoints.toLocaleString('en-US')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-slate-950 transition-colors whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-slate-600" />
              <span className="hidden sm:inline">السلة</span>
              <span className="font-mono tabular-nums text-slate-950">({totalCartItems})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Canvas */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 md:pb-14">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        >
          {activeTab === 'dashboard' && (
            <DashboardView
              country={activeCountry}
              vehicles={persisted.vehicles}
              activeVehicle={activeVehicle}
              alerts={persisted.alerts}
              bookings={persisted.bookings}
              rewardPoints={persisted.rewardPoints}
              onSelectVehicle={(id) => setPersisted((prev) => ({ ...prev, activeVehicleId: id }))}
              onAddVehicle={handleAddVehicle}
              onUpdateOdometer={handleUpdateOdometer}
              onToggleReminder={handleToggleReminder}
              onCompleteAlert={handleCompleteAlert}
              onNavigate={handleNavigate}
            />
          )}

          {activeTab === 'workshops' && (
            <WorkshopsMapView
              country={activeCountry}
              activeCity={activeCity}
              onSelectCity={handleSelectCity}
              activeVehicle={activeVehicle}
              prefillService={prefillService}
              onCreateBooking={handleCreateBooking}
            />
          )}

          {activeTab === 'diagnostics' && (
            <DiagnosticsView
              vehicle={activeVehicle}
              country={activeCountry}
              onScanComplete={() => completeMission('mis-2')}
              onNavigate={handleNavigate}
            />
          )}

          {activeTab === 'store' && (
            <StoreView
              country={activeCountry}
              activeVehicle={activeVehicle}
              cartCount={totalCartItems}
              onAddToCart={handleAddToCart}
              onOpenCart={() => setCartOpen(true)}
            />
          )}

          {activeTab === 'experts' && (
            <ExpertsView
              activeVehicle={activeVehicle}
              country={activeCountry}
              onConsultationSent={() => completeMission('mis-4')}
              onNavigate={handleNavigate}
            />
          )}

          {activeTab === 'rewards' && (
            <RewardsView
              points={persisted.rewardPoints}
              missions={persisted.missions}
              redeemedVouchers={persisted.redeemedVouchers}
              onRedeemVoucher={handleRedeemVoucher}
              onNavigate={handleNavigate}
            />
          )}
        </motion.div>
      </main>

      {/* Quiet Editorial Footer (Desktop) */}
      <footer className="hidden md:block border-t border-slate-200 bg-white no-print">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-3">
            <MasarLogo compact />
            <span aria-hidden="true">·</span>
            <span>إصدار 2027 · رفيق السائق وصيانة السيارات في العالم العربي</span>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setCountryModalOpen(true)}
              className="hover:text-slate-950 transition-colors"
            >
              تغيير الدولة العربية ({activeCountry.name})
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('rewards')}
              className="hover:text-slate-950 transition-colors"
            >
              برنامج المكافآت
            </button>
            <span>تطبيق ويب تقدمي PWA لـ Android وiOS</span>
          </div>
        </div>
      </footer>

      <OfflineIndicator />

      {/* Mobile Fixed Thumb-Zone Bottom Tab Bar (Compact 60px) */}
      <nav
        aria-label="التنقل السفلي"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe no-print"
      >
        <div className="grid grid-cols-5 items-center h-[60px]">
          {MOBILE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleNavigate(tab.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active ? 'text-amber-700 font-bold' : 'text-slate-500'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'text-amber-600' : 'text-slate-500'}`} />
                <span className="text-[10px] leading-tight whitespace-nowrap">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Arab Country Selector Modal */}
      {countryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-xl w-full border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[82vh]">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-amber-600" />
                <h2 className="font-display text-base font-bold text-slate-950">
                  اختر دولتك العربية
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCountryModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-900"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 border-b border-slate-100">
              <input
                type="text"
                value={countrySearch}
                onChange={(e) => setCountrySearch(e.target.value)}
                placeholder="ابحث باسم الدولة أو المدينة (مثال: الرياض، دبي، القاهرة، الدوحة...)"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-950 focus:bg-white focus:border-slate-950 focus:outline-none"
              />
            </div>

            <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {filteredCountries.map((country) => {
                const isSelected = country.code === activeCountry.code;
                return (
                  <button
                    key={country.code}
                    type="button"
                    onClick={() => handleSelectCountry(country)}
                    className={`p-3.5 rounded-2xl border text-right transition-colors space-y-1 ${
                      isSelected
                        ? 'border-slate-950 bg-slate-950 text-white'
                        : 'border-slate-200 bg-white hover:border-amber-400 text-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold">{country.name}</span>
                      <span
                        className={`font-mono text-[11px] font-semibold ${
                          isSelected ? 'text-amber-400' : 'text-slate-500'
                        }`}
                      >
                        {country.currencySymbol}
                      </span>
                    </div>
                    <p
                      className={`text-[11px] truncate ${
                        isSelected ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {country.cities.map((ct) => ct.name).join(' · ')}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Shopping Cart Drawer */}
      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        country={activeCountry}
        vouchers={persisted.redeemedVouchers}
        onUpdateQty={handleUpdateCartQty}
        onToggleInstall={handleToggleCartInstall}
        onRemoveItem={handleRemoveCartItem}
        onCheckoutComplete={handleCheckoutComplete}
      />
    </div>
  );
}
