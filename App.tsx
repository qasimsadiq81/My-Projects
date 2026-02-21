import React, { useState, useMemo, useRef, useEffect } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  Cell, LabelList, AreaChart, Area, ReferenceLine, ComposedChart, Line, PieChart, Pie, Legend
} from 'recharts';
import { 
  Clock, ShieldAlert, Calendar, Upload, Target, Layers, Signal, Box, Mail, Send, X, Copy, Download, FileText, CheckCircle2,
  Activity, Search, Filter, Calculator, FileCheck, Zap, TrendingUp, Info, AlertTriangle, AlertCircle
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { 
  processCsv, calculateStats, calculateVendorRatings, 
  getShiftDistribution, getComboTrendData,
  formatHoursToHHMM, getDetailedGroupStats, getHotspotData
} from './utils/dataProcessor';
import { generateManagementReport, openEmailClient } from './utils/reportGenerator';
import { FiberCut } from './types';
import MetricCard from './components/MetricCard';
import VendorScorecard from './components/VendorScorecard';

const JAZZ_RED = '#E11E2B';
const DARK_BG = '#020617';
const CARD_BG = '#0F172A';

const GOOGLE_SHEET_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQAPehHYsg3Xh1KgOQMXz_GzGqHmhgZT_25DvVkjNrdjAhPXO0o0YCBLtN6qKIXkqyaOa-5DfN8mWIY/pub?output=csv";

const CATEGORY_COLORS = {
  'Own Fiber': JAZZ_RED,
  'IRU Fiber': '#8b5cf6',
  'FTTS': '#10b981'
};

const SLA_TARGET_HOURS = 4.0;

const App: React.FC = () => {
  const [data, setData] = useState<FiberCut[]>([]);
  const [filterWeek, setFilterWeek] = useState<string>('All');
  const [filterMonth, setFilterMonth] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [filterVendor, setFilterVendor] = useState<string>('All');
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [showAuditTrail, setShowAuditTrail] = useState<{show: boolean, segment: string, filterBreachedOnly: boolean}>({
    show: false, 
    segment: '', 
    filterBreachedOnly: false
  });
  const [isCapturing, setIsCapturing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dashboardRef = useRef<HTMLDivElement>(null);

  const mttrRef = useRef<HTMLDivElement>(null);
  const ownVolRef = useRef<HTMLDivElement>(null);
  const iruVolRef = useRef<HTMLDivElement>(null);
  const fttsVolRef = useRef<HTMLDivElement>(null);
  const availabilityRef = useRef<HTMLDivElement>(null);
  const shiftRef = useRef<HTMLDivElement>(null);
  const cutsTrendRef = useRef<HTMLDivElement>(null);
  const efficacyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch(GOOGLE_SHEET_CSV_URL)
      .then(response => response.text())
      .then(csvText => {
        const parsed = processCsv(csvText);
        setData(parsed);
      })
      .catch(error => {
        console.error("Failed to load Google Sheets CSV:", error);
      });
  }, []);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const weeks = useMemo(() => ['All', ...(Array.from(new Set(data.map(o => o.week))) as string[])].sort((a, b) => a.localeCompare(b)), [data]);
  const months = useMemo(() => ['All', ...(Array.from(new Set(data.map(o => o.month))) as string[])].sort(), [data]);
  const vendorsList = useMemo(() => ['All', ...(Array.from(new Set(data.map(o => o.vendor))) as string[])].filter(v => v !== 'UNKNOWN').sort(), [data]);

  const filteredData = useMemo(() => {
    return data.filter(o => {
      const matchWeek = filterWeek === 'All' || o.week === filterWeek;
      const matchMonth = filterMonth === 'All' || o.month === filterMonth;
      const matchVendor = filterVendor === 'All' || o.vendor === filterVendor;
      const matchSearch = searchTerm === '' || 
        o.nearEnd.toLowerCase().includes(searchTerm.toLowerCase()) || 
        o.farEnd.toLowerCase().includes(searchTerm.toLowerCase()) ||
        o.reason.toLowerCase().includes(searchTerm.toLowerCase());
      return matchWeek && matchMonth && matchVendor && matchSearch;
    }).sort((a, b) => b.alarmOccurred.getTime() - a.alarmOccurred.getTime());
  }, [data, filterWeek, filterMonth, filterVendor, searchTerm]);

  const stats = useMemo(() => calculateStats(filteredData), [filteredData]);
  const vendorRatings = useMemo(() => calculateVendorRatings(filteredData), [filteredData]);
  
  const fttsVendorRatings = useMemo(() => calculateVendorRatings(filteredData.filter(o => o.category === 'FTTS')), [filteredData]);
  const ownVendorRatings = useMemo(() => calculateVendorRatings(filteredData.filter(o => o.category === 'Own Fiber')), [filteredData]);
  const iruVendorRatings = useMemo(() => calculateVendorRatings(filteredData.filter(o => o.category === 'IRU Fiber')), [filteredData]);

  const categoryStats = useMemo(() => getDetailedGroupStats(filteredData), [filteredData]);
  const trendData = useMemo(() => getComboTrendData(filteredData), [filteredData]);
  const hotspotData = useMemo(() => getHotspotData(filteredData), [filteredData]);
  const shiftData = useMemo(() => getShiftDistribution(filteredData), [filteredData]);

  const breachStats = useMemo(() => {
    const segments = [
      { id: 'FTTS', label: 'FTTS Backbone' },
      { id: 'Own Fiber', label: 'Own Backbone' },
      { id: 'IRU Fiber', label: 'IRU Backbone' }
    ];

    return segments.map(seg => {
      const segData = filteredData.filter(d => d.category === seg.id);
      const breached = segData.filter(d => d.revisedDurationHours > 4 || d.slaStatus === 'Breached');
      const count = breached.length;
      const total = segData.length;
      const percent = total > 0 ? (count / total) * 100 : 0;
      
      let colorClass = 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
      let iconColor = 'text-emerald-500';
      if (count > 0) {
        if (percent < 10) {
          colorClass = 'text-amber-400 bg-amber-500/10 border-amber-500/20';
          iconColor = 'text-amber-500';
        } else {
          colorClass = 'text-rose-400 bg-rose-500/10 border-rose-500/20';
          iconColor = 'text-rose-500';
        }
      }

      return {
        ...seg,
        count,
        percent,
        colorClass,
        iconColor
      };
    });
  }, [filteredData]);

  const captureSection = async (ref: React.RefObject<HTMLDivElement>, filename: string) => {
    if (!ref.current) return;
    try {
      setIsCapturing(true);
      const dataUrl = await toPng(ref.current, { backgroundColor: DARK_BG, quality: 1, pixelRatio: 2 });
      const link = document.createElement('a');
      link.download = filename + ".png";
      link.href = dataUrl;
      link.click();
    } catch (err) { 
      console.error('Capture failed', err); 
    } finally {
      setIsCapturing(false);
    }
  };

  const copyToClipboard = () => {
    const report = generateManagementReport(stats, vendorRatings, hotspotData as any, { week: filterWeek, month: filterMonth });
    navigator.clipboard.writeText(report).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const DownloadBtn = ({ onClick }: { onClick: () => void }) => (
    <button onClick={(e) => { e.stopPropagation(); onClick(); }} className="p-1.5 hover:bg-slate-800 rounded transition-colors text-slate-400 hover:text-white"><Download size={14} /></button>
  );

  const AuditTrailButton = ({ color, segment }: { color: string, segment: string }) => (
    <button 
      onClick={() => setShowAuditTrail({ show: true, segment, filterBreachedOnly: false })}
      className={`flex items-center gap-1.5 ${color} bg-opacity-10 px-2 py-1 rounded-full border border-current text-[8px] font-black uppercase tracking-widest transition-all hover:bg-opacity-20`}
    >
       Audit Trail
    </button>
  );

  const darkTooltipProps = {
    contentStyle: { 
      backgroundColor: '#0F172A', 
      borderColor: 'rgba(255, 255, 255, 0.2)', 
      borderRadius: '12px',
      padding: '12px',
      border: '1px solid rgba(255, 255, 255, 0.1)',
      boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.6)'
    },
    itemStyle: { color: '#FFFFFF', fontSize: '12px', fontWeight: '800' },
    labelStyle: { color: '#94A3B8', fontSize: '11px', fontWeight: '900', marginBottom: '6px', textTransform: 'uppercase' as const }
  };

  const CategoryVolumeChart = ({ title, data, color, chartRef }: { title: string, data: any[], color: string, chartRef: any }) => (
    <div ref={chartRef} className="bg-[#0F172A] rounded-xl shadow-sm border border-slate-800 p-5 h-[420px] flex flex-col overflow-hidden">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xs font-black uppercase tracking-widest text-slate-200 flex items-center gap-2 italic">
          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} /> {title}
        </h3>
        <DownloadBtn onClick={() => captureSection(chartRef, title.replace(/\s+/g, '_'))} />
      </div>
      <div className="flex-1 w-full">
        {isMounted && (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 30, right: 10, left: -25, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
              <XAxis dataKey="vendor" fontSize={9} fontWeight="900" axisLine={false} tickLine={false} interval={0} stroke="#64748b" tickFormatter={(v) => v.length > 8 ? v.substring(0, 8) + '..' : v} />
              <YAxis fontSize={9} axisLine={false} tickLine={false} stroke="#64748b" />
              <Tooltip {...darkTooltipProps} cursor={{fill: '#1e293b'}} />
              <Bar dataKey="cutCount" fill={color} radius={[4, 4, 0, 0]} barSize={34}>
                <LabelList dataKey="compliance" position="top" content={(props: any) => (
                    <text x={props.x + props.width / 2} y={props.y - 10} textAnchor="middle" fill="#94a3b8" style={{ fontSize: '9px', fontWeight: '900' }}>
                      {`${props.value.toFixed(1)}% SLA`}
                    </text>
                  )}
                />
                <LabelList dataKey="cutCount" position="insideBottom" offset={10} content={(props: any) => (
                    <text x={props.x + props.width / 2} y={props.y + props.height - 10} textAnchor="middle" fill="#fff" style={{ fontSize: '10px', fontWeight: '1000' }}>
                      {`(${props.value})`}
                    </text>
                  )}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );

  const AuditTrailModal = () => {
    if (!showAuditTrail.show) return null;
    let segmentData = filteredData.filter(d => d.category === showAuditTrail.segment);
    
    if (showAuditTrail.filterBreachedOnly) {
      segmentData = segmentData.filter(d => d.revisedDurationHours > 4 || d.slaStatus === 'Breached');
    }

    return (
      <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 md:p-10 bg-slate-900/90 backdrop-blur-md animate-fade-in no-print overflow-y-auto">
        <div className="bg-[#0F172A] rounded-3xl shadow-2xl w-full max-w-6xl animate-scale-up border border-slate-800 overflow-hidden flex flex-col max-h-[90vh] my-auto">
          <div className="px-8 py-6 flex items-center justify-between border-b border-slate-800 shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-[#E11E2B] rounded-xl text-white shadow-sm"><Calculator size={24} /></div>
              <div>
                <h3 className="text-xl font-black text-white uppercase italic tracking-tighter">Calculation Audit Trail</h3>
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                  {showAuditTrail.segment} Verification Index 
                  {showAuditTrail.filterBreachedOnly && <span className="text-rose-500 ml-2">— BREACHED ONLY</span>}
                </p>
              </div>
            </div>
            <button onClick={() => setShowAuditTrail({show: false, segment: '', filterBreachedOnly: false})} className="p-2 hover:bg-slate-800 rounded-xl transition-all"><X size={20} className="text-slate-400" /></button>
          </div>
          <div className="overflow-y-auto flex-1 p-8 bg-[#020617] custom-scrollbar">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
              {[
                { step: "01", title: "Capture MTTR", desc: "System measures full alarm duration (T1 to T2)." },
                { step: "02", title: "Context Scan", desc: "Filters for Force Majeure or Restricted Corridors." },
                { step: "03", title: "Apply Subtraction", desc: "Removes Security Window hours (20:00-08:00) if applicable." },
                { step: "04", title: "Final Validation", desc: "Revised MTTR determines SLA compliance status." }
              ].map((item, idx) => (
                <div key={idx} className="bg-[#0F172A] border border-slate-800 p-4 rounded-2xl shadow-sm relative overflow-hidden">
                  <div className="text-[40px] font-black text-slate-800 absolute -right-2 -bottom-4 select-none opacity-50">{item.step}</div>
                  <h5 className="text-[10px] font-black text-white uppercase tracking-widest mb-1 relative z-10">{item.title}</h5>
                  <p className="text-[9px] font-bold text-slate-400 leading-relaxed relative z-10">{item.desc}</p>
                </div>
              ))}
            </div>

            <div className="bg-[#0F172A] border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
               <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                     <thead><tr className="border-b border-slate-800 bg-slate-900/50"><th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest">Week</th><th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest">Link (Near ↔ Far)</th><th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest">Vendor</th><th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest">Raw</th><th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest">Revised</th><th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest text-center">SLA</th><th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest text-right">Avail</th></tr></thead>
                     <tbody className="divide-y divide-slate-800">{segmentData.map((d, idx) => (<tr key={idx} className="hover:bg-slate-800/30 transition-colors text-slate-200"><td className="px-6 py-4 text-[11px] font-black">{d.week}</td><td className="px-6 py-4"><span className="text-[10px] font-black uppercase italic truncate block max-w-[200px]">{d.nearEnd.split('_')[0]} ↔ {d.farEnd.split('_')[0]}</span></td><td className="px-6 py-4 text-[10px] font-black uppercase text-slate-400">{d.vendor}</td><td className="px-6 py-4 text-[11px] font-mono font-bold text-slate-500">{formatHoursToHHMM(d.durationHours)}</td><td className="px-6 py-4"><span className={`text-[12px] font-mono font-black ${d.revisedDurationHours === 0 ? 'text-blue-400' : 'text-slate-200'}`}>{formatHoursToHHMM(d.revisedDurationHours)}</span></td><td className="px-6 py-4 text-center"><span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest ${d.slaStatus === 'Compliant' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>{d.slaStatus}</span></td><td className="px-6 py-4 text-right"><span className="text-[10px] font-black">{d.availability.toFixed(4)}%</span></td></tr>))}</tbody>
                  </table>
               </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#020617] pb-10 font-sans text-slate-200">
      {isCapturing && (
        <div className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-slate-900/90 backdrop-blur-md text-white">
          <div className="w-10 h-10 border-4 border-[#e11e2b] border-t-transparent rounded-full animate-spin mb-6" />
          <h2 className="text-xs font-black uppercase tracking-widest italic animate-pulse">Processing Intelligence...</h2>
        </div>
      )}

      {/* Responsive Brand Header */}
      <nav className="bg-[#0F172A] border-b border-slate-800 sticky top-0 z-50 no-print shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-col lg:flex-row lg:h-24 justify-between items-center gap-4">
            <div className="flex items-center gap-4 w-full lg:w-auto px-1 lg:px-0">
               <div className="flex flex-col items-center shrink-0">
                  <div className="w-12 h-12 lg:w-16 lg:h-16 flex items-center justify-center rounded-full bg-gradient-to-b from-[#E41F2C] to-[#510E42] shadow-2xl border border-white/10 overflow-hidden">
                    <svg viewBox="0 0 100 100" className="w-9 h-9 lg:w-11 lg:h-11" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path 
                        d="M10 50.5C26 50.5 30 50.5 31.5 50.5C32.5 50.5 34.5 52.5 34.5 56.5C34.5 60.5 33.5 72.5 26.5 75.5C19.5 78.5 15.5 73.5 15.5 64.5V26.5M36 50.5C42 50.5 48.5 50.5 52.5 50.5C56.5 50.5 57.5 53.5 57.5 58.5C57.5 63.5 57.5 71.5 64 71.5C70.5 71.5 71.5 63.5 71.5 58.5C71.5 53.5 73.5 50.5 78.5 50.5C83.5 50.5 88.5 50.5 92.5 50.5C96.5 50.5 98.5 53.5 98.5 58.5C98.5 63.5 98.5 71.5 105 71.5" 
                        stroke="white" 
                        strokeWidth="6" 
                        strokeLinecap="round" 
                        strokeLinejoin="round"
                        transform="translate(-5, 0)"
                      />
                    </svg>
                  </div>
                  <span className="text-[6.5px] lg:text-[7.5px] font-black text-white mt-1.5 tracking-[0.4em] uppercase leading-none opacity-90">JAZZWORLD</span>
               </div>
               <div className="h-10 lg:h-12 w-px bg-slate-800 mx-1 lg:mx-3" />
               <div className="min-w-0">
                 <h1 className="text-sm lg:text-xl font-black italic tracking-tighter uppercase leading-none text-white truncate">NORTH FIBER DASHBOARD</h1>
                 <p className="text-[7px] lg:text-[9px] font-bold uppercase tracking-[0.25em] text-[#e11e2b] mt-1">JAZZ WORLD ANALYTICS</p>
               </div>
            </div>

            <div className="flex flex-wrap items-center justify-center lg:justify-end gap-2 lg:gap-3 w-full lg:w-auto">
               <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg px-2 py-0.5">
                 <Calendar size={12} className="text-[#e11e2b] ml-1 lg:ml-2" />
                 <select className="bg-transparent outline-none cursor-pointer text-[8px] lg:text-[9px] font-black uppercase p-1.5 lg:p-2 text-slate-300" value={filterMonth} onChange={(e) => setFilterMonth(e.target.value)}>
                   <option value="All">All Months</option>
                   {months.filter(m => m !== 'All').map(m => <option key={m} value={m}>{m}</option>)}
                 </select>
               </div>
               <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg px-2 py-0.5">
                 <Filter size={12} className="text-[#e11e2b] ml-1 lg:ml-2" />
                 <select className="bg-transparent outline-none cursor-pointer text-[8px] lg:text-[9px] font-black uppercase p-1.5 lg:p-2 text-slate-300" value={filterWeek} onChange={(e) => setFilterWeek(e.target.value)}>
                   <option value="All">All Weeks</option>
                   {weeks.filter(w => w !== 'All').map(w => <option key={w} value={w}>{w}</option>)}
                 </select>
               </div>
               <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg px-2 py-0.5">
                 <Layers size={12} className="text-[#e11e2b] ml-1 lg:ml-2" />
                 <select className="bg-transparent outline-none cursor-pointer text-[8px] lg:text-[9px] font-black uppercase p-1.5 lg:p-2 text-slate-300" value={filterVendor} onChange={(e) => setFilterVendor(e.target.value)}>
                   <option value="All">All Vendors</option>
                   {vendorsList.map(v => <option key={v} value={v}>{v}</option>)}
                 </select>
               </div>
               <div className="relative flex-1 lg:flex-none">
                 <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
                 <input type="text" placeholder="SEARCH..." className="bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-4 py-1.5 text-[8px] lg:text-[10px] font-bold outline-none focus:ring-1 focus:ring-[#e11e2b]/50 w-full lg:w-48 text-white uppercase placeholder:text-slate-600" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
               </div>
            </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 mt-8" ref={dashboardRef}>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          <MetricCard title="GROSS FIBER CUTS" value={stats.totalCuts} icon={<ShieldAlert />} color="bg-[#e11e2b]" />
          <MetricCard title="AVAILABILITY" value={`${stats.avgAvailability.toFixed(2)}%`} icon={<Signal />} color="bg-emerald-600" />
          <MetricCard title="BACKBONE MTTR" value={formatHoursToHHMM(stats.avgRevisedMTTR)} icon={<Clock />} color="bg-blue-600" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          {[
            { label: 'FTTS SEGMENT', id: 'FTTS', color: 'text-emerald-500', hoverColor: 'hover:border-emerald-500/30', barColor: 'text-emerald-400' },
            { label: 'OWN BACKBONE', id: 'Own Fiber', color: 'text-[#e11e2b]', hoverColor: 'hover:border-[#e11e2b]/30', barColor: 'text-[#e11e2b]' },
            { label: 'IRU BACKBONE', id: 'IRU Fiber', color: 'text-purple-400', hoverColor: 'hover:border-purple-500/30', barColor: 'text-purple-400' }
          ].map((seg) => {
            const segmentInfo = categoryStats.find(s => s.name === seg.id);
            return (
              <div key={seg.id} className={`bg-[#0F172A] p-5 rounded-2xl shadow-sm border border-slate-800 flex flex-col transition-all ${seg.hoverColor}`}>
                <div className="flex items-center justify-between mb-4">
                  <h4 className={`text-[10px] font-black uppercase tracking-widest ${seg.color}`}>{seg.label}</h4>
                  <AuditTrailButton color={seg.barColor} segment={seg.id} />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="flex flex-col">
                    <p className="text-[7px] font-black text-slate-500 uppercase mb-1">Avg MTTR</p>
                    <p className="text-sm lg:text-lg font-black text-white font-mono">{formatHoursToHHMM(segmentInfo?.averageMttr || 0)}</p>
                  </div>
                  <div className="flex flex-col border-x border-slate-800 px-2">
                    <p className="text-[7px] font-black text-slate-500 uppercase mb-1">Med MTTR</p>
                    <p className="text-sm lg:text-lg font-black text-white font-mono">{formatHoursToHHMM(segmentInfo?.medianMttr || 0)}</p>
                  </div>
                  <div className="flex flex-col text-right">
                    <p className="text-[7px] font-black text-slate-500 uppercase mb-1">Volume</p>
                    <p className="text-sm lg:text-lg font-black text-white">{segmentInfo?.count || 0}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* SLA Breach Summary (Post-Revision) Section */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-1.5 bg-rose-500/10 rounded-lg text-rose-500"><AlertTriangle size={18} /></div>
            <div>
              <h3 className="text-xs font-black uppercase tracking-widest text-white italic">SLA BREACH SUMMARY (POST-REVISION)</h3>
              <p className="text-[8px] font-bold uppercase text-slate-500">AUDITED INCIDENTS EXCEEDING 04:00 RESTORATION THRESHOLD.</p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {breachStats.map((seg) => (
              <button 
                key={seg.id}
                onClick={() => setShowAuditTrail({ show: true, segment: seg.id, filterBreachedOnly: true })}
                className={`bg-[#0F172A] p-5 rounded-2xl shadow-sm border border-slate-800 flex items-start gap-4 transition-all group hover:border-rose-500/50 text-left`}
              >
                <div className={`p-2.5 rounded-xl ${seg.colorClass} shadow-lg shrink-0 group-hover:scale-110 transition-transform`}>
                  {seg.count > 0 ? <AlertCircle size={20} /> : <CheckCircle2 size={20} />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1 leading-tight group-hover:text-slate-300">
                    {seg.label}
                  </p>
                  <div className="flex items-baseline gap-2">
                    <h3 className="text-2xl font-black text-white leading-none tracking-tight">
                      {seg.count}
                    </h3>
                    <span className={`text-[10px] font-black uppercase ${seg.count > 0 ? seg.iconColor : 'text-slate-600'}`}>
                      Breached Cases
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    <div className="flex-1 h-1 bg-slate-800 rounded-full overflow-hidden">
                      <div className={`h-full ${seg.count > 0 ? (seg.percent > 10 ? 'bg-rose-500' : 'bg-amber-500') : 'bg-emerald-500'}`} style={{ width: `${seg.percent}%` }} />
                    </div>
                    <span className={`text-[9px] font-black font-mono ${seg.count > 0 ? seg.iconColor : 'text-slate-600'}`}>
                      {seg.percent.toFixed(1)}%
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <div className="bg-[#0F172A] rounded-xl shadow-sm border border-slate-800 p-6 h-[420px] flex flex-col overflow-hidden" ref={mttrRef}>
            <div className="flex items-center justify-between mb-2">
               <div>
                  <h3 className="text-xs font-black uppercase tracking-widest text-slate-200 flex items-center gap-2 italic">MTTR DISTRIBUTION BY CATEGORY</h3>
                  <p className="text-[8px] font-bold uppercase text-slate-500">SEGMENT EFFICIENCY BENCHMARKED AGAINST SLA.</p>
               </div>
               <DownloadBtn onClick={() => captureSection(mttrRef, 'MTTR_Volume_Dual')} />
            </div>
            <div className="flex-1 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={categoryStats} margin={{ top: 25, right: 30, left: -20, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
                  <XAxis dataKey="name" fontSize={10} fontWeight="800" axisLine={false} tickLine={false} stroke="#64748b" />
                  <YAxis yAxisId="left" orientation="left" fontSize={10} axisLine={false} tickLine={false} stroke="#64748b" />
                  <YAxis yAxisId="right" orientation="right" fontSize={10} axisLine={false} tickLine={false} stroke="#64748b" />
                  <Tooltip {...darkTooltipProps} />
                  <Legend verticalAlign="top" align="right" height={36} wrapperStyle={{ fontSize: '9px', fontWeight: '800', textTransform: 'uppercase' }} />
                  <ReferenceLine yAxisId="left" y={SLA_TARGET_HOURS} stroke={JAZZ_RED} strokeDasharray="5 5" />
                  <Bar yAxisId="left" dataKey="averageMttr" radius={[4, 4, 0, 0]} barSize={48} name="MTTR (hrs)">
                    {categoryStats.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.averageMttr > SLA_TARGET_HOURS ? JAZZ_RED : '#10b981'} />
                    ))}
                    <LabelList dataKey="averageMttr" position="top" content={(props: any) => (
                        <text x={props.x + props.width / 2} y={props.y - 10} textAnchor="middle" fill="#fff" style={{ fontSize: '11px', fontWeight: '900' }}>
                          {formatHoursToHHMM(props.value)}
                        </text>
                      )}
                    />
                    <LabelList dataKey="count" position="insideBottom" offset={10} content={(props: any) => (
                        <text x={props.x + props.width / 2} y={props.y + props.height - 10} textAnchor="middle" fill="#fff" style={{ fontSize: '10px', fontWeight: '1000' }}>
                          {`(${props.value} cuts)`}
                        </text>
                      )}
                    />
                  </Bar>
                  <Line yAxisId="right" type="monotone" dataKey="count" stroke="#334155" strokeWidth={3} dot={{ r: 5, fill: '#334155', strokeWidth: 2, stroke: '#fff' }} name="Volume" />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-[#0F172A] rounded-xl shadow-sm border border-slate-800 p-6 h-[420px] flex flex-col" ref={availabilityRef}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xs font-black uppercase tracking-widest text-slate-200 italic">NETWORK AVAILABILITY TRACE (%)</h3>
              <DownloadBtn onClick={() => captureSection(availabilityRef, 'Availability_Trace')} />
            </div>
            <div className="flex-1 overflow-hidden">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 20, right: 30, left: -10, bottom: 0 }}>
                  <defs><linearGradient id="gAvail" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#10b981" stopOpacity={0.1}/><stop offset="95%" stopColor="#10b981" stopOpacity={0}/></linearGradient></defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
                  <XAxis dataKey="week" fontSize={9} fontWeight="800" axisLine={false} tickLine={false} stroke="#64748b" />
                  <YAxis fontSize={9} domain={[99.5, 100]} axisLine={false} tickLine={false} stroke="#64748b" />
                  <Tooltip {...darkTooltipProps} />
                  <Area type="monotone" dataKey="availability" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#gAvail)">
                     <LabelList dataKey="availability" position="top" offset={10} formatter={(v: number) => `${v.toFixed(2)}%`} style={{ fontSize: '8px', fontWeight: '900', fill: '#10b981' }} />
                  </Area>
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="bg-[#0F172A] rounded-xl shadow-sm border border-slate-800 p-6 h-[250px] mb-6 flex flex-col" ref={cutsTrendRef}>
          <div className="flex items-center justify-between mb-4">
             <h3 className="text-xs font-black uppercase tracking-widest text-slate-200 flex items-center gap-2 italic">WEEKLY FIBER CUTS TREND</h3>
             <DownloadBtn onClick={() => captureSection(cutsTrendRef, 'Weekly_Cuts_Trend')} />
          </div>
          <div className="flex-1 overflow-hidden">
             <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData} margin={{ top: 10, right: 20, left: -20, bottom: 0 }}>
                   <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
                   <XAxis dataKey="week" fontSize={9} fontWeight="900" axisLine={false} tickLine={false} stroke="#64748b" />
                   <YAxis fontSize={9} axisLine={false} tickLine={false} stroke="#64748b" />
                   <Tooltip {...darkTooltipProps} />
                   <Line type="monotone" dataKey="cuts" stroke="#6366f1" strokeWidth={3} dot={{ r: 5, fill: '#6366f1' }} name="Cuts">
                      <LabelList dataKey="cuts" position="top" offset={10} style={{ fontSize: '10px', fontWeight: '1000', fill: '#818cf8' }} />
                   </Line>
                </LineChart>
             </ResponsiveContainer>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
           <CategoryVolumeChart title="OWN FIBER VENDORS" data={ownVendorRatings} color={JAZZ_RED} chartRef={ownVolRef} />
           <CategoryVolumeChart title="IRU FIBER VENDORS" data={iruVendorRatings} color="#8b5cf6" chartRef={iruVolRef} />
           <CategoryVolumeChart title="FTTS VENDORS" data={fttsVendorRatings} color="#10b981" chartRef={fttsVolRef} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <div className="bg-[#0F172A] rounded-xl shadow-sm border border-slate-800 p-6 h-[420px] flex flex-col" ref={efficacyRef}>
               <div className="flex items-center justify-between mb-4">
                 <h3 className="text-xs font-black uppercase tracking-widest text-slate-200 italic">OPERATIONAL EFFICACY COMBO</h3>
                 <DownloadBtn onClick={() => captureSection(efficacyRef, 'Efficacy_Combo')} />
               </div>
               <div className="flex-1 overflow-hidden">
                 <ResponsiveContainer width="100%" height="100%">
                   <ComposedChart data={trendData} margin={{ top: 20, right: 20, left: -10, bottom: 0 }}>
                     <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
                     <XAxis dataKey="week" fontSize={9} fontWeight="800" axisLine={false} tickLine={false} stroke="#64748b" />
                     <YAxis yAxisId="left" fontSize={9} axisLine={false} tickLine={false} stroke="#64748b" />
                     <YAxis yAxisId="right" orientation="right" fontSize={9} axisLine={false} tickLine={false} stroke="#64748b" />
                     <Tooltip {...darkTooltipProps} />
                     <Bar yAxisId="left" dataKey="cuts" fill="#334155" radius={[4, 4, 0, 0]} barSize={30} name="Cuts">
                        <LabelList dataKey="cuts" position="top" offset={5} style={{ fontSize: '10px', fontWeight: '1000', fill: '#94a3b8' }} />
                     </Bar>
                     <Line yAxisId="right" type="monotone" dataKey="compliance" stroke="#e11e2b" strokeWidth={3} dot={{ r: 4, fill: '#e11e2b' }} name="SLA %">
                        <LabelList dataKey="compliance" position="top" offset={10} formatter={(v: number) => `${v.toFixed(0)}%`} style={{ fontSize: '9px', fontWeight: '900', fill: '#e11e2b' }} />
                     </Line>
                   </ComposedChart>
                 </ResponsiveContainer>
               </div>
            </div>

            <div className="bg-[#0F172A] rounded-xl shadow-sm border border-slate-800 p-6 h-[420px] flex flex-col" ref={shiftRef}>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-black uppercase tracking-widest text-slate-200 italic">DAY VS NIGHT CUT DISTRIBUTION</h3>
                <DownloadBtn onClick={() => captureSection(shiftRef, 'Shift_Distribution')} />
              </div>
              <div className="flex-1 overflow-hidden">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie 
                      data={shiftData} 
                      cx="50%" 
                      cy="50%" 
                      innerRadius={60} 
                      outerRadius={100} 
                      paddingAngle={8} 
                      dataKey="value" 
                      stroke="none" 
                      label={(props: any) => (
                        <text 
                          x={props.x} 
                          y={props.y} 
                          fill="#cbd5e1" 
                          textAnchor={props.textAnchor} 
                          dominantBaseline="central"
                          style={{ fontSize: '10px', fontWeight: '900' }}
                        >
                          {`${props.name} (${(props.percent * 100).toFixed(1)}%)`}
                        </text>
                      )}
                    >
                      {shiftData.map((e, i) => <Cell key={`pie-v-${i}`} fill={i === 0 ? JAZZ_RED : '#312e81'} />)}
                    </Pie>
                    <Tooltip {...darkTooltipProps} />
                    <Legend iconType="circle" verticalAlign="bottom" wrapperStyle={{ fontSize: '9px', fontWeight: '1000', textTransform: 'uppercase', color: '#94a3b8', paddingTop: '20px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
        </div>

        <div className="bg-[#0F172A] rounded-3xl p-10 border border-slate-800 mb-10 overflow-hidden relative">
           <div className="flex flex-col md:flex-row items-start md:items-center gap-3 mb-10">
              <div className="flex items-center gap-3">
                <Zap size={20} className="text-[#e11e2b] animate-pulse" />
                <div>
                  <p className="text-[10px] font-black text-[#e11e2b] uppercase tracking-[0.3em]">REPEATED FAILURES</p>
                  <h2 className="text-3xl lg:text-5xl font-black italic tracking-tighter uppercase text-white leading-none">REGIONAL IMPACT<br/><span className="text-[#e11e2b]">LINKS</span></h2>
                </div>
              </div>
              <p className="md:ml-auto max-w-full md:max-w-[300px] text-[9px] font-bold text-slate-500 uppercase leading-relaxed md:text-right italic">
                 Links showing recurring fiber incidents. Data highlights segments requiring permanent relocation or reinforcement.
              </p>
           </div>
           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {hotspotData.map((h, i) => (
                <div key={i} className="bg-[#020617] border border-slate-800 rounded-2xl p-6 shadow-sm hover:border-[#e11e2b]/50 transition-all group flex items-center justify-between">
                   <div className="flex items-center gap-4">
                      <span className="text-xs font-black text-slate-800 italic group-hover:text-slate-700 transition-colors">{(i+1).toString().padStart(2, '0')}</span>
                      <div>
                         <h4 className="text-[12px] font-black uppercase italic text-white tracking-tighter group-hover:text-[#e11e2b] transition-colors">{h.name}</h4>
                         <p className="text-[8px] font-bold text-slate-500 uppercase tracking-widest mt-0.5">SLA: {h.compliance}% • {h.avgMttr} MTTR</p>
                      </div>
                   </div>
                   <div className="text-right">
                      <p className="text-3xl font-black text-[#e11e2b] leading-none">{h.count}</p>
                      <p className="text-[7px] font-black text-slate-600 uppercase tracking-widest">INCIDENTS</p>
                   </div>
                </div>
              ))}
           </div>
        </div>

        <div className="space-y-10 mb-10">
          <section>
            <h3 className="text-[10px] font-black uppercase tracking-[0.15em] text-emerald-500 mb-4 flex items-center gap-3">
              <div className="w-8 h-[1px] bg-emerald-900/50" /> FTTS PERFORMANCE LEAGUE <div className="flex-1 h-[1px] bg-emerald-900/50" />
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {fttsVendorRatings.map((rating) => <VendorScorecard key={rating.vendor + '-F'} rating={rating} />)}
            </div>
          </section>
          <section>
            <h3 className="text-[10px] font-black uppercase tracking-[0.15em] text-[#e11e2b] mb-4 flex items-center gap-3">
              <div className="w-8 h-[1px] bg-red-900/50" /> OWN BACKBONE LEAGUE <div className="flex-1 h-[1px] bg-red-900/50" />
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {ownVendorRatings.map((rating) => <VendorScorecard key={rating.vendor + '-O'} rating={rating} />)}
            </div>
          </section>
          <section>
            <h3 className="text-[10px] font-black uppercase tracking-[0.15em] text-purple-400 mb-4 flex items-center gap-3">
              <div className="w-8 h-[1px] bg-purple-900/50" /> IRU BACKBONE LEAGUE <div className="flex-1 h-[1px] bg-purple-900/50" />
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {iruVendorRatings.map((rating) => <VendorScorecard key={rating.vendor + '-I'} rating={rating} />)}
            </div>
          </section>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 no-print mt-10 mb-8">
          <button onClick={() => setShowEmailModal(true)} className="flex items-center gap-2 bg-[#e11e2b] text-white px-6 py-2.5 rounded-lg text-[9px] font-black uppercase tracking-widest shadow-md hover:scale-105 active:scale-95 transition-all"><Mail size={14} /> Dispatch Summary</button>
          <button onClick={() => window.print()} className="flex items-center gap-2 bg-slate-900 border border-slate-800 text-white px-6 py-2.5 rounded-lg text-[9px] font-black uppercase tracking-widest shadow-sm hover:bg-slate-800 transition-all"><FileText size={14} /> Print Report</button>
          <button onClick={() => fileInputRef.current?.click()} className="flex items-center gap-2 bg-slate-900 border border-slate-800 text-white px-6 py-2.5 rounded-lg text-[9px] font-black uppercase tracking-widest shadow-sm hover:bg-slate-800 transition-all"><Upload size={14} /> Import Global CSV</button>
          <input type="file" ref={fileInputRef} onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              const reader = new FileReader();
              reader.onload = (event) => setData(processCsv(event.target?.result as string));
              reader.readAsText(file);
            }
          }} accept=".csv" className="hidden" />
        </div>
      </div>

      <AuditTrailModal />

      {showEmailModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm no-print">
          <div className="bg-[#0F172A] border border-slate-800 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-scale-up">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
               <h3 className="text-[10px] font-black text-white uppercase italic tracking-widest">Dispatch Logic</h3>
               <button onClick={() => setShowEmailModal(false)} className="p-1 hover:bg-slate-800 rounded transition-colors text-slate-400"><X size={16} /></button>
            </div>
            <div className="p-6">
               <div className="flex gap-3 mb-6">
                  <button onClick={copyToClipboard} className="flex-1 flex flex-col items-center gap-2 p-4 bg-[#020617] border border-slate-800 rounded-xl hover:border-[#e11e2b] transition-all group">{copied ? <CheckCircle2 size={24} className="text-emerald-500" /> : <Copy size={24} className="text-slate-500 group-hover:text-[#e11e2b]" />}<span className="text-[9px] font-black uppercase text-slate-200">Copy Text</span></button>
                  <button onClick={() => captureSection(dashboardRef, 'Executive_Report')} className="flex-1 flex flex-col items-center gap-2 p-4 bg-[#020617] border border-slate-800 rounded-xl hover:border-emerald-500 transition-all group"><Download size={24} className="text-slate-500 group-hover:text-emerald-500" /><span className="text-[9px] font-black uppercase text-slate-200">Get Image</span></button>
               </div>
               <button onClick={() => {
                 const report = generateManagementReport(stats, vendorRatings, hotspotData as any, { week: filterWeek, month: filterMonth });
                 openEmailClient("[EXECUTIVE] North Fiber Operations Trace", report);
                 setShowEmailModal(false);
               }} className="w-full flex items-center justify-center gap-2 bg-[#e11e2b] text-white py-3 rounded-lg font-black uppercase text-[10px] hover:bg-red-700 shadow-xl transition-all active:scale-95"><Send size={14} /> Send Executive Email</button>
            </div>
          </div>
        </div>
      )}
      
      <style>{`
        @keyframes scaleUp { from { opacity: 0; transform: scale(0.98); } to { opacity: 1; transform: scale(1); } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        .animate-scale-up { animation: scaleUp 0.2s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        .animate-fade-in { animation: fadeIn 0.15s ease-out forwards; }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #334155; border-radius: 10px; }
        
        select option {
           background-color: #0F172A;
           color: #cbd5e1;
        }
      `}</style>
    </div>
  );
};

const LineChart: React.FC<any> = ({ children, data, margin }) => (
  <ResponsiveContainer width="100%" height="100%">
    <BarChart data={data} margin={margin}>
      {children}
    </BarChart>
  </ResponsiveContainer>
);

export default App;
