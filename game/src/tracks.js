import { ROAD } from './config.js';
import { seeded } from './random.js';

function spline(a, b, c, d, t) {
  return b + .5 * t * (c - a + t * (2*a - 5*b + 4*c - d + t * (3*b - a - 3*c + d)));
}

export function makeTrack(definition, index) {
  const knots = definition.points;
  const count = knots.length;
  const points = [];
  let length = 0;
  for (let i = 0; i <= count * 24; i++) {
    const k = Math.floor(i / 24);
    const t = i % 24 / 24;
    const a = knots[(k + count - 1) % count], b = knots[k % count];
    const c = knots[(k + 1) % count], d = knots[(k + 2) % count];
    const x = spline(a[0], b[0], c[0], d[0], t);
    const y = spline(a[1], b[1], c[1], d[1], t);
    const last = points.at(-1);
    if (last) length += Math.hypot(x - last.x, y - last.y);
    points.push({x, y, s:length});
  }
  const track = { ...definition, points, length, index, scale: length / definition.meters };
  track.art = paintTrack(track);
  return track;
}

export function sample(track, distance, out) {
  const points = track.points;
  const s = (distance % track.length + track.length) % track.length;
  let lo = 0, hi = points.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >>> 1;
    if (points[mid].s <= s) lo = mid;
    else hi = mid;
  }
  const a = points[lo], b = points[hi];
  const t = (s - a.s) / (b.s - a.s);
  out.x = a.x + (b.x - a.x) * t;
  out.y = a.y + (b.y - a.y) * t;
  out.angle = Math.atan2(b.y - a.y, b.x - a.x);
  return out;
}

export function trackPath(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
}

function polygon(ctx, color, vertices) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(...vertices[0]);
  for (const vertex of vertices.slice(1)) ctx.lineTo(...vertex);
  ctx.closePath();
  ctx.fill();
}

function docks(ctx, rand) {
  const basin = [[267,254],[638,202],[743,288],[738,451],[607,526],[286,551],[218,443],[218,316]];
  polygon(ctx, '#404f48', basin);
  polygon(ctx, '#b5a580', [[275,263],[636,213],[733,294],[728,445],[603,516],[293,539],[230,439],[230,322]]);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(285,277);
  for (const p of [[625,231],[708,302],[703,435],[587,495],[302,519],[247,433],[248,330]]) ctx.lineTo(...p);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = '#3a6469';
  ctx.fillRect(220,200,520,350);
  for (let i = 0; i < 580; i++) {
    const x = 225 + rand()*510, y = 205 + rand()*340;
    ctx.fillStyle = i % 3 ? '#4c7778' : '#77a198';
    ctx.fillRect(x,y,3 + rand()*22,1);
  }
  ctx.restore();
  for (const [x,y] of [[274,333],[590,469],[624,272]]) {
    ctx.fillStyle = '#95876c';
    ctx.fillRect(x-12,y-8,86,25);
    ctx.fillStyle = '#c5ad80';
    ctx.fillRect(x-12,y-8,86,4);
    ctx.fillStyle = '#233639';
    ctx.fillRect(x+8,y+7,25,25);
    ctx.strokeStyle = '#e0ad56';
    ctx.lineWidth = 4;
    ctx.strokeRect(x,y,23,18);
    ctx.beginPath();
    ctx.moveTo(x,y+17);
    ctx.lineTo(x+39,y-21);
    ctx.lineTo(x+59,y-23);
    ctx.stroke();
  }
  polygon(ctx, '#203c43', [[412,333],[573,333],[597,349],[573,369],[412,369],[396,353]]);
  polygon(ctx, '#dfd3b5', [[412,326],[573,326],[597,342],[573,360],[412,360],[396,344]]);
  for (let i=0;i<7;i++) {
    ctx.fillStyle = ['#a94e3b','#b68c50','#52767a'][i%3];
    ctx.fillRect(416+i*22,331,19,22);
    ctx.fillStyle = '#ffffff22';
    ctx.fillRect(416+i*22,333,19,2);
  }
  ctx.fillStyle = '#b8ccc0';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('BREAKWATER  /  DOCK 6',365,398);
}

function terrain(ctx, track, rand) {
  ctx.fillStyle = track.land;
  ctx.fillRect(0,0,1000,800);
  for (let i=0;i<4400;i++) {
    const x = rand()*1000, y = rand()*800;
    ctx.globalAlpha = .1 + rand()*.45;
    ctx.fillStyle = i%4 ? track.detail : '#293f37';
    ctx.fillRect(x,y,2+rand()*10,1+rand()*3);
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = track.detail;
  ctx.lineWidth = 1.3;
  for (let i=0;i<23;i++) {
    ctx.beginPath();
    for (let x=0;x<=1000;x+=10) {
      const y = i*36 + 24*Math.sin(x*.009+i*.44) + 8*Math.sin(x*.02+i*.61);
      if (x===0) ctx.moveTo(x,y);
      else ctx.lineTo(x,y);
    }
    ctx.stroke();
  }
  for (let i=0;i<155;i++) {
    const x = rand()*970, y = rand()*760, size = 5+rand()*14;
    if (track.biome === 'forest' || track.biome === 'harbour') {
      const green = i%2 ? '#365844' : '#45664c';
      polygon(ctx,'#263d3590',[[x,y],[x+size*1.2,y+size*.9],[x-size*.4,y+size]]);
      polygon(ctx,green,[[x,y-size],[x+size*.55,y+size*.45],[x-size*.55,y+size*.45]]);
      polygon(ctx,track.detail,[[x,y-size],[x,y+size*.35],[x-size*.55,y+size*.45]]);
    } else if (track.biome === 'city') {
      ctx.fillStyle = '#3f4749';
      ctx.fillRect(x+5,y+5,size*2,size*1.3);
      ctx.fillStyle = i%3 ? '#b4ada0' : '#a16451';
      ctx.fillRect(x,y,size*2,size*1.3);
      ctx.fillStyle = '#e0c9a5';
      ctx.fillRect(x,y,size*2,2);
    } else {
      polygon(ctx,'#29343845',[[x,y],[x+size,y-size],[x+size*2,y+size],[x,y+size*.7]]);
      polygon(ctx,i%2 ? track.detail : track.accent,[[x,y],[x+size,y-size],[x+size*1.35,y+size*.4]]);
    }
  }
  if (track.biome === 'harbour') docks(ctx,rand);
}

function kerbs(ctx, track, rand) {
  const a = {}, b = {};
  for (let s=0,i=0;s<track.length-8;s+=9,i++) {
    sample(track,s,a);
    sample(track,s+9.4,b);
    for (const side of [-1,1]) {
      const outer = side*(ROAD/2+5), inner = side*(ROAD/2-2);
      polygon(ctx,i%2 ? '#e7dec6' : '#ba5041',[
        [a.x-Math.sin(a.angle)*outer,a.y+Math.cos(a.angle)*outer],
        [b.x-Math.sin(b.angle)*outer,b.y+Math.cos(b.angle)*outer],
        [b.x-Math.sin(b.angle)*inner,b.y+Math.cos(b.angle)*inner],
        [a.x-Math.sin(a.angle)*inner,a.y+Math.cos(a.angle)*inner]
      ]);
    }
    for (let j=0;j<4;j++) {
      const offset = (rand()-.5)*(ROAD-16);
      ctx.fillStyle = j%3 ? '#e5ddd022' : '#11191b55';
      ctx.fillRect(a.x-Math.sin(a.angle)*offset,a.y+Math.cos(a.angle)*offset,1+rand()*4,1);
    }
    const bend=Math.atan2(Math.sin(b.angle-a.angle),Math.cos(b.angle-a.angle));
    if (Math.abs(bend)>.031) {
      for (const width of [-5,5]) {
        const lane=-Math.sign(bend)*12+width;
        ctx.strokeStyle='#151a1bd0';
        ctx.lineWidth=2.1;
        ctx.beginPath();
        ctx.moveTo(a.x-Math.sin(a.angle)*lane,a.y+Math.cos(a.angle)*lane);
        ctx.lineTo(b.x-Math.sin(b.angle)*lane,b.y+Math.cos(b.angle)*lane);
        ctx.stroke();
      }
    }
  }
}

function bridge(ctx,track) {
  const center=track.points[9*24];
  const a=sample(track,center.s-69,{});
  const b=sample(track,center.s+69,{});
  ctx.save();
  ctx.translate(5,8);
  ctx.lineWidth=ROAD+17;
  ctx.strokeStyle='#251d1ba5';
  ctx.beginPath();
  ctx.moveTo(a.x,a.y);
  ctx.lineTo(b.x,b.y);
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(a.x,a.y);
  ctx.quadraticCurveTo(center.x,center.y,b.x,b.y);
  for (const [width,color] of [[ROAD+15,'#302d2a'],[ROAD+10,'#dfc8a3'],[ROAD,'#454749']]) {
    ctx.lineWidth=width;
    ctx.strokeStyle=color;
    ctx.stroke();
  }
  ctx.setLineDash([10,14]);
  ctx.lineWidth=2;
  ctx.strokeStyle='#d0ba94';
  ctx.stroke();
  ctx.setLineDash([]);
}

function paintTrack(track) {
  const canvas = document.createElement('canvas');
  canvas.width = 1000;
  canvas.height = 800;
  const ctx = canvas.getContext('2d');
  const rand = seeded(379+track.index*239);
  terrain(ctx,track,rand);
  trackPath(ctx,track.points);
  ctx.lineJoin = 'round';
  for (const [width,color] of [[ROAD+37,'#26352f55'],[ROAD+28,'#b3a686'],[ROAD+16,'#655e52'],[ROAD+8,'#d7c9a8'],[ROAD,'#383d40']]) {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  ctx.setLineDash([17,21]);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#acada252';
  ctx.stroke();
  ctx.setLineDash([]);
  kerbs(ctx,track,rand);
  if (track.biome==='canyon') bridge(ctx,track);
  const line = sample(track,0,{});
  ctx.save();
  ctx.translate(line.x,line.y);
  ctx.rotate(line.angle);
  for (let row=0;row<10;row++) {
    for (let col=0;col<2;col++) {
      ctx.fillStyle = (row+col)%2 ? '#e9e3cd' : '#1d282b';
      ctx.fillRect(col*8-8,row*8.4-42,8,8.5);
    }
  }
  for (let row=0;row<4;row++) {
    for (const lane of [-19,19]) {
      ctx.strokeStyle = '#d5d2bf8c';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(-32-row*32,lane-11,19,22);
    }
  }
  ctx.restore();
  return canvas;
}
