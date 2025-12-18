import React, { useState, useRef, useEffect } from 'react';
import { Send, Terminal, Loader2, Mic, Activity } from 'lucide-react';

interface CommandInterfaceProps {
  onCommand: (cmd: string) => void;
  isLoading: boolean;
}

const CommandInterface: React.FC<CommandInterfaceProps> = ({ onCommand, isLoading }) => {
  const [input, setInput] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim() && !isLoading) {
      onCommand(input);
      setInput('');
    }
  };

  // Keep focus on input unless selecting text
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
         if (e.key === '/') {
            e.preventDefault();
            inputRef.current?.focus();
         }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="w-full bg-nexus-900 border-t border-nexus-700 p-4">
      <form onSubmit={handleSubmit} className="relative flex items-center gap-2 max-w-4xl mx-auto">
        
        <div className="absolute left-4 top-1/2 -translate-y-1/2 text-nexus-500 animate-pulse">
            {isLoading ? <Loader2 size={18} className="animate-spin" /> : <Terminal size={18} />}
        </div>

        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={isLoading ? "SYSTEM PROCESSING..." : "Enter system command (e.g. 'Stabilize core', 'Maximize entropy')..."}
          className={`w-full bg-nexus-800/50 text-nexus-accent placeholder-nexus-700 border border-nexus-700 rounded-full py-3 pl-12 pr-14 
            focus:outline-none focus:ring-1 focus:ring-nexus-accent focus:border-transparent font-mono text-sm transition-all
            ${isLoading ? 'opacity-50 cursor-not-allowed' : 'opacity-100'}
          `}
          disabled={isLoading}
        />

        <div className="absolute right-2 flex items-center gap-1">
             <button 
                type="button" 
                className="p-2 text-nexus-700 hover:text-nexus-400 transition-colors rounded-full"
                title="Voice Input (Simulated)"
            >
                <Mic size={16} />
            </button>
            <button 
                type="submit" 
                disabled={!input.trim() || isLoading}
                className="p-2 bg-nexus-700 text-white rounded-full hover:bg-nexus-500 disabled:bg-nexus-800 disabled:text-nexus-600 transition-all shadow-lg hover:shadow-nexus-500/20"
            >
                <Send size={16} />
            </button>
        </div>
      </form>
      <div className="text-center mt-2 text-[10px] text-nexus-700 font-mono">
        COMMAND LINE ACTIVE // PRESS '/' TO FOCUS // AI CORE v3.0 ONLINE
      </div>
    </div>
  );
};

export default CommandInterface;
