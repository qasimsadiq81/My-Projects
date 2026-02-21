
import React from 'react';

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  color: string;
}

const MetricCard: React.FC<MetricCardProps> = ({ title, value, subtitle, icon, color }) => {
  return (
    <div className="bg-[#0F172A] p-6 rounded-2xl shadow-md border border-slate-800 flex items-start gap-4 overflow-hidden group hover:border-[#e11e2b]/40 transition-all">
      <div className={`p-3 rounded-xl ${color} text-white shadow-lg shrink-0 group-hover:scale-110 transition-transform`}>
        {React.isValidElement(icon) ? React.cloneElement(icon as React.ReactElement<any>, { size: 24 }) : icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1 leading-tight">
          {title}
        </p>
        <h3 className="text-2xl font-black text-white leading-none tracking-tight truncate">
          {value}
        </h3>
        {subtitle && (
          <p className="text-[9px] font-bold text-slate-500 uppercase mt-1.5 truncate">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
};

export default MetricCard;
