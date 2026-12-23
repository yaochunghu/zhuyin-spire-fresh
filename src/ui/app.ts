/** Foundation shell only. Agent B owns this whole directory and its replacement. */
import { COPY, HEROES } from '../content';
import { createSettingsStore, resolveTheme } from '../platform/settings';
import { applyTheme } from '../theme';
import type { Engine, HeroId } from '../types';
import './shell.css';
export function mountApp(root: HTMLElement, engine: Engine): () => void {
  const settings = createSettingsStore();
  const device = matchMedia('(prefers-color-scheme: dark)');
  const theme = () => applyTheme(document.documentElement, resolveTheme(settings.get(), device.matches));
  theme(); device.addEventListener('change', theme);
  const unsubscribeSettings = settings.subscribe(theme);
  function render(): void {
    root.replaceChildren();
    const title = document.createElement('h1'); title.textContent = COPY.title; root.append(title);
    const note = document.createElement('p'); note.textContent = COPY.foundation; root.append(note);
    for (const hero of Object.values(HEROES)) {
      const button = document.createElement('button'); button.textContent = `${COPY.start}・${hero.className}`;
      button.addEventListener('click', () => engine.dispatch({ type: 'start', hero: hero.id as HeroId, seed: 1 }));
      root.append(button);
    }
    const status = document.createElement('p'); status.setAttribute('role', 'status');
    status.textContent = engine.getState().run.phase === 'title' ? COPY.title : '一起往塔裡走。'; root.append(status);
  }
  const unsubscribeEngine = engine.subscribe(render); render();
  return () => { unsubscribeEngine(); unsubscribeSettings(); device.removeEventListener('change', theme); engine.dispose(); root.replaceChildren(); };
}
