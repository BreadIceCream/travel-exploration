import { Matrix3, Matrix4, Mesh, Vector3, type BufferGeometry, type Group } from "three";

export function flexAlbumLeaf(pivot: Group, span: number, height: number) {
  const pivotInverse = new Matrix4().copy(pivot.matrixWorld).invert();
  const usedGeometries = new Set<BufferGeometry>();
  const flexMeshes: ((bend: number) => void)[] = [];
  const point = new Vector3();
  const normal = new Vector3();

  pivot.traverse(part => {
    if (!(part instanceof Mesh) || !part.visible) return;
    if (usedGeometries.has(part.geometry)) part.geometry = part.geometry.clone();
    usedGeometries.add(part.geometry);
    const position = part.geometry.attributes.position;
    const normals = part.geometry.attributes.normal;
    const restPosition = position.array.slice();
    const restNormals = normals.array.slice();
    const meshToPivot = new Matrix4().multiplyMatrices(pivotInverse, part.matrixWorld);
    const pivotToMesh = meshToPivot.clone().invert();
    const normalToPivot = new Matrix3().getNormalMatrix(meshToPivot);
    const normalToMesh = new Matrix3().getNormalMatrix(pivotToMesh);
    const wasCulled = part.frustumCulled;
    part.frustumCulled = false;

    flexMeshes.push(bend => {
      if (bend === 0) {
        position.array.set(restPosition);
        normals.array.set(restNormals);
        part.frustumCulled = wasCulled;
      } else {
        part.frustumCulled = false;
        for (let i = 0; i < position.count; i++) {
          point.fromArray(restPosition, 3 * i).applyMatrix4(meshToPivot);
          normal.fromArray(restNormals, 3 * i).applyMatrix3(normalToPivot);
          const across = point.z / span;
          const twist = 0.86 + 0.28 * point.y / height;
          point.x += bend * across ** 2 * twist;
          // Apply the inverse transpose of the bend so the lamp follows the curved sheet.
          normal.y -= normal.x * bend * across ** 2 * 0.28 / height;
          normal.z -= normal.x * bend * 2 * across * twist / span;
          point.applyMatrix4(pivotToMesh);
          normal.applyMatrix3(normalToMesh).normalize();
          position.setXYZ(i, point.x, point.y, point.z);
          normals.setXYZ(i, normal.x, normal.y, normal.z);
        }
      }
      position.needsUpdate = normals.needsUpdate = true;
    });
  });

  return (bend: number) => flexMeshes.forEach(flex => flex(bend));
}
