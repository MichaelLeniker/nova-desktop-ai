import { useCallback, useEffect, useState } from 'react';
import type { AuraSettings } from '../../shared/types';

type View = 'main' | 'profile' | 'search';

const DIVIDER: React.CSSProperties = { borderTop: '1px solid rgba(255,255,255,0.07)', margin: '10px 0' };
const LABEL: React.CSSProperties = {
  fontSize: 10, color: 'rgba(150,130,200,0.5)',
  textTransform: 'uppercase' as const, letterSpacing: '0.06em',
  marginBottom: 7, fontFamily: '-apple-system, sans-serif',
};
const SECTION_BTN: React.CSSProperties = {
  width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
  background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
  borderRadius: 8, padding: '7px 10px', color: 'rgba(220,220,235,0.85)',
  fontSize: 12, cursor: 'pointer', marginBottom: 5,
  fontFamily: '-apple-system, sans-serif',
};
const BACK_BTN: React.CSSProperties = {
  background: 'transparent', border: 'none', color: 'rgba(150,130,200,0.7)',
  fontSize: 11, cursor: 'pointer', padding: '0 0 8px 0',
  fontFamily: '-apple-system, sans-serif', textAlign: 'left' as const,
};

export const PanelApp = (): JSX.Element => {
  const [settings, setSettings] = useState<AuraSettings | null>(null);
  const [view, setView] = useState<View>('main');
  const [newFolder, setNewFolder] = useState('');

  const loadSettings = useCallback(() => {
    window.aura.getSettings().then(setSettings).catch(console.error);
  }, []);

  useEffect(() => {
    // Small delay ensures IPC handlers are registered before first call
    const timer = setTimeout(() => loadSettings(), 300);
    return () => clearTimeout(timer);
    const handleVisibility = (): void => {
      if (document.visibilityState === 'visible') {
        loadSettings();
        setView('main');
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    const unsub = window.aura.onSettingsChanged(setSettings);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      unsub();
    };
  }, [loadSettings]);

  const toggle = async (key: keyof AuraSettings): Promise<void> => {
    if (!settings) return;
    const current = settings[key];
    if (typeof current !== 'boolean') return;
    const updated = await window.aura.updateSettings({ [key]: !current });
    setSettings(updated);
    // Stop speaking immediately if voice was just turned off
    if (key === 'voiceEnabled' && current === true) {
      window.aura.stopSpeaking?.();
    }
  };

  if (!settings) {
    return <div style={{ padding: 16, color: 'rgba(150,130,200,0.6)', fontSize: 12, background: '#0f0f14', height: '100vh' }}>Loading…</div>;
  }

  const wrap: React.CSSProperties = {
    padding: '12px 14px', color: '#f0f0f8', fontSize: 13,
    background: '#0f0f14', height: '100vh',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    overflow: 'hidden', boxSizing: 'border-box' as const,
  };

  // ── PROFILE VIEW ──────────────────────────────────────────────
  if (view === 'profile') {
    const profile = settings.profile;
    return (
      <div style={{ ...wrap, overflowY: 'auto' as const }}>
        <button style={BACK_BTN} onClick={() => setView('main')}>← Back</button>
        <p style={LABEL}>Your Profile</p>
        <div style={{ marginBottom: 10 }}>
          <p style={{ fontSize: 11, color: 'rgba(150,130,200,0.6)', marginBottom: 4 }}>Name</p>
          <input
            defaultValue={profile?.name ?? ''}
            onBlur={async (e) => {
              if (!settings.profile) return;
              const newName = e.target.value.trim();
              if (!newName) return;
              const updated = await window.aura.updateSettings({
                profile: { ...settings.profile, name: newName },
              });
              setSettings(updated);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
            placeholder="Your name"
            style={{
              width: '100%', padding: '7px 10px',
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: 8, color: 'rgba(238,238,245,0.92)',
              fontSize: 13, outline: 'none',
              fontFamily: '-apple-system, sans-serif',
              boxSizing: 'border-box' as const,
            }}
          />
        </div>
        <div style={{ marginBottom: 10 }}>
          <p style={{ fontSize: 11, color: 'rgba(150,130,200,0.6)', marginBottom: 5 }}>Tech level</p>
          {(['beginner', 'comfortable', 'expert'] as const).map((level) => (
            <button key={level} onClick={async () => {
              if (!settings.profile) return;
              setSettings(await window.aura.updateSettings({ profile: { ...settings.profile, skillLevel: level } }));
            }} style={{ ...SECTION_BTN, background: profile?.skillLevel === level ? 'rgba(123,95,255,0.2)' : 'rgba(255,255,255,0.04)', border: profile?.skillLevel === level ? '1px solid rgba(123,95,255,0.4)' : '1px solid rgba(255,255,255,0.08)', color: profile?.skillLevel === level ? '#a78bfa' : 'rgba(200,200,220,0.7)' }}>
              {level === 'beginner' ? 'Still learning' : level === 'comfortable' ? 'Pretty comfortable' : 'Very technical'}
              {profile?.skillLevel === level && <span>✓</span>}
            </button>
          ))}
        </div>
        <div>
          <p style={{ fontSize: 11, color: 'rgba(150,130,200,0.6)', marginBottom: 5 }}>Primary use</p>
          {(['work', 'school', 'creative', 'personal', 'mixed'] as const).map((intent) => (
            <button key={intent} onClick={async () => {
              if (!settings.profile) return;
              setSettings(await window.aura.updateSettings({ profile: { ...settings.profile, useIntent: intent } }));
            }} style={{ ...SECTION_BTN, background: profile?.useIntent === intent ? 'rgba(123,95,255,0.2)' : 'rgba(255,255,255,0.04)', border: profile?.useIntent === intent ? '1px solid rgba(123,95,255,0.4)' : '1px solid rgba(255,255,255,0.08)', color: profile?.useIntent === intent ? '#a78bfa' : 'rgba(200,200,220,0.7)' }}>
              {intent.charAt(0).toUpperCase() + intent.slice(1)}
              {profile?.useIntent === intent && <span>✓</span>}
            </button>
          ))}
        </div>
      </div>
    );
  }

  // ── SEARCH VIEW ───────────────────────────────────────────────
  if (view === 'search') {
    const folders = settings.approvedSearchPaths ?? [];
    return (
      <div style={{ ...wrap, overflowY: 'auto' as const }}>
        <button style={BACK_BTN} onClick={() => setView('main')}>← Back</button>
        <p style={LABEL}>Nova Search Folders</p>
        <p style={{ fontSize: 11, color: 'rgba(150,130,200,0.5)', marginBottom: 10, lineHeight: 1.5 }}>
          Nova searches these folders for your files. Names only — never file contents.
        </p>
        {folders.map((folder) => (
          <div key={folder} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(123,95,255,0.08)', border: '1px solid rgba(123,95,255,0.2)', borderRadius: 8, padding: '7px 10px', marginBottom: 5 }}>
            <span style={{ fontSize: 11, color: 'rgba(200,200,220,0.8)', wordBreak: 'break-all' as const }}>
              {folder.replace(/^\/Users\/[^/]+/, '~')}
            </span>
            <button onClick={async () => {
              setSettings(await window.aura.updateSettings({ approvedSearchPaths: folders.filter((f) => f !== folder) }));
            }} style={{ background: 'transparent', border: 'none', color: 'rgba(255,100,100,0.6)', fontSize: 14, cursor: 'pointer', padding: '0 0 0 8px', flexShrink: 0 }}>×</button>
          </div>
        ))}
        <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
          <input value={newFolder} onChange={(e) => setNewFolder(e.target.value)}
            placeholder="~/Documents/Projects"
            onKeyDown={async (e) => {
              if (e.key === 'Enter' && newFolder.trim()) {
                setSettings(await window.aura.updateSettings({ approvedSearchPaths: [...folders, newFolder.trim()] }));
                setNewFolder('');
              }
            }}
            style={{ flex: 1, padding: '7px 10px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 8, color: 'rgba(238,238,245,0.92)', fontSize: 12, outline: 'none', fontFamily: '-apple-system, sans-serif' }}
          />
          <button onClick={async () => {
            if (!newFolder.trim()) return;
            setSettings(await window.aura.updateSettings({ approvedSearchPaths: [...folders, newFolder.trim()] }));
            setNewFolder('');
          }} style={{ padding: '7px 12px', background: '#7b5fff', border: 'none', borderRadius: 8, color: 'white', fontSize: 12, cursor: 'pointer' }}>Add</button>
        </div>
      </div>
    );
  }

  // ── MAIN VIEW (no scroll) ─────────────────────────────────────
  return (
    <div style={wrap}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
        <div style={{ width: 7, height: 7, borderRadius: '50%', background: 'radial-gradient(circle, #d4aaff, #7b5fff)', boxShadow: '0 0 6px rgba(123,95,255,0.7)' }} />
        <span style={{ fontSize: 14, fontWeight: 600, letterSpacing: '0.02em' }}>Nova</span>
      </div>
      <p style={{ fontSize: 10, color: 'rgba(150,130,200,0.5)', marginBottom: 10 }}>
        {settings.profile?.name ? `Hi ${settings.profile.name} · ` : ''}Local AI · Private
      </p>

      <div style={DIVIDER} />
      <p style={LABEL}>Settings</p>

      {/* Toggles — voice, agent, proactive, memory only (no wake word) */}
      {([
        { key: 'voiceEnabled' as keyof AuraSettings, label: 'Voice responses', desc: 'Nova speaks answers aloud' },
        { key: 'agentModeEnabled' as keyof AuraSettings, label: 'Agent mode', desc: 'Nova can open apps for you' },
        { key: 'proactiveEnabled' as keyof AuraSettings, label: 'Proactive hints', desc: 'Nova notices things unprompted' },
        { key: 'memoryEnabled' as keyof AuraSettings, label: 'Memory', desc: 'Remember things across sessions' },
      ]).map(({ key, label, desc }) => {
        const value = settings[key] as boolean;
        return (
          <div key={key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 9 }}>
            <div>
              <p style={{ fontSize: 12, color: 'rgba(238,238,245,0.9)', margin: 0 }}>{label}</p>
              <p style={{ fontSize: 10, color: 'rgba(150,130,200,0.45)', margin: 0, marginTop: 1 }}>{desc}</p>
            </div>
            <button onClick={() => toggle(key)} style={{
              width: 34, height: 20, borderRadius: 10, flexShrink: 0,
              background: value ? '#7b5fff' : 'rgba(80,80,100,0.5)',
              border: 'none', cursor: 'pointer', position: 'relative', transition: 'background 0.2s', marginLeft: 10,
            }}>
              <div style={{ position: 'absolute', top: 3, left: value ? 17 : 3, width: 14, height: 14, borderRadius: '50%', background: 'white', transition: 'left 0.15s' }} />
            </button>
          </div>
        );
      })}

      <div style={DIVIDER} />
      <p style={LABEL}>Manage</p>

      <button style={SECTION_BTN} onClick={() => setView('profile')}>
        <div>
          <p style={{ margin: 0, fontSize: 12 }}>Profile</p>
          <p style={{ margin: 0, fontSize: 10, color: 'rgba(150,130,200,0.45)', marginTop: 1 }}>
            {settings.profile?.name ?? 'Not set'} · {settings.profile?.skillLevel ?? '—'}
          </p>
        </div>
        <span style={{ color: 'rgba(150,130,200,0.4)', fontSize: 14 }}>›</span>
      </button>

      <button style={SECTION_BTN} onClick={() => setView('search')}>
        <div>
          <p style={{ margin: 0, fontSize: 12 }}>Search folders</p>
          <p style={{ margin: 0, fontSize: 10, color: 'rgba(150,130,200,0.45)', marginTop: 1 }}>
            {(settings.approvedSearchPaths ?? []).length} folder{(settings.approvedSearchPaths ?? []).length !== 1 ? 's' : ''} approved
          </p>
        </div>
        <span style={{ color: 'rgba(150,130,200,0.4)', fontSize: 14 }}>›</span>
      </button>

      <div style={DIVIDER} />
      <p style={{ fontSize: 10, color: 'rgba(150,130,200,0.35)', textAlign: 'center', marginBottom: 8 }}>
        Option+Space to activate Nova
      </p>
      <button onClick={() => window.aura.quit()} style={{
        width: '100%', padding: '6px 0', background: 'transparent',
        border: '1px solid rgba(255,100,100,0.2)', borderRadius: 8,
        color: 'rgba(255,100,100,0.6)', fontSize: 11, cursor: 'pointer',
        fontFamily: '-apple-system, sans-serif',
      }}>Quit Nova</button>
    </div>
  );
};