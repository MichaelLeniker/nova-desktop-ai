import { useState } from 'react';
import type { SkillLevel, UseIntent, UserProfile } from '../../shared/types';

type Step = 0 | 1 | 2 | 3 | 4;

const QUESTIONS: { label: string; hint?: string }[] = [
  { label: "What's your name?" },
  { label: 'What do you do?', hint: 'e.g. student, designer, developer, teacher' },
  { label: 'How comfortable are you with technology?' },
  { label: 'Which apps do you use most?', hint: 'e.g. Figma, Excel, Chrome, VS Code' },
  { label: 'What would you like Aura to help with?' },
];

export const FirstRunApp = (): JSX.Element => {
  const [step, setStep] = useState<Step>(0);
  const [name, setName] = useState('');
  const [useIntent, setUseIntent] = useState<UseIntent>('mixed');
  const [skillLevel, setSkillLevel] = useState<SkillLevel>('comfortable');
  const [apps, setApps] = useState('');
  const [goals, setGoals] = useState('');
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const finish = async (): Promise<void> => {
    if (loading) return;
    setLoading(true);
    try {
      const profile: UserProfile = {
        name: name.trim() || 'Friend',
        useIntent,
        skillLevel,
        primaryLanguage: 'English',
      };
      await window.aura.finishOnboarding(profile);
      setDone(true);
    } catch (err) {
      console.error('Onboarding error:', err);
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        justifyContent: 'center', height: '100%', padding: 40, textAlign: 'center',
        background: '#08080f',
      }}>
        <style>{`
          @keyframes glow {
            0%,100% { box-shadow: 0 0 24px rgba(123,95,255,0.6); }
            50% { box-shadow: 0 0 48px rgba(123,95,255,1); }
          }
          @keyframes float {
            0%,100% { transform: translateY(0); }
            50% { transform: translateY(-6px); }
          }
        `}</style>
        <div style={{
          width: 64, height: 64, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(220,200,255,0.95), rgba(123,95,255,0.8))',
          animation: 'glow 1.5s ease-in-out infinite, float 3s ease-in-out infinite',
          marginBottom: 24,
        }} />
        <h2 style={{ color: '#f0f0f8', fontSize: 22, fontWeight: 600, marginBottom: 12 }}>
          Welcome, {name.trim() || 'Friend'}!
        </h2>
        <p style={{ color: 'rgba(200,200,220,0.7)', fontSize: 14, lineHeight: 1.7, maxWidth: 320 }}>
          I'm Aura. Press <strong style={{ color: '#a78bfa' }}>Option+Space</strong> anywhere on your
          screen to ask me anything.
        </p>
        <p style={{ color: 'rgba(150,130,180,0.5)', fontSize: 11, marginTop: 20 }}>
          Click the Aura icon in your menu bar to see settings.
        </p>
      </div>
    );
  }

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      justifyContent: 'center', height: '100%', padding: 40,
      background: '#08080f',
    }}>
      <style>{`
        @keyframes float {
          0%,100% { transform: translateY(0); }
          50% { transform: translateY(-5px); }
        }
        input:focus { border-color: rgba(123,95,255,0.5) !important; }
      `}</style>

      {/* Orb */}
      <div style={{
        width: 52, height: 52, borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(220,200,255,0.95), rgba(123,95,255,0.7))',
        boxShadow: '0 0 20px rgba(123,95,255,0.4)',
        marginBottom: 28,
        animation: 'float 3s ease-in-out infinite',
      }} />

      {/* Question */}
      <h2 style={{
        color: '#f0f0f8', fontSize: 20, fontWeight: 600,
        marginBottom: 6, textAlign: 'center', lineHeight: 1.3,
      }}>
        {QUESTIONS[step]?.label}
      </h2>
      {QUESTIONS[step]?.hint && (
        <p style={{ color: 'rgba(150,130,200,0.6)', fontSize: 12, marginBottom: 18 }}>
          {QUESTIONS[step]?.hint}
        </p>
      )}
      {!QUESTIONS[step]?.hint && <div style={{ marginBottom: 18 }} />}

      {/* Input area */}
      <div style={{ width: '100%', marginBottom: 20 }}>
        {step === 0 && (
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && name.trim() && setStep(1)}
            placeholder="Your name"
            style={inputStyle}
          />
        )}

        {step === 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {(['work', 'school', 'creative', 'personal', 'mixed'] as UseIntent[]).map((intent) => (
              <button
                key={intent}
                onClick={() => setUseIntent(intent)}
                style={{
                  ...optionStyle,
                  background: useIntent === intent
                    ? 'rgba(123,95,255,0.25)' : 'rgba(255,255,255,0.04)',
                  border: useIntent === intent
                    ? '1px solid rgba(123,95,255,0.5)' : '1px solid rgba(255,255,255,0.08)',
                  color: useIntent === intent
                    ? 'rgba(238,238,245,1)' : 'rgba(200,200,220,0.7)',
                }}
              >
                {intent.charAt(0).toUpperCase() + intent.slice(1)}
              </button>
            ))}
          </div>
        )}

        {step === 2 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {([
              { value: 'beginner', label: 'Still learning' },
              { value: 'comfortable', label: 'Pretty comfortable' },
              { value: 'expert', label: 'Very technical' },
            ] as { value: SkillLevel; label: string }[]).map(({ value, label }) => (
              <button
                key={value}
                onClick={() => setSkillLevel(value)}
                style={{
                  ...optionStyle,
                  background: skillLevel === value
                    ? 'rgba(123,95,255,0.25)' : 'rgba(255,255,255,0.04)',
                  border: skillLevel === value
                    ? '1px solid rgba(123,95,255,0.5)' : '1px solid rgba(255,255,255,0.08)',
                  color: skillLevel === value
                    ? 'rgba(238,238,245,1)' : 'rgba(200,200,220,0.7)',
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {step === 3 && (
          <input
            autoFocus
            value={apps}
            onChange={(e) => setApps(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && setStep(4)}
            placeholder="Figma, Excel, Chrome…"
            style={inputStyle}
          />
        )}

        {step === 4 && (
          <input
            autoFocus
            value={goals}
            onChange={(e) => setGoals(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && finish()}
            placeholder="Get faster at my job…"
            style={inputStyle}
          />
        )}
      </div>

      {/* Navigation buttons */}
      <div style={{ display: 'flex', gap: 10, width: '100%' }}>
        {step > 0 && (
          <button
            onClick={() => setStep((s) => (s - 1) as Step)}
            style={{
              ...btnStyle,
              background: 'rgba(255,255,255,0.06)',
              color: 'rgba(200,200,220,0.7)',
              flex: 1,
            }}
          >
            ← Back
          </button>
        )}
        <button
          onClick={() => {
            if (step < 4) {
              setStep((s) => (s + 1) as Step);
            } else {
              void finish();
            }
          }}
          disabled={loading}
          style={{
            ...btnStyle,
            background: loading ? 'rgba(123,95,255,0.5)' : '#7b5fff',
            color: 'white',
            flex: step > 0 ? 2 : 1,
            opacity: loading ? 0.7 : 1,
          }}
        >
          {loading ? 'Starting…' : step < 4 ? 'Continue →' : "Let's go →"}
        </button>
      </div>

      {/* Progress dots */}
      <div style={{ display: 'flex', gap: 6, marginTop: 20 }}>
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            style={{
              width: 6, height: 6, borderRadius: '50%',
              background: i === step ? '#7b5fff' : 'rgba(123,95,255,0.25)',
              transition: 'background 0.2s',
            }}
          />
        ))}
      </div>

      <p style={{
        fontSize: 10, color: 'rgba(120,110,150,0.5)',
        marginTop: 16, textAlign: 'center',
      }}>
        Your answers are stored on this device only. Nothing is shared with anyone.
      </p>
    </div>
  );
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 14px',
  background: 'rgba(255,255,255,0.06)',
  border: '1px solid rgba(255,255,255,0.12)',
  borderRadius: 10,
  color: 'rgba(238,238,245,0.92)',
  fontSize: 14,
  outline: 'none',
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  transition: 'border-color 0.15s',
};

const optionStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 14px',
  borderRadius: 10,
  fontSize: 13,
  cursor: 'pointer',
  textAlign: 'left',
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  transition: 'background 0.15s, border 0.15s',
};

const btnStyle: React.CSSProperties = {
  padding: '11px 0',
  borderRadius: 10,
  border: 'none',
  fontSize: 13,
  cursor: 'pointer',
  fontWeight: 500,
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  transition: 'opacity 0.15s',
};