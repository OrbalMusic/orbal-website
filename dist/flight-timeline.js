// Scroll, camera and lighting are independent coordinates. Flat segments hold a
// value; monotone cubic tangents carry velocity through the other milestones.
export const maxMilestones = 16;
export const defaultFlight = [
  {name:'First light', at:0, camera:0, green:0},
  {name:'Exterior', at:12, camera:8, green:0},
  {name:'Approach', at:30, camera:47, green:0},
  {name:'Threshold', at:43, camera:70, green:0},
  {name:'Violet room', at:53, camera:79, green:4},
  {name:'Cool light', at:76, camera:90, green:45},
  {name:'Green room', at:100, camera:100, green:100},
];

export function readFlight(input) {
  if (typeof input === 'string') {
    if (input.length > 4096) return null;
    try { input = JSON.parse(input); } catch { return null; }
  }
  if (!Array.isArray(input) || input.length < 2 || input.length > maxMilestones) return null;
  const points = [];
  for (const p of input) {
    if (!p || typeof p.name !== 'string' || !p.name.trim() || p.name.trim().length > 32) return null;
    if (![p.at,p.camera,p.green].every(n => Number.isInteger(n) && n >= 0 && n <= 100)) return null;
    if (points.length && p.at <= points.at(-1).at) return null;
    points.push({name:p.name.trim(),at:p.at,camera:p.camera,green:p.green});
  }
  return points[0].at === 0 && points.at(-1).at === 100 ? points : null;
}

function slope(points, i, key) {
  const a = points[Math.max(0,i-1)], b = points[i], c = points[Math.min(points.length-1,i+1)];
  const left = b.at - a.at, right = c.at - b.at;
  if (!left) return (c[key] - b[key]) / right;
  if (!right) return (b[key] - a[key]) / left;
  const before = (b[key]-a[key])/left, after = (c[key]-b[key])/right;
  if (before * after <= 0) return 0;
  return 3*(left+right) / ((2*right+left)/before + (right+2*left)/after);
}

export function sampleTimeline(points, percent) {
  const at = Math.max(0,Math.min(100,percent));
  const end = Math.max(1,points.findIndex(p => p.at >= at));
  const a = points[end-1], b = points[end], width = b.at-a.at;
  const t = (at-a.at)/width, s = 1-t;
  const value = key => s*s*(1+2*t)*a[key] + t*t*(3-2*t)*b[key] +
    width*t*s*(s*slope(points,end-1,key) - t*slope(points,end,key));
  const unit = key => Math.max(0, Math.min(1, value(key) / 100));
  return {camera:unit('camera'), green:unit('green')};
}

export function flightRange(cues) {
  return {start:cues.fly,end:cues.guide + cues.guideSpan*.57};
}
