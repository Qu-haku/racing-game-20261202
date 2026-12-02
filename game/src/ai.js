import { RIVAL as R, ROAD, STEP } from './config.js';
import { clamp, turnAt } from './physics.js';

export function driveRival(car,player,track,time) {
  if (car.finish) return;
  const curve = turnAt(track,car.s,R.lookahead);
  const lap = Math.max(0,Math.floor(car.s/track.length));
  const fraction = ((car.s/track.length)%1+1)%1;
  const mistake = car.id === 1+((lap+track.index)%7) && Math.abs(fraction-(.19+lap*.17))<.025;
  const closing = clamp((player.s-car.s)/R.chaseDistance,-1,1);
  const cruise = car.profile.top*R.cruise + car.skill*R.skill + (closing<0 ? closing*R.ease : closing*R.chase);
  const target = cruise - Math.min(R.maxCornerBrake,Math.abs(curve)*R.cornerBrake) - (mistake ? 22 : 0);
  car.speed += clamp(target-car.speed,-R.brake*STEP,car.profile.accel*R.accel*STEP);
  const lane = (car.id%2 ? -1 : 1)*(12 + (car.id%3)*5);
  const weave = Math.sin(time*.7+car.id*2)*6;
  const approach = Math.abs(car.s-player.s)<49 && Math.abs(player.lane-car.lane)<17;
  const goal = mistake ? -Math.sign(curve || 1)*(ROAD/2+13) : lane+weave+clamp(curve*11,-13,13)+(approach ? Math.sign(lane)*12 : 0);
  car.lane += (goal-car.lane)*STEP*(mistake ? 4 : 1.55);
  car.drift = car.speed>104 && Math.abs(curve)>.54 && car.id%3!==0;
  car.dust = Math.abs(car.lane)>ROAD/2;
  car.yaw += ((car.drift ? clamp(curve,-.5,.5) : 0)-car.yaw)*STEP*6;
  car.s += car.speed/3.6*track.scale*STEP;
}
