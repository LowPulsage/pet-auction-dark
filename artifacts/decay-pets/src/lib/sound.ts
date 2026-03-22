let ctx: AudioContext | null = null;

function getCtx(): AudioContext {
  if (!ctx) ctx = new AudioContext();
  return ctx;
}

export function playNotificationSound() {
  try {
    const ac = getCtx();

    // Resume context if suspended (browser autoplay policy)
    if (ac.state === "suspended") {
      ac.resume();
    }

    const now = ac.currentTime;

    // Two-tone chime: high note then slightly lower
    const notes = [880, 660];
    notes.forEach((freq, i) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.12);

      gain.gain.setValueAtTime(0, now + i * 0.12);
      gain.gain.linearRampToValueAtTime(0.18, now + i * 0.12 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.12 + 0.45);

      osc.connect(gain);
      gain.connect(ac.destination);

      osc.start(now + i * 0.12);
      osc.stop(now + i * 0.12 + 0.5);
    });
  } catch {
    // Silently fail if Web Audio API is unavailable
  }
}
