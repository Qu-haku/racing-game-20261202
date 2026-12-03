import { HEIGHT, WIDTH, TRACK_VIEW as VIEW, INK, PAPER, GOLD, MUTED, LAPS } from './config.js';
import { CARS, MODES, TRACKS } from './content.js';
import { clamp } from './physics.js';
import { trackPath } from './tracks.js';

const RED = '#dc624b';
const DARK = '#10191b';
const RULE = '#405052';
const PROOF = '6 TRACKS  /  8 CARS  /  7 RIVALS  /  3 LAPS  /  3 MODES';
const BODIES = {
  wedge:[[-17,-11],[-3,-11],[16,-7],[20,-3],[20,3],[16,7],[-3,11],[-17,11]],
  box:[[-17,-10],[14,-10],[19,-7],[19,7],[14,10],[-17,10]],
  longtail:[[-23,-7],[-15,-10],[3,-10],[18,-6],[22,0],[18,6],[3,10],[-15,10],[-23,7]],
  formula:[[-20,-12],[-15,-12],[-13,-5],[0,-7],[8,-4],[15,-4],[15,-10],[20,-10],[20,10],[15,10],[15,4],[8,4],[0,7],[-13,5],[-15,12],[-20,12]],
  van:[[-18,-12],[11,-12],[18,-8],[18,8],[11,12],[-18,12]],
  wing:[[-19,-14],[-7,-14],[3,-9],[15,-10],[20,-5],[20,5],[15,10],[3,9],[-7,14],[-19,14]],
  pickup:[[-22,-11],[-3,-11],[-3,-9],[15,-9],[19,-5],[19,5],[15,9],[-3,9],[-3,11],[-22,11]],
  bullet:[[-18,-5],[-12,-9],[2,-10],[13,-8],[22,-2],[22,2],[13,8],[2,10],[-12,9],[-18,5]]
};

export const UI = {
  track:[31,355,351,52], car:[31,419,351,52], mode:[31,483,351,52],
  start:[31,642,351,53], mute:[1110,22,146,42], restart:[300,644,335,54], menu:[651,644,335,54],
  boost:[545,730,240,52]
};

function box(ctx,x,y,w,h,color) {
  ctx.fillStyle=color;
  ctx.fillRect(x,y,w,h);
}

function text(ctx,value,x,y,size=20,color=PAPER,style='bold',font='sans-serif',align='left') {
  ctx.fillStyle=color;
  ctx.font=style+' '+size+'px '+font;
  ctx.textAlign=align;
  ctx.textBaseline='alphabetic';
  ctx.fillText(value,x,y);
}

export function timing(seconds) {
  if (!Number.isFinite(seconds) || seconds===0) return '—';
  const ms=Math.floor(seconds*1000+.01);
  return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0');
}

function path(ctx,vertices) {
  ctx.beginPath();
  ctx.moveTo(...vertices[0]);
  for (const vertex of vertices.slice(1)) ctx.lineTo(...vertex);
  ctx.closePath();
}

function bakeCar(car,index,flash=false) {
  const canvas=document.createElement('canvas');
  canvas.width=112;
  canvas.height=72;
  const ctx=canvas.getContext('2d');
  ctx.translate(56,36);
  ctx.scale(2,2);
  const color=flash ? '#fff5df' : car.color;
  ctx.save();
  ctx.translate(2,3);
  ctx.fillStyle='#10171bc2';
  path(ctx,BODIES[car.shape]);
  ctx.fill();
  ctx.restore();
  for (const x of [-12,10]) {
    for (const y of [-12,7]) {
      box(ctx,x-4,y,9,5,'#121819');
      box(ctx,x-3,y+1,7,1,'#59605a');
    }
  }
  path(ctx,BODIES[car.shape]);
  ctx.fillStyle=color;
  ctx.fill();
  ctx.strokeStyle='#182223';
  ctx.lineJoin='round';
  ctx.lineWidth=2.4;
  ctx.stroke();
  const cab=car.shape==='van' ? 11 : car.shape==='pickup' ? 5 : 2;
  path(ctx,[[cab-9,-6],[cab+4,-6],[cab+7,-3],[cab+7,3],[cab+4,6],[cab-9,6],[cab-6,3],[cab-6,-3]]);
  ctx.fillStyle=flash ? '#f0ebdb' : '#22363c';
  ctx.fill();
  box(ctx,cab-3,-4,7,2,flash ? '#ffffff' : '#729196');
  box(ctx,-15,-5,5,10,car.shape==='pickup' ? '#434744' : '#f8efd2');
  text(ctx,String(index+1),-12.5,2.8,6,'#172123','bold','monospace','center');
  box(ctx,15,-6,3,3,'#fff3be');
  box(ctx,15,3,3,3,'#fff3be');
  box(ctx,-18,-7,3,3,RED);
  box(ctx,-18,4,3,3,RED);
  return canvas;
}

function button(ctx,rect,label,active=false) {
  const [x,y,w,h]=rect;
  box(ctx,x,y,w,h,active ? GOLD : '#263639');
  box(ctx,x,y,4,h,active ? '#f8d891' : '#667a76');
  text(ctx,label,x+15,y+h/2+7,20,active ? DARK : PAPER,'bold','monospace');
}

function panel(ctx,x,y,w,h) {
  box(ctx,x,y,w,h,DARK);
  box(ctx,x,y,w,2,RULE);
}

function masthead(ctx,game) {
  box(ctx,0,0,WIDTH,HEIGHT,INK);
  box(ctx,0,0,WIDTH,6,RED);
  text(ctx,'SLIPSTREAM GP',25,54,34,PAPER,'italic bold');
  box(ctx,314,26,1,35,RULE);
  text(ctx,game.track.name.toUpperCase(),336,43,25);
  text(ctx,game.track.region.toUpperCase()+'   /   '+game.track.meters+' M   /   '+game.track.corners+' CORNERS',337,67,17,MUTED,'bold','monospace');
  text(ctx,MODES[game.mode].name.toUpperCase(),1086,49,19,GOLD,'bold','monospace','right');
  button(ctx,UI.mute,game.audio.muted ? 'M  SOUND OFF' : 'M  SOUND ON');
}

export function cameraFor(game) {
  const car=game.player;
  const close=game.shot==='drift';
  const grid=game.state==='countdown';
  const zoom=game.shot==='cover' || game.state==='title' ? .93 : close ? 2.56 : grid ? 1.5 : 1.38-clamp(Math.abs(car.speed)/320,0,1)*.43;
  const camera=game.camera;
  camera.zoom=zoom+(game.shake>2 ? .055 : 0);
  const framing=close ? 1 : grid ? .64 : clamp((zoom-.96)*1.9,0,.75);
  camera.x=VIEW.cx+(car.x-VIEW.cx)*framing;
  camera.y=VIEW.cy+(car.y-VIEW.cy)*framing;
  camera.screenX=VIEW.x+VIEW.w/2+Math.sin(game.tick*2.7)*game.shake;
  camera.screenY=VIEW.y+VIEW.h/2+Math.cos(game.tick*2.2)*game.shake*.55;
  return camera;
}

function world(ctx,game,sprites,alpha) {
  const car=game.player;
  const camera=cameraFor(game);
  ctx.save();
  ctx.beginPath();
  ctx.rect(VIEW.x,VIEW.y,VIEW.w,VIEW.h);
  ctx.clip();
  box(ctx,VIEW.x,VIEW.y,VIEW.w,VIEW.h,game.track.land);
  ctx.translate(camera.screenX,camera.screenY);
  ctx.scale(camera.zoom,camera.zoom);
  ctx.translate(-camera.x,-camera.y);
  ctx.drawImage(game.track.art,0,0);
  game.effects.draw(ctx);
  if (game.ghostVisible) {
    const ghost=game.ghostPose;
    ctx.save();
    ctx.translate(ghost.x,ghost.y);
    ctx.rotate(ghost.angle+ghost.yaw);
    ctx.globalAlpha=.44;
    ctx.drawImage(sprites[car.id][1],-28,-18,56,36);
    ctx.restore();
    text(ctx,'GHOST',ghost.x,ghost.y-23,15,'#fff0cd','bold','monospace','center');
  }
  for (let i=game.cars.length-1;i>=0;i--) {
    const driver=game.cars[i];
    const x=driver.prevX+(driver.x-driver.prevX)*alpha;
    const y=driver.prevY+(driver.y-driver.prevY)*alpha;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(driver.angle+driver.yaw);
    if (driver.boost>0) {
      path(ctx,[[-17,-5],[-46,-7],[-81,0],[-46,7],[-17,5]]);
      ctx.fillStyle='#df6738';
      ctx.fill();
      path(ctx,[[-18,-3],[-65,0],[-18,3]]);
      ctx.fillStyle='#fff0aa';
      ctx.fill();
    }
    ctx.drawImage(sprites[driver.id][driver.flash>0 ? 1 : 0],-28,-18,56,36);
    ctx.restore();
    if (driver===car && (game.state==='title' || game.state==='results')) {
      path(ctx,[[x,y-25],[x-6,y-33],[x+6,y-33]]);
      ctx.fillStyle=GOLD;
      ctx.fill();
      ctx.strokeStyle=DARK;
      ctx.lineWidth=2;
      ctx.stroke();
    }
  }
  if (car.speed>155 && game.state!=='title') {
    ctx.strokeStyle=car.boost>0 ? '#ffe1a195' : '#f2ebca54';
    ctx.lineWidth=1.4;
    const heading=car.angle;
    const forwardX=Math.cos(heading), forwardY=Math.sin(heading);
    for (let i=0;i<8+game.quality*4;i++) {
      const along=((i*71+game.tick*16)%640)-320;
      const side=(i%2 ? -1 : 1)*(51+i*11);
      const x=car.x+forwardX*along-forwardY*side;
      const y=car.y+forwardY*along+forwardX*side;
      ctx.beginPath();
      ctx.moveTo(x,y);
      ctx.lineTo(x-forwardX*(13+car.speed*.13),y-forwardY*(13+car.speed*.13));
      ctx.stroke();
    }
  }
  if (game.state==='countdown' || game.state==='race') {
    const x=car.prevX+(car.x-car.prevX)*alpha;
    const y=car.prevY+(car.y-car.prevY)*alpha;
    const angle=car.angle+car.yaw;
    const halfHeight=28*Math.abs(Math.sin(angle))+18*Math.abs(Math.cos(angle));
    const screenX=camera.screenX+(x-camera.x)*camera.zoom;
    const screenY=camera.screenY+(y-halfHeight-camera.y)*camera.zoom;
    const noticeVisible=car.speed<-11 || game.noticeUntil>game.time;
    const aboveNotice=noticeVisible && screenX>1000 && screenX<1255 && screenY>161 && screenY<245;
    ctx.save();
    ctx.translate(x,y-halfHeight-(aboveNotice ? (screenY-160)/camera.zoom : 0));
    ctx.scale(1/camera.zoom,1/camera.zoom);
    path(ctx,[[0,-3],[-7,-13],[7,-13]]);
    ctx.fillStyle=GOLD;
    ctx.strokeStyle=DARK;
    ctx.lineWidth=2.5;
    ctx.lineJoin='round';
    ctx.stroke();
    ctx.fill();
    ctx.font='bold 19px monospace';
    ctx.textAlign='center';
    ctx.textBaseline='alphabetic';
    ctx.lineWidth=4;
    ctx.strokeText('YOU',0,-18);
    ctx.fillText('YOU',0,-18);
    ctx.restore();
  }
  ctx.restore();
  ctx.strokeStyle='#cfcb9a70';
  ctx.lineWidth=2;
  ctx.strokeRect(VIEW.x,VIEW.y,VIEW.w,VIEW.h);
}

function minimap(ctx,game) {
  panel(ctx,24,492,198,220);
  text(ctx,'CIRCUIT MAP',38,522,17,MUTED,'bold','monospace');
  ctx.save();
  ctx.translate(30,521);
  ctx.scale(.185,.235);
  trackPath(ctx,game.track.points);
  ctx.strokeStyle='#a6b2a5';
  ctx.lineWidth=15;
  ctx.stroke();
  for (let i=game.cars.length-1;i>=0;i--) {
    const car=game.cars[i];
    ctx.beginPath();
    ctx.arc(car.x,car.y,i ? 13 : 22,0,Math.PI*2);
    ctx.fillStyle=i ? '#f4e8cd' : GOLD;
    ctx.fill();
    ctx.strokeStyle=DARK;
    ctx.lineWidth=5;
    ctx.stroke();
  }
  ctx.restore();
  text(ctx,game.track.meters+' M   /   '+game.track.corners+' TURNS',38,694,16,MUTED,'bold','monospace');
}

function hud(ctx,game) {
  const h=game.hud;
  panel(ctx,24,92,198,385);
  text(ctx,'POSITION',38,124,20,MUTED,'bold','monospace');
  text(ctx,h.position,35,206,79,GOLD,'bold','monospace');
  box(ctx,38,220,170,2,RULE);
  text(ctx,'RACE TIME',38,255,19,MUTED,'bold','monospace');
  text(ctx,h.time,38,291,26,PAPER,'bold','monospace');
  text(ctx,'BEST LAP',38,331,19,MUTED,'bold','monospace');
  text(ctx,h.best,38,365,26,PAPER,'bold','monospace');
  box(ctx,38,388,170,2,RULE);
  text(ctx,'OVERTAKES',38,422,18,MUTED,'bold','monospace');
  text(ctx,h.passes,38,456,25,PAPER,'bold','monospace');
  minimap(ctx,game);
  panel(ctx,24,730,503,52);
  text(ctx,PROOF,38,762,15,MUTED,'bold','monospace');
  panel(ctx,545,730,460,52);
  const label=game.player.boost>0 ? 'BOOST ACTIVE' : h.charge===100 ? 'BOOST READY' : 'DRIFT CHARGE';
  text(ctx,label,558,753,18,GOLD,'bold','monospace');
  text(ctx,'SPACE  /  MIDDLE CLICK',993,753,16,MUTED,'bold','monospace','right');
  box(ctx,558,763,434,8,RULE);
  box(ctx,558,763,434*h.charge/100,8,GOLD);
  panel(ctx,1022,730,234,52);
  text(ctx,h.speed,1035,772,53,PAPER,'bold','monospace');
  text(ctx,'KM/H',1239,768,20,MUTED,'bold','monospace','right');
  panel(ctx,629,92,245,65);
  text(ctx,'LAP',650,133,25,MUTED,'bold','monospace');
  text(ctx,h.lap,849,137,42,PAPER,'bold','monospace','right');
  if (game.player.speed<-11) {
    panel(ctx,1020,161,215,46);
    text(ctx,'← WRONG WAY',1035,191,22,'#ffad92','bold','monospace');
  } else if (game.noticeUntil>game.time) {
    panel(ctx,1020,161,215,46);
    text(ctx,game.notice,1035,191,19,GOLD,'bold','monospace');
  }
  if (game.threat) {
    const x=game.threat<0 ? VIEW.x+5 : VIEW.x+VIEW.w-29;
    box(ctx,x,360,24,61,DARK);
    text(ctx,game.threat<0 ? '‹' : '›',x+12,398,32,GOLD,'bold','monospace','center');
  }
  panel(ctx,1020,348,200,204);
  text(ctx,'STANDINGS',1034,376,16,MUTED,'bold','monospace');
  const standings=[...game.cars].sort((a,b)=>a.rank-b.rank);
  const leader=standings[0];
  for (let i=0;i<standings.length;i++) {
    const car=standings[i];
    const y=384+i*21;
    const you=car===game.player;
    if (you) {
      box(ctx,1020,y,200,19,'#32413b');
      box(ctx,1020,y,4,19,GOLD);
    }
    let gap='—';
    if (car!==leader && game.time>0) {
      const seconds=leader.finish>0 && car.finish>0
        ? car.finish-leader.finish
        : (leader.s-car.s)/game.track.scale/Math.max(6,Math.abs(car.speed)/3.6);
      gap='+'+(Number.isFinite(seconds) ? Math.max(0,seconds) : 0).toFixed(3);
    }
    text(ctx,String(car.rank),1034,y+15,15,you ? GOLD : PAPER,'bold','monospace');
    box(ctx,1058,y+4,12,11,car.profile.color);
    text(ctx,car.profile.name.toUpperCase(),1078,y+15,15,you ? GOLD : PAPER,'bold','monospace');
    text(ctx,gap,1210,y+15,15,PAPER,'bold','monospace','right');
  }
}

function countdown(ctx,label) {
  panel(ctx,575,507,360,149);
  for (let i=0;i<4;i++) {
    const lit=label==='GO' ? i===3 : i<=3-Number(label);
    const x=611+i*89;
    ctx.beginPath();
    ctx.arc(x,544,18,0,Math.PI*2);
    ctx.fillStyle=lit ? i===3 ? GOLD : RED : '#485351';
    ctx.fill();
    text(ctx,['3','2','1','GO'][i],x,551,17,lit ? DARK : PAPER,'bold','monospace','center');
  }
  text(ctx,label,755,632,72,PAPER,'bold','monospace','center');
}

function title(ctx,game,sprites) {
  box(ctx,0,89,397,711,INK);
  box(ctx,392,89,5,711,RED);
  text(ctx,'DRIFT TO CHARGE.',29,153,33,PAPER,'italic bold');
  text(ctx,'BOOST TO PASS.',29,192,33,GOLD,'italic bold');
  text(ctx,'6 TRACKS  /  8 CARS  /  7 RIVALS',30,232,17,MUTED,'bold','monospace');
  text(ctx,'3 LAPS  /  3 MODES',30,256,17,MUTED,'bold','monospace');
  ctx.drawImage(sprites[game.carIndex][0],21,258,112,72);
  text(ctx,CARS[game.carIndex].note,133,301,14,PAPER);
  text(ctx,'SETUP  /  T TRACK · C CAR · V MODE',31,338,16,MUTED,'bold','monospace');
  button(ctx,UI.track,'TRACK  ›  '+TRACKS[game.trackIndex].name.toUpperCase());
  button(ctx,UI.car,'CAR    ›  '+CARS[game.carIndex].name.toUpperCase());
  button(ctx,UI.mode,'MODE   ›  '+MODES[game.mode].name.toUpperCase());
  const c=CARS[game.carIndex];
  text(ctx,'TOP '+c.top+'   ACCEL '+c.accel+'   GRIP '+c.grip+'   CHARGE '+c.charge,31,562,14,MUTED,'bold','monospace');
  text(ctx,MODES[game.mode].note,31,592,18,PAPER);
  button(ctx,UI.start,'ENTER  /  START RACE',true);
  panel(ctx,411,730,845,52);
  text(ctx,'WASD / ARROWS  Drive     SHIFT  Drift     SPACE  Boost',429,753,18,PAPER,'bold','monospace');
  text(ctx,'MOUSE  Hold left to drive & steer  /  Right to brake-drift  /  Middle to boost',429,776,16,MUTED,'bold','monospace');
}

function results(ctx,game) {
  box(ctx,0,87,WIDTH,HEIGHT-87,'#10191bbb');
  panel(ctx,278,104,728,612);
  box(ctx,278,104,728,5,RED);
  const championship=game.mode===1;
  text(ctx,championship ? 'ROUND '+(game.round+1)+' / 6 COMPLETE' : 'RACE COMPLETE',300,150,25,GOLD,'bold','monospace');
  const headline=game.mode===2 ? 'TIME TRIAL' : game.hud.position+'  FINISH';
  text(ctx,headline,297,213,62,PAPER,'italic bold');
  text(ctx,game.track.name.toUpperCase(),982,153,19,MUTED,'bold','monospace','right');
  text(ctx,championship ? 'CHAMPIONSHIP POINTS  '+game.points[game.player.id] : game.hud.passes+' OVERTAKES',982,196,22,GOLD,'bold','monospace','right');
  text(ctx,'POS   DRIVER',306,257,18,MUTED,'bold','monospace');
  text(ctx,'TOTAL TIME',647,257,18,MUTED,'bold','monospace','right');
  text(ctx,'BEST LAP',803,257,18,MUTED,'bold','monospace','right');
  text(ctx,championship ? 'PTS' : 'PASSES',974,257,18,MUTED,'bold','monospace','right');
  for (let i=0;i<game.rows.length;i++) {
    const c=game.rows[i];
    const y=268+i*34;
    const you=c===game.player;
    box(ctx,301,y,683,31,you ? '#32413b' : i%2 ? '#1d2a2d' : '#243134');
    if (you) box(ctx,301,y,4,31,GOLD);
    text(ctx,String(i+1),312,y+22,20,you ? GOLD : PAPER,'bold','monospace');
    box(ctx,360,y+11,16,15,c.profile.color);
    text(ctx,c.profile.name.toUpperCase()+(you ? ' / YOU' : ''),389,y+22,19,you ? GOLD : PAPER,'bold','monospace');
    text(ctx,timing(c.finish),647,y+22,21,PAPER,'bold','monospace','right');
    text(ctx,timing(c.best),803,y+22,21,PAPER,'bold','monospace','right');
    text(ctx,String(championship ? game.points[c.id] : c.overtakes),974,y+22,20,PAPER,'bold','monospace','right');
  }
  const player=game.player;
  const pos=game.rows.indexOf(player)+1;
  const winnerBest=game.rows[0].best;
  const pace=Number.isFinite(player.best) && Number.isFinite(winnerBest) && winnerBest>0
    ? player.best/winnerBest : Infinity;
  const grade=pos===1 ? 'S'
    : pos<=3 && pace<=1.04 ? 'A'
    : pos<=5 && pace<=1.08 ? 'B'
    : pos<=7 && pace<=1.15 ? 'C' : 'D';
  let reportStatus;
  if (championship && game.round===5) {
    reportStatus='CHAMPION '+CARS[game.champion].name.toUpperCase();
  } else if (game.mode===2) {
    reportStatus='CIRCUIT RECORD '+timing(game.record);
  } else {
    const progression=[player.grid+1,player.lapRanks[0] ?? pos,player.lapRanks[1] ?? pos,pos];
    reportStatus='POS '+progression.map(rank=>'P'+rank).join(' > ');
  }
  box(ctx,301,548,683,1,RULE);
  text(ctx,'RACE REPORT — '+player.profile.name.toUpperCase()+' / YOU',306,574,17,GOLD,'bold','monospace');
  text(ctx,reportStatus,880,574,17,GOLD,'bold','monospace','right');
  text(ctx,'GRADE',978,574,12,MUTED,'bold','monospace','right');
  text(ctx,grade,978,630,54,GOLD,'italic bold','sans-serif','right');
  text(ctx,'LAP 1  '+timing(player.splits[0]),306,602,17,PAPER,'bold','monospace');
  text(ctx,'LAP 2  '+timing(player.splits[1]),520,602,17,PAPER,'bold','monospace');
  text(ctx,'LAP 3  '+timing(player.splits[2]),700,602,17,PAPER,'bold','monospace');
  text(ctx,'TOP SPEED  '+Math.round(player.topSpeed)+' KM/H',306,628,17,PAPER,'bold','monospace');
  text(ctx,'BOOSTS  '+player.boosts,520,628,17,PAPER,'bold','monospace');
  text(ctx,'DRIFT  '+player.driftTime.toFixed(1)+' S',700,628,17,PAPER,'bold','monospace');
  button(ctx,UI.restart,championship && game.round<5 ? 'ENTER  /  NEXT ROUND' : 'ENTER  /  RACE AGAIN',true);
  button(ctx,UI.menu,'ESC  /  GARAGE');
}

export function makeRenderer(canvas) {
  const ctx=canvas.getContext('2d');
  const sprites=CARS.map((c,i)=>[bakeCar(c,i),bakeCar(c,i,true)]);
  return (game,alpha=1) => {
    masthead(ctx,game);
    world(ctx,game,sprites,alpha);
    if (game.state==='title') title(ctx,game,sprites);
    else {
      hud(ctx,game);
      if (game.state==='countdown' || game.state==='race' && game.time<.72) countdown(ctx,game.state==='race' ? 'GO' : game.light);
      if (game.state==='results') results(ctx,game);
    }
  };
}
