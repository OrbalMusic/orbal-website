import { defaultFlight, flightRange, sampleTimeline } from './flight-timeline.js?v=36';
export const clamp = value => Math.max(0, Math.min(1, value));
export const progress = (value, start, end) => clamp((value - start) / Math.max(.0001, end - start));
export const ease = value => value * value * (3 - 2 * value);
export const ramp = (value, start, end) => ease(progress(value, start, end));

export const readingMarker = .85;

export function makeScrollMap({ height, cues, storyTop, discoverStage, discoverBottom, liveStage,
  rubyTop = liveStage.top, closingTitle, flight = defaultFlight, scrollEnd = Infinity }) {
  const { fadeEnd, exterior: cue, fly, crossingEnd, guide } = cues;
  const approachEnd = cue + (crossingEnd - cue) * .52;
  const crossingStart = cue + (crossingEnd - cue) * .44;
  const range = flightRange(cues);
  const storyEnd = guide - height * .16;
  const inside = guide + height * .47;
  const greenRelease = Math.max(inside, discoverStage.top + discoverStage.height * .66 - height * .60);
  const greenEnd = Math.max(greenRelease + height * .52, discoverBottom - height * .54);
  const invitation = closingTitle - height * readingMarker;
  const releaseEnd = Math.min(invitation + height * .73, scrollEnd);
  const releaseSpan = Math.max(1, releaseEnd - invitation);
  return {
    storyTop, storyEnd, cue, fly, approachEnd, crossingStart, crossingEnd, inside, greenRelease, greenEnd, invitation,
    frame(y) {
      const flightPercent = 100 * progress(y, range.start, range.end);
      const { camera, green: roomMix } = sampleTimeline(flight, flightPercent);
      const heroExit = clamp(y / fadeEnd);
      const desk = (1 - heroExit) ** 2;
      const firstLight = 1 - desk;
      // The spatial feather carries Ruby into view. Release it as the invitation arrives.
      const rubyOut = ramp(y, invitation - height * .12, invitation + releaseSpan * .76);
      const sleeveOut = ramp(y, invitation + releaseSpan * .45, releaseEnd);
      const liveEntry = ramp(y, rubyTop - height * 1.25, rubyTop - height);
      const handset = ramp(y, liveStage.top - height * .96, liveStage.top - height * .42);
      return {
        camera, firstLight, interiorMix: ramp(camera, .57, .80), roomMix, flightPercent, guideHandoff:ramp(y, range.end, guide + cues.guideSpan),
        desk, heroExit,
        green: (1 - .76 * ramp(y, greenRelease, greenEnd)) *
          (1 - ramp(y, liveStage.top - height, liveStage.top - height * .48)),
        orb: firstLight * (1 - ramp(camera, .25, .55)),
        ruby: liveEntry * (1 - rubyOut),
        liveSleeve: handset * (1 - sleeveOut),
      };
    },
  };
}
