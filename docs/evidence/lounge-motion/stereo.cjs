/**
 * From the repo root run node docs/evidence/lounge-motion/stereo.cjs.
 * Open the printed loopback URL in a foreground tab and press Run.
 * This measures the app's real Web Audio path against a generated mono
 * stream. The LiveKit room and remote publication are simulated. A zero
 * gain sink prevents sound output. No credentials, devices or relay used.
 */
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const ts = require('typescript');

const file = path.join(
  __dirname,
  '../../../apps/web/src/features/lounge/world/model/party-voice-transport.ts',
);
const source = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;

async function run(loadTransport) {
  const result = document.querySelector('#result');
  const context = new AudioContext({ latencyHint: 'interactive' });
  const track = {
    attach() {
      throw new Error('Unexpected element output');
    },
    detach() {},
  };
  const mic = {
    track,
    source: 'microphone',
    kind: 'audio',
    setSubscribed(value) {
      this.subscribed = value;
    },
  };
  const sdk = {
    Room: class {
      remoteParticipants = new Map([
        ['friend', { identity: 'friend', trackPublications: new Map([['mic', mic]]) }],
      ]);
      localParticipant = { setTrackSubscriptionPermissions() {} };
      canPlaybackAudio = true;
      async connect() {}
      async disconnect() {}
      on() {}
      off() {}
    },
    setLogLevel() {},
  };
  const outputs = [];
  let voice;
  try {
    result.innerText = 'Measuring…';
    await context.resume();
    const osc = context.createOscillator();
    osc.frequency.value = 510;
    const stream = context.createMediaStreamDestination();
    stream.channelCount = 1;
    osc.connect(stream);
    const direct = context.createAnalyser();
    osc.connect(direct);
    const input = context.createAnalyser();
    context.createMediaStreamSource(stream.stream).connect(input);
    osc.start();
    track.mediaStreamTrack = stream.stream.getAudioTracks()[0];

    const split = context.createChannelSplitter(2);
    const left = context.createAnalyser(),
      right = context.createAnalyser();
    split.connect(left, 0);
    split.connect(right, 1);
    const sink = context.createGain();
    sink.gain.value = 0;
    for (const node of [left, right, input, direct]) node.connect(sink);
    sink.connect(context.destination);

    // Intercept only this module's output route, never the system's volume.
    const { connectPartyVoice } = loadTransport(
      sdk,
      {
        createElement(tag) {
          const element = document.createElement(tag);
          if (tag === 'audio') outputs.push(element);
          return element;
        },
      },
      class {
        constructor() {
          return {
            destination: split,
            get state() {
              return context.state;
            },
            get currentTime() {
              return context.currentTime;
            },
            createGain: () => context.createGain(),
            createStereoPanner: () => context.createStereoPanner(),
            createMediaStreamSource: (s) => context.createMediaStreamSource(s),
            close: async () => {},
          };
        }
      },
    );

    let disconnected = false;
    voice = await connectPartyVoice({
      url: 'in-memory',
      token: 'test-only',
      signal: new AbortController().signal,
      onPlaybackBlocked() {},
      onSpeakers() {},
      onDisconnect() {
        disconnected = true;
      },
    });
    const steer = (pan, level = 1, muted = false) =>
      voice.setPeers([{ voiceId: 'friend', userId: 'guest', level, pan, muted }]);
    const settle = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    function rms(analyser) {
      const data = new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(data);
      return +Math.sqrt(data.reduce((sum, x) => sum + x * x, 0) / data.length).toFixed(5);
    }
    const levels = () => [rms(left), rms(right)];
    steer(-0.8);
    await settle(1200);
    const controls = {
      oscillator: rms(direct),
      stream: rms(input),
      rate: context.sampleRate,
      state: context.state,
    };
    const l = levels();
    steer(0.8);
    await settle(220);
    const r = levels();
    steer(0.8, 0.25);
    await settle(220);
    const quiet = levels();
    steer(0.8, 0.25, true);
    const cut = !mic.subscribed && outputs[0]?.srcObject === null;
    await settle(120);
    const mute = levels();
    const pass =
      controls.oscillator > 0.6 &&
      controls.stream > 0.6 &&
      l[0] > 3 * l[1] &&
      r[1] > 3 * r[0] &&
      [l, r].every((pair) => Math.abs(Math.hypot(...pair) - controls.stream) < 0.04) &&
      Math.abs(quiet[1] / r[1] - 0.25) < 0.03 &&
      cut &&
      mute.every((x) => x === 0) &&
      !disconnected &&
      outputs.length === 1;
    result.innerText = JSON.stringify(
      {
        pass,
        controls,
        left: l,
        right: r,
        quiet,
        mute,
        cut,
        disconnected,
        elements: outputs.length,
      },
      null,
      2,
    );
    osc.stop();
  } catch (error) {
    result.innerText = 'Check failed. ' + error.message;
  } finally {
    voice?.close();
    track.mediaStreamTrack?.stop();
    await context.close();
  }
}

const html = `<!doctype html><meta charset="utf-8"><title>Games stereo check</title>
<button>Run silent voice check</button><pre id="result">Ready. Generated tone only, no microphone or speakers.</pre>
<script>
function loadTransport(sdk,document,AudioContext){
  const exports={};
  function require(name) {
    if(name!=='./livekit-loader')throw new Error('Unexpected module');
    return {loadLiveKit:async()=>sdk};
  }
  ${source}
  return exports;
}
document.querySelector('button').onclick=async event=>{
  const button=event.currentTarget;
  button.disabled=true;
  await (${run.toString()})(loadTransport);
  button.disabled=false;
};
</script>`;
const server = http.createServer((req, res) => {
  if (req.url !== '/' || req.method !== 'GET') {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, {
    'Content-Type': 'text/html',
    'Cache-Control': 'no-store',
    'Permissions-Policy': 'microphone=(),camera=(),display-capture=()',
    'Content-Security-Policy':
      "default-src 'none'; script-src 'unsafe-inline'; media-src 'self' blob:",
  });
  res.end(html);
});
server.listen(0, '127.0.0.1', () => console.log('http://127.0.0.1:' + server.address().port + '/'));
setTimeout(() => server.close(), 300000).unref();
