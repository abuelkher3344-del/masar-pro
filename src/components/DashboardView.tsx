import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  BellOff,
  Calendar,
  Car,
  Check,
  ChevronLeft,
  Gauge,
  MapPin,
  MessageSquare,
  Plus,
  ShieldCheck,
  Sparkles,
  Store,
  Wrench,
  X,
} from 'lucide-react';
import {
  ArabCountry,
  DrivetrainType,
  MaintenanceAlert,
  TabId,
  Vehicle,
  WorkshopBooking,
} from '../types';
import { formatCurrency } from '../data/arabCountries';
import { ASSET_IMAGES } from '../data/mockData';
import { PWAInstallButton } from './PWAInstallButton';

interface DashboardViewProps {
  country: ArabCountry;
  vehicles: Vehicle[];
  activeVehicle: Vehicle;
  alerts: MaintenanceAlert[];
  bookings: WorkshopBooking[];
  rewardPoints: number;
  onSelectVehicle: (vehicleId: string) => void;
  onAddVehicle: (vehicle: Vehicle) => void;
  onUpdateOdometer: (vehicleId: string, newKm: number) => void;
  onToggleReminder: (alertId: string) => void;
  onCompleteAlert: (alertId: string) => void;
  onNavigate: (tab: TabId, prefillService?: string) => void;
}

const DRIVETRAIN_LABELS: Record<DrivetrainType, string> = {
  petrol: 'بنزين',
  hybrid: 'هجين (هايبرد)',
  electric: 'كهربائي بالكامل',
  diesel: 'ديزل',
};

const HealthRadialRing: React.FC<{ score: number }> = ({ score }) => {
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, score)) / 100) * circumference;

  return (
    <div className="relative w-20 h-20 flex items-center justify-center shrink-0">
      <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.14)"
          strokeWidth="6"
        />
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          stroke="#F59E0B"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-lg font-extrabold text-white tabular-nums leading-none">
          {score}%
        </span>
        <span className="text-[10px] text-slate-300 mt-0.5">الجاهزية</span>
      </div>
    </div>
  );
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  country,
  vehicles,
  activeVehicle,
  alerts,
  bookings,
  rewardPoints,
  onSelectVehicle,
  onAddVehicle,
  onUpdateOdometer,
  onToggleReminder,
  onCompleteAlert,
  onNavigate,
}) => {
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingOdometer, setEditingOdometer] = useState(false);
  const [odometerInput, setOdometerInput] = useState(String(activeVehicle.odometerKm));
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  // Add vehicle form state (2027 default)
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('2027');
  const [drivetrain, setDrivetrain] = useState<DrivetrainType>('petrol');
  const [plate, setPlate] = useState('');
  const [km, setKm] = useState('5000');

  const vehicleAlerts = alerts.filter((a) => a.vehicleId === activeVehicle.id);
  const urgentCount = vehicleAlerts.filter((a) => !a.completed && a.severity === 'urgent').length;
  const kmUntilService = Math.max(0, activeVehicle.nextServiceKm - activeVehicle.odometerKm);

  // Smart predictive briefing derived directly from live vehicle telemetry
  const smartBriefing = useMemo(() => {
    if (activeVehicle.drivetrain !== 'electric' && activeVehicle.oilLifePercent <= 25) {
      return {
        priority: 'أولوية صيانة ذكية',
        headline: `يُنصح بحجز تغيير الزيت والفلتر خلال ${Math.max(3, Math.round(kmUntilService / 120))} أيام`,
        detail: `انخفض العمر المتبقي لزيت المحرك إلى ${activeVehicle.oilLifePercent}% مع اقتراب صيانة ${activeVehicle.nextServiceKm.toLocaleString('en-US')} كم وموعد ${country.inspectionAuthority}.`,
        estimatedSar: 320,
        service: 'صيانة دورية وتغيير زيت وفلاتر',
        isUrgent: true,
      };
    }
    if (activeVehicle.brakePadPercent.front < 40) {
      return {
        priority: 'تنبيه أمان استباقي',
        headline: 'سماكة الفحمات الأمامية تستدعي فحصاً مبكراً',
        detail: `وصلت سماكة تيل الفرامل الأمامي إلى ${activeVehicle.brakePadPercent.front}%. الفحص المبكر يحمي الهوبات ويقلل تكلفة الاستبدال.`,
        estimatedSar: 410,
        service: 'فحص وتغيير فحمات وهوبات الفرامل',
        isUrgent: true,
      };
    }
    return {
      priority: 'تحليل الجاهزية 2027',
      headline: 'مركبتك في حالة تشغيل مثالية وجاهزة للسفر',
      detail: `جميع الحساسات الحيوية ضمن المعدل القياسي (${activeVehicle.healthScore}%)، والفحص الدوري القادم مجدول بتاريخ ${activeVehicle.nextInspectionDate}.`,
      estimatedSar: 190,
      service: 'فحص شامل قبل الفحص الدوري',
      isUrgent: false,
    };
  }, [activeVehicle, kmUntilService, country.inspectionAuthority]);

  const handleSaveOdometer = () => {
    const parsed = parseInt(odometerInput, 10);
    if (!Number.isNaN(parsed) && parsed >= 0) {
      onUpdateOdometer(activeVehicle.id, parsed);
    }
    setEditingOdometer(false);
  };

  const handleCreateVehicle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!make.trim() || !model.trim()) return;
    const odometerNum = Math.max(0, parseInt(km, 10) || 5000);
    const newVeh: Vehicle = {
      id: `veh-${Date.now()}`,
      nickname: `${make.trim()} ${model.trim()}`,
      make: make.trim(),
      model: model.trim(),
      year: parseInt(year, 10) || 2027,
      drivetrain,
      plate: plate.trim() || 'ج د ي 2027',
      vin: `MSR27${Date.now().toString().slice(-12)}`,
      odometerKm: odometerNum,
      healthScore: 98,
      nextInspectionDate: '2027-11-15',
      nextServiceKm: odometerNum + 10000,
      batteryVoltage: drivetrain === 'electric' ? 13.4 : 12.8,
      oilLifePercent: drivetrain === 'electric' ? 100 : 92,
      tirePsi: { fl: 34, fr: 34, rl: 34, rr: 34 },
      brakePadPercent: { front: 94, rear: 95 },
      coolantTempC: drivetrain === 'electric' ? 34 : 88,
    };
    onAddVehicle(newVeh);
    setMake('');
    setModel('');
    setPlate('');
    setShowAddModal(false);
  };

  const userTier =
    rewardPoints >= 2000 ? 'عضو بلاتيني' : rewardPoints >= 1000 ? 'عضو ذهبي' : 'عضو فضي';

  return (
    <div className="space-y-8">
      {/* Vehicle Garage Selector Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {vehicles.map((veh) => {
            const isActive = veh.id === activeVehicle.id;
            return (
              <button
                key={veh.id}
                type="button"
                onClick={() => {
                  onSelectVehicle(veh.id);
                  setOdometerInput(String(veh.odometerKm));
                  setEditingOdometer(false);
                }}
                className={`px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
                  isActive
                    ? 'bg-slate-950 text-white border-slate-950'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:text-slate-950'
                }`}
              >
                {veh.make} {veh.model} {veh.year}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200/80 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>إضافة مركبة 2027</span>
          </button>
        </div>

        <div className="flex items-center gap-2.5 text-xs text-slate-500">
          <span>{country.inspectionAuthority}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-slate-700">طوارئ {country.emergencyRoadside}</span>
        </div>
      </div>

      {/* Hero Split Panel — Refined 2027 Vehicle Studio & Radial Telemetry */}
      <section className="rounded-3xl bg-[#0B111E] text-white overflow-hidden border border-slate-800/90 shadow-lg shadow-slate-950/10">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Right/Start Info Column */}
          <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-7">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span className="text-amber-400 font-semibold">إصدار مِسار 2027</span>
                <span aria-hidden="true">·</span>
                <span>{DRIVETRAIN_LABELS[activeVehicle.drivetrain]}</span>
                <span aria-hidden="true">·</span>
                <span>اللوحة {activeVehicle.plate}</span>
              </div>

              <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
                {activeVehicle.make} {activeVehicle.model}{' '}
                <span className="text-amber-400 tabular-nums">{activeVehicle.year}</span>
              </h1>

              <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
                لوحة تحكم استباقية تتابع حالة مركبتك لحظياً وتتنبأ بمواعيد الصيانة و{country.inspectionAuthority} مع وصول فوري لأقرب المراكز المعتمدة في {country.name}.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('workshops')}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold transition-colors whitespace-nowrap shrink-0"
              >
                <MapPin className="w-4 h-4" />
                <span>أقرب مركز صيانة</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('diagnostics')}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <Gauge className="w-4 h-4" />
                <span>الفحص اللحظي</span>
              </button>
              <PWAInstallButton variant="hero" />
            </div>
          </div>

          {/* Left/End Visual Showcase Column */}
          <div className="lg:col-span-6 relative min-h-[250px] sm:min-h-[310px] lg:min-h-full bg-slate-900">
            {!heroImgFailed ? (
              <img
                src={activeVehicle.image || ASSET_IMAGES.heroSuv}
                alt={`${activeVehicle.make} ${activeVehicle.model} ${activeVehicle.year}`}
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover lg:absolute lg:inset-0"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-slate-800 to-slate-950 text-slate-300">
                <Car className="w-16 h-16 text-amber-400/80 mb-3" />
                <span className="font-display font-bold text-lg">
                  {activeVehicle.make} {activeVehicle.model} {activeVehicle.year}
                </span>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B111E] via-[#0B111E]/30 to-transparent lg:bg-gradient-to-l lg:from-[#0B111E] lg:via-[#0B111E]/15 lg:to-transparent" />
            <div className="absolute bottom-5 right-5 left-5 flex items-end justify-between gap-4">
              <HealthRadialRing score={activeVehicle.healthScore} />
              <div className="text-left space-y-1">
                <p className="text-xs text-slate-300 font-mono tabular-nums">{activeVehicle.vin}</p>
                <p className="text-sm font-bold text-amber-400 tabular-nums">
                  {urgentCount > 0 ? `${urgentCount} إجراء ذكي مقترح` : 'جميع الأنظمة في أفضل حالة'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Smart Predictive Maintenance Insight Strip */}
      <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-start gap-4 min-w-0">
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
              smartBriefing.isUrgent
                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
            }`}
          >
            {smartBriefing.isUrgent ? (
              <AlertTriangle className="w-5 h-5" />
            ) : (
              <ShieldCheck className="w-5 h-5" />
            )}
          </div>
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-amber-700">{smartBriefing.priority}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                التكلفة التقديرية {formatCurrency(smartBriefing.estimatedSar, country)}
              </span>
            </div>
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-950">
              {smartBriefing.headline}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {smartBriefing.detail}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('workshops', smartBriefing.service)}
          className="px-5 py-3 rounded-xl bg-slate-950 hover:bg-amber-600 text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0"
        >
          حجز هذه الخدمة الآن
        </button>
      </section>

      {/* Full-Width 4-Column Vehicle Telemetry Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>قراءة العداد الحالية</span>
            <button
              type="button"
              onClick={() => {
                setOdometerInput(String(activeVehicle.odometerKm));
                setEditingOdometer((v) => !v);
              }}
              className="text-amber-700 font-semibold hover:underline"
            >
              {editingOdometer ? 'إلغاء' : 'تحديث'}
            </button>
          </div>
          {editingOdometer ? (
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={odometerInput}
                onChange={(e) => setOdometerInput(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono tabular-nums focus:border-slate-950 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSaveOdometer}
                className="px-3 py-1.5 rounded-lg bg-slate-950 text-white text-xs font-semibold shrink-0"
              >
                حفظ
              </button>
            </div>
          ) : (
            <div className="font-display text-2xl font-extrabold text-slate-950 tabular-nums">
              {activeVehicle.odometerKm.toLocaleString('en-US')}{' '}
              <span className="text-xs font-normal text-slate-500">كم</span>
            </div>
          )}
          <p className="text-xs text-slate-500 tabular-nums">
            الصيانة القادمة بعد {kmUntilService.toLocaleString('en-US')} كم
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 flex flex-col justify-between gap-3">
          <span className="text-xs text-slate-500">موعد الفحص الدوري 2027</span>
          <div className="font-display text-2xl font-extrabold text-slate-950 tabular-nums">
            {activeVehicle.nextInspectionDate}
          </div>
          <p className="text-xs text-amber-700 font-medium">
            {activeVehicle.id === 'veh-1' ? 'يُنصح بالفحص المبدئي قبل الموعد' : 'ساري المفعول لعام 2027'}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 flex flex-col justify-between gap-3">
          <span className="text-xs text-slate-500">
            {activeVehicle.drivetrain === 'electric' ? 'كفاءة بطارية الجهد العالي' : 'العمر المتبقي للزيت'}
          </span>
          <div className="font-display text-2xl font-extrabold text-slate-950 tabular-nums">
            {activeVehicle.oilLifePercent}%
          </div>
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full ${
                activeVehicle.oilLifePercent < 25 ? 'bg-red-600' : 'bg-emerald-600'
              }`}
              style={{ width: `${activeVehicle.oilLifePercent}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('rewards')}
          className="bg-white rounded-2xl p-5 border border-slate-200 hover:border-amber-400 transition-colors text-right flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>رصيد مكافآت مِسار</span>
            <Sparkles className="w-4 h-4 text-amber-600" />
          </div>
          <div className="font-display text-2xl font-extrabold text-slate-950 tabular-nums">
            {rewardPoints.toLocaleString('en-US')}{' '}
            <span className="text-xs font-normal text-slate-500">نقطة</span>
          </div>
          <p className="text-xs text-amber-700 font-semibold">
            {userTier} · استبدل بخصومات فورية
          </p>
        </button>
      </section>

      {/* Main Content Split: Smart Periodic Alerts (8 cols) + Active Bookings & Quick Ecosystem (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Smart Alerts Timeline */}
        <section className="lg:col-span-8 bg-white rounded-3xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-950">
                التنبيهات الذكية للصيانة والفحص الدوري
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                مخصّصة لمركبتك ({activeVehicle.make} {activeVehicle.model} {activeVehicle.year}) وفق المسافة وجدول المصنع
              </p>
            </div>
            <span className="text-xs font-medium text-slate-500 tabular-nums">
              {vehicleAlerts.filter((a) => !a.completed).length} موعد قادم
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {vehicleAlerts.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <ShieldCheck className="w-8 h-8 text-emerald-600 mx-auto" />
                <p className="text-sm font-semibold text-slate-900">لا توجد تنبيهات معلقة لهذه المركبة</p>
                <p className="text-xs text-slate-500">جميع مواعيد الصيانة الدورية والفحص لعام 2027 محدثة بالكامل.</p>
              </div>
            ) : (
              vehicleAlerts.map((alert) => {
                const severityColor = alert.completed
                  ? 'text-emerald-700'
                  : alert.severity === 'urgent'
                  ? 'text-red-600'
                  : alert.severity === 'upcoming'
                  ? 'text-amber-700'
                  : 'text-slate-600';

                const severityText = alert.completed
                  ? 'مكتمل'
                  : alert.severity === 'urgent'
                  ? 'أولوية عاجلة'
                  : alert.severity === 'upcoming'
                  ? 'موعد قريب'
                  : 'مجدول';

                return (
                  <div
                    key={alert.id}
                    className={`p-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                      alert.completed ? 'bg-slate-50/70 opacity-75' : 'hover:bg-slate-50/60'
                    }`}
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className={`font-semibold ${severityColor}`}>{severityText}</span>
                        <span aria-hidden="true">·</span>
                        <span>{alert.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-slate-700">{alert.dueLabel}</span>
                      </div>
                      <h3
                        className={`text-sm sm:text-base font-bold ${
                          alert.completed ? 'line-through text-slate-500' : 'text-slate-950'
                        }`}
                      >
                        {alert.title}
                      </h3>
                      <p className="text-xs text-slate-500">
                        مكافأة الإنجاز في الموعد: +{alert.rewardPoints} نقطة مِسار
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleReminder(alert.id)}
                        className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border transition-colors ${
                          alert.reminderEnabled
                            ? 'border-amber-300 bg-amber-50 text-amber-700'
                            : 'border-slate-200 bg-white text-slate-400 hover:text-slate-700'
                        }`}
                        title={alert.reminderEnabled ? 'التنبيه الذكي مفعّل' : 'تفعيل التنبيه الذكي'}
                        aria-label="تبديل التنبيه"
                      >
                        {alert.reminderEnabled ? (
                          <Bell className="w-4 h-4" />
                        ) : (
                          <BellOff className="w-4 h-4" />
                        )}
                      </button>

                      {!alert.completed && (
                        <>
                          <button
                            type="button"
                            onClick={() => onNavigate('workshops', alert.recommendedService)}
                            className="px-3.5 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                          >
                            احجز ورشة
                          </button>
                          <button
                            type="button"
                            onClick={() => onCompleteAlert(alert.id)}
                            className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 hover:border-emerald-500 hover:text-emerald-700 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>تم</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Side Column: Active Bookings & Quick Ecosystem Shortcuts */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-950">حجوزاتي الفورية</h2>
              <button
                type="button"
                onClick={() => onNavigate('workshops')}
                className="text-xs font-semibold text-amber-700 hover:underline whitespace-nowrap"
              >
                حجز جديد
              </button>
            </div>

            {bookings.length === 0 ? (
              <div className="py-6 text-center space-y-3 border-t border-slate-100">
                <Calendar className="w-7 h-7 text-slate-300 mx-auto" />
                <p className="text-xs text-slate-500 leading-relaxed">
                  لا توجد حجوزات نشطة حالياً. حدد أقرب مركز صيانة معتمد واحجز موعدك خلال ثوانٍ.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('workshops')}
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-semibold transition-colors"
                >
                  استعراض المراكز القريبة
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {bookings.slice(0, 3).map((b) => (
                  <div key={b.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-amber-700 tabular-nums">
                        {b.code}
                      </span>
                      <span className="text-emerald-700 font-semibold">مؤكد</span>
                    </div>
                    <p className="text-sm font-bold text-slate-950 truncate">{b.workshopName}</p>
                    <p className="text-xs text-slate-600">{b.serviceType}</p>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums pt-0.5">
                      <span>
                        {b.date} · {b.timeSlot}
                      </span>
                      <span className="font-semibold text-slate-800">
                        {formatCurrency(b.estimatedSar, country)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Direct Smart Shortcuts */}
          <div className="bg-white rounded-3xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
            <button
              type="button"
              onClick={() => onNavigate('diagnostics')}
              className="w-full p-4.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors text-right"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-900 flex items-center justify-center shrink-0">
                  <Activity className="w-4 h-4" />
                </div>
                <div className="space-y-0.5 min-w-0">
                  <p className="text-sm font-bold text-slate-950">الفحص الفني اللحظي OBD-II</p>
                  <p className="text-xs text-slate-500 truncate">
                    فحص الحساسات الستة وجاهزية 2027
                  </p>
                </div>
              </div>
              <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('store')}
              className="w-full p-4.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors text-right"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-900 flex items-center justify-center shrink-0">
                  <Store className="w-4 h-4" />
                </div>
                <div className="space-y-0.5 min-w-0">
                  <p className="text-sm font-bold text-slate-950">متجر قطع الغيار الأصلية</p>
                  <p className="text-xs text-slate-500 truncate">
                    متوافق مع {activeVehicle.make} {activeVehicle.model}
                  </p>
                </div>
              </div>
              <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('experts')}
              className="w-full p-4.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors text-right"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-900 flex items-center justify-center shrink-0">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div className="space-y-0.5 min-w-0">
                  <p className="text-sm font-bold text-slate-950">استشارة فورية مع خبير معتمد</p>
                  <p className="text-xs text-slate-500 truncate">
                    تواصل مباشر مع مهندسي تشخيص أعطال
                  </p>
                </div>
              </div>
              <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          </div>
        </aside>
      </div>

      {/* Add Vehicle Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-amber-600" />
                <h3 className="font-display text-base font-bold text-slate-950">
                  إضافة مركبة جديدة إلى مرآبك
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-900"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateVehicle} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">الشركة المصنّعة</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: لكزس، تويوتا، مرسيدس"
                    value={make}
                    onChange={(e) => setMake(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-slate-950 focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">الطراز</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: لاندكروزر، E300"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-slate-950 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">سنة الصنع</label>
                  <input
                    type="number"
                    min="1995"
                    max="2028"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-mono tabular-nums focus:border-slate-950 focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">نوع المحرك</label>
                  <select
                    value={drivetrain}
                    onChange={(e) => setDrivetrain(e.target.value as DrivetrainType)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:border-slate-950 focus:outline-none"
                  >
                    <option value="petrol">بنزين</option>
                    <option value="hybrid">هجين (هايبرد)</option>
                    <option value="electric">كهربائي</option>
                    <option value="diesel">ديزل</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">رقم اللوحة</label>
                  <input
                    type="text"
                    placeholder="مثال: أ ب ج 2027"
                    value={plate}
                    onChange={(e) => setPlate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-slate-950 focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">العداد الحالي (كم)</label>
                  <input
                    type="number"
                    min="0"
                    value={km}
                    onChange={(e) => setKm(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-mono tabular-nums focus:border-slate-950 focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-semibold"
                >
                  حفظ المركبة وتخصيص التجربة
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
