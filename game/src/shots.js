import { placeCar, turnAt } from './physics.js';
import { driveRival } from './ai.js';
import { RIVAL, STEP } from './config.js';

export function configureShot(game,advance) {
  const shot=game.shot;
  if (shot==='start') {
    game.light='3';
    return;
  }
  if (shot==='finish') {
    game.state='race';
    for (let i=0;i<26000 && game.state==='race';i++) advance(true);
    return;
  }
  const tight=shot==='drift';
  if (!tight && shot!=='cover' && shot!=='') return;
  if (shot) {
    game.state='race';
    game.time=tight ? 48.36 : 57.48;
  }
  const {track,cars,player}=game;
  const anchor=track.points[tight ? 49 : 43].s;
  const offsets=[0,47,78,116,-40,-82,-129,-184];
  if (tight) offsets[1]=12;
  const lanes=[7,-22,17,-13,26,-12,13,-16];
  for (let i=0;i<cars.length;i++) {
    const car=cars[i];
    car.s=anchor+offsets[i]+(shot ? track.length : 0);
    car.lane=lanes[i]+(game.random()-.5)*4;
    car.speed=(tight ? 188 : 234)-i*4;
    car.yaw=i===0 ? .61 : (i%3-1)*.16;
    car.drift=i===0 || i===2;
    car.lap=shot ? 1 : 0;
    car.best=shot ? 31.822 : Infinity;
    placeCar(car,track);
    car.prevX=car.x;
    car.prevY=car.y;
  }
  player.speed=tight ? 184 : 267;
  player.charge=tight ? 1 : .74;
  player.boost=tight ? 0 : .67;
  player.overtakes=shot ? 5 : 0;
  game.notice=tight ? 'BOOST READY' : 'SLINGSHOT ACTIVE';
  game.noticeUntil=game.time+1;
  for (let i=0;i<24;i++) {
    const amount=(24-i)*(tight ? 2.4 : 3.8);
    const car=player;
    const wake={x:car.x-Math.cos(car.angle)*amount,y:car.y-Math.sin(car.angle)*amount+Math.sin(i*.23)*12,angle:car.angle+.14,yaw:.16};
    game.effects.wake(wake,0);
    if (i>11 && !tight) game.effects.wake(wake,2);
    game.effects.step();
  }
}

export function driveExhibition(car,leader,track,time) {
  driveRival(car,leader,track,time);
  if (car===leader) {
    car.speed+=8*STEP;
    car.drift=car.speed>104 && Math.abs(turnAt(track,car.s,RIVAL.lookahead))>.54;
    if (car.drift) car.charge=Math.min(1,car.charge+STEP*.45);
    if (car.charge>=1 && !car.drift) {
      car.boost=1.2;
      car.charge=0;
    }
    car.boost=Math.max(0,car.boost-STEP);
    if (car.boost>0) car.speed+=45*STEP;
    car.s+=Math.max(0,car.speed-185)*track.scale*STEP*.10;
  }
}
