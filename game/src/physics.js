import { BOOST_TIME, DRIVE as D, IMPACT as I, LAPS, ROAD, STEP } from './config.js';
import { sample } from './tracks.js';

export const clamp = (value,min,max) => Math.max(min,Math.min(max,value));
export const angleDiff = (a,b) => Math.atan2(Math.sin(a-b),Math.cos(a-b));
const ahead = {};
const behind = {};

export function placeCar(car, track) {
  sample(track,car.s,car);
  car.x -= Math.sin(car.angle)*car.lane;
  car.y += Math.cos(car.angle)*car.lane;
}

export function turnAt(track,s,distance=42) {
  sample(track,s-8,behind);
  sample(track,s+distance,ahead);
  return angleDiff(ahead.angle,behind.angle);
}

export function createCar(profile,id,s,lane,track) {
  const car = { profile,id,s,lane,x:0,y:0,prevX:0,prevY:0,angle:0,speed:0,
    lateral:0,yaw:0,charge:0,boost:0,drift:false,dust:false,flash:0,
    lap:0,lapStart:0,started:false,best:Infinity,finish:0,overtakes:0,cooldown:0,
    splits:[],boosts:0,prevBoost:0,driftTime:0,topSpeed:0,lapRanks:[] };
  placeCar(car,track);
  car.prevX = car.x;
  car.prevY = car.y;
  return car;
}

export function drivePlayer(car,track,control) {
  const turn = turnAt(track,car.s,25);
  const grip = car.profile.grip/100;
  const off = Math.abs(car.lane)>ROAD/2-2;
  car.dust = off && Math.abs(car.speed)>D.dustMin;
  car.drift = control.drift && car.speed>D.driftMin && !off && (Math.abs(turn)>.1 || Math.abs(control.steer)>.45);
  car.boost = Math.max(0,car.boost-STEP);
  if (control.boost && car.charge>=1) {
    car.charge = 0;
    car.boost = BOOST_TIME;
  }
  const limit = off ? D.offTrackMax : car.profile.top + (car.boost>0 ? D.boostSpeed : 0);
  const powered=control.throttle || car.boost>0;
  let accel=powered ? car.profile.accel : car.speed<0 ? D.coast : -D.coast;
  if (car.boost>0) accel+=D.boostAccel;
  if (control.brake && !control.drift) accel = car.speed>6 ? -D.brake : -D.reverseAccel;
  if (control.brake && control.drift) accel -= D.driftBrake;
  if (car.drift) accel -= D.driftDrag;
  if (car.speed>limit) accel = Math.min(accel,-65-(car.speed-limit)*2);
  car.speed = clamp(car.speed + accel*STEP,control.brake && !control.drift ? -D.reverseMax : Math.min(car.speed,0),Math.max(limit,car.speed));
  if (!powered && !control.brake && Math.abs(car.speed)<D.coast*STEP) car.speed=0;
  const speed = Math.abs(car.speed);
  const scrub = turn*(speed/180)**2*(car.drift ? D.driftScrub : D.gripScrub)*(1.3-grip*.5);
  const steer = control.steer*(D.steerBase+speed*D.steerSpeed)*(car.drift ? D.driftSteer : 1);
  car.lateral += (steer - scrub - car.lateral)*STEP*(car.drift ? D.driftResponse : D.gripResponse);
  car.lane = clamp(car.lane + car.lateral*STEP,-ROAD*D.roadLimit,ROAD*D.roadLimit);
  const yaw = car.drift ? clamp(turn*1.35+control.steer*.44,-.79,.79) : clamp(car.lateral/145,-.42,.42);
  car.yaw += (yaw-car.yaw)*STEP*9;
  if (car.drift) car.charge = Math.min(1,car.charge + STEP*(D.chargeBase + Math.min(D.chargeCorner,Math.abs(turn))) * car.profile.charge/85);
  car.s = Math.max(-track.length*.22,car.s+car.speed/3.6*track.scale*STEP);
}

export function updateTiming(car,track,time) {
  if (car.finish || car.s<0) return;
  if (!car.started) {
    car.started=true;
    car.lapStart=time;
  }
  if (car.boost>0 && !(car.prevBoost>0)) car.boosts++;
  car.prevBoost=car.boost;
  if (car.drift) car.driftTime+=STEP;
  const sp=Math.abs(car.speed);
  if (sp>car.topSpeed) car.topSpeed=sp;
  const lap = Math.floor(car.s/track.length);
  if (lap <= car.lap) return;
  const lapTime=time-car.lapStart;
  car.splits.push(lapTime);
  car.best = Math.min(car.best,lapTime);
  car.lapStart = time;
  car.lap = lap;
  if (lap >= LAPS) car.finish = time;
}

export function contact(player,rival,track) {
  if (player.cooldown>0 || rival.finish || Math.abs(player.s-rival.s)>I.radius+1 || Math.abs(player.lane-rival.lane)>I.laneGap) return 0;
  const dx = player.x-rival.x, dy = player.y-rival.y;
  if (dx*dx+dy*dy>I.radius*I.radius) return 0;
  const heavy = Math.abs(player.speed-rival.speed)>I.heavySpeed;
  const sign = player.lane < rival.lane ? -1 : 1;
  player.cooldown = heavy ? I.heavyCooldown : I.lightCooldown;
  player.speed *= heavy ? .67 : .92;
  player.lateral += sign*(heavy ? 92 : 48);
  player.lane = clamp(player.lane+sign*5,-ROAD*D.roadLimit,ROAD*D.roadLimit);
  rival.lane -= sign*7;
  rival.flash = heavy ? .23 : .12;
  placeCar(player,track);
  placeCar(rival,track);
  return heavy ? I.heavyFrames : I.lightFrames;
}
