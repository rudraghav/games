import type { Input, World } from './model';
import { encodeInput, inputBuffer, isFrame, lanPath, maxPlayers } from './network-wire';

export function lanAvailable(): boolean {
  return location.protocol === 'http:' && !!document.querySelector('meta[name="cinder-lan"]');
}

type Callbacks = {
  waiting(seat: number, count: number): void;
  frame(world: World): void;
  closed(reason: string): void;
};

export function connect(callbacks: Callbacks) {
  const socket = new WebSocket('ws://' + location.host + lanPath);
  const controls = inputBuffer();
  let count = 0;
  let active = false;
  let closed = false;
  let lastSend = -Infinity;
  let timer: number;
  function close() {
    closed = true;
    window.clearTimeout(timer);
    socket.close();
  }
  function fail(reason: string) {
    if (closed) return;
    close();
    callbacks.closed(reason);
  }
  function watch(ms: number) {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => fail('No response from the LAN server.'), ms);
  }
  watch(10000);
  socket.onerror = () => fail('Could not connect. Check the LAN server and try again.');
  socket.onclose = () => fail('The LAN connection closed.');
  socket.onmessage = (event) => {
    if (closed) return;
    let message;
    try {
      if (typeof event.data !== 'string' || event.data.length > 131072) throw new Error();
      message = JSON.parse(event.data);
    } catch {
      return fail('Invalid LAN message.');
    }
    if (message?.type === 'end') {
      return fail(message.left ? 'A teammate left the run.' : 'The LAN run expired.');
    }
    if (message?.type === 'waiting' && !active) {
      const { seat, count: joined } = message;
      if (
        !Number.isInteger(joined) ||
        joined < 1 ||
        joined > maxPlayers ||
        !Number.isInteger(seat) ||
        seat < 0 ||
        seat >= joined
      )
        return fail('Invalid LAN seat.');
      count = joined;
      watch(610000);
      return callbacks.waiting(seat, count);
    }
    if (count < 2 || !isFrame(message, count)) return fail('Invalid LAN frame.');
    active = true;
    if (message.over) close();
    else watch(10000);
    callbacks.frame(message);
  };
  return {
    close,
    start() {
      if (!closed && !active && count >= 2 && socket.readyState === WebSocket.OPEN) {
        socket.send('"start"');
      }
    },
    send(input: Input) {
      if (closed || !active || socket.readyState !== WebSocket.OPEN) return;
      controls.push(input);
      const now = performance.now();
      if (now - lastSend < 1000 / 60 - 0.5) return;
      if (socket.bufferedAmount > 32768) return fail('The LAN connection is too slow.');
      socket.send(JSON.stringify(encodeInput(controls.take())));
      lastSend = now;
    },
  };
}
