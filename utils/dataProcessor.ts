import Papa from 'papaparse';
import { FiberCut, DashboardStats, VendorRating } from '../types';
import { RAW_CSV_DATA } from '../constants';

const CORRIDOR_WORDS = [
  "kohat", "hangu", "sarozai", "sadda", "parachinar", "dikhan", "di khan", "gandi", "tank", 
  "pirwana", "bannu", "harrichand", "thall", "tall", "karak", "nowshera", "tordeir"
];

const DEDUCTION_KEYWORDS = [
  "snow", "storm", "flood", "rain", "rainfall", "landslide", "weather", "heavy", 
  "construction", "excavation", "fwo", "nha", "wapda", "road expansion", "bridge", 
  "drain", "local administration", "security", "blocked road", "snowfall", "rainy",
  "rda", "tma", "cda", "sngpl", "iesco", "pha", "flyover", "government", "civil", "municipality",
  "army", "short circuit", "burnt", "electric", "fire", "wind", "pressure", "high pressure", 
  "velocity", "stormy", "hail", "vehicle", "hit", "accident", "rodent", "Rodent", "Rat", "dog"
];

const robustParseDate = (dateStr: string): Date => {
  if (!dateStr || dateStr === 'NA') return new Date(0);
  const [datePart, timePart] = dateStr.trim().split(' ');
  if (!datePart) return new Date(0);
  const dateSplit = datePart.split(/[-/]/);
  if (dateSplit.length === 3) {
    const month = parseInt(dateSplit[0]) - 1;
    const day = parseInt(dateSplit[1]);
    const year = parseInt(dateSplit[2]);
    let hours = 0, mins = 0;
    if (timePart) {
      const timeSplit = timePart.split(':');
      hours = parseInt(timeSplit[0]) || 0;
      mins = parseInt(timeSplit[1]) || 0;
    }
    const d = new Date(year, month, day, hours, mins);
    if (!isNaN(d.getTime())) return d;
  }
  return new Date(dateStr);
};

export const parseDuration = (durationStr: string, alarmStart: Date, alarmEnd: Date): number => {
  const diffHours = Math.max(0, (alarmEnd.getTime() - alarmStart.getTime()) / (1000 * 60 * 60));
  if (!durationStr || durationStr === 'NA' || durationStr.trim() === '') return diffHours;
  const parts = durationStr.trim().replace(/"/g, '').split(':');
  if (parts.length < 2) return diffHours;
  const hours = parseInt(parts[0]) || 0;
  return hours + (parseInt(parts[1]) || 0) / 60;
};

export const formatHoursToHHMM = (decimalHours: number): string => {
  if (isNaN(decimalHours) || decimalHours <= 0) return "00:00";
  const h = Math.floor(decimalHours);
  const m = Math.round((decimalHours - h) * 60);
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
};

const getNightOverlap = (start: Date, end: Date): number => {
  let overlapMs = 0;
  const sTime = start.getTime();
  const eTime = end.getTime();
  if (eTime <= sTime || sTime === 0) return 0;
  let walker = new Date(start);
  walker.setHours(20, 0, 0, 0);
  if (walker.getTime() > sTime) walker.setDate(walker.getDate() - 1);
  while (walker.getTime() < eTime) {
    const nightStart = new Date(walker);
    nightStart.setHours(20, 0, 0, 0);
    const nightEnd = new Date(walker);
    nightEnd.setDate(nightEnd.getDate() + 1);
    nightEnd.setHours(8, 0, 0, 0);
    const overlapStart = Math.max(sTime, nightStart.getTime());
    const overlapEnd = Math.min(eTime, nightEnd.getTime());
    if (overlapEnd > overlapStart) overlapMs += (overlapEnd - overlapStart);
    walker.setDate(walker.getDate() + 1);
  }
  return overlapMs / (1000 * 60 * 60);
};

const normalizeVendorName = (name: string): string => {
  let n = name.trim().replace(/^"|"$/g, '').toUpperCase();
  if (!n || n === 'NA') return 'UNKNOWN';
  n = n.replace(/\bFTTS\b/g, '').replace(/\s+/g, ' ').trim();
  if (n.length > 30 || /^(CUT|BREAK|DAMAGED|FIBER|AERIAL)/i.test(n)) return 'UNKNOWN';
  return n || 'UNKNOWN';
};

export const processCsv = (csvString: string = RAW_CSV_DATA): FiberCut[] => {
  const rows = Papa.parse(csvString, {
    header: false,
    skipEmptyLines: true
  }).data as string[][];

  const results: FiberCut[] = [];

  for (let i = 1; i < rows.length; i++) {
    const parts = rows[i];
    if (parts.length < 23) continue;
    
    const nearEnd = parts[4] || '';
    const farEnd = parts[5] || '';
    const reason = parts[14] || '';
    const rawVendor = parts[15] || 'UNKNOWN';
    // Alarm Occurred is at index 8, but user noted Date is at index 24.
    // We stick to original datetime parsing for accuracy but allow for potential column shifting.
    const alarmOccurred = robustParseDate(parts[8]);
    const alarmCleared = robustParseDate(parts[9]);
    
    if (alarmOccurred.getTime() === 0) continue;

    const originalMTTR = parseDuration(parts[10], alarmOccurred, alarmCleared);
    const context = (nearEnd + " " + farEnd + " " + reason).toLowerCase();
    
    const triggerDeduction = CORRIDOR_WORDS.some(w => context.includes(w)) || 
                           DEDUCTION_KEYWORDS.some(w => context.includes(w));
    
    const deduction = triggerDeduction ? getNightOverlap(alarmOccurred, alarmCleared) : 0;
    const revisedMTTR = Math.max(0, originalMTTR - deduction);
    
    const services = (parts[3] || '').toUpperCase();
    let category: 'FTTS' | 'Own Fiber' | 'IRU Fiber' = 'IRU Fiber';
    
    if (services.includes('FTTS')) {
      category = 'FTTS';
    } else if (rawVendor.toUpperCase().includes('OWN FIBER')) {
      category = 'Own Fiber';
    }

    const vendor = normalizeVendorName(rawVendor);

    const rawAvailStr = String(parts[22] || '').trim();
    let availabilityVal = -1;
    if (rawAvailStr !== '') {
      const numericVal = parseFloat(rawAvailStr.replace(/[^0-9.]/g, ''));
      if (!isNaN(numericVal)) availabilityVal = numericVal;
    }

    results.push({
      id: i, week: parts[0], region: parts[2], services: parts[3], nearEnd, farEnd,
      trafficAffected: parts[6] === 'Yes' ? 'Yes' : 'No',
      linkType: (parts[7] === 'Spur') ? 'Spur' : 'Ring',
      trafficImpactDuration: parts[11] || 'NA', alarmOccurred, alarmCleared,
      durationStr: parts[10], durationHours: originalMTTR, revisedDurationHours: revisedMTTR,
      subtractionHours: deduction, reason, vendor, iruOwner: rawVendor,
      slaStatus: revisedMTTR <= 4 ? 'Compliant' : 'Breached',
      shift: (alarmOccurred.getHours() >= 8 && alarmOccurred.getHours() < 20) ? 'Day' : 'Night',
      month: parts[25] || alarmOccurred.toLocaleString('default', { month: 'long' }),
      quarter: `Q${Math.floor(alarmOccurred.getMonth() / 3) + 1}`,
      category,
      outage2G: parseFloat(parts[19]) || 0,
      outage4G: parseFloat(parts[20]) || 0,
      outageInMin: parseFloat(parts[21]) || 0,
      availability: availabilityVal
    });
  }

  return results;
};

export const calculateStats = (data: FiberCut[]): DashboardStats => {
  if (data.length === 0) return { totalCuts: 0, trafficOutages: 0, avgAvailability: 100, ownAvgMTTR: 0, ownMedianMTTR: 0, iruAvgMTTR: 0, iruMedianMTTR: 0, avgRevisedMTTR: 0, slaCompliance: 0 };
  
  const backboneData = data.filter(o => o.category === 'Own Fiber' || o.category === 'IRU Fiber');
  const validAvailabilities = data.filter(o => o.availability > 0).map(o => o.availability);
  const avgAvailability = validAvailabilities.length > 0 
    ? Number((validAvailabilities.reduce((sum, val) => sum + val, 0) / validAvailabilities.length).toFixed(4))
    : 100;

  const ownData = data.filter(o => o.category === 'Own Fiber').map(o => o.revisedDurationHours);
  const iruData = data.filter(o => o.category === 'IRU Fiber').map(o => o.revisedDurationHours);
  
  return {
    totalCuts: data.length,
    trafficOutages: data.filter(o => o.trafficAffected === 'Yes').length,
    avgAvailability,
    ownAvgMTTR: ownData.length > 0 ? ownData.reduce((s, v) => s + v, 0) / ownData.length : 0,
    ownMedianMTTR: calculateMedian(ownData),
    iruAvgMTTR: iruData.length > 0 ? iruData.reduce((s, v) => s + v, 0) / iruData.length : 0,
    iruMedianMTTR: calculateMedian(iruData),
    avgRevisedMTTR: backboneData.length > 0 ? backboneData.reduce((sum: number, o: FiberCut) => sum + o.revisedDurationHours, 0) / backboneData.length : 0,
    slaCompliance: (data.filter(o => o.slaStatus === 'Compliant').length / data.length) * 100,
  };
};

export const calculateMedian = (values: number[]): number => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

export const calculateVendorRatings = (data: FiberCut[]): VendorRating[] => {
  const vendorGroups: Record<string, FiberCut[]> = {};
  data.filter(o => o.vendor !== 'UNKNOWN').forEach(o => {
    if (!vendorGroups[o.vendor]) vendorGroups[o.vendor] = [];
    vendorGroups[o.vendor].push(o);
  });
  return Object.entries(vendorGroups).map(([vendor, cuts]) => {
    const revDurations = cuts.map(o => o.revisedDurationHours);
    const compliance = (cuts.filter(o => o.slaStatus === 'Compliant').length / cuts.length) * 100;
    const trafficOutages = cuts.filter(o => o.trafficAffected === 'Yes');
    return { 
      vendor, rating: (compliance / 100) * 5, compliance, 
      mttr: cuts.reduce((sum: number, o: FiberCut) => sum + o.durationHours, 0) / cuts.length, 
      revisedMttr: revDurations.reduce((s: number, v: number) => s + v, 0) / cuts.length,
      medianRevisedMttr: calculateMedian(revDurations),
      cutCount: cuts.length, 
      outageCount: trafficOutages.length,
      breachSavings: cuts.filter(o => o.durationHours > 4 && o.revisedDurationHours <= 4).length,
      ringCount: trafficOutages.filter(o => o.linkType === 'Ring').length,
      spurCount: trafficOutages.filter(o => o.linkType === 'Spur').length,
      totalOutage2G: cuts.reduce((sum: number, o: FiberCut) => sum + o.outage2G, 0),
      totalOutage4G: cuts.reduce((sum: number, o: FiberCut) => sum + o.outage4G, 0),
      totalOutageInMin: cuts.reduce((sum: number, o: FiberCut) => sum + o.outageInMin, 0),
      tier: (compliance >= 90 ? 'Gold' : compliance >= 75 ? 'Silver' : compliance >= 60 ? 'Bronze' : 'Poor') as any
    };
  }).sort((a, b) => b.cutCount - a.cutCount);
};

export const getDetailedGroupStats = (data: FiberCut[]) => {
  const groups = [
    { label: 'FTTS', filter: (o: FiberCut) => o.category === 'FTTS' },
    { label: 'Own Fiber', filter: (o: FiberCut) => o.category === 'Own Fiber' },
    { label: 'IRU Fiber', filter: (o: FiberCut) => o.category === 'IRU Fiber' }
  ];
  return groups.map(g => {
    const subset = data.filter(g.filter);
    const revDurations = subset.map(o => o.revisedDurationHours);
    const avg = subset.length > 0 ? revDurations.reduce((s, v) => s + v, 0) / subset.length : 0;
    const med = calculateMedian(revDurations);
    return {
      name: g.label,
      averageMttr: avg, 
      medianMttr: med,   
      count: subset.length,
      avgLabel: formatHoursToHHMM(avg),
      medianLabel: formatHoursToHHMM(med),
      countLabel: `(${subset.length} cuts)`
    };
  }).sort((a, b) => b.averageMttr - a.averageMttr);
};

export const getHotspotData = (data: FiberCut[]) => {
  const links: Record<string, FiberCut[]> = {};
  data.forEach(o => {
    const near = o.nearEnd.split('_')[0] || o.nearEnd;
    const far = o.farEnd.split('_')[0] || o.farEnd;
    if (!near || !far) return;
    const linkName = `${near} ↔ ${far}`;
    if (!links[linkName]) links[linkName] = [];
    links[linkName].push(o);
  });
  return Object.entries(links)
    .map(([name, cuts]) => {
      const revDurations = cuts.map(c => c.revisedDurationHours);
      const avgMttr = revDurations.reduce((s, v) => s + v, 0) / cuts.length;
      const compliance = (cuts.filter(c => c.slaStatus === 'Compliant').length / cuts.length) * 100;
      return { 
        name, 
        count: cuts.length, 
        avgMttr: formatHoursToHHMM(avgMttr),
        compliance: compliance.toFixed(1),
        region: cuts[0].region,
        status: compliance >= 90 ? 'Healthy' : compliance >= 70 ? 'Degraded' : 'Critical'
      };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 9);
};

export const getComboTrendData = (data: FiberCut[]) => {
  const weeksSet = new Set(data.map(o => o.week));
  const weeks = (Array.from(weeksSet) as string[]).sort((a, b) => a.localeCompare(b));
  return weeks.map(w => {
    const subset = data.filter(o => o.week === w);
    const availValues = subset.filter(o => o.availability > 0).map(o => o.availability);
    const avgAvail = availValues.length > 0 
      ? Number((availValues.reduce((acc, curr) => acc + curr, 0) / availValues.length).toFixed(4))
      : 100;
      
    return {
      week: w,
      cuts: subset.length,
      compliance: subset.length > 0 ? (subset.filter(o => o.slaStatus === 'Compliant').length / subset.length) * 100 : 0,
      availability: avgAvail
    };
  });
};

export const getShiftDistribution = (data: FiberCut[]) => {
  const dayCount = data.filter(o => o.shift === 'Day').length;
  const nightCount = data.filter(o => o.shift === 'Night').length;
  const total = dayCount + nightCount;
  return [ 
    { name: 'Day', value: dayCount, percentage: total > 0 ? ((dayCount / total) * 100).toFixed(1) : "0" }, 
    { name: 'Night', value: nightCount, percentage: total > 0 ? ((nightCount / total) * 100).toFixed(1) : "0" } 
  ];
};