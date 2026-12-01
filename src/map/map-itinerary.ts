import { randomGenerator } from "../scene/geometry";

type Point = [number, number];
type Place = { name: string; point: Point; labelOffset?: Point; small?: boolean };
type Stop = { place: string; via?: Point[]; planned?: boolean };
type Stage = { name: string; color: string; stops: Stop[] };
type Leg = { points: Point[]; color: string; planned: boolean };
type Random = ReturnType<typeof randomGenerator>;
export type MapItinerary = { mapSize: Point; places: Record<string, Place>; stages: Stage[] };

function isPoint(value: unknown): value is Point {
  return Array.isArray(value) && value.length === 2 && value.every(number => Number.isFinite(number));
}

export async function loadItinerary(): Promise<MapItinerary> {
  const response = await fetch(`${import.meta.env.BASE_URL}trip-route.json`);
  if (!response.ok) throw new Error(`trip-route.json 无法读取（${response.status}）`);
  const itinerary: Partial<MapItinerary> | null = await response.json();
  if (!itinerary || !isPoint(itinerary.mapSize) || itinerary.mapSize.some(value => value <= 0)
    || !itinerary.places || typeof itinerary.places !== "object" || Array.isArray(itinerary.places)
    || !Array.isArray(itinerary.stages)) throw new Error("trip-route.json 缺少有效的 mapSize、places 或 stages");
  const [maxX, maxY] = itinerary.mapSize;
  const onMap = (point: unknown) => isPoint(point) && point[0] >= 0 && point[0] <= maxX && point[1] >= 0 && point[1] <= maxY;
  for (const [id, place] of Object.entries(itinerary.places)) {
    if (typeof place?.name !== "string" || !place.name.trim() || !onMap(place.point)
      || (place.labelOffset !== undefined && !isPoint(place.labelOffset))) throw new Error(`地图地点 ${id} 的名称或位置无效`);
  }
  for (const stage of itinerary.stages) {
    if (typeof stage?.name !== "string" || !/^#[0-9a-f]{6}$/i.test(stage.color)
      || !Array.isArray(stage.stops) || !stage.stops.length) throw new Error("地图行程必须有名称、六位十六进制颜色和到访地点");
    for (const stop of stage.stops) {
      if (!stop || typeof stop.place !== "string" || !Object.hasOwn(itinerary.places, stop.place)
        || (stop.via !== undefined && (!Array.isArray(stop.via) || !stop.via.every(onMap)))) {
        throw new Error(`地图行程 ${stage.name} 的地点 ${stop?.place ?? ""} 或途经坐标无效`);
      }
    }
  }
  return { mapSize: itinerary.mapSize, places: itinerary.places, stages: itinerary.stages };
}

function bowedLine(from: Point, to: Point): Point[] {
  const dx = to[0] - from[0], dy = to[1] - from[1];
  const length = Math.hypot(dx, dy);
  const bend = Math.min(30, length * 0.5);
  const cx = (from[0] + to[0]) * 0.5 - dy * bend / length;
  const cy = (from[1] + to[1]) * 0.5 + dx * bend / length;
  return Array.from({ length: 13 }, (_, i) => {
    const t = i / 12, u = 1 - t;
    return [u * u * from[0] + 2 * u * t * cx + t * t * to[0],
      u * u * from[1] + 2 * u * t * cy + t * t * to[1]];
  });
}

function drawnTrail(points: Point[], startGap: number, endGap: number, random: Random): Point[] {
  let total = 0;
  const segments = points.slice(1).flatMap((to, i) => {
    const from = points[i];
    const dx = to[0] - from[0], dy = to[1] - from[1];
    const length = Math.hypot(dx, dy);
    if (!length) return [];
    const start = total;
    total += length;
    return [{ from, dx, dy, length, start }];
  });
  if (!total) return [];
  const gapScale = Math.min(1, total * 0.76 / (startGap + endGap));
  const span = total - (startGap + endGap) * gapScale;
  const steps = Math.ceil(span / 7);
  const phase = random() * Math.PI * 2;
  let segment = 0;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const travel = i / steps;
    const distance = startGap * gapScale + span * travel;
    while (segment < segments.length - 1 && distance > segments[segment].start + segments[segment].length) segment++;
    const { from, dx, dy, length, start } = segments[segment];
    const t = (distance - start) / length;
    const wobble = Math.sin(Math.PI * travel) * (3.3 * Math.sin(distance / 19 + phase) + 0.9 * Math.sin(distance / 6));
    return [from[0] + dx * t - wobble * dy / length, from[1] + dy * t + wobble * dx / length];
  });
}

function inkStroke(ctx: CanvasRenderingContext2D, points: Point[], width: number, random: Random, dashed = false) {
  const phase = random() * Math.PI * 2;
  let distance = 0;
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1], to = points[i];
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const middle = distance + length / 2;
    distance += length;
    if (dashed && middle % 32 > 19) continue;
    ctx.lineWidth = width * (0.95 + 0.19 * Math.sin(middle / 11 + phase) + 0.1 * random());
    ctx.globalAlpha = random() < 0.055 ? 0.49 : 0.9 + 0.1 * random();
    ctx.beginPath();
    ctx.moveTo(...from);
    ctx.lineTo(...to);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function arrowAlong(ctx: CanvasRenderingContext2D, leg: Leg, random: Random) {
  if (leg.points.length < 5) return;
  const index = Math.floor(leg.points.length * (0.51 + random() * 0.1));
  const [x, y] = leg.points[index];
  const from = leg.points[index - 1], to = leg.points[index + 1];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(to[1] - from[1], to[0] - from[0]) + (random() - 0.5) * 0.18);
  inkStroke(ctx, [[-11, -7 - 4 * random()], [9, 0], [-13, 7 + 3 * random()]], 5, random);
  ctx.restore();
}

const inkFont = '"KaiTi", "Kaiti SC", "STKaiti", "Microsoft YaHei", serif';
const ringRadius = (place: Place) => place.small ? 7 : 13;

function inkLabel(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, color: string, random: Random) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((random() - 0.5) * 0.17);
  ctx.fillStyle = color;
  ctx.fillText(name, 0, 0);
  ctx.restore();
}

function markPlace(ctx: CanvasRenderingContext2D, place: Place, colors: string[], random: Random) {
  const { point: [x, y], name, labelOffset: [dx, dy] = [0, -40] } = place;
  const radius = ringRadius(place);
  const start = random() * Math.PI * 2;
  const oval = 0.86 + random() * 0.24;
  const tilt = (random() - 0.5) * 0.5;
  const point = (angle: number): Point => {
    const reach = radius * (1 + 0.12 * Math.sin(3 * angle + start));
    return [x + reach * Math.cos(angle), y + 0.9 + oval * reach * Math.sin(angle + tilt)];
  };
  colors.forEach((color, i) => {
    const arc = 2 * Math.PI / colors.length;
    const length = arc - (colors.length === 1 ? 0.24 : 0.12);
    const points = Array.from({ length: 19 }, (_, j) => point(start + i * arc + length * j / 18));
    ctx.strokeStyle = color;
    inkStroke(ctx, points, place.small ? 3.5 : 4.9, random);
  });

  ctx.font = `600 ${place.small ? 30 : 37}px ${inkFont}`;
  const labelWidth = ctx.measureText(name).width;
  const reach = 1 / Math.max(Math.abs(dx) / (labelWidth / 2 + 5), Math.abs(dy) / 17, 1);
  const distance = Math.hypot(dx, dy);
  if (distance * (1 - reach) > radius + 8) {
    ctx.strokeStyle = colors[0];
    const offset = (radius + 2) / distance;
    inkStroke(ctx, [[x + dx * offset, y + dy * offset],
      [x + dx * (1 - reach), y + dy * (1 - reach)]], 2.2, random);
  }
  inkLabel(ctx, name, x + dx, y + dy, colors[0], random);
}

function drawLegend(ctx: CanvasRenderingContext2D, stages: Stage[], width: number, random: Random) {
  ctx.save();
  ctx.font = `600 33px ${inkFont}`;
  ctx.textAlign = "left";
  const entries = stages.map(stage => ({ ...stage, width: ctx.measureText(stage.name).width }));
  const span = entries.reduce((sum, entry) => sum + entry.width, 0) + (entries.length - 1) * 48;
  const scale = Math.min(1, width * 0.75 / span);
  ctx.translate(width - 106 - span * scale, 46);
  ctx.scale(scale, scale);
  let x = 0;
  for (const entry of entries) {
    ctx.strokeStyle = entry.color;
    inkLabel(ctx, entry.name, x, 0, entry.color, random);
    inkStroke(ctx, [[x - 2, 19], [x + entry.width * 0.46, 21], [x + entry.width + 4, 18]], 3.6, random);
    x += entry.width + 48;
  }
  ctx.restore();
}

export function drawItinerary(ctx: CanvasRenderingContext2D, width: number, height: number, itinerary: MapItinerary) {
  const { mapSize: [mapWidth, mapHeight], places, stages } = itinerary;
  if (!stages.length) return;
  // Both map textures use the same marks throughout the lift animation.
  const random = randomGenerator(417);
  const colors = new Map<string, Set<string>>();
  const legs: Leg[] = [];
  for (const stage of stages) {
    const edges = new Set(stage.stops.slice(1).map((stop, i) => `${stage.stops[i].place}\0${stop.place}`));
    stage.stops.forEach((stop, i) => {
      const inks = colors.get(stop.place) ?? new Set<string>();
      inks.add(stage.color);
      colors.set(stop.place, inks);
      if (i === 0) return;
      const previous = stage.stops[i - 1];
      const from = places[previous.place].point, to = places[stop.place].point;
      if (from[0] === to[0] && from[1] === to[1]) return;
      const opposite = edges.has(`${stop.place}\0${previous.place}`);
      const points = stop.via?.length ? [from, ...stop.via, to] : opposite ? bowedLine(from, to) : [from, to];
      const traced = drawnTrail(points, ringRadius(places[previous.place]) + 1, ringRadius(places[stop.place]) + 1, random);
      if (traced.length) legs.push({ points: traced, color: stage.color, planned: !!stop.planned });
    });
  }

  ctx.save();
  ctx.filter = "none";
  ctx.scale(width / mapWidth, height / mapHeight);
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  for (const leg of legs) {
    ctx.strokeStyle = leg.color;
    inkStroke(ctx, leg.points, 5.7, random, leg.planned);
    arrowAlong(ctx, leg, random);
  }
  for (const [id, inks] of colors) markPlace(ctx, places[id], [...inks], random);
  drawLegend(ctx, stages, mapWidth, random);
  ctx.restore();
}
