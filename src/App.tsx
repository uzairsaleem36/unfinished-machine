import { useEffect, useState } from 'react';
import { LEVELS, LevelDef } from './game/levels';
import { S } from './game/storage';
import { audio } from './game/audio';
import { GameScreen } from './ui/GameScreen';
import { HowTo, LevelSelect, Menu } from './ui/Screens';
import { Credits, Notebook, SettingsPanel } from './ui/Panels';

type Screen = { name: 'menu' } | { name: 'levels' } | { name: 'game'; level: LevelDef } | { name: 'sandbox' } | { name: 'howto' };

export default function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'menu' });
  const [modal, setModal] = useState<null | 'settings' | 'notebook' | 'credits'>(null);
  const [, bump] = useState(0);

  useEffect(() => {
    const unlock = () => audio.unlock();
    window.addEventListener('pointerdown', unlock); window.addEventListener('keydown', unlock);
    const vis = () => { if (!document.hidden) audio.unlock(); };
    document.addEventListener('visibilitychange', vis);
    return () => { window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock); document.removeEventListener('visibilitychange', vis); };
  }, []);
  useEffect(() => {
    audio.setWorld(screen.name === 'game' ? screen.level.world : 0);
  }, [screen]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.code === 'Escape' && screen.name !== 'game' && screen.name !== 'menu') { if (modal) setModal(null); else go({ name: 'menu' }); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });

  const go = (s: Screen) => { audio.transition(); setScreen(s); bump((n) => n + 1); };
  const menu = () => go({ name: 'menu' });
  const start = (l: LevelDef) => go({ name: 'game', level: l });

  return (
    <>
      {screen.name === 'menu' && (
        <Menu
          onPlay={() => start(LEVELS[0])}
          onContinue={() => start(LEVELS[Math.min(S.last, S.unlocked, 25) - 1])}
          onLevels={() => go({ name: 'levels' })} onSandbox={() => go({ name: 'sandbox' })} onHow={() => go({ name: 'howto' })}
          onNotebook={() => setModal('notebook')} onSettings={() => setModal('settings')} onCredits={() => setModal('credits')}
        />
      )}
      {screen.name === 'levels' && <LevelSelect onPick={start} onBack={menu} />}
      {screen.name === 'howto' && <HowTo onBack={menu} />}
      {screen.name === 'game' && (
        <GameScreen key={screen.level.id} level={screen.level} onExit={menu} onLevels={() => go({ name: 'levels' })} onNext={start} onCredits={() => { menu(); setModal('credits'); }} onSandbox={() => go({ name: 'sandbox' })} />
      )}
      {screen.name === 'sandbox' && <GameScreen key="sandbox" level={null} onExit={menu} />}
      {modal === 'settings' && <SettingsPanel onClose={() => setModal(null)} onReset={() => bump((n) => n + 1)} />}
      {modal === 'notebook' && <Notebook onClose={() => setModal(null)} />}
      {modal === 'credits' && <Credits onClose={() => setModal(null)} />}
    </>
  );
}
