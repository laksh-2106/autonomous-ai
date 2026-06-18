interface OrbitRingProps {
  isListening: boolean;
  isSpeaking: boolean;
  isThinking: boolean;
}

export function OrbitRing({ isListening, isSpeaking, isThinking }: OrbitRingProps) {
  const active = isListening || isSpeaking || isThinking;

  return (
    <div className="relative flex items-center justify-center select-none">
      {/* Ping rings when listening */}
      {isListening && (
        <>
          <div className="absolute w-52 h-52 rounded-full border border-cyan-400/20 animate-ping" style={{ animationDuration: '1.5s' }} />
          <div className="absolute w-60 h-60 rounded-full border border-cyan-400/10 animate-ping" style={{ animationDuration: '2s', animationDelay: '0.3s' }} />
        </>
      )}

      {/* Outer slow orbit */}
      <div
        className="absolute w-44 h-44 rounded-full border"
        style={{
          borderColor: isListening ? 'rgba(34,211,238,0.5)' : isSpeaking ? 'rgba(52,211,153,0.4)' : 'rgba(100,116,139,0.2)',
          borderTopColor: isListening ? 'rgba(34,211,238,0.9)' : isSpeaking ? 'rgba(52,211,153,0.8)' : 'transparent',
          animation: active ? 'spin-slow 3s linear infinite' : 'none',
        }}
      />

      {/* Inner reverse orbit */}
      <div
        className="absolute w-32 h-32 rounded-full border"
        style={{
          borderColor: isSpeaking ? 'rgba(52,211,153,0.4)' : isListening ? 'rgba(96,165,250,0.35)' : 'rgba(100,116,139,0.15)',
          borderBottomColor: isSpeaking ? 'rgba(52,211,153,0.9)' : isListening ? 'rgba(96,165,250,0.8)' : 'transparent',
          animation: active ? 'spin-reverse 2s linear infinite' : 'none',
        }}
      />

      {/* Core sphere */}
      <div
        className="relative w-24 h-24 rounded-full flex items-center justify-center transition-all duration-500"
        style={{
          background: isListening
            ? 'radial-gradient(circle, rgba(34,211,238,0.25) 0%, rgba(34,211,238,0.05) 100%)'
            : isSpeaking
            ? 'radial-gradient(circle, rgba(52,211,153,0.25) 0%, rgba(52,211,153,0.05) 100%)'
            : isThinking
            ? 'radial-gradient(circle, rgba(251,191,36,0.2) 0%, rgba(251,191,36,0.04) 100%)'
            : 'radial-gradient(circle, rgba(30,41,59,0.8) 0%, rgba(15,23,42,0.8) 100%)',
          boxShadow: isListening
            ? '0 0 40px rgba(34,211,238,0.35), 0 0 80px rgba(34,211,238,0.1)'
            : isSpeaking
            ? '0 0 40px rgba(52,211,153,0.35), 0 0 80px rgba(52,211,153,0.1)'
            : isThinking
            ? '0 0 30px rgba(251,191,36,0.3)'
            : '0 0 20px rgba(15,23,42,0.5)',
          border: `1px solid ${isListening ? 'rgba(34,211,238,0.4)' : isSpeaking ? 'rgba(52,211,153,0.4)' : 'rgba(100,116,139,0.25)'}`,
        }}
      >
        {(isListening || isSpeaking) && (
          <div
            className="absolute inset-0 rounded-full animate-pulse"
            style={{ background: isListening ? 'rgba(34,211,238,0.08)' : 'rgba(52,211,153,0.08)' }}
          />
        )}
        <span
          className="font-bold text-4xl tracking-tight transition-all duration-300"
          style={{
            color: isListening ? '#22d3ee' : isSpeaking ? '#34d399' : isThinking ? '#fbbf24' : '#64748b',
            textShadow: isListening
              ? '0 0 20px rgba(34,211,238,0.8)'
              : isSpeaking
              ? '0 0 20px rgba(52,211,153,0.8)'
              : isThinking
              ? '0 0 20px rgba(251,191,36,0.8)'
              : 'none',
          }}
        >
          J
        </span>
      </div>
    </div>
  );
}
