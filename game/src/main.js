import { CARS, MODES, TRACKS } from './content.js';
import { GRID, IMPACT, LAPS, MAX_STEPS, POINTS, STEP, TRACK_VIEW } from './config.js';
import { seeded } from './random.js';
import { makeTrack } from './tracks.js';
import { bindInput } from './input.js';
import { clamp, contact, createCar, drivePlayer, placeCar, updateTiming } from './physics.js';
import { driveRival } from './ai.js';
import { effectsPool } from './effects.js';
import { raceAudio } from './audio.js';
import { cameraFor, makeRenderer, timing, UI } from './render.js';
import { configureShot, driveExhibition } from './shots.js';

const query=new URLSearchParams(location.search);
const requested=query.get('shot');
const shot=['cover','start','drift','finish'].includes(requested) ? requested : '';
const seed=Number(query.get('seed') || 1);
const canvas=document.getElementById('race');
const render=makeRenderer(canvas);
const records=new Float64Array(TRACKS.length).fill(Infinity);
const tracks=[];
const ghosts=[];
const ghostDistance=3;
const ghostSamples=2400;
const controls={throttle:false,brake:false,drift:false,steer:0,boost:false};
export const game={
  state:'title', shot, round:0, mode:0, trackIndex:shot==='drift' ? 2 : 0, carIndex:0,
  time:0, clock:0, tick:0, elapsed:0, light:'3', stop:0, shake:0, threat:0,
  notice:'',noticeUntil:0, streak:0, streakUntil:0, chain:0,
  points:new Int16Array(CARS.length), hud:{}, camera:{}, rows:[], audio:raceAudio(),
  ghostPose:{s:0,lane:0,yaw:0}, quality:2
};

function setState(state) {
  game.state=state;
  input.clear();
}

function reset(state) {
  game.random=seeded(seed+game.trackIndex*91);
  game.track=tracks[game.trackIndex] ??= makeTrack(TRACKS[game.trackIndex],game.trackIndex);
  game.effects=effectsPool(game.random);
  game.cars=[];
  game.rows=[];
  game.hud={};
  const rivals=CARS.map((_,id)=>id).filter(id=>id!==game.carIndex);
  rivals.splice(3,0,game.carIndex);
  const grid=game.mode===2 ? [game.carIndex] : rivals;
  for (let row=0;row<grid.length;row++) {
    const id=grid[row];
    const lane=game.mode===2 ? 0 : row%2 ? 19 : -19;
    const car=createCar(CARS[id],id,-31-Math.floor(row/2)*33-(row%2)*7,lane,game.track);
    car.grid=row;
    car.rank=row+1;
    car.skill=game.random()-.31;
    game.cars.push(car);
  }
  game.player=game.cars.find(car=>car.id===game.carIndex);
  game.cars.splice(game.cars.indexOf(game.player),1);
  game.cars.unshift(game.player);
  game.time=game.elapsed=game.tick=game.shake=game.stop=game.threat=game.noticeUntil=game.streak=game.streakUntil=game.chain=0;
  game.light='3';
  game.record=records[game.trackIndex];
  game.trace=game.mode===2 ? new Float32Array(ghostSamples*ghostDistance) : null;
  game.traceLength=0;
  game.ghost=ghosts[game.trackIndex];
  game.ghostVisible=false;
  setState(state);
  if (state==='countdown' && !game.shot) game.audio.countdown(false);
  updateHud();
}

function start() {
  game.points.fill(0);
  game.round=0;
  if (game.mode===1) game.trackIndex=0;
  reset('countdown');
}

function next() {
  if (game.mode!==1 || game.round===TRACKS.length-1) {
    start();
    return;
  }
  game.round++;
  game.trackIndex=game.round;
  reset('countdown');
}

function select(which,delta=1) {
  const key=which==='track' ? 'trackIndex' : which==='car' ? 'carIndex' : 'mode';
  const length=which==='track' ? TRACKS.length : which==='car' ? CARS.length : MODES.length;
  if (which==='track' && game.mode===1) game.mode=0;
  game[key]=(game[key]+delta+length)%length;
  if (game.mode===1) game.trackIndex=0;
  reset('title');
  configureShot(game,advance);
}

function onEdge(action) {
  if (game.shot) return;
  game.audio.wake();
  if (action==='mute') game.audio.toggle();
  else if (action==='menu') {
    reset('title');
    configureShot(game,advance);
  } else if (game.state==='title') {
    if (action==='enter') start();
    else if (action==='nextTrack') select('track');
    else if (action==='nextCar') select('car');
    else if (action==='nextMode') select('mode');
  } else if (game.state==='results' && action==='enter') next();
  else if (action==='restart') {
    if (game.state==='results') start();
    else reset('countdown');
  }
  render(game);
}

const inside=(x,y,[left,top,w,h])=>x>=left && y>=top && x<left+w && y<top+h;
function onPointer(x,y,button) {
  if (game.shot) return true;
  game.audio.wake();
  if (button!==0) return game.state==='title' || game.state==='results';
  if (inside(x,y,UI.mute)) {
    onEdge('mute');
    return true;
  }
  if (game.state==='title') {
    for (const name of ['track','car','mode']) if (inside(x,y,UI[name])) select(name);
    if (inside(x,y,UI.start)) start();
  } else if (game.state==='results') {
    if (inside(x,y,UI.restart)) next();
    if (inside(x,y,UI.menu)) onEdge('menu');
  } else return x<TRACK_VIEW.x || y<TRACK_VIEW.y || y>TRACK_VIEW.y+TRACK_VIEW.h;
  render(game);
  return true;
}

const input=bindInput(canvas,()=>game.clock,onEdge,onPointer);

function readControls() {
  const mouse=input.pointer;
  const player=game.player;
  controls.throttle=input.down('throttle') || mouse.active;
  controls.brake=input.down('brake') || mouse.brake;
  controls.drift=input.down('drift') || mouse.brake;
  controls.steer=Number(input.down('right'))-Number(input.down('left'));
  if (mouse.active || mouse.brake) {
    const camera=cameraFor(game);
    const dx=(mouse.x-camera.screenX)/camera.zoom+camera.x-player.x;
    const dy=(mouse.y-camera.screenY)/camera.zoom+camera.y-player.y;
    controls.steer=clamp((dy*Math.cos(player.angle)-dx*Math.sin(player.angle))/48,-1,1);
  }
  controls.boost=input.tap('boost',player.charge>=1);
  return controls;
}

function compare(a,b) {
  return a.finish && b.finish ? a.finish-b.finish || b.s-a.s : a.finish ? -1 : b.finish ? 1 : b.s-a.s;
}

function updateRanks(count) {
  const cars=game.cars;
  for (const car of cars) {
    let rank=1;
    for (const other of cars) if (compare(car,other)>0) rank++;
    if (count && rank<car.rank && !car.finish) {
      const passes=car.rank-rank;
      car.overtakes+=passes;
      if (car===game.player) {
        game.streak=Math.min(6,game.streak+passes);
        game.streakUntil=game.time+6;
        game.notice=game.streak>=3 ? 'PASS STREAK ×'+game.streak : 'POSITION GAINED';
        game.noticeUntil=game.time+.95;
        game.audio.pass(game.streak);
      }
    }
    car.rank=rank;
  }
}

function updateHud() {
  const {hud,player}=game;
  const speed=Math.round(Math.abs(player.speed));
  const centis=Math.floor(game.time*100);
  const charge=Math.floor(player.charge*100);
  const lap=Math.min(LAPS,player.lap+1);
  const rank=player.rank;
  if (hud.rank!==rank) {
    hud.rank=rank;
    hud.position=rank+'/'+game.cars.length;
  }
  if (hud.lapNumber!==lap) {
    hud.lapNumber=lap;
    hud.lap=lap+'/'+LAPS;
  }
  if (hud.centis!==centis) {
    hud.centis=centis;
    hud.time=game.time===0 ? '0:00.000' : timing(centis/100);
  }
  if (hud.speedValue!==speed) {
    hud.speedValue=speed;
    hud.speed=String(speed);
  }
  if (hud.bestValue!==player.best) {
    hud.bestValue=player.best;
    hud.best=timing(player.best);
  }
  if (hud.passes!==player.overtakes) hud.passes=player.overtakes;
  if (hud.charge!==charge) hud.charge=charge;
}

function finishRace() {
  const {player,track}=game;
  const finish=player.finish;
  let clock=game.time;
  for (let tick=0;tick<26000;tick++) {
    let incomplete=false;
    clock+=STEP;
    for (const rival of game.cars) {
      if (rival.finish) continue;
      incomplete=true;
      driveRival(rival,player,track,clock);
      updateTiming(rival,track,clock);
    }
    if (!incomplete) break;
    updateRanks(true);
  }
  game.rows=game.cars.slice().sort(compare);
  game.time=finish;
  if (game.mode===1) {
    for (let i=0;i<game.rows.length;i++) game.points[game.rows[i].id]+=POINTS[i];
    game.champion=game.rows.reduce((best,car)=>game.points[car.id]>game.points[best] ? car.id : best,game.rows[0].id);
  }
  game.record=records[game.trackIndex];
  updateRanks(false);
  setState('results');
}

function recordGhost(lastLap,lastBest) {
  const {player,track,trace,ghostPose}=game;
  if (!trace || !player.started) return;
  if (player.lap!==lastLap) {
    if (player.best<lastBest && player.best<records[game.trackIndex]) {
      records[game.trackIndex]=player.best;
      if (game.traceLength>1 && game.traceLength<ghostSamples) {
        ghosts[game.trackIndex]=trace.slice(0,game.traceLength*ghostDistance);
        game.ghost=ghosts[game.trackIndex];
      } else {
        ghosts[game.trackIndex]=undefined;
        game.ghost=undefined;
      }
    }
    game.traceLength=0;
  }
  const elapsed=game.time-player.lapStart;
  const frame=Math.floor(elapsed*10+1e-5);
  if (frame<ghostSamples && frame>=game.traceLength) {
    trace[frame*ghostDistance]=player.s-player.lap*track.length;
    trace[frame*ghostDistance+1]=player.lane;
    trace[frame*ghostDistance+2]=player.yaw;
    game.traceLength=frame+1;
  }
  const ghost=game.ghost;
  game.ghostVisible=Boolean(ghost && frame*ghostDistance+5<ghost.length);
  if (!game.ghostVisible) return;
  const t=elapsed*10-frame;
  const i=frame*ghostDistance;
  ghostPose.s=ghost[i]+(ghost[i+ghostDistance]-ghost[i])*t;
  ghostPose.lane=ghost[i+1]+(ghost[i+ghostDistance+1]-ghost[i+1])*t;
  ghostPose.yaw=ghost[i+2]+(ghost[i+ghostDistance+2]-ghost[i+2])*t;
  placeCar(ghostPose,track);
}

function advance(exhibition=false) {
  if (game.state==='countdown') {
    game.clock+=STEP;
    game.elapsed+=STEP;
    const label=String(Math.max(1,Math.ceil(3-game.elapsed)));
    if (label!==game.light) {
      game.light=label;
      game.audio.countdown(false);
    }
    if (game.elapsed>=3) {
      for (const car of game.cars) car.speed=GRID;
      setState('race');
      game.audio.countdown(true);
    }
    return;
  }
  if (game.state!=='race') return;
  game.tick++;
  game.shake*=.86;
  if (game.stop>0) {
    game.stop--;
    return;
  }
  game.clock+=STEP;
  game.time+=STEP;
  if (game.time>game.streakUntil) game.streak=0;
  const {cars,player,track}=game;
  const lastCharge=player.charge;
  const lastBoost=player.boost;
  const lastLap=player.lap;
  const lastBest=player.best;
  player.cooldown=Math.max(0,player.cooldown-STEP);
  game.threat=0;
  for (const car of cars) {
    car.prevX=car.x;
    car.prevY=car.y;
    car.flash=Math.max(0,car.flash-STEP);
    if (exhibition) driveExhibition(car,player,track,game.time);
    else if (car===player) drivePlayer(player,track,readControls());
    else driveRival(car,player,track,game.time);
    placeCar(car,track);
    updateTiming(car,track,game.time);
    if (!exhibition && game.tick%(4-game.quality)===0) {
      if (car.drift || car.dust) game.effects.wake(car,car.dust ? 1 : 0);
      if (car.boost>0) game.effects.wake(car,2);
    }
  }
  if (!exhibition) {
    recordGhost(lastLap,lastBest);
    for (let i=1;i<cars.length;i++) {
      const rival=cars[i];
      const gap=player.s-rival.s;
      const lane=rival.lane-player.lane;
      if (gap>12 && gap<95 && Math.abs(lane)<31) {
        const screenSide=rival.x-player.x;
        game.threat=screenSide<0 ? -1 : 1;
      }
      const closingSpeed=(rival.speed-player.speed)*Math.sign(gap);
      const brakeWindow=IMPACT.radius+closingSpeed/3.6*track.scale*.16;
      if (Math.abs(gap)>IMPACT.radius && Math.abs(gap)<brakeWindow && Math.abs(lane)<IMPACT.laneGap && closingSpeed>IMPACT.heavySpeed) game.audio.warn();
      const stop=contact(player,rival,track);
      if (!stop) continue;
      game.stop=stop;
      const heavy=stop===IMPACT.heavyFrames;
      game.shake=heavy ? 9 : 3.2;
      game.effects.burst(player,heavy);
      game.audio.impact(heavy);
    }
    if (lastCharge<1 && player.charge>=1) {
      game.audio.ready(game.chain);
      game.notice='BOOST READY';
      game.noticeUntil=game.time+1.1;
    }
    if (lastBoost<=0 && player.boost>0) {
      game.chain=Math.min(5,game.chain+1);
      game.audio.boost(game.chain);
    }
    game.effects.step();
  }
  updateRanks(true);
  if (player.lap>lastLap && player.lap<LAPS) player.lapRanks[player.lap-1]=player.rank;
  if (player.finish) finishRace();
  updateHud();
}

reset(shot ? 'countdown' : 'title');
configureShot(game,advance);
updateRanks(false);
updateHud();
render(game);
canvas.dataset.ready='true';

let previous=performance.now(), accumulator=0, frameAverage=STEP;
function frame(now) {
  const delta=Math.max(0,(now-previous)/1000);
  accumulator=Math.min(accumulator+delta,STEP*MAX_STEPS);
  previous=now;
  frameAverage+=(Math.min(.075,delta)-frameAverage)*.035;
  game.quality=frameAverage>.037 ? 0 : frameAverage>.024 ? 1 : 2;
  while (accumulator>=STEP) {
    advance();
    accumulator-=STEP;
  }
  game.audio.update(game.player,game.state==='race' || game.state==='countdown',game.state==='countdown',game.streak);
  render(game,accumulator/STEP);
  requestAnimationFrame(frame);
}
if (!shot) requestAnimationFrame(frame);
