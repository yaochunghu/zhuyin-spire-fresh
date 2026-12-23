import { AUDIO, CARDS, COPY, ENEMIES, HEROES, MAP, RELICS, STICKER_ORDER } from '../content';
import { persistSave } from '../platform/save';
import { browserStorage } from '../platform/storage';
import { createSettingsStore, resolveTheme } from '../platform/settings';
import { applyTheme } from '../theme';
import type { CardId, Command, Engine, HeroId } from '../types';
import { enemyArt, heroArt } from './art';
import './shell.css';

export function mountApp(root: HTMLElement, engine: Engine): () => void {
  const settings = createSettingsStore(), device = matchMedia('(prefers-color-scheme: dark)');
  let selectedHero: HeroId = 'echoMage', settingsOpen = false, tokens: string[] = [], promptId = '', audio: HTMLAudioElement | null = null, fallback = false;
  let lastPrompt = '', slow = 0, frames = 0, previous = performance.now(), raf = 0;
  const send = (command: Command) => engine.dispatch(command);
  const el = (tag: string, text = '', cls = '') => { const n = document.createElement(tag); n.textContent = text; if (cls) n.className = cls; return n; };
  const button = (text: string, action: () => void, cls = '') => { const b = el('button', text, cls) as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', action); return b; };
  const say = (id: string | null, text: string) => {
    audio?.pause(); audio = null; speechSynthesis.cancel(); fallback = false;
    if (!settings.get().sound) { fallback = true; render(); return; }
    const entry = id ? AUDIO[id] : undefined;
    if (entry) { audio = new Audio(`${import.meta.env.BASE_URL}${entry.file}`); audio.play().catch(() => { fallback = true; render(); }); }
    else {
      const voice = speechSynthesis.getVoices().find(v => v.lang.toLowerCase() === 'zh-tw');
      if (voice) { const utterance = new SpeechSynthesisUtterance(text); utterance.lang = 'zh-TW'; utterance.voice = voice; utterance.onerror = () => { fallback = true; render(); }; speechSynthesis.speak(utterance); }
      else { fallback = true; render(); }
    }
  };
  const theme = () => { applyTheme(document.documentElement, resolveTheme(settings.get(), device.matches)); document.documentElement.dataset.pencil = settings.get().pencil ? 'on' : 'off'; };
  const tick = (time: number) => { if (time - previous > 80) slow++; frames++; previous = time; if (frames >= 120) { if (slow > 30) document.documentElement.dataset.pencil = 'off'; else if (slow > 12) document.documentElement.dataset.slow = 'true'; frames = 0; slow = 0; } raf = requestAnimationFrame(tick); };
  theme(); raf = requestAnimationFrame(tick); device.addEventListener('change', theme); const unsubSettings = settings.subscribe(() => { theme(); render(); });
  function card(id: CardId, action: () => void): HTMLElement {
    const c = CARDS[id], b = button('', action, `card card-${c.type}`); b.setAttribute('aria-label', `${c.name}，能量 ${c.cost}，${c.description}`);
    b.append(el('span', String(c.cost), 'cost'), el('strong', c.name), el('span', c.glyph, 'card-glyph'), el('span', c.teacherLine, 'card-description')); return b;
  }
  function render(): void {
    const active = document.activeElement instanceof HTMLButtonElement && root.contains(document.activeElement) ? document.activeElement.textContent : null;
    const run = engine.getState().run; root.replaceChildren();
    const shell = el('main', '', 'shell'); root.append(shell);
    const top = el('header', '', 'topbar'); top.append(el('span', '✦ 注音之塔', 'brand'), button('設定', () => { settingsOpen = true; render(); }, 'small-button')); shell.append(top);
    if (run.phase === 'title') {
      const title = el('section', '', 'title-screen'); title.append(el('p','一起走進','eyebrow'), el('h1','注音之塔'), el('p','選一位夥伴，一起出發！','subtitle'));
      const picks = el('div','','hero-picks');
      for (const hero of Object.values(HEROES)) { const b = button('', () => { selectedHero = hero.id; render(); }, `hero-pick ${selectedHero === hero.id ? 'selected' : ''}`); b.setAttribute('aria-pressed', String(selectedHero === hero.id)); b.append(heroArt(hero.id === 'abacusFist'), el('strong', hero.className), el('span', hero.name)); picks.append(b); }
      title.append(picks, button('開始爬塔', () => send({ type:'start', hero:selectedHero, seed: crypto.getRandomValues(new Uint32Array(1))[0]! }), 'primary')); shell.append(title);
    } else if (run.phase === 'map') {
      const section = el('section','','panel map-screen'); section.append(el('p','旅程','eyebrow'),el('h1','往塔頂出發'),el('p','選一個亮起的地方。'));
      if (run.restartedFight) section.append(el('p',COPY.fightRestarted,'notice'));
      const route = el('div','','route');
      for (let step=0; step<5; step++) { const row = el('div','','route-row'); for (const node of MAP.filter(n=>n.step===step)) { const active = step===run.step; const status = step<run.step ? (step===1 && run.branchTaken && run.branchTaken!==node.id ? '沒走' : '走過了') : active ? '往這裡走' : '還沒到'; const b = button('',()=>send({type:'chooseNode',nodeId:node.id}),`node ${active?'active':''}`); b.disabled=!active; b.append(el('span',node.kind==='rest'?'♨':node.kind==='boss'?'♜':'✦','node-icon'),el('strong',node.name),el('small',status)); row.append(b); } route.append(row); } section.append(route); shell.append(section);
    } else if (run.phase === 'fight' && run.combat) {
      const c = run.combat, board = el('section','','battle');
      const hud = el('div','','hud'); hud.append(el('span',`生命 ${run.hp} / ${run.maxHp}`),el('span',`護盾 ${c.block}`),el('span',`能量 ${c.energy} / ${c.maxEnergy}`),el('span',`回合 ${c.turn}`)); board.append(hud);
      if (run.restartedFight) board.append(el('p',COPY.fightRestarted,'notice'));
      const arena = el('div','','arena'); const player = el('div','','fighter player'); player.append(heroArt(run.hero==='abacusFist'),el('strong',HEROES[run.hero].className),el('small',RELICS[run.relics[0]!]?.name ?? '')); arena.append(player);
      const enemies = el('div','','enemies'); for (const enemy of c.enemies) { const b = button('',()=>send({type:'selectTarget',enemyUid:enemy.uid}),`fighter enemy ${c.targetUid===enemy.uid?'selected':''}`); b.disabled=enemy.hp<=0; const intent = enemy.intent; b.append(el('span',`${intent.kind==='block'?'盾':'攻擊'} ${intent.kind==='block'?intent.value:enemy.totalDamage}${intent.summon?'・召喚':''}`,'intent'),enemyArt(enemy.enemyId),el('strong',ENEMIES[enemy.enemyId].name),el('span',`生命 ${enemy.hp} / ${enemy.maxHp}　護盾 ${enemy.block}`)); enemies.append(b); } arena.append(enemies); board.append(arena);
      if(run.hero==='abacusFist') { const stars=el('div','','stars'); stars.append(el('strong',`星星 ${c.stars} / 10　・　星座 ${c.constellations}`)); const grid=el('div','','ten-frame'); grid.setAttribute('aria-label',`湊十：${c.stars} 顆星星，星座 ${c.constellations}`); for(let i=0;i<10;i++) grid.append(el('span',i<c.stars?'★':'☆')); stars.append(grid); board.append(stars); }
      const hand = el('div','','hand'); for(const item of c.hand) { const b=card(item.cardId,()=>send({type:'playCard',cardUid:item.uid,...(c.targetUid ? {targetUid:c.targetUid} : {})})); if(CARDS[item.cardId].cost>c.energy) (b as HTMLButtonElement).disabled=true; hand.append(b); } board.append(el('h2','手牌','hand-title'),hand,button(COPY.endTurn,()=>send({type:'endTurn'}),'primary end-turn')); shell.append(board);
    } else if (run.phase==='reward' && run.reward) { const section=el('section','','panel centered'); section.append(el('p','做得好！','eyebrow'),el('h1','選一張牌')); const cards=el('div','','reward-cards'); for(const id of run.reward.cards) cards.append(card(id,()=>send({type:'chooseReward',cardId:id}))); section.append(cards,button(COPY.skipReward,()=>send({type:'chooseReward',cardId:null}),'secondary')); shell.append(section);
    } else if (run.phase==='rest') { const section=el('section','','panel centered'); section.append(el('div','♨','campfire'),el('h1','休息'),el('p',`生命 ${run.hp} / ${run.maxHp}`),button('回復生命',()=>send({type:'rest'}),'primary')); shell.append(section);
    } else if (run.phase==='end') { const section=el('section','','panel centered ending'); section.append(heroArt(run.hero==='abacusFist'),el('h1',run.ending==='win'?COPY.win:COPY.faint),el('h2',COPY.stickers)); const sorted=run.hero==='echoMage' ? [...STICKER_ORDER].filter(s=>run.stickers.includes(s)) : run.stickers; const stickers=el('div','','stickers'); for(const s of sorted) stickers.append(el('span',s,'sticker')); section.append(stickers,el('p',sorted.length ? `你認得了 ${sorted.join(' ')}` : COPY.noStickers)); if(run.keepsake) section.append(card(run.keepsake,()=>{})); const details=el('details'); details.append(el('summary',COPY.adult),el('p',`答對 ${run.correctCount} 題，答錯 ${run.wrongCount} 題，認得 ${sorted.length} 個音`)); section.append(details,button(COPY.again,()=>send({type:'start',hero:run.hero,seed:crypto.getRandomValues(new Uint32Array(1))[0]!}),'primary')); shell.append(section); }
    if (run.prompt || run.castResult) {
      const overlay=el('div','','overlay'); const modal=el('section','','modal'); modal.setAttribute('role','dialog'); modal.setAttribute('aria-modal','true'); modal.setAttribute('aria-label','出招');
      if(run.castResult) { const result=run.castResult; modal.append(el('h2',result.correct?'答對了！':'一起看看答案'),el('p',result.correct?'✦':result.correction,'correction')); if(result.retryAvailable) modal.append(button(COPY.retry,()=>send({type:'retryMath'}),'primary')); modal.append(button('繼續',()=>send({type:'dismissCastResult'}),'secondary')); }
      else if(run.prompt) { const p=run.prompt; if(promptId!==p.id){promptId=p.id;tokens=[];} modal.append(el('h2',p.kind==='math'?'一起算一算':'聽老師說')); modal.append(button('🔊 再聽一次',()=>say(p.audioId,p.speechText),'speaker')); if(fallback) modal.append(el('p',`${COPY.readAloud}${p.speechText}`,'notice')); if(p.kind==='zhuyin') { if(p.mode!=='listenHard') modal.append(el('div',p.emoji,'picture')); if(p.mode==='recognize') modal.append(el('p',p.word,'question')); modal.append(el('p',`已選：${tokens.join(' ') || '　'}`,'selection')); const groups=[['聲母',p.tokens.filter(t=>/[ㄅ-ㄙ]/u.test(t))],['韻母',p.tokens.filter(t=>/[ㄚ-ㄩ]/u.test(t))],['聲調',p.tokens.filter(t=>!/[ㄅ-ㄩ]/u.test(t))]] as const; for(const [label,items] of groups) { const group=el('div','','token-group'); group.append(el('strong',label)); for(const t of items) group.append(button(t,()=>{tokens.push(t);render();},'token')); modal.append(group); } modal.append(button('清除',()=>{tokens=[];render();},'secondary'),button('出招',()=>send({type:'answerCast',tokens}),'primary')); } else { modal.append(el('p',p.question,'question')); const choices=el('div','','choices'); for(const choice of p.choices) choices.append(button(choice,()=>send({type:'answerCast',tokens:[choice]}),'choice')); modal.append(choices); } if(p.hintUsed) modal.append(el('p',`提示：${p.answer.join('')}`,'notice')); else modal.append(button('提示',()=>send({type:'hint'}),'secondary')); modal.append(button('先不要',()=>send({type:'cancelCast'}),'secondary')); }
      overlay.append(modal); shell.append(overlay);
    }
    if(settingsOpen) { const overlay=el('div','','overlay'); const modal=el('section','','modal settings'); modal.setAttribute('role','dialog'); modal.setAttribute('aria-modal','true'); modal.setAttribute('aria-label','設定'); modal.append(el('h2','設定')); const themeGroup=el('fieldset'); themeGroup.append(el('legend','外觀')); for(const [value,label] of [['system','跟隨裝置'],['light','淺色'],['dark','深色']] as const) { const b=button(label,()=>settings.update({theme:value}),settings.get().theme===value?'selected':''); b.setAttribute('aria-pressed',String(settings.get().theme===value)); themeGroup.append(b); } modal.append(themeGroup); for(const [key,label] of [['pencil','鉛筆線'],['sound','聲音']] as const) { const group=el('fieldset'); group.append(el('legend',label)); for(const value of [true,false]) { const b=button(value?'開':'關',()=>settings.update({[key]:value}),settings.get()[key]===value?'selected':''); b.setAttribute('aria-pressed',String(settings.get()[key]===value)); group.append(b); } modal.append(group); } modal.append(button('關閉',()=>{settingsOpen=false;render();},'primary')); overlay.append(modal); shell.append(overlay); }
    if (active) { const match = [...root.querySelectorAll('button')].find(b => b.textContent === active && !b.disabled); match?.focus({preventScroll:true}); }
  }
  const unsub = engine.subscribe(t => { persistSave(browserStorage(),t.state); render(); const p=t.state.run.prompt; if(p && p.id!==lastPrompt) { lastPrompt=p.id; say(p.audioId,p.speechText); } if(!p) lastPrompt=''; for(const event of t.events) { if(event.type==='audio') say(event.audioId,AUDIO[event.audioId]?.text ?? ''); if(event.type==='castResolved' && !event.result.correct) say(null,event.result.correction); } });
  render(); return () => { unsub(); unsubSettings(); device.removeEventListener('change',theme); cancelAnimationFrame(raf); audio?.pause(); speechSynthesis.cancel(); engine.dispose(); root.replaceChildren(); };
}
