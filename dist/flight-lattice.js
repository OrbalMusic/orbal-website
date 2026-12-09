// The exterior occupies one row of samples along the camera path. From the
// threshold onward, each camera pose has three synchronised lighting passes.
export const depths = [
  0,.12,.19,.26,.32,.38,.43,.48,.53,.57,.60,.625,.65,.675,.70,.725,
  .75,.775,.80,.825,.85,.875,.90,.925,.95,.975,1,
];
export const threshold = depths.indexOf(.70);
export const lights = ['interior','cool','green'];
export const columns = 8;
export const count = depths.length + 2 * (depths.length - threshold);
export const handoffTile = count; // The original green camera below the guide.
export const rows = Math.ceil((count + 1) / columns);

export function tile(index, light = 0) {
  if (!light || index < threshold) return index;
  return depths.length + (light - 1) * (depths.length - threshold) + index - threshold;
}

// Bilinear weights for this exact camera and colour. Equal indices collapse at
// the boundary, so the exterior uses a single lighting pass at every setting.
export function sampleFlight(camera, colour) {
  const right = depths.findIndex(p => p >= camera);
  const high = right < 0 ? depths.length - 1 : right;
  const low = Math.max(0, high - 1);
  const amount = high === low ? 0 : Math.max(0,Math.min(1,(camera-depths[low])/(depths[high]-depths[low])));
  const light = Math.max(0,Math.min(2,colour*2));
  const lane = Math.floor(light);
  const result = new Map();
  for (const [depth, weight] of [[low,1-amount],[high,amount]]) {
    for (const [l, mix] of [[lane,1-(light-lane)],[Math.min(2,lane+1),light-lane]]) {
      const key = tile(depth,l);
      if (weight*mix>0) result.set(key,(result.get(key)??0)+weight*mix);
    }
  }
  return result;
}
