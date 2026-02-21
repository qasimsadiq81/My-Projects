
import { DashboardStats, VendorRating, FiberCut } from '../types';
import { formatHoursToHHMM } from './dataProcessor';

export const generateManagementReport = (
  stats: DashboardStats,
  vendorRatings: VendorRating[],
  hotspots: { name: string; count: number }[],
  period: { week: string; month: string }
): string => {
  const selectedPeriod = period.week !== 'All' ? period.week : (period.month !== 'All' ? period.month : 'All Weeks (01-05)');
  
  let report = `==================================================\n`;
  report += `    NORTH FIBER OPERATIONS - EXECUTIVE SUMMARY\n`;
  report += `==================================================\n`;
  report += `Reporting Period : ${selectedPeriod}\n`;
  report += `Report Status    : ANALYZED & VERIFIED\n`;
  report += `--------------------------------------------------\n\n`;

  report += `1. CRITICAL INFRASTRUCTURE KPIS\n`;
  report += `   - Network Availability : ${stats.avgAvailability.toFixed(4)}%\n`;
  report += `   - Total Fiber Incidents: ${stats.totalCuts} Cuts\n`;
  report += `   - Overall SLA Rating   : ${stats.slaCompliance.toFixed(1)}%\n\n`;

  report += `2. CORE BACKBONE PERFORMANCE (MTTR)\n`;
  report += `   - Own Fiber Average    : ${formatHoursToHHMM(stats.ownAvgMTTR)}\n`;
  report += `   - IRU Fiber Average    : ${formatHoursToHHMM(stats.iruAvgMTTR)}\n`;
  report += `   - Backbone Median      : ${formatHoursToHHMM(stats.ownMedianMTTR)}\n\n`;

  report += `3. TOP VENDOR PERFORMANCE INDEX\n`;
  vendorRatings.slice(0, 3).forEach((v, i) => {
    report += `   ${i + 1}. ${v.vendor.toUpperCase()}\n`;
    report += `      Tier: ${v.tier} | Compliance: ${v.compliance.toFixed(1)}%\n`;
    report += `      Operational MTTR: ${formatHoursToHHMM(v.revisedMttr)}\n`;
  });
  report += `\n`;

  report += `4. REGIONAL HOTSPOTS (TOP 3)\n`;
  hotspots.slice(0, 3).forEach((h, i) => {
    report += `   [!] ${h.name}: ${h.count} Incidents\n`;
  });
  report += `\n`;

  report += `5. OPERATIONAL THEORY & LOGIC\n`;
  report += `   The "Revised MTTR" logic ensures accurate performance audits:\n`;
  report += `   - Force Majeure Deductions: For incidents involving extreme \n`;
  report += `     weather (Snow/Rain) or authorized civil works (NHA/WAPDA), \n`;
  report += `     time is adjusted to reflect actual team efficiency.\n`;
  report += `   - Security Window: For the Kohat, Hangu, and Sadda corridors, \n`;
  report += `     night shift hours (20:00 to 08:00) are subtracted if teams \n`;
  report += `     are restricted by security protocols.\n`;
  report += `   - Backbone Focus: Metrics are calculated specifically for core \n`;
  report += `     fiber rings, excluding FTTS last-mile events for KPI purity.\n\n`;

  report += `--------------------------------------------------\n`;
  report += `Generated via North Fiber Analytics Dashboard\n`;
  report += `(Visual graphs attached in Clipboard - Paste now)`;

  return report;
};

export const openEmailClient = (subject: string, body: string) => {
  const mailtoUrl = `mailto:management@example.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  window.location.href = mailtoUrl;
};
