import hero from '../content/art/VS-A03/hero.rurik.json';
import heroParts from '../content/art/VS-A03/parts.json';
import slime from '../content/art/VS-A04/monster.slime.json';
import bat from '../content/art/VS-A04/monster.bat.json';
import rock from '../content/art/VS-A04/monster.rock.json';
import boss from '../content/art/VS-A04/monster.guardian.json';
import monsterParts from '../content/art/VS-A04/parts.json';
import type { EnemyId } from '../types';

type Primitive = { op: string; [key: string]: unknown };
type Part = { primitives: Primitive[] };
type Node = { part: string; at?: number[]; angle?: number; scale?: number | number[]; visible?: boolean; z?: number; children?: Node[] };
type Recipe = { viewBox: number[]; anchor: { foot: number[] }; root: Node };
const ns = 'http://www.w3.org/2000/svg';
const svg = (tag: string) => document.createElementNS(ns, tag);
const role = (value: unknown) => value === 'none' || value == null ? 'none' : `var(--r-${String(value).replaceAll('.', '-')})`;
function primitive(p: Primitive): SVGElement | null {
  if (!['path', 'ellipse', 'circle', 'line', 'arc'].includes(p.op)) return null;
  const el = svg(p.op === 'arc' ? 'path' : p.op);
  if (p.op === 'arc') { const cx=Number(p.cx), cy=Number(p.cy), r=Number(p.r), a=Number(p.a0), b=Number(p.a1); el.setAttribute('d', `M ${cx+r*Math.cos(a)} ${cy+r*Math.sin(a)} A ${r} ${r} 0 ${Math.abs(b-a)>Math.PI?1:0} 1 ${cx+r*Math.cos(b)} ${cy+r*Math.sin(b)}`); }
  for (const key of ['d','cx','cy','rx','ry','r','x1','y1','x2','y2']) if (p[key] != null) el.setAttribute(key, String(p[key]));
  el.setAttribute('fill', role(p.fill)); el.setAttribute('stroke', role(p.stroke));
  if (p.w != null) el.setAttribute('stroke-width', String(p.w));
  el.setAttribute('stroke-linecap', 'round'); el.setAttribute('stroke-linejoin', 'round');
  return el;
}
function drawNode(node: Node, parts: Record<string, Part>): SVGElement {
  const group = svg('g');
  const [x,y] = node.at ?? [0,0]; const scale = node.scale ?? 1;
  group.setAttribute('transform', `translate(${x} ${y}) rotate(${node.angle ?? 0}) scale(${Array.isArray(scale) ? scale.join(' ') : scale})`);
  if (node.visible === false) return group;
  for (const p of parts[node.part]?.primitives ?? []) { const shape = primitive(p); if (shape) group.append(shape); }
  for (const child of [...(node.children ?? [])].sort((a,b) => (a.z ?? 0)-(b.z ?? 0))) group.append(drawNode(child, parts));
  return group;
}
function render(recipe: Recipe, parts: Record<string, Part>): SVGElement {
  const image = svg('svg'); image.setAttribute('viewBox', recipe.viewBox.join(' ')); image.setAttribute('aria-hidden','true'); image.classList.add('art');
  const origin = svg('g'); origin.setAttribute('transform', `translate(${recipe.anchor.foot.join(' ')})`); origin.append(drawNode(recipe.root, parts)); image.append(origin); return image;
}
export function heroArt(temporary = false): HTMLElement {
  if (temporary) { const stand = document.createElement('div'); stand.className = 'stand-in'; stand.setAttribute('aria-label','琉的暫用圖像'); stand.textContent = '★'; return stand; }
  return render(hero as Recipe, heroParts.parts as Record<string, Part>) as unknown as HTMLElement;
}
export function enemyArt(id: EnemyId): HTMLElement {
  const recipe = { slimeWeak: slime, bat, rock, boss1: boss }[id];
  return render(recipe as Recipe, monsterParts.parts as Record<string, Part>) as unknown as HTMLElement;
}
