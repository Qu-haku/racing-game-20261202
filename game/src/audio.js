export function raceAudio() {
  let ctx, master, engine, engineGain, squeal, squealGain, music, muted=false, nextBeat=0, beat=0, duck=0;
  function oscillator(type,gain) {
    const voice = ctx.createOscillator();
    voice.type = type;
    voice.connect(gain);
    voice.start();
    return voice;
  }
  function bus(value,destination) {
    const gain = ctx.createGain();
    gain.gain.value = value;
    gain.connect(destination);
    return gain;
  }
  function tone(from,to,duration,volume,type='triangle',destination=master) {
    if (!ctx || muted) return;
    const when = ctx.currentTime;
    const voice = ctx.createOscillator();
    const gain = bus(volume,destination);
    voice.type = type;
    voice.frequency.setValueAtTime(from,when);
    voice.frequency.exponentialRampToValueAtTime(to,when+duration);
    gain.gain.setValueAtTime(volume,when);
    gain.gain.exponentialRampToValueAtTime(.0001,when+duration);
    voice.connect(gain);
    voice.start(when);
    voice.stop(when+duration);
  }
  return {
    get muted() { return muted; },
    wake() {
      if (!ctx) {
        ctx = new AudioContext();
        master = bus(muted ? 0 : .57,ctx.destination);
        engineGain = bus(0,master);
        squealGain = bus(0,master);
        music = bus(.8,master);
        engine = oscillator('sawtooth',engineGain);
        squeal = oscillator('triangle',squealGain);
      }
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    },
    toggle() {
      muted = !muted;
      if (ctx) master.gain.value = muted ? 0 : .57;
    },
    countdown(go) { tone(go ? 740 : 440,go ? 1040 : 435,go ? .34 : .13,.25,'square'); },
    boost(chain) { tone(130+chain*40,700+chain*70,.34,.23,'sawtooth'); },
    ready(chain) { tone(500+chain*45,750+chain*60,.19,.22); },
    pass(streak) { tone(390+streak*68,550+streak*82,.19,.13); },
    warn() { if (ctx) duck = ctx.currentTime+.24; },
    impact(heavy) {
      tone(heavy ? 110 : 76,29,heavy ? .24 : .12,.31,'triangle');
      tone(950,180,heavy ? .19 : .095,.11,'sawtooth');
    },
    update(car,active,rev,streak) {
      if (!ctx) return;
      const now = ctx.currentTime;
      engine.frequency.setTargetAtTime(37+Math.abs(car.speed)*.53+(rev ? 32+18*Math.sin(now*19) : 0),now,.045);
      engineGain.gain.setTargetAtTime(active ? .047 : 0,now,.035);
      squeal.frequency.setTargetAtTime(520+Math.sin(now*42)*70+Math.abs(car.speed),now,.025);
      squealGain.gain.setTargetAtTime(active && car.drift ? .055 : 0,now,.035);
      music.gain.setTargetAtTime(now<duck ? .09 : .82,now,.022);
      if (!active || rev || now<nextBeat) return;
      nextBeat = now+.25;
      const bass = beat%8<4 ? 82.4 : 73.4;
      tone(bass,bass,.18,.12,'triangle',music);
      if (beat%2===0) tone(100,40,.12,.13,'sine',music);
      if (streak>=3) tone(bass*(beat%3+3),bass*3,.22,.065,'triangle',music);
      beat++;
    }
  };
}
