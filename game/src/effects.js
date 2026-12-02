import { STEP } from './config.js';

export function effectsPool(random) {
  const particles = Array.from({length:480},() => ({life:0}));
  let cursor=0;
  function emit(kind,x,y,angle,size,life) {
    const p = particles[cursor];
    cursor = (cursor+1)%particles.length;
    const speed = kind===3 ? 30+random()*130 : 9+random()*32;
    p.kind=kind;
    p.x=x;
    p.y=y;
    p.vx=Math.cos(angle)*speed+(random()-.5)*21;
    p.vy=Math.sin(angle)*speed+(random()-.5)*21;
    p.size=size;
    p.life=life;
    p.max=life;
  }
  return {
    wake(car,kind) {
      const dir=car.angle+car.yaw;
      const dx=Math.cos(dir), dy=Math.sin(dir);
      for (let side=-1;side<=1;side+=2) {
        emit(kind,car.x-dx*16-dy*side*8,car.y-dy*16+dx*side*8,dir+Math.PI,kind===2 ? 3+random()*4 : 3+random()*5,kind===2 ? .32 : .67+random()*.26);
      }
    },
    burst(car,heavy) {
      for (let i=0;i<(heavy ? 22 : 8);i++) emit(3,car.x,car.y,random()*Math.PI*2,2+random()*2,.25+random()*.28);
    },
    step() {
      for (const p of particles) {
        if (p.life<=0) continue;
        p.life-=STEP;
        p.x+=p.vx*STEP;
        p.y+=p.vy*STEP;
      }
    },
    draw(ctx) {
      for (const p of particles) {
        if (p.life<=0) continue;
        const age=1-p.life/p.max;
        ctx.globalAlpha=(1-age)**1.5*(p.kind===0 ? .58 : .94);
        ctx.fillStyle=p.kind===0 ? '#eee5d3' : p.kind===1 ? '#d8bc88' : p.kind===2 ? '#ffae3f' : '#ffe6a4';
        ctx.beginPath();
        if (p.kind>=2) {
          ctx.moveTo(p.x+p.vx*.12,p.y+p.vy*.12);
          ctx.lineTo(p.x-p.size,p.y+p.size);
          ctx.lineTo(p.x+p.size,p.y-p.size);
          ctx.closePath();
        } else ctx.arc(p.x,p.y,p.size*(1+age*1.6),0,Math.PI*2);
        ctx.fill();
      }
      ctx.globalAlpha=1;
    }
  };
}
