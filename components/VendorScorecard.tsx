
import React from 'react';
import { Star, Signal, GitMerge, LayoutGrid, TrendingUp, TrendingDown } from 'lucide-react';
import { VendorRating } from '../types';
import { formatHoursToHHMM } from '../utils/dataProcessor';

const JAZZ_RED = '#E11E2B';

interface VendorScorecardProps {
  rating: VendorRating;
}

const VendorScorecard: React.FC<VendorScorecardProps> = ({ rating }) => {
  const tierColors = {
    Gold: { bg: 'bg-amber-500', text: 'text-white' },
    Silver: { bg: 'bg-slate-500', text: 'text-white' },
    Bronze: { bg: 'bg-orange-600', text: 'text-white' },
    Poor: { bg: 'bg-slate-800', text: 'text-white' }
  };

  const renderStars = (score: number) => {
    const starCount = Math.round((score / 100) * 5);
    return (
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((s) => (
          <Star 
            key={s} 
            size={12} 
            className={`${s <= starCount ? 'fill-amber-400 text-amber-400' : 'text-slate-700'}`} 
          />
        ))}
      </div>
    );
  };

  const isUpTrend = rating.compliance >= 85;

  return (
    <div className="bg-[#0F172A] rounded-[2.5rem] border border-slate-800 shadow-md overflow-hidden flex flex-col relative group hover:border-[#e11e2b]/30 hover:shadow-lg transition-all duration-300">
      {/* Tier Badge */}
      <div className={`absolute top-0 right-0 px-6 py-2 rounded-bl-3xl ${tierColors[rating.tier].bg} ${tierColors[rating.tier].text} text-[10px] font-black uppercase tracking-widest shadow-sm`}>
        {rating.tier}
      </div>

      <div className="p-8 flex-1">
        {/* Header */}
        <div className="mb-6">
          <h3 className="text-xl font-black text-white uppercase italic tracking-tighter leading-none mb-3 group-hover:text-[#e11e2b] transition-colors">
            {rating.vendor}
          </h3>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
                {renderStars(rating.compliance)}
                <span className="text-[11px] font-black text-white uppercase italic">
                {rating.compliance.toFixed(1)}%
                </span>
            </div>
            {isUpTrend ? (
                <div className="flex items-center gap-1 text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
                    <TrendingUp size={12} />
                    <span className="text-[9px] font-black uppercase text-emerald-400">Gain</span>
                </div>
            ) : (
                <div className="flex items-center gap-1 text-rose-400 bg-rose-500/10 px-2.5 py-1 rounded-full border border-rose-500/20">
                    <TrendingDown size={12} />
                    <span className="text-[9px] font-black uppercase text-rose-400">Loss</span>
                </div>
            )}
          </div>
        </div>

        {/* Managed Volume Row */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="bg-[#020617] rounded-2xl p-4 border border-slate-800 flex flex-col items-center justify-center">
            <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1 text-center">Vol Managed</span>
            <span className="text-2xl font-black text-white leading-none font-mono">{rating.cutCount}</span>
          </div>
          <div className="bg-[#020617] rounded-2xl p-4 border border-slate-800 flex flex-col items-center justify-center">
            <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1 text-center">Impact Event</span>
            <span className={`text-2xl font-black leading-none font-mono ${rating.outageCount > 0 ? 'text-[#e11e2b]' : 'text-white'}`}>
              {rating.outageCount}
            </span>
          </div>
        </div>

        {/* Audit Efficacy */}
        <div className="bg-[#020617] rounded-[2rem] border border-slate-800 p-6 mb-6 shadow-sm group-hover:border-[#e11e2b]/20 transition-colors">
          <div className="flex items-center justify-between mb-4">
            <span className="text-[9px] font-black uppercase tracking-widest text-slate-500">Audit Efficacy</span>
            <Signal size={12} className="text-[#e11e2b]" />
          </div>
          <div className="flex items-end justify-between">
            <div>
              <p className="text-[8px] font-bold text-slate-500 uppercase mb-1">Avg MTTR</p>
              <p className="text-3xl font-black italic tracking-tighter leading-none font-mono text-white">{formatHoursToHHMM(rating.revisedMttr)}</p>
            </div>
            <div className="text-right">
              <p className="text-[8px] font-bold text-slate-500 uppercase mb-1">Breach Saved</p>
              <p className={`text-2xl font-black leading-none ${rating.breachSavings > 0 ? 'text-emerald-400' : 'text-slate-800'}`}>
                {rating.breachSavings}
              </p>
            </div>
          </div>
        </div>

        {/* Topology Breakdown */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          <div className="flex items-center justify-between px-3 py-2 bg-[#020617] rounded-xl border border-slate-800">
            <div className="flex items-center gap-2">
              <GitMerge size={12} className="text-[#e11e2b]" />
              <span className="text-[8px] font-black text-slate-500 uppercase tracking-tight">Ring</span>
            </div>
            <span className="text-[11px] font-black text-white">{rating.ringCount}</span>
          </div>
          <div className="flex items-center justify-between px-3 py-2 bg-[#020617] rounded-xl border border-slate-800">
            <div className="flex items-center gap-2">
              <LayoutGrid size={12} className="text-[#e11e2b]" />
              <span className="text-[8px] font-black text-slate-500 uppercase tracking-tight">Spur</span>
            </div>
            <span className="text-[11px] font-black text-white">{rating.spurCount}</span>
          </div>
        </div>

        {/* Footer Details */}
        <div className="space-y-3 pt-4 border-t border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest text-center">Traffic Downtime</span>
            <span className={`text-[11px] font-black uppercase font-mono ${rating.totalOutageInMin > 0 ? 'text-[#e11e2b]' : 'text-slate-400'}`}>
              {Math.round(rating.totalOutageInMin)} MIN
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest text-center">(2G + 4G Sites)</span>
            <span className="text-[11px] font-black uppercase text-slate-300 font-mono">
              {rating.totalOutage2G + rating.totalOutage4G} sites
            </span>
          </div>
        </div>
      </div>
      
      <div className="h-1.5 w-full bg-slate-900">
        <div 
          className={`h-full transition-all duration-1000 ${rating.compliance >= 90 ? 'bg-emerald-500' : rating.compliance >= 70 ? 'bg-[#e11e2b]' : 'bg-red-900'}`} 
          style={{ width: `${rating.compliance}%` }} 
        />
      </div>
    </div>
  );
};

export default VendorScorecard;
