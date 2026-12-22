/** Schedules a synthesized cat meow on `ctx`; returns the node that ends it. */
export function scheduleMeow(ctx: BaseAudioContext, start = ctx.currentTime) {
  const end = start + 0.95;
  const at = (param: AudioParam, points: [number, number][]) => {
    points.forEach(([t, value], i) =>
      i ? param.linearRampToValueAtTime(value, start + t) : param.setValueAtTime(value, start + t),
    );
  };

  // Voice: a buzzy tone whose pitch rises, then falls away.
  const voice = ctx.createOscillator();
  voice.type = "sawtooth";
  at(voice.frequency, [
    [0, 420],
    [0.22, 680],
    [0.45, 640],
    [0.95, 380],
  ]);

  const vibrato = ctx.createOscillator();
  vibrato.frequency.value = 7;
  const vibratoDepth = ctx.createGain();
  vibratoDepth.gain.value = 10;
  vibrato.connect(vibratoDepth).connect(voice.frequency);

  const volume = ctx.createGain();
  at(volume.gain, [
    [0, 0],
    [0.06, 0.15],
    [0.2, 0.6],
    [0.5, 0.5],
    [0.95, 0],
  ]);
  volume.connect(ctx.destination);

  // Mouth: moving resonances shape the tone from "m" through "ee-ah" to "ow".
  const resonances: { q: number; level: number; path: [number, number][] }[] = [
    {
      q: 4,
      level: 1,
      path: [
        [0, 350],
        [0.15, 500],
        [0.35, 1000],
        [0.95, 450],
      ],
    },
    {
      q: 7,
      level: 0.7,
      path: [
        [0, 1100],
        [0.15, 2300],
        [0.35, 1700],
        [0.95, 800],
      ],
    },
    {
      q: 8,
      level: 0.3,
      path: [
        [0, 2600],
        [0.15, 3300],
        [0.95, 2700],
      ],
    },
  ];
  for (const { q, level, path } of resonances) {
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = q;
    at(filter.frequency, path);
    const gain = ctx.createGain();
    gain.gain.value = level;
    voice.connect(filter).connect(gain).connect(volume);
  }

  voice.start(start);
  vibrato.start(start);
  voice.stop(end);
  vibrato.stop(end);
  return voice;
}
