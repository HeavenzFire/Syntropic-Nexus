import React from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { MetricPoint } from '../types';

interface SystemMetricsProps {
  data: MetricPoint[];
}

const SystemMetrics: React.FC<SystemMetricsProps> = ({ data }) => {
  return (
    <div className="w-full h-full flex flex-col">
      <div className="flex items-center justify-between mb-2 px-2">
         <h3 className="text-nexus-400 font-mono text-xs uppercase tracking-widest">Live Telemetry</h3>
         <div className="flex gap-4 text-[10px] font-mono">
            <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-nexus-accent"></div> ENTROPY</span>
            <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-nexus-500"></div> SYNERGY</span>
            <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-purple-500"></div> ENERGY</span>
         </div>
      </div>
      
      <div className="flex-1 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 5, right: 0, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="colorEntropy" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#00f0ff" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="#00f0ff" stopOpacity={0}/>
              </linearGradient>
              <linearGradient id="colorSynergy" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
              </linearGradient>
              <linearGradient id="colorEnergy" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#a855f7" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="#a855f7" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
            <XAxis dataKey="time" hide />
            <YAxis tick={{fontSize: 10, fill: '#666'}} stroke="#333" />
            <Tooltip 
                contentStyle={{ backgroundColor: 'rgba(10, 10, 15, 0.9)', border: '1px solid #333', borderRadius: '4px' }}
                itemStyle={{ fontSize: '12px' }}
                labelStyle={{ display: 'none' }}
            />
            <Area 
                type="monotone" 
                dataKey="entropy" 
                stroke="#00f0ff" 
                fillOpacity={1} 
                fill="url(#colorEntropy)" 
                isAnimationActive={false}
                strokeWidth={2}
            />
             <Area 
                type="monotone" 
                dataKey="synergy" 
                stroke="#3b82f6" 
                fillOpacity={1} 
                fill="url(#colorSynergy)" 
                isAnimationActive={false}
                strokeWidth={2}
            />
             <Area 
                type="monotone" 
                dataKey="energy" 
                stroke="#a855f7" 
                fillOpacity={1} 
                fill="url(#colorEnergy)" 
                isAnimationActive={false}
                strokeWidth={2}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default SystemMetrics;
