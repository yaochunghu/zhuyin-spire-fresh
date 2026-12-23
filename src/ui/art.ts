import type { EnemyId } from "../types";

type Primitive = { op: string; [key: string]: unknown };
type Part = {
  primitives: Primitive[];
  defaults?: Record<string, unknown>;
  params?: Record<string, unknown>;
};
type Node = {
  id?: string;
  part: string;
  at?: number[];
  x?: number;
  y?: number;
  angle?: number;
  scale?: number | number[];
  visible?: boolean;
  pencil?: boolean;
  z?: number;
  params?: Record<string, unknown>;
  children?: Node[];
};
type Slot = {
  box: number[];
  role?: string;
  fontSize?: number;
  fontWeight?: number;
  glyph?: boolean;
};
type Recipe = {
  id: string;
  viewBox: number[];
  anchor?: { foot?: number[] };
  faceOrigin?: number[];
  slots?: Record<string, Slot>;
  root: Node;
  poses?: Record<string, Record<string, Partial<Node>>>;
};
const sources = import.meta.glob("../content/art/**/*.json", {
  eager: true,
  import: "default",
}) as Record<string, unknown>;
const recipes = new Map<
  string,
  { recipe: Recipe; parts: Record<string, Part> }
>();
for (const [path, value] of Object.entries(sources)) {
  const r = value as Recipe;
  if (!r.root) continue;
  const folder = path.slice(0, path.lastIndexOf("/"));
  const parts = Object.entries(sources)
    .filter(([p]) => p.startsWith(folder + "/parts"))
    .reduce(
      (a, [, v]) =>
        Object.assign(a, (v as { parts: Record<string, Part> }).parts),
      {} as Record<string, Part>,
    );
  recipes.set(r.id, { recipe: r, parts });
}
const ns = "http://www.w3.org/2000/svg";
const svg = (tag: string) => document.createElementNS(ns, tag);
const role = (v: unknown) =>
  v == null || v === "none"
    ? "none"
    : `var(--r-${String(v).replaceAll(".", "-")})`;
let serial = 0;
function primitive(
  raw: Primitive,
  params: Record<string, unknown>,
): SVGElement {
  const p = Object.fromEntries(
    Object.entries(raw).map(([k, v]) => [
      k,
      typeof v === "string" && v.startsWith("$") ? params[v.slice(1)] : v,
    ]),
  ) as Primitive;
  const shape = svg(
    p.op === "roundRect" ? "rect" : p.op === "arc" ? "path" : p.op,
  );
  if (p.op === "arc") {
    const cx = Number(p.cx),
      cy = Number(p.cy),
      r = Number(p.r),
      a = Number(p.a0),
      b = Number(p.a1);
    p.d = `M ${cx + r * Math.cos(a)} ${cy + r * Math.sin(a)} A ${r} ${r} 0 ${Math.abs(b - a) > Math.PI ? 1 : 0} 1 ${cx + r * Math.cos(b)} ${cy + r * Math.sin(b)}`;
  }
  for (const k of [
    "d",
    "x",
    "y",
    "width",
    "height",
    "cx",
    "cy",
    "rx",
    "ry",
    "r",
    "x1",
    "y1",
    "x2",
    "y2",
  ])
    if (p[k] != null && !(p.op === "roundRect" && k === "r"))
      shape.setAttribute(k, String(p[k]));
  if (p.op === "roundRect") shape.setAttribute("rx", String(p.r ?? 0));
  shape.setAttribute("fill", role(p.fill));
  shape.setAttribute("stroke", role(p.stroke));
  shape.setAttribute("stroke-width", String(p.w ?? 0));
  shape.setAttribute("stroke-linecap", "round");
  shape.setAttribute("stroke-linejoin", "round");
  if (params.dash && params.dash !== "none")
    shape.setAttribute("stroke-dasharray", String(params.dash));
  if (p.opacity != null) shape.setAttribute("opacity", String(p.opacity));
  return shape;
}
export function art(id: string, pose = "idle", fragment?: string): HTMLElement {
  const entry = recipes.get(id);
  if (!entry) throw new Error(`Unknown art recipe ${id}`);
  const { recipe: r, parts } = entry,
    image = svg("svg"),
    fid = `pencil-${serial++}`;
  image.setAttribute(
    "viewBox",
    (fragment ? [0, 0, 126, 70] : r.viewBox).join(" "),
  );
  image.setAttribute("aria-hidden", "true");
  image.classList.add("art");
  image.dataset.recipe = id;
  const defs = svg("defs"),
    filter = svg("filter");
  filter.id = fid;
  filter.setAttribute("x", "-10%");
  filter.setAttribute("y", "-10%");
  filter.setAttribute("width", "120%");
  filter.setAttribute("height", "120%");
  const grain = svg("feTurbulence");
  grain.setAttribute("type", "fractalNoise");
  grain.setAttribute("baseFrequency", ".07");
  grain.setAttribute("numOctaves", "2");
  grain.setAttribute("seed", "7");
  grain.classList.add("pencil-grain");
  const displace = svg("feDisplacementMap");
  displace.setAttribute("in", "SourceGraphic");
  displace.setAttribute("scale", ".65");
  displace.setAttribute("xChannelSelector", "R");
  displace.setAttribute("yChannelSelector", "G");
  filter.append(grain, displace);
  defs.append(filter);
  image.append(defs);
  const patches = r.poses?.[pose] ?? {};
  function draw(original: Node, inherited = true): SVGElement {
    const patch = patches[original.id ?? ""] ?? {},
      n = {
        ...original,
        ...patch,
        params: { ...original.params, ...patch.params },
      };
    const g = svg("g"),
      [x, y] = n.at ?? [0, 0],
      s = n.scale ?? 1;
    g.setAttribute(
      "transform",
      `translate(${(x ?? 0) + (n.x ?? 0)} ${(y ?? 0) + (n.y ?? 0)}) rotate(${n.angle ?? 0}) scale(${Array.isArray(s) ? s.join(" ") : s})`,
    );
    if (n.visible === false) return g;
    const part = parts[n.part];
    if (!part) throw new Error(`Unknown art part ${n.part}`);
    const pencil = inherited && n.pencil !== false;
    const shapes = svg("g");
    if (pencil) {
      shapes.classList.add("pencil-shapes");
      shapes.style.setProperty("--pencil-filter", `url(#${fid})`);
    }
    for (const p of part?.primitives ?? []) {
      const shape = primitive(p, {
        ...part?.defaults,
        ...part?.params,
        ...n.params,
      });
      shapes.append(shape);
      if (
        pencil &&
        shape.getAttribute("stroke") !== "none" &&
        Number(shape.getAttribute("stroke-width")) > 0
      ) {
        const trace = shape.cloneNode(true) as SVGElement;
        trace.classList.add("pencil-trace");
        trace.setAttribute("fill", "none");
        trace.setAttribute(
          "stroke-width",
          String(Number(shape.getAttribute("stroke-width")) * 0.45),
        );
        trace.setAttribute("stroke-dasharray", "1.4 2.1 3.7 1.2");
        trace.setAttribute("opacity", ".35");
        trace.setAttribute("transform", "translate(.35 -.25)");
        shapes.append(trace);
      }
    }
    g.append(shapes);
    for (const child of [...(n.children ?? [])].sort(
      (a, b) => (a.z ?? 0) - (b.z ?? 0),
    ))
      g.append(draw(child, pencil));
    return g;
  }
  const origin = svg("g");
  if (!fragment && r.anchor?.foot)
    origin.setAttribute("transform", `translate(${r.anchor.foot.join(" ")})`);
  origin.append(
    draw(
      fragment ? { part: fragment, at: [63, 28], scale: 2.3 } : r.root,
      !id.startsWith("cast.token.") &&
        id !== "cast.choice" &&
        id !== "cast.again",
    ),
  );
  image.append(origin);
  return image as unknown as HTMLElement;
}
/** Slot text is a sibling of the filtered art, never a descendant. */
export function artFace(
  id: string,
  values: Record<string, string> = {},
  pose = "idle",
): HTMLElement {
  const r = recipes.get(id)!.recipe,
    face = document.createElement("span");
  face.className = "art-face";
  face.style.aspectRatio = `${r.viewBox[2]} / ${r.viewBox[3]}`;
  face.append(art(id, pose));
  for (const [name, text] of Object.entries(values)) {
    const slot = r.slots?.[name];
    if (!slot) continue;
    const node = document.createElement("span"),
      [x, y, w, h] = slot.box;
    node.className = `art-slot slot-${name}`;
    node.textContent = text;
    node.dataset.glyph = "true";
    // A02 and A05 chip slots are relative to the face origin.
    const offset =
      id.startsWith("frame.") || id.startsWith("chip.")
        ? (r.faceOrigin ?? [0, 0])
        : [0, 0];
    Object.assign(node.style, {
      left: `${(100 * (x! + offset[0]!)) / r.viewBox[2]!}%`,
      top: `${(100 * (y! + offset[1]!)) / r.viewBox[3]!}%`,
      width: `${(100 * w!) / r.viewBox[2]!}%`,
      height: `${(100 * h!) / r.viewBox[3]!}%`,
      color: role(slot.role ?? "ink"),
      fontWeight: String(slot.fontWeight ?? 700),
    });
    if (name === "glyph" && id.startsWith("frame."))
      node.style.background = "var(--r-card-paper)";
    face.append(node);
  }
  return face;
}
export function heroArt(temporary = false, pose = "idle"): HTMLElement {
  if (temporary) {
    const stand = document.createElement("div");
    stand.className = "stand-in";
    stand.setAttribute("role", "img");
    stand.setAttribute("aria-label", "琉的暫用圖像");
    stand.textContent = "★";
    const label = document.createElement("small");
    label.textContent = "琉・暫用圖像";
    stand.append(label);
    return stand;
  }
  return art("hero.rurik", pose);
}
export function enemyArt(id: EnemyId, pose = "idle"): HTMLElement {
  return art(
    {
      slimeWeak: "monster.slime",
      bat: "monster.bat",
      rock: "monster.rock",
      boss1: "monster.guardian",
    }[id],
    pose,
  );
}
