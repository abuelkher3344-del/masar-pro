export type TabId = 'dashboard' | 'workshops' | 'diagnostics' | 'store' | 'experts' | 'rewards';

export interface ArabCity {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

export interface ArabCountry {
  code: string; // ISO 3166-1 alpha-2
  name: string;
  currencyCode: string;
  currencySymbol: string;
  sarRate: number; // conversion multiplier from base SAR price
  inspectionAuthority: string;
  emergencyRoadside: string;
  cities: ArabCity[];
}

export type DrivetrainType = 'petrol' | 'hybrid' | 'electric' | 'diesel';

export interface Vehicle {
  id: string;
  nickname: string;
  make: string;
  model: string;
  year: number;
  drivetrain: DrivetrainType;
  plate: string;
  vin: string;
  odometerKm: number;
  healthScore: number;
  nextInspectionDate: string; // YYYY-MM-DD
  nextServiceKm: number;
  batteryVoltage: number;
  oilLifePercent: number;
  tirePsi: {
    fl: number;
    fr: number;
    rl: number;
    rr: number;
  };
  brakePadPercent: {
    front: number;
    rear: number;
  };
  coolantTempC: number;
  image?: string;
}

export type AlertSeverity = 'urgent' | 'upcoming' | 'nominal';

export interface MaintenanceAlert {
  id: string;
  vehicleId: string;
  title: string;
  category: string;
  dueLabel: string;
  remainingKm?: number;
  remainingDays?: number;
  severity: AlertSeverity;
  reminderEnabled: boolean;
  completed: boolean;
  rewardPoints: number;
  recommendedService: string;
}

export interface DiagnosticSystem {
  id: string;
  name: string;
  code: string;
  status: 'optimal' | 'attention' | 'critical';
  score: number;
  reading: string;
  recommendation: string;
  lastChecked: string;
}

export interface SparePart {
  id: string;
  sku: string;
  name: string;
  brand: string;
  category: 'oils' | 'brakes' | 'electrical' | 'suspension' | 'diagnostics';
  categoryLabel: string;
  priceSar: number;
  warrantyMonths: number;
  compatibleDrivetrains: DrivetrainType[];
  inStock: boolean;
  rating: number;
  reviewsCount: number;
  specs: string;
  image?: string;
  accentType?: 'spark' | 'filter' | 'wiper' | 'obd';
}

export interface CartItem {
  part: SparePart;
  quantity: number;
  includeInstallation: boolean;
}

export interface WorkshopBooking {
  id: string;
  code: string;
  workshopName: string;
  workshopAddress: string;
  placeId?: string;
  vehicleName: string;
  serviceType: string;
  date: string;
  timeSlot: string;
  pickupMethod: 'drive-in' | 'valet';
  status: 'confirmed' | 'in-progress' | 'completed';
  estimatedSar: number;
  createdAt: string;
}

export interface Expert {
  id: string;
  name: string;
  title: string;
  specialty: string;
  experienceYears: number;
  rating: number;
  consultationsCount: number;
  responseTimeMinutes: number;
  availableNow: boolean;
  languages: string;
  image?: string;
  initials: string;
}

export interface ChatMessage {
  id: string;
  expertId: string;
  sender: 'user' | 'expert';
  text: string;
  timestamp: string;
  attachedTelemetry?: {
    vehicleName: string;
    healthScore: number;
    odometerKm: number;
    oilLifePercent: number;
    batteryVoltage: number;
  };
}

export interface RewardVoucher {
  id: string;
  title: string;
  subtitle: string;
  pointsCost: number;
  discountPercent?: number;
  discountSar?: number;
  category: 'workshop' | 'store' | 'inspection';
  codePrefix: string;
}

export interface RedeemedVoucher {
  id: string;
  voucherId: string;
  title: string;
  code: string;
  discountPercent?: number;
  discountSar?: number;
  redeemedAt: string;
  used: boolean;
}

export interface RewardMission {
  id: string;
  title: string;
  description: string;
  points: number;
  completed: boolean;
  actionTab: TabId;
}
