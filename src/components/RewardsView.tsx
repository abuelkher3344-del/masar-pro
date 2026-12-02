import React, { useState } from 'react';
import { Award, Check, CheckCircle2, Copy, Gift, Sparkles, Tag } from 'lucide-react';
import { RedeemedVoucher, RewardMission, RewardVoucher, TabId } from '../types';
import { REWARD_VOUCHERS } from '../data/mockData';

interface RewardsViewProps {
  points: number;
  missions: RewardMission[];
  redeemedVouchers: RedeemedVoucher[];
  onRedeemVoucher: (voucher: RewardVoucher) => void;
  onNavigate: (tab: TabId) => void;
}

export const RewardsView: React.FC<RewardsViewProps> = ({
  points,
  missions,
  redeemedVouchers,
  onRedeemVoucher,
  onNavigate,
}) => {
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [redeemFeedback, setRedeemFeedback] = useState<string | null>(null);

  const currentTier =
    points >= 2000 ? 'بلاتيني' : points >= 1000 ? 'ذهبي' : 'فضي';
  const nextTierName =
    points >= 2000 ? 'نخبة مِسار' : points >= 1000 ? 'بلاتيني' : 'ذهبي';
  const nextTierThreshold = points >= 2000 ? 3500 : points >= 1000 ? 2000 : 1000;
  const progressPercent = Math.min(100, Math.round((points / nextTierThreshold) * 100));

  const handleCopy = (code: string) => {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(code);
    }
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode(null), 1500);
  };

  const handleRedeem = (voucher: RewardVoucher) => {
    if (points < voucher.pointsCost) return;
    onRedeemVoucher(voucher);
    setRedeemFeedback(`تم إصدار قسيمة "${voucher.title}" وإضافتها إلى محفظتك الفورية.`);
    window.setTimeout(() => setRedeemFeedback(null), 3500);
  };

  return (
    <div className="space-y-8">
      {/* Rewards Hero Banner */}
      <section className="rounded-3xl bg-[#0B111E] text-white p-6 sm:p-8 lg:p-10 border border-slate-800">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center gap-2 text-xs text-amber-400 font-semibold">
              <Award className="w-4 h-4" />
              <span>برنامج ولاء ومكافآت مِسار · المستوى {currentTier}</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
              كل صيانة ملتزمة تُكافأ بخصومات حقيقية
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
              اكسب نقاطاً مع كل فحص دوري في موعده، أو حجز ورشة معتمدة، أو طلب قطع غيار أصلية، واستبدلها فوراً بقسائم خصم في المتجر أو مراكز الخدمة.
            </p>
          </div>

          <div className="lg:col-span-5 bg-white/5 border border-white/10 rounded-2xl p-6 space-y-4">
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-slate-400">رصيدك القابل للاستبدال</span>
              <span className="text-xs text-amber-400 font-semibold">المستوى التالي: {nextTierName}</span>
            </div>
            <div className="font-display text-4xl font-extrabold text-white tabular-nums">
              {points.toLocaleString('en-US')}{' '}
              <span className="text-sm font-normal text-slate-400">نقطة</span>
            </div>
            <div className="space-y-1.5">
              <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-500 rounded-full transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-400 tabular-nums">
                متبقي {Math.max(0, nextTierThreshold - points).toLocaleString('en-US')} نقطة للترقية إلى مستوى {nextTierName}
              </p>
            </div>
          </div>
        </div>
      </section>

      {redeemFeedback && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-5 py-3.5 text-sm text-emerald-900 font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{redeemFeedback}</span>
        </div>
      )}

      {/* Main Split: Instant Vouchers (7 cols) + Driver Missions & Active Wallet (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Redeemable Vouchers */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-950">استبدال النقاط بقسائم فورية</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                القسائم الصادرة قابلة للتطبيق مباشرة داخل سلة متجر قطع الغيار
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {REWARD_VOUCHERS.map((voucher) => {
              const canAfford = points >= voucher.pointsCost;
              return (
                <div
                  key={voucher.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>
                        {voucher.category === 'store'
                          ? 'متجر القطع'
                          : voucher.category === 'inspection'
                          ? 'الفحص الفني'
                          : 'مراكز الصيانة'}
                      </span>
                      <span className="font-mono font-bold text-amber-700 tabular-nums">
                        {voucher.pointsCost} نقطة
                      </span>
                    </div>
                    <h3 className="font-display text-base font-bold text-slate-950 leading-snug">
                      {voucher.title}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{voucher.subtitle}</p>
                  </div>

                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => handleRedeem(voucher)}
                    className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1.5 ${
                      canAfford
                        ? 'bg-slate-950 hover:bg-amber-600 text-white'
                        : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <Gift className="w-3.5 h-3.5" />
                    <span>{canAfford ? 'استبدال فوري' : `تحتاج ${voucher.pointsCost - points} نقطة إضافية`}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Missions & Redeemed Vouchers Wallet */}
        <aside className="lg:col-span-5 space-y-6">
          {/* Active Wallet */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-950">محفظة قسائمي</h2>
              <span className="text-xs text-slate-500 tabular-nums">
                {redeemedVouchers.filter((v) => !v.used).length} قسيمة فعّالة
              </span>
            </div>

            {redeemedVouchers.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 border-t border-slate-100 leading-relaxed">
                لم تستبدل أي قسيمة بعد. اختر إحدى القسائم المتاحة لاستخدامها فوراً في طلبك القادم.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {redeemedVouchers.map((rv) => (
                  <div key={rv.id} className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-bold text-slate-950 truncate">{rv.title}</p>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500">
                        <Tag className="w-3 h-3 text-amber-600" />
                        <span className="font-mono font-bold text-slate-800">{rv.code}</span>
                        <span>·</span>
                        <span className={rv.used ? 'text-slate-400' : 'text-emerald-700 font-semibold'}>
                          {rv.used ? 'مستخدمة' : 'جاهزة للاستخدام'}
                        </span>
                      </div>
                    </div>

                    {!rv.used && (
                      <button
                        type="button"
                        onClick={() => handleCopy(rv.code)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 shrink-0"
                      >
                        {copiedCode === rv.code ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span>نُسخ</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>نسخ</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Driver Missions */}
          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-950">مهام السائق النشط</h2>
              <Sparkles className="w-4 h-4 text-amber-600" />
            </div>

            <div className="divide-y divide-slate-100">
              {missions.map((mission) => (
                <div key={mission.id} className="p-5 flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span
                        className={`font-semibold ${
                          mission.completed ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {mission.completed ? 'مكتملة' : `+${mission.points} نقطة`}
                      </span>
                    </div>
                    <p
                      className={`text-sm font-bold ${
                        mission.completed ? 'text-slate-500 line-through' : 'text-slate-950'
                      }`}
                    >
                      {mission.title}
                    </p>
                    <p className="text-xs text-slate-500 leading-relaxed">{mission.description}</p>
                  </div>

                  {!mission.completed && (
                    <button
                      type="button"
                      onClick={() => onNavigate(mission.actionTab)}
                      className="px-3 py-2 rounded-xl border border-slate-200 hover:border-slate-950 text-xs font-semibold text-slate-800 transition-colors whitespace-nowrap shrink-0"
                    >
                      تنفيذ
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
