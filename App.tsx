import React, { useState, useEffect, useRef } from 'react';
import { Activity, Cpu, Database, Network, Shield, AlertTriangle, Command, Zap, Terminal } from 'lucide-react';

import SyntropicCore from './components/SyntropicCore';
import SystemMetrics from './components/SystemMetrics';
import CommandInterface from './components/CommandInterface';

import { interpretSystemCommand } from './services/geminiService';
import { VisualParameters, MetricPoint, LogEntry, SystemStatus } from './types';

// Default initial state for 3D Engine
const INITIAL_PARAMS: VisualParameters = {
  nodeCount: 150,
  orbitSpeed: 0.5,
  connectionDistance: 8.0,
  networkExpansion: 25.0,
  coreInstability: 0.1,
  pulseRate: 1.0,
  colorScheme: 'neon'
};

const App: React.FC = () => {
  const [params, setParams] = useState<VisualParameters>(INITIAL_PARAMS);
  const [metrics, setMetrics] = useState<MetricPoint[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [status, setStatus] = useState<SystemStatus>(SystemStatus.STABLE);
  const [isLoading, setIsLoading] = useState(false);
  const logContainerRef = useRef<HTMLDivElement>(null);

  // Initialize metrics with dummy data
  useEffect(() => {
    const initialMetrics: MetricPoint[] = [];
    const now = new Date().getTime();
    for (let i = 0; i < 20; i++) {
        initialMetrics.push({
            time: new Date(now - (20 - i) * 1000).toISOString(),
            entropy: 30 + Math.random() * 10,
            synergy: 50 + Math.random() * 10,
            energy: 70 + Math.random() * 10,
        });
    }
    setMetrics(initialMetrics);
    addLog("Holographic Engine Initialized.", "SYSTEM", "success");
    addLog("Digital Twin Online. Waiting for operator...", "AI_CORE", "info");
  }, []);

  // Auto-scroll logs
  useEffect(() => {
    if (logContainerRef.current) {
        logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [logs]);

  // Metric ticker simulation (continual background updates)
  useEffect(() => {
    const interval = setInterval(() => {
        setMetrics(prev => {
            const last = prev[prev.length - 1];
            // Drifts based on current params
            const entropyDrift = (Math.random() - 0.5) * 5 + (params.coreInstability * 8);
            const synergyDrift = (Math.random() - 0.5) * 5 - (params.coreInstability * 5);
            const energyDrift = (Math.random() - 0.5) * 5 + (Math.abs(params.orbitSpeed) * 2);

            const newPoint: MetricPoint = {
                time: new Date().toISOString(),
                entropy: Math.max(0, Math.min(100, last.entropy + entropyDrift)),
                synergy: Math.max(0, Math.min(100, last.synergy + synergyDrift)),
                energy: Math.max(0, Math.min(100, last.energy + energyDrift)),
            };
            return [...prev.slice(1), newPoint];
        });
    }, 1000);
    return () => clearInterval(interval);
  }, [params]);


  const addLog = (message: string, source: LogEntry['source'], type: LogEntry['type']) => {
    setLogs(prev => [...prev, {
        id: Math.random().toString(36).substr(2, 9),
        timestamp: new Date().toLocaleTimeString(),
        message,
        source,
        type
    }]);
  };

  const handleCommand = async (cmd: string) => {
    setIsLoading(true);
    setStatus(SystemStatus.ANALYZING);
    addLog(`Command received: "${cmd}"`, "USER", "info");

    try {
        const update = await interpretSystemCommand(cmd, params);
        
        addLog(update.message, "AI_CORE", "success");
        
        // Update Parameters
        setParams(update.parameters);
        setStatus(SystemStatus.EVOLVING);

        // Instant metric bump based on AI prediction
        setMetrics(prev => {
            const last = prev[prev.length - 1];
            const newPoint: MetricPoint = {
                time: new Date().toISOString(),
                entropy: Math.max(0, Math.min(100, last.entropy + update.metrics.entropyDelta)),
                synergy: Math.max(0, Math.min(100, last.synergy + update.metrics.synergyDelta)),
                energy: Math.max(0, Math.min(100, last.energy + update.metrics.energyDelta)),
            };
            return [...prev.slice(1), newPoint];
        });

        setTimeout(() => setStatus(SystemStatus.STABLE), 2000);

    } catch (error: any) {
        console.error(error);
        addLog(`Error processing command: ${error.message}`, "SYSTEM", "error");
        setStatus(SystemStatus.UNSTABLE);
    } finally {
        setIsLoading(false);
    }
  };

  return (
    <div className="flex h-screen w-screen bg-nexus-900 text-gray-200 overflow-hidden font-sans">
        
        {/* Left Sidebar: System Info */}
        <div className="w-64 bg-nexus-800 border-r border-nexus-700 flex flex-col z-20 shadow-xl hidden md:flex">
            <div className="p-5 border-b border-nexus-700 bg-nexus-900/50 backdrop-blur-md">
                <div className="flex items-center gap-2 mb-1">
                    <Database className="text-nexus-accent" size={24} />
                    <h1 className="font-bold text-lg tracking-wider text-white">NEXUS CORE</h1>
                </div>
                <div className="flex items-center gap-2 text-xs font-mono text-nexus-400">
                    <div className={`w-2 h-2 rounded-full ${isLoading ? 'bg-yellow-400 animate-pulse' : 'bg-green-500'}`}></div>
                    STATUS: {status}
                </div>
            </div>
            
            <div className="flex-1 overflow-hidden flex flex-col p-4 gap-4">
                {/* Stats Panel */}
                <div className="bg-nexus-900/50 rounded-lg p-3 border border-nexus-700/50">
                    <h3 className="text-xs font-mono text-nexus-500 mb-2 flex items-center gap-2"><Cpu size={12}/> CORE PARAMETERS</h3>
                    <div className="space-y-2 text-xs font-mono text-gray-400">
                        <div className="flex justify-between"><span>Nodes</span> <span className="text-white">{params.nodeCount}</span></div>
                        <div className="flex justify-between"><span>Orbit Vel</span> <span className="text-white">{params.orbitSpeed.toFixed(1)}</span></div>
                        <div className="flex justify-between"><span>Radius</span> <span className="text-white">{params.networkExpansion.toFixed(0)}</span></div>
                        <div className="flex justify-between"><span>Stability</span> <span className="text-white">{(1 - params.coreInstability).toFixed(2)}</span></div>
                        <div className="flex justify-between"><span>Theme</span> <span className="text-nexus-accent uppercase">{params.colorScheme}</span></div>
                    </div>
                </div>

                 {/* Logs Panel */}
                <div className="flex-1 flex flex-col min-h-0 bg-black/40 rounded-lg border border-nexus-700/30 overflow-hidden">
                     <div className="p-2 bg-nexus-800/50 border-b border-nexus-700/30 flex items-center gap-2 text-xs text-nexus-400 font-mono">
                        <Terminal size={12}/> SYSTEM LOGS
                     </div>
                     <div ref={logContainerRef} className="flex-1 overflow-y-auto p-2 space-y-2 font-mono text-[10px]">
                        {logs.map((log) => (
                            <div key={log.id} className="opacity-80 hover:opacity-100 transition-opacity">
                                <span className="text-gray-600">[{log.timestamp}]</span> 
                                <span className={`ml-1 font-bold ${
                                    log.source === 'USER' ? 'text-nexus-400' : 
                                    log.source === 'AI_CORE' ? 'text-purple-400' : 'text-gray-400'
                                }`}>{log.source}:</span>
                                <span className={`block pl-2 border-l-2 mt-0.5 ${
                                    log.type === 'error' ? 'border-red-500 text-red-400' :
                                    log.type === 'success' ? 'border-green-500 text-gray-300' :
                                    'border-nexus-600 text-gray-400'
                                }`}>
                                    {log.message}
                                </span>
                            </div>
                        ))}
                     </div>
                </div>
            </div>
            
            {/* Footer */}
            <div className="p-4 border-t border-nexus-700 text-[10px] text-gray-600 font-mono flex justify-between">
                <span>VER 3.0.0-HOLO</span>
                <span>SECURE CONNECT</span>
            </div>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col h-full relative">
             {/* Top Overlay HUD */}
             <div className="absolute top-0 left-0 w-full z-10 p-4 pointer-events-none flex justify-between items-start">
                 <div className="hidden md:block"></div> {/* Spacer for symmetry */}
                 <div className="bg-nexus-900/80 backdrop-blur-md border border-nexus-700 rounded-lg p-2 flex gap-6 text-xs font-mono shadow-2xl">
                     <div className="flex flex-col items-center">
                        <span className="text-gray-500 text-[9px] uppercase">Latency</span>
                        <span className="text-green-400 flex items-center gap-1"><Network size={10}/> 8ms</span>
                     </div>
                     <div className="flex flex-col items-center">
                        <span className="text-gray-500 text-[9px] uppercase">Render</span>
                        <span className="text-nexus-400 flex items-center gap-1"><Activity size={10}/> 60 FPS</span>
                     </div>
                     <div className="flex flex-col items-center">
                        <span className="text-gray-500 text-[9px] uppercase">Security</span>
                        <span className="text-nexus-accent flex items-center gap-1"><Shield size={10}/> QUANTUM</span>
                     </div>
                 </div>
             </div>

             {/* Three.js Visualization Layer */}
             <div className="flex-1 relative bg-black">
                <SyntropicCore params={params} />
             </div>

             {/* Bottom Panel: Metrics & Input */}
             <div className="h-48 bg-nexus-800/90 border-t border-nexus-700 flex flex-col z-20 backdrop-blur-sm">
                 <div className="flex-1 flex min-h-0">
                     <div className="w-1/4 min-w-[200px] border-r border-nexus-700 p-2 hidden md:block">
                         <div className="h-full flex flex-col justify-center items-center text-center space-y-2">
                             <div className="p-3 bg-nexus-700/30 rounded-full text-nexus-accent animate-pulse-slow">
                                <Zap size={24} />
                             </div>
                             <div>
                                <h4 className="text-sm font-bold text-white">Syntropic Core</h4>
                                <p className="text-[10px] text-gray-400">Digital Twin Active</p>
                             </div>
                         </div>
                     </div>
                     <div className="flex-1 p-2">
                        <SystemMetrics data={metrics} />
                     </div>
                 </div>
                 <CommandInterface onCommand={handleCommand} isLoading={isLoading} />
             </div>
        </div>
    </div>
  );
};

export default App;