import { BoxGeometry, Group, MathUtils, Mesh, MeshStandardMaterial, type BufferGeometry, type Material, type Texture, type Vector3 } from "three";
import { flexAlbumLeaf } from "./album-flex";

export type PageDirection = -1 | 1;
type Leaves = [Group, Group];
const turnFaces = new WeakMap<Group, Texture>();

export function registerTurnFace(leaf: Group, face: Texture) {
  turnFaces.set(leaf, face);
}

function releaseLeaf(leaf: Group) {
  leaf.removeFromParent();
  const geometries = new Set<BufferGeometry>();
  const materials = new Set<Material>();
  const textures = new Set<Texture>();
  const turnFace = turnFaces.get(leaf);
  if (turnFace) textures.add(turnFace);
  leaf.traverse(part => {
    if (!(part instanceof Mesh)) return;
    geometries.add(part.geometry);
    for (const material of Array.isArray(part.material) ? part.material : [part.material]) {
      materials.add(material);
      if (material instanceof MeshStandardMaterial && material.map) textures.add(material.map);
    }
  });
  textures.forEach(texture => texture.dispose());
  materials.forEach(material => material.dispose());
  geometries.forEach(geometry => geometry.dispose());
}

export function turnAlbumPages(
  book: Group, seats: Leaves, seam: number, span: number, height: number, total: number,
  initial: Leaves, loadSpread: (index: number) => Promise<Leaves>,
) {
  const pivot = new Group();
  pivot.name = "翻动中的相册页";
  const hingeHeight = -0.0025;
  pivot.position.set(hingeHeight, 0, seam);
  book.add(pivot);
  let index = 0;
  let open = false;
  let leaves = initial;
  let pending: { index: number } | undefined;
  const prepared = new Map<number, Leaves>();
  const loading = new Map<number, Promise<Leaves>>();
  let turn: {
    index: number;
    page: Leaves;
    radians: number;
    bend: (amount: number) => void;
    sheet: Mesh;
    startedAt?: number;
  } | undefined;

  function mount(leaf: Group, side: number) {
    seats[side].add(leaf);
    leaf.position.set(0, 0, 0);
    leaf.quaternion.identity();
    leaf.scale.setScalar(1);
    leaf.visible = true;
  }

  mount(leaves[0], 0);
  mount(leaves[1], 1);

  function prepare(indexToLoad: number): Promise<Leaves> {
    const ready = prepared.get(indexToLoad);
    if (ready) return Promise.resolve(ready);
    const inFlight = loading.get(indexToLoad);
    if (inFlight) return inFlight;
    const task = loadSpread(indexToLoad).then(page => {
      if (pending?.index === indexToLoad || Math.abs(indexToLoad - index) === 1) prepared.set(indexToLoad, page);
      else page.forEach(releaseLeaf);
      return page;
    }).finally(() => loading.delete(indexToLoad));
    loading.set(indexToLoad, task);
    return task;
  }

  function warmNeighbors() {
    for (const neighbor of [index + 1, index - 1]) {
      if (neighbor >= 0 && neighbor < total) void prepare(neighbor).catch(() => {});
    }
  }

  function mountSpread(target: number, page: Leaves) {
    leaves.forEach(leaf => {
      leaf.visible = true;
      leaf.removeFromParent();
    });
    prepared.set(index, leaves);
    leaves = page;
    index = target;
    prepared.delete(index);
    for (const [otherIndex, page] of prepared) {
      if (Math.abs(otherIndex - index) <= 1) continue;
      prepared.delete(otherIndex);
      page.forEach(releaseLeaf);
    }
    mount(leaves[0], 0);
    mount(leaves[1], 1);
  }

  function settle() {
    if (!turn) return;
    turn.sheet.removeFromParent();
    turn.sheet.geometry.dispose();
    new Set(Array.isArray(turn.sheet.material) ? turn.sheet.material : [turn.sheet.material])
      .forEach(material => material.dispose());
    mountSpread(turn.index, turn.page);
    pivot.rotation.y = 0;
    pivot.position.x = hingeHeight;
    turn = undefined;
    if (open) warmNeighbors();
  }

  function canTurn(direction: PageDirection) {
    const target = index + direction;
    return open && !pending && !turn && target >= 0 && target < total;
  }

  return {
    get isOpen() { return open; },
    get isBusy() { return !!turn || !!pending; },
    warmNeighbors,
    async showSpread(target: number) {
      if (!open || target < 0 || target >= total) return;
      settle();
      if (target === index) {
        pending = undefined;
        return;
      }
      const request = { index: target };
      pending = request;
      try {
        const page = await prepare(target);
        if (pending === request) {
          mountSpread(target, page);
          return true;
        }
      } finally {
        if (pending === request) pending = undefined;
      }
    },
    setOpen(value: boolean) {
      if (open === value) return;
      open = value;
      if (!open) {
        pending = undefined;
        settle();
      } else warmNeighbors();
    },
    actionAt(point: Vector3): PageDirection | undefined {
      const local = book.worldToLocal(point.clone());
      const offset = local.z - seam;
      if (Math.abs(offset) < 0.014) return;
      const atOuterEdge = Math.abs(offset) >= span - 0.023;
      const atFoot = local.y <= seats[1].position.y - height / 2 + 0.026;
      if (atOuterEdge || atFoot) return offset > 0 ? -1 : 1;
    },
    canTurn,
    request(direction: PageDirection, draw: () => void) {
      if (!canTurn(direction)) return;
      const target = index + direction;
      const request = { index: target };
      pending = request;
      void prepare(target).then(page => {
        if (pending !== request) return;
        pending = undefined;
        const from = direction === 1 ? 1 : 0;
        const to = 1 - from;
        const radians = -direction * Math.PI;
        // One opaque leaf keeps its front and back separated through the entire turn.
        // The mounting corners and glassine remain on the stationary spread.
        const edge = new MeshStandardMaterial({ color: "#d2c5a8", roughness: 0.98 });
        const frontFace = new MeshStandardMaterial({ map: turnFaces.get(leaves[from]) ?? null, roughness: 0.98 });
        const reverseFace = new MeshStandardMaterial({ map: turnFaces.get(page[to]) ?? null, roughness: 0.98 });
        const sheet = new Mesh(new BoxGeometry(span, height, 0.00065, 26, 14, 1),
          [edge, edge, edge, edge, frontFace, reverseFace]);
        sheet.name = "双面翻动纸页";
        sheet.receiveShadow = true;
        sheet.rotation.y = Math.PI / 2;
        sheet.position.set(0, seats[1].position.y, -direction * (seam - seats[1].position.z));
        pivot.position.x = hingeHeight + 0.003;
        pivot.add(sheet);
        leaves[from].visible = false;
        mount(page[from], from);
        pivot.updateWorldMatrix(true, true);
        turn = { index: target, page, radians, sheet, bend: flexAlbumLeaf(pivot, span, height) };
        draw();
      }).catch(error => {
        if (pending === request) pending = undefined;
        console.error(error);
      });
    },
    advance(now: number, reduceMotion: boolean) {
      if (!turn) return false;
      turn.startedAt ??= now;
      const progress = reduceMotion ? 1 : MathUtils.clamp((now - turn.startedAt) / 800, 0, 1);
      if (progress === 1) {
        settle();
        return false;
      }
      const sweep = MathUtils.smootherstep(progress, 0, 1);
      pivot.rotation.y = turn.radians * sweep;
      const lift = Math.sin(sweep * Math.PI);
      const clearance = 1 - MathUtils.smoothstep(progress, 0.03, 0.22)
        + MathUtils.smoothstep(progress, 0.77, 0.96);
      pivot.position.x = hingeHeight + 0.003 * clearance + 0.0012 * lift;
      turn.bend(lift * (0.047 * Math.cos(sweep * Math.PI) + 0.007));
      return true;
    },
  };
}
