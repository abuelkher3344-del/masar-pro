import React, { useState } from 'react';
import {
  Activity,
  Calendar,
  CheckCircle2,
  Clock,
  PhoneCall,
  Send,
  Star,
  UserCheck,
  X,
} from 'lucide-react';
import { ArabCountry, ChatMessage, Expert, TabId, Vehicle } from '../types';
import { AUTOMOTIVE_EXPERTS } from '../data/mockData';

interface ExpertsViewProps {
  activeVehicle: Vehicle;
  country: ArabCountry;
  onConsultationSent: () => void;
  onNavigate: (tab: TabId, prefillService?: string) => void;
}

const SYMPTOM_PROMPTS = [
  'صوت صفير خفيف عند الضغط على الفرامل',
  'استفسار حول جاهزية السيارة للفحص الدوري',
  'أفضل لزوجة زيت مناسبة لأجواء الصيف الحارة',
  'اهتزاز بسيط في المقود فوق سرعة 100 كم/س',
];

function buildExpertReply(expert: Expert, userText: string, vehicle: Vehicle, country: ArabCountry): string {
  const lower = userText.toLowerCase();
  if (lower.includes('فرامل') || lower.includes('صفير') || lower.includes('مكابح')) {
    return `أهلاً بك. بناءً على قراءة مركبتك (${vehicle.make} ${vehicle.model})، سماكة الفحمات الأمامية حالياً ${vehicle.brakePadPercent.front}%، وغالباً ما يظهر الصفير مع وصول التآكل لهذا المستوى أو وجود أتربة على الهوب. أنصحك بفحص الفحمات الأمامية خلال الأيام القادمة وتجنب الكبح المفاجئ القوي حتى يتم الاستبدال.`;
  }
  if (lower.includes('فحص') || lower.includes('دوري')) {
    return `مركبتك في وضع ممتاز عموماً بمؤشر ${vehicle.healthScore}%. قبل التوجه إلى ${country.inspectionAuthority}، تأكد من معايرة ضغط الإطار الخلفي الأيمن (${vehicle.tirePsi.rr} PSI) وفحص الإضاءة ومساحات الزجاج، ويمكنك حجز باقة الفحص المبدئي من قسم المراكز لضمان الاجتياز من أول مرة.`;
  }
  if (lower.includes('زيت') || lower.includes('محرك') || lower.includes('لزوجة')) {
    return vehicle.drivetrain === 'electric'
      ? `بما أن مركبتك كهربائية بالكامل (${vehicle.make} ${vehicle.model})، لا تحتاج إلى زيت محرك؛ التركيز يكون على فحص سائل تبريد البطارية وفلاتر المقصورة كل 20,000 كم.`
      : `لمركبتك (${vehicle.make} ${vehicle.model} ${vehicle.year}) في أجواء ${country.name}، أنصح باستخدام زيت تخليقي بالكامل 5W-30 معتمد API SP مع استبدال الفلتر الأصلي. عمر الزيت الحالي ${vehicle.oilLifePercent}% لذا يُفضل تغييره قريباً.`;
  }
  if (lower.includes('اهتزاز') || lower.includes('مقود') || lower.includes('إطار')) {
    return `الاهتزاز فوق سرعة 100 كم/س يرتبط عادةً بترصيص الإطارات أو تفاوت ضغط الهواء. ألاحظ في القراءة تفاوتاً بسيطاً في الإطار الخلفي الأيمن (${vehicle.tirePsi.rr} PSI). أنصح بعمل ترصيص ليزر وميزان أذرعة في أقرب مركز إطارات معتمد.`;
  }
  return `شكراً لتواصلك معنا. راجعت بيانات ${vehicle.make} ${vehicle.model} (${vehicle.odometerKm.toLocaleString('en-US')} كم) وحالة البطارية (${vehicle.batteryVoltage.toFixed(1)}V). بناءً على وصفك، أوصي بإجراء فحص كمبيوتر سريع للتأكد من عدم وجود أكواد مسجلة، ويمكنني أيضاً جدولة مكالمة مرئية قصيرة إذا رغبت في سماع الصوت مباشرة.`;
}

export const ExpertsView: React.FC<ExpertsViewProps> = ({
  activeVehicle,
  country,
  onConsultationSent,
  onNavigate,
}) => {
  const [selectedExpertId, setSelectedExpertId] = useState<string>(AUTOMOTIVE_EXPERTS[0].id);
  const [attachTelemetry, setAttachTelemetry] = useState<boolean>(true);
  const [inputText, setInputText] = useState('');
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});
  const [showCallModal, setShowCallModal] = useState(false);
  const [callSlot, setCallSlot] = useState('اليوم · خلال 15 دقيقة');
  const [callConfirmed, setCallConfirmed] = useState(false);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'msg-init-1',
      expertId: 'exp-1',
      sender: 'expert',
      text: `مرحباً بك في مكتب خبراء مِسار. أنا م. عمر المصري، يمكنك مشاركة أي استفسار تقني حول مركبتك ${activeVehicle.make} ${activeVehicle.model} أو إرفاق القراءة اللحظية وسأساعدك بتشخيص دقيق وتوصية واضحة.`,
      timestamp: 'متصل الآن',
    },
  ]);

  const activeExpert =
    AUTOMOTIVE_EXPERTS.find((e) => e.id === selectedExpertId) || AUTOMOTIVE_EXPERTS[0];

  const expertMessages = messages.filter((m) => m.expertId === activeExpert.id);

  const sendMessage = (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed) return;

    const nowStr = new Date().toLocaleTimeString('ar-EG', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now()}`,
      expertId: activeExpert.id,
      sender: 'user',
      text: trimmed,
      timestamp: nowStr,
      attachedTelemetry: attachTelemetry
        ? {
            vehicleName: `${activeVehicle.make} ${activeVehicle.model} ${activeVehicle.year}`,
            healthScore: activeVehicle.healthScore,
            odometerKm: activeVehicle.odometerKm,
            oilLifePercent: activeVehicle.oilLifePercent,
            batteryVoltage: activeVehicle.batteryVoltage,
          }
        : undefined,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    onConsultationSent();

    window.setTimeout(() => {
      const replyMsg: ChatMessage = {
        id: `msg-e-${Date.now()}`,
        expertId: activeExpert.id,
        sender: 'expert',
        text: buildExpertReply(activeExpert, trimmed, activeVehicle, country),
        timestamp: new Date().toLocaleTimeString('ar-EG', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
      setMessages((prev) => [...prev, replyMsg]);
    }, 550);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(inputText);
  };

  const handleSelectExpert = (exp: Expert) => {
    setSelectedExpertId(exp.id);
    const hasMessages = messages.some((m) => m.expertId === exp.id);
    if (!hasMessages) {
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-greet-${exp.id}`,
          expertId: exp.id,
          sender: 'expert',
          text: `أهلاً بك، معك ${exp.name} (${exp.title}). كيف يمكنني مساعدتك اليوم بخصوص ${activeVehicle.make} ${activeVehicle.model}؟`,
          timestamp: exp.availableNow ? 'متصل الآن' : 'الرد خلال دقائق',
        },
      ]);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-slate-500">استشارات فنية موثوقة من مهندسين معتمدين</p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-950">
            التواصل المباشر مع خبراء الصيانة
          </h1>
          <p className="text-sm text-slate-600">
            شارك الأعراض أو أرفق تقرير مركبتك اللحظي للحصول على رأي هندسي محايد قبل زيارة الورشة
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setCallConfirmed(false);
            setShowCallModal(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <PhoneCall className="w-4 h-4 text-amber-400" />
          <span>حجز مكالمة فحص مرئية</span>
        </button>
      </div>

      {/* Split Workspace: Experts Directory (4 cols) + Active Consultation Desk (8 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Experts List */}
        <aside className="lg:col-span-4 bg-white rounded-3xl border border-slate-200 overflow-hidden divide-y divide-slate-100">
          <div className="px-5 py-4 bg-slate-50/70">
            <h2 className="font-display text-sm font-bold text-slate-950">
              نخبة المهندسين المعتمدين
            </h2>
          </div>

          {AUTOMOTIVE_EXPERTS.map((exp) => {
            const selected = exp.id === activeExpert.id;
            const showImg = Boolean(exp.image) && !imgFailed[exp.id];
            return (
              <button
                key={exp.id}
                type="button"
                onClick={() => handleSelectExpert(exp)}
                className={`w-full p-4 text-right flex items-start gap-3.5 transition-colors ${
                  selected ? 'bg-amber-50/60' : 'hover:bg-slate-50'
                }`}
              >
                <div className="w-12 h-12 rounded-2xl overflow-hidden bg-slate-900 text-amber-400 flex items-center justify-center font-display font-bold text-sm shrink-0">
                  {showImg ? (
                    <img
                      src={exp.image}
                      alt={exp.name}
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed((prev) => ({ ...prev, [exp.id]: true }))}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{exp.initials}</span>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-slate-950 truncate">
                      {exp.name}
                    </h3>
                    <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-amber-700 tabular-nums shrink-0">
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                      {exp.rating.toFixed(1)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-1">{exp.title}</p>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 tabular-nums">
                    <span className={exp.availableNow ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>
                      {exp.availableNow ? 'متاح الآن' : 'الرد خلال 7 د'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>خبرة {exp.experienceYears} عاماً</span>
                  </div>
                </div>
              </button>
            );
          })}
        </aside>

        {/* Direct Consultation Panel */}
        <section className="lg:col-span-8 bg-white rounded-3xl border border-slate-200 overflow-hidden flex flex-col min-h-[540px] max-h-[660px]">
          {/* Active Expert Header */}
          <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-bold text-slate-950">
                  {activeExpert.name}
                </h2>
                <span className="text-xs text-slate-500">· {activeExpert.specialty}</span>
              </div>
              <p className="text-xs text-slate-500 tabular-nums">
                {activeExpert.consultationsCount.toLocaleString('en-US')} استشارة مكتملة · متوسط الرد{' '}
                {activeExpert.responseTimeMinutes} دقائق · {activeExpert.languages}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('workshops')}
              className="text-xs font-semibold text-amber-700 hover:underline whitespace-nowrap"
            >
              حجز فحص في الورشة
            </button>
          </div>

          {/* Messages Feed */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50/50">
            {expertMessages.map((msg) => {
              const isUser = msg.sender === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-start' : 'items-end'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed space-y-2 ${
                      isUser
                        ? 'bg-slate-950 text-white'
                        : 'bg-white text-slate-800 border border-slate-200'
                    }`}
                  >
                    {msg.attachedTelemetry && (
                      <div className="rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-[11px] text-slate-200 flex flex-wrap items-center gap-2 tabular-nums">
                        <Activity className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span className="font-semibold text-white">
                          {msg.attachedTelemetry.vehicleName}
                        </span>
                        <span>·</span>
                        <span>الجاهزية {msg.attachedTelemetry.healthScore}%</span>
                        <span>·</span>
                        <span>العداد {msg.attachedTelemetry.odometerKm.toLocaleString('en-US')} كم</span>
                        <span>·</span>
                        <span>الزيت {msg.attachedTelemetry.oilLifePercent}%</span>
                      </div>
                    )}
                    <p>{msg.text}</p>
                  </div>
                  <span className="text-[11px] text-slate-400 mt-1 px-1 tabular-nums">
                    {isUser ? 'أنت' : activeExpert.name} · {msg.timestamp}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Quick Symptoms + Input Area */}
          <div className="border-t border-slate-200 bg-white p-4 space-y-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {SYMPTOM_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="space-y-2.5">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={`اكتب سؤالك الفني إلى ${activeExpert.name}...`}
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-950 focus:bg-white focus:border-slate-950 focus:outline-none"
                />
                <button
                  type="submit"
                  className="min-h-[46px] px-5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span>إرسال</span>
                </button>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={attachTelemetry}
                  onChange={(e) => setAttachTelemetry(e.target.checked)}
                  className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                />
                <span>
                  إرفاق القراءة الفنية اللحظية لمركبتي ({activeVehicle.make} {activeVehicle.model}) تلقائياً
                </span>
              </label>
            </form>
          </div>
        </section>
      </div>

      {/* Video/Voice Inspection Callback Modal */}
      {showCallModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-amber-600" />
                <h3 className="font-display text-base font-bold text-slate-950">
                  جدولة مكالمة فحص مباشر مع {activeExpert.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCallModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-900"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {callConfirmed ? (
              <div className="p-6 text-center space-y-4">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h4 className="font-display text-lg font-bold text-slate-950">
                  تم تأكيد موعد المكالمة
                </h4>
                <p className="text-sm text-slate-600 leading-relaxed">
                  سيتواصل معك <strong className="text-slate-900">{activeExpert.name}</strong> في الموعد
                  المختار ({callSlot}) لمعاينة مركبتك {activeVehicle.make} {activeVehicle.model}.
                </p>
                <button
                  type="button"
                  onClick={() => setShowCallModal(false)}
                  className="w-full py-3 rounded-xl bg-slate-950 text-white text-sm font-semibold"
                >
                  حسناً
                </button>
              </div>
            ) : (
              <div className="p-6 space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed">
                  اختر الوقت المناسب لإجراء مكالمة صوتية أو مرئية قصيرة لتشخيص صوت المحرك أو قراءة مؤشرات الطبلون مباشرة.
                </p>
                <div className="space-y-2">
                  {[
                    'اليوم · خلال 15 دقيقة',
                    'اليوم · 05:00 مساءً',
                    'غداً · 10:00 صباحاً',
                    'غداً · 02:30 ظهراً',
                  ].map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setCallSlot(slot)}
                      className={`w-full px-4 py-3 rounded-xl border text-right text-xs font-semibold flex items-center justify-between transition-colors ${
                        callSlot === slot
                          ? 'border-slate-950 bg-slate-950 text-white'
                          : 'border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5" />
                        {slot}
                      </span>
                      <Clock className="w-3.5 h-3.5 opacity-70" />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCallConfirmed(true);
                    onConsultationSent();
                  }}
                  className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold transition-colors"
                >
                  تأكيد موعد المكالمة
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
