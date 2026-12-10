let ctx: AudioContext | null = null;

/** Petit « ding » (fonctionne tant que l'app est ouverte). */
export const ding = () => {
  try {
    ctx ??= new AudioContext();
    const t = ctx.currentTime;
    [0, 0.25].forEach((delay, i) => {
      const o = ctx!.createOscillator();
      const g = ctx!.createGain();
      o.frequency.value = i ? 1046 : 784;
      g.gain.setValueAtTime(0.0001, t + delay);
      g.gain.exponentialRampToValueAtTime(0.3, t + delay + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + delay + 0.6);
      o.connect(g).connect(ctx!.destination);
      o.start(t + delay);
      o.stop(t + delay + 0.65);
    });
  } catch {
    /* pas de son disponible */
  }
};

/** À appeler sur un geste utilisateur pour débloquer l'audio sur iOS. */
export const unlockAudio = () => {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    /* ignore */
  }
};
