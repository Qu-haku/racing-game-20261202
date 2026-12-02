import { BUFFER, WIDTH, HEIGHT } from './config.js';

const DRIVE = {
  ArrowUp:'throttle', KeyW:'throttle', ArrowDown:'brake', KeyS:'brake',
  ArrowLeft:'left', KeyA:'left', ArrowRight:'right', KeyD:'right',
  ShiftLeft:'drift', ShiftRight:'drift'
};
const EDGE = {Space:'boost', Enter:'enter', Escape:'menu', KeyR:'restart', KeyM:'mute', KeyT:'nextTrack',KeyC:'nextCar',KeyV:'nextMode'};

export function bindInput(canvas, clock, onEdge, onPointer) {
  const held = new Set();
  const edges = new Map();
  const pointer = { active:false, brake:false, x:0, y:0 };
  const locate = event => {
    const box = canvas.getBoundingClientRect();
    pointer.x = (event.clientX - box.left) * WIDTH / box.width;
    pointer.y = (event.clientY - box.top) * HEIGHT / box.height;
  };
  const addEdge = action => {
    edges.set(action,clock()+BUFFER);
    if (action !== 'boost') onEdge(action);
  };
  window.addEventListener('keydown', event => {
    const code = event.code;
    if (!(code in DRIVE || code in EDGE)) return;
    event.preventDefault();
    if (held.has(code)) return;
    held.add(code);
    if (EDGE[code]) addEdge(EDGE[code]);
  });
  window.addEventListener('keyup', event => held.delete(event.code));
  window.addEventListener('blur', () => {
    held.clear();
    edges.clear();
    pointer.active = false;
    pointer.brake = false;
  });
  canvas.addEventListener('pointermove',locate);
  canvas.addEventListener('mousedown', event => {
    locate(event);
    if (onPointer(pointer.x,pointer.y,event.button)) return;
    event.preventDefault();
    if (event.button === 1) addEdge('boost');
    if (event.button === 0) pointer.active = true;
    if (event.button === 2) pointer.brake = true;
  });
  const release = event => {
    if (event.button === 0) pointer.active = false;
    if (event.button === 2) pointer.brake = false;
  };
  window.addEventListener('mouseup',release);
  canvas.addEventListener('contextmenu', event => event.preventDefault());
  return {
    pointer,
    down(action) {
      for (const key of held) if (DRIVE[key] === action) return true;
      return false;
    },
    tap(action, ready=true) {
      const until = edges.get(action);
      if (until === undefined) return false;
      if (clock() > until) edges.delete(action);
      else if (ready) {
        edges.delete(action);
        return true;
      }
      return false;
    },
    clear() {
      edges.clear();
      pointer.active = false;
      pointer.brake = false;
    }
  };
}
