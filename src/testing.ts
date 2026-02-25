const SCALE = 4;

interface FrameMeta {
  x: number; y: number;
  w: number; h: number;
  cx: number; cy: number;
}

interface SpriteMeta {
  size: [number, number];
  subtex_metadata: FrameMeta[];
}

async function loadSprite(name: string): Promise<{ img: HTMLImageElement; meta: SpriteMeta }> {
  const base = `/sprites/${name}_x1`;
  const [meta, img] = await Promise.all([
    fetch(`${base}.json`).then(r => r.json() as Promise<SpriteMeta>),
    new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = `${base}.png`;
    }),
  ]);
  return { img, meta };
}

function createListItem(name: string): HTMLElement {
  const item = document.createElement("div");
  item.className = "sprite-list-item";

  const row = document.createElement("button");
  row.className = "sprite-list-row";
  row.type = "button";

  const label = document.createElement("span");
  label.className = "sprite-list-label";
  label.textContent = name;

  const chevron = document.createElement("span");
  chevron.className = "sprite-list-chevron";
  chevron.textContent = "▸";

  row.append(label, chevron);

  const detail = document.createElement("div");
  detail.className = "sprite-list-detail";

  let loaded = false;

  row.addEventListener("click", () => {
    const expanded = item.classList.toggle("expanded");
    chevron.textContent = expanded ? "▾" : "▸";

    if (expanded && !loaded) {
      loaded = true;
      loadSprite(name).then(({ img, meta }) => {
        buildDetail(detail, img, meta);
      }).catch(() => {
        detail.textContent = "Failed to load";
        detail.style.color = "var(--error)";
      });
    }
  });

  item.append(row, detail);
  return item;
}

function buildDetail(container: HTMLElement, img: HTMLImageElement, meta: SpriteMeta) {
  const all = meta.subtex_metadata;
  // const perDir = all.length % 8 === 0 ? all.length / 8 : all.length;
  // const frames = all.slice(0, perDir);
  const frames = all;

  let maxLeft = 0, maxRight = 0, maxTop = 0, maxBottom = 0;
  for (const f of frames) {
    maxLeft   = Math.max(maxLeft,   f.cx);
    maxRight  = Math.max(maxRight,  f.w - f.cx);
    maxTop    = Math.max(maxTop,    f.cy);
    maxBottom = Math.max(maxBottom, f.h - f.cy);
  }
  const pad = 4;
  const cw = (maxLeft  + maxRight  + pad * 2) * SCALE;
  const ch = (maxTop   + maxBottom + pad * 2) * SCALE;
  const ox = (maxLeft  + pad) * SCALE;
  const oy = (maxTop   + pad) * SCALE;

  const canvas = document.createElement("canvas");
  canvas.width  = cw;
  canvas.height = ch;

  const sliderWrap = document.createElement("div");
  sliderWrap.className = "frame-slider-wrap";

  const sliderIndicator = document.createElement("span");
  sliderIndicator.className = "frame-slider-indicator";
  sliderIndicator.textContent = `0 / ${frames.length - 1}`;

  const slider = document.createElement("input");
  slider.type = "range";
  slider.className = "frame-slider";
  slider.min = "0";
  slider.max = String(frames.length - 1);
  slider.value = "0";

  sliderWrap.append(sliderIndicator, slider);
  container.append(canvas, sliderWrap);

  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;

  function drawFrame(fi: number) {
    const f = frames[fi]!;
    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(
      img,
      f.x, f.y, f.w, f.h,
      ox - f.cx * SCALE,
      oy - f.cy * SCALE,
      f.w * SCALE,
      f.h * SCALE,
    );
  }

  drawFrame(0);

  slider.addEventListener("input", () => {
    const fi = Number(slider.value);
    sliderIndicator.textContent = `${fi} / ${frames.length - 1}`;
    drawFrame(fi);
  });
}

async function main() {
  const list = document.getElementById("sprites-list")!;

  let sprites: string[];
  try {
    sprites = await fetch("/sprites/list.json").then(r => r.json());
  } catch {
    list.textContent = "Failed to load sprite list";
    return;
  }

  const frag = document.createDocumentFragment();
  for (const name of sprites) {
    frag.appendChild(createListItem(name));
  }
  list.appendChild(frag);
}

main();
