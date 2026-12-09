export const poseCount = 64;

export const plateFormats = {
  wide: { width: 560, height: 350, columns: 7 },
  phone: { width: 312, height: 608, columns: 11 },
};

// Synchronized tiles of one moving Studio scene, sampled along the same camera path.
// Take closer-spaced views through contact and into the volume so adjacent
// tiles show the same features at nearby depths on every frame of the loop.
export const filmPoses = [
  0, .12, .19, .26, .32, .38, .43, .48, .53, .57, .60, .625,
  .65, .675, .70, .725, .75, .78, .81, .85, .91, 1,
];
export const filmColumns = 4;
export const filmInteriorTile = filmPoses.length;
export const filmGreenTile = filmInteriorTile + 1;
export const filmRows = Math.ceil((filmGreenTile + 1) / filmColumns);
