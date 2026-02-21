
export interface FiberCut {
  id: number;
  week: string;
  region: string;
  services: string;
  nearEnd: string;
  farEnd: string;
  trafficAffected: 'Yes' | 'No';
  linkType: 'Ring' | 'Spur' | 'NA';
  trafficImpactDuration: string;
  alarmOccurred: Date;
  alarmCleared: Date;
  durationStr: string;
  durationHours: number;
  revisedDurationHours: number;
  subtractionHours: number;
  reason: string;
  vendor: string;
  iruOwner: string;
  slaStatus: 'Compliant' | 'Breached';
  shift: 'Day' | 'Night';
  month: string;
  quarter: string;
  category: 'FTTS' | 'Own Fiber' | 'IRU Fiber';
  outage2G: number;
  outage4G: number;
  outageInMin: number;
  availability: number;
}

export interface DashboardStats {
  totalCuts: number;
  trafficOutages: number;
  avgAvailability: number;
  // Own Fiber Specifics
  ownAvgMTTR: number;
  ownMedianMTTR: number;
  // IRU Fiber Specifics
  iruAvgMTTR: number;
  iruMedianMTTR: number;
  // Combined Backbone (for legacy or high level context)
  avgRevisedMTTR: number;
  slaCompliance: number;
}

export interface VendorRating {
  vendor: string;
  rating: number; 
  compliance: number;
  mttr: number;
  revisedMttr: number;
  medianRevisedMttr: number;
  cutCount: number;
  outageCount: number;
  breachSavings: number;
  ringCount: number;
  spurCount: number;
  totalOutage2G: number;
  totalOutage4G: number;
  totalOutageInMin: number;
  tier: 'Gold' | 'Silver' | 'Bronze' | 'Poor';
}

export interface ChartDataPoint {
  label: string;
  value: number;
}
