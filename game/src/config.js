export const WIDTH = 1280;
export const HEIGHT = 800;
export const STEP = 1 / 60;
export const MAX_STEPS = 6;
export const BUFFER = .15;
export const LAPS = 3;
export const ROAD = 87;
export const BOOST_TIME = 1.75;
export const GRID = 1.65;
export const TRACK_VIEW = { x: 244, y: 92, w: 1012, h: 620, cx: 480, cy: 390 };
export const PAPER = '#f4e8cd';
export const INK = '#152023';
export const GOLD = '#f5bb4c';
export const MUTED = '#bbc6ba';
export const POINTS = [12, 9, 7, 5, 4, 3, 2, 1];
export const DRIVE = {
  driftMin:92, dustMin:32, reverseMax:43, offTrackMax:105, boostSpeed:77,
  boostAccel:110, coast:29, brake:180, reverseAccel:42, driftBrake:75,
  driftDrag:27, steerBase:27, steerSpeed:.31, driftSteer:1.2,
  driftScrub:78, gripScrub:51, driftResponse:4.1, gripResponse:8.4,
  chargeBase:.27, chargeCorner:.34, roadLimit:.84
};
export const RIVAL = {
  lookahead:87, cruise:.87, skill:13, brake:115, accel:.91,
  cornerBrake:58, maxCornerBrake:80, chaseDistance:470, ease:23, chase:12
};
export const IMPACT = {
  radius:22, laneGap:11, heavySpeed:62, lightFrames:2, heavyFrames:6,
  lightCooldown:.34, heavyCooldown:.65
};
