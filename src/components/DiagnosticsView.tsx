import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  MessageSquare,
  Printer,
  RefreshCw,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { ArabCountry, DiagnosticSystem, TabId, Vehicle } from '../types';
import { buildDiagnosticsForVehicle } from '../data/mockData';

interface DiagnosticsViewProps {
  vehicle: Vehicle;
  country: ArabCountry;
  onScanComplete: () => void;
  onNavigate: (tab: TabId, prefillService?: string) => void;
}

const HEALTH_HISTORY = [
  { month: 'أغسطس', score: 98 },
  { month: 'سبتمبر', score: 97 },
  { month: 'أكتوبر', score: 96 },
  { month: 'نوفمبر', score: 96 },
  { month: 'ديسمبر', score: 95 },
  { month: 'يناير 27', score: 95 },
];

export const DiagnosticsView: React.FC<DiagnosticsViewProps> = ({
  vehicle,
  country,
  onScanComplete,
  onNavigate,
}) => {
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(100);
  const [lastScanTime, setLastScanTime] = useState('الآن · فحص 2027 محدث');
  const [selectedSystemId, setSelectedSystemId] = useState<string>('sys-brakes');
  const [climateMode, setClimateMode] = useState<'normal' | 'summer'>('normal');

  const simulatedVehicle: Vehicle = useMemo(() => {
    if (climateMode === 'normal') return vehicle;
    return {
      ...vehicle,
      coolantTempC: vehicle.drivetrain === 'electric' ? vehicle.coolantTempC + 5 : Math.min(102, vehicle.coolantTempC + 8),
      tirePsi: {
        fl: vehicle.tirePsi.fl + 2,
        fr: vehicle.tirePsi.fr + 2,
        rl: vehicle.tirePsi.rl + 2,
        rr: vehicle.tirePsi.rr + 2,
      },
    };
  }, [vehicle, climateMode]);

  const systems: DiagnosticSystem[] = useMemo(
    () => buildDiagnosticsForVehicle(simulatedVehicle),
    [simulatedVehicle]
  );

  const selectedSystem = systems.find((s) => s.id === selectedSystemId) || systems[0];

  const handleRunLiveScan = () => {
    if (isScanning) return;
    setIsScanning(true);
    setScanProgress(8);

    const steps = [24, 46, 68, 86, 100];
    steps.forEach((val, idx) => {
      window.setTimeout(() => {
        setScanProgress(val);
        if (val === 100) {
          setIsScanning(false);
          const now = new Date();
          setLastScanTime(
            `الآن · ${now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}`
          );
          onScanComplete();
        }
      }, (idx + 1) * 320);
    });
  };

  const statusMeta = (status: DiagnosticSystem['status']) => {
    if (status === 'critical') {
      return {
        label: 'يتطلب صيانة عاجلة',
        textClass: 'text-red-700',
        barClass: 'bg-red-600',
        Icon: ShieldAlert,
      };
    }
    if (status === 'attention') {
      return {
        label: 'يُنصح بالفحص قريباً',
        textClass: 'text-amber-700',
        barClass: 'bg-amber-500',
        Icon: AlertTriangle,
      };
    }
    return {
      label: 'سليم ومطابق',
      textClass: 'text-emerald-700',
      barClass: 'bg-emerald-600',
      Icon: CheckCircle2,
    };
  };

  const attentionCount = systems.filter((s) => s.status !== 'optimal').length;

  return (
    <div className="space-y-8">
      {/* Top Action Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-slate-500">
            {vehicle.make} {vehicle.model} {vehicle.year} ·{' '}
            <span className="font-mono tabular-nums">{vehicle.vin}</span>
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-950">
            التقرير الفني اللحظي لحالة المركبة
          </h1>
          <p className="text-sm text-slate-600">
            قراءة شاملة لأنظمة المركبة ومعايير الجاهزية لاجتياز {country.inspectionAuthority}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 no-print">
          <button
            type="button"
            onClick={handleRunLiveScan}
            disabled={isScanning}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold transition-colors whitespace-nowrap disabled:opacity-70"
          >
            <RefreshCw className={`w-4 h-4 ${isScanning ? 'animate-spin' : ''}`} />
            <span>{isScanning ? `جارٍ الفحص (${scanProgress}%)...` : 'تشغيل فحص لحظي شامل'}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة التقرير</span>
          </button>
        </div>
      </div>

      {/* Scan Progress Bar when active */}
      {isScanning && (
        <div className="bg-white rounded-2xl border border-amber-200 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
            <span>جارٍ قراءة حساسات وحدة التحكم المركزية ECU ومنظومة الأمان...</span>
            <span className="font-mono tabular-nums text-amber-700">{scanProgress}%</span>
          </div>
          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-500 transition-all duration-300"
              style={{ width: `${scanProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* Split Telemetry Schematic (5 cols) + System Breakdown Table (7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Interactive Top-Down Vehicle Telemetry Chassis Schematic */}
        <section className="lg:col-span-5 bg-[#0B111E] text-white rounded-3xl border border-slate-800 p-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-400">حالة القراءة اللحظية</p>
                <p className="text-sm font-semibold text-white mt-0.5">{lastScanTime}</p>
              </div>
              <div className="text-left">
                <p className="text-xs text-slate-400">التقييم الإجمالي</p>
                <p className="font-display text-2xl font-extrabold text-amber-400 tabular-nums">
                  {simulatedVehicle.healthScore}/100
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white/5 border border-white/10 no-print">
              <button
                type="button"
                onClick={() => setClimateMode('normal')}
                className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                  climateMode === 'normal'
                    ? 'bg-white text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                قيادة قياسية
              </button>
              <button
                type="button"
                onClick={() => setClimateMode('summer')}
                className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                  climateMode === 'summer'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                محاكاة حرارة الصيف 45°م
              </button>
            </div>
          </div>

          {/* Precision SVG Chassis & Live Sensors */}
          <div className="relative py-2 flex items-center justify-center">
            <div className="grid grid-cols-3 items-center w-full max-w-[340px] gap-2">
              {/* Right side tires & metrics (RTL start = right) */}
              <div className="space-y-12 text-right">
                <div>
                  <p className="text-[11px] text-slate-400">أمامي يمين</p>
                  <p className="font-mono text-sm font-bold text-white tabular-nums">
                    {simulatedVehicle.tirePsi.fr} PSI
                  </p>
                  <p className="text-[11px] text-emerald-400">متوازن</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">خلفي يمين</p>
                  <p className="font-mono text-sm font-bold text-white tabular-nums">
                    {simulatedVehicle.tirePsi.rr} PSI
                  </p>
                  <p
                    className={`text-[11px] ${
                      Math.abs(simulatedVehicle.tirePsi.rl - simulatedVehicle.tirePsi.rr) >= 3
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                    }`}
                  >
                    {Math.abs(simulatedVehicle.tirePsi.rl - simulatedVehicle.tirePsi.rr) >= 3 ? 'يحتاج معايرة' : 'متوازن'}
                  </p>
                </div>
              </div>

              {/* Clean minimalist SVG Top-Down Car Silhouette */}
              <div className="flex justify-center">
                <svg
                  viewBox="0 0 120 230"
                  className="w-28 h-52"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-label="مخطط حساسات المركبة"
                >
                  {/* Chassis outer shell */}
                  <rect
                    x="18"
                    y="12"
                    width="84"
                    height="206"
                    rx="32"
                    fill="#141E33"
                    stroke="#334155"
                    strokeWidth="2"
                  />
                  {/* Windshield */}
                  <path
                    d="M30 68C30 56 42 50 60 50C78 50 90 56 90 68L85 92H35L30 68Z"
                    fill="#1E293B"
                    stroke="#475569"
                    strokeWidth="1.5"
                  />
                  {/* Roof */}
                  <rect
                    x="35"
                    y="92"
                    width="50"
                    height="62"
                    rx="8"
                    fill="#0F172A"
                    stroke="#334155"
                    strokeWidth="1.2"
                  />
                  {/* Rear glass */}
                  <path
                    d="M35 154H85L89 178C89 186 78 192 60 192C42 192 31 186 31 178L35 154Z"
                    fill="#1E293B"
                    stroke="#475569"
                    strokeWidth="1.5"
                  />
                  {/* Front sensor highlight */}
                  <circle cx="60" cy="34" r="6" fill="#F59E0B" fillOpacity="0.25" />
                  <circle cx="60" cy="34" r="3" fill="#F59E0B" />
                  {/* Rear axle line */}
                  <line x1="12" y1="176" x2="108" y2="176" stroke="#475569" strokeDasharray="3 3" />
                  <line x1="12" y1="54" x2="108" y2="54" stroke="#475569" strokeDasharray="3 3" />
                  {/* 4 Tires */}
                  <rect x="9" y="38" width="9" height="32" rx="4" fill="#059669" />
                  <rect x="102" y="38" width="9" height="32" rx="4" fill="#059669" />
                  <rect x="9" y="160" width="9" height="32" rx="4" fill="#059669" />
                  <rect
                    x="102"
                    y="160"
                    width="9"
                    height="32"
                    rx="4"
                    fill={Math.abs(vehicle.tirePsi.rl - vehicle.tirePsi.rr) >= 3 ? '#F59E0B' : '#059669'}
                  />
                </svg>
              </div>

              {/* Left side tires & metrics */}
              <div className="space-y-12 text-left">
                <div>
                  <p className="text-[11px] text-slate-400">أمامي يسار</p>
                  <p className="font-mono text-sm font-bold text-white tabular-nums">
                    {simulatedVehicle.tirePsi.fl} PSI
                  </p>
                  <p className="text-[11px] text-emerald-400">متوازن</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">خلفي يسار</p>
                  <p className="font-mono text-sm font-bold text-white tabular-nums">
                    {simulatedVehicle.tirePsi.rl} PSI
                  </p>
                  <p className="text-[11px] text-emerald-400">متوازن</p>
                </div>
              </div>
            </div>
          </div>

          {/* Compact Core Telemetry Footer inside Chassis Card */}
          <div className="grid grid-cols-3 gap-3 pt-4 border-t border-slate-800 text-center">
            <div>
              <p className="text-[11px] text-slate-400">جهد البطارية</p>
              <p className="font-mono text-sm font-bold text-white tabular-nums mt-0.5">
                {simulatedVehicle.batteryVoltage.toFixed(1)}V
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">حرارة التبريد</p>
              <p
                className={`font-mono text-sm font-bold tabular-nums mt-0.5 ${
                  climateMode === 'summer' ? 'text-amber-400' : 'text-white'
                }`}
              >
                {simulatedVehicle.coolantTempC}°C
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">الفحمات الأمامية</p>
              <p className="font-mono text-sm font-bold text-amber-400 tabular-nums mt-0.5">
                {simulatedVehicle.brakePadPercent.front}%
              </p>
            </div>
          </div>
        </section>

        {/* Detailed 6-System Diagnostic Matrix */}
        <section className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-slate-950">
                فحص الأنظمة الحيوية الستة
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                اختر أي نظام لاستعراض التوصية الهندسية المفصلة
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-700 tabular-nums">
              {attentionCount === 0 ? 'جميع الأنظمة سليمة' : `${attentionCount} ملاحظة فنية`}
            </span>
          </div>

          <div className="divide-y divide-slate-100 flex-1">
            {systems.map((sys) => {
              const meta = statusMeta(sys.status);
              const StatusIcon = meta.Icon;
              const isSelected = selectedSystem.id === sys.id;
              return (
                <button
                  key={sys.id}
                  type="button"
                  onClick={() => setSelectedSystemId(sys.id)}
                  className={`w-full px-6 py-4 text-right flex items-center justify-between gap-4 transition-colors ${
                    isSelected ? 'bg-slate-50' : 'hover:bg-slate-50/70'
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono">{sys.code}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`inline-flex items-center gap-1 font-semibold ${meta.textClass}`}>
                        <StatusIcon className="w-3.5 h-3.5" />
                        {meta.label}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-slate-950">{sys.name}</p>
                    <p className="text-xs text-slate-500 tabular-nums">{sys.reading}</p>
                  </div>

                  <div className="text-left shrink-0 w-20 space-y-1">
                    <span className="font-mono text-sm font-bold text-slate-950 tabular-nums block">
                      {sys.score}%
                    </span>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${meta.barClass}`}
                        style={{ width: `${sys.score}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Selected System Engineering Recommendation + 6-Month Health Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-amber-600" />
              <h2 className="font-display text-base font-bold text-slate-950">
                التوصية الهندسية — {selectedSystem.name}
              </h2>
            </div>
            <span className="font-mono text-xs text-slate-500">{selectedSystem.code}</span>
          </div>

          <p className="text-sm text-slate-700 leading-relaxed">{selectedSystem.recommendation}</p>

          <div className="flex flex-wrap items-center gap-3 pt-2 no-print">
            <button
              type="button"
              onClick={() => onNavigate('workshops', selectedSystem.name)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>حجز فحص في أقرب مركز معتمد</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('experts')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 hover:border-slate-400 text-slate-800 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>مناقشة التقرير مع خبير</span>
            </button>
          </div>
        </section>

        {/* 6-Month Vehicle Health Trend Chart */}
        <section className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-950">
              مسار كفاءة المركبة (6 أشهر)
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">متوسط 95.3%</span>
          </div>

          <div className="grid grid-cols-6 gap-2 items-end h-32 pt-4">
            {HEALTH_HISTORY.map((item) => {
              const barHeight = Math.max(24, (item.score - 70) * 3.2);
              return (
                <div key={item.month} className="flex flex-col items-center justify-end gap-1.5 h-full">
                  <span className="font-mono text-[11px] font-semibold text-slate-700 tabular-nums">
                    {item.score}
                  </span>
                  <div className="w-full max-w-[32px] bg-slate-100 rounded-lg overflow-hidden flex items-end h-20">
                    <div
                      className="w-full bg-slate-900 rounded-t-md"
                      style={{ height: `${Math.min(100, barHeight)}%` }}
                    />
                  </div>
                  <span className="text-[11px] text-slate-500">{item.month}</span>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
