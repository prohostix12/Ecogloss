// Soft foam bubbles drifting up behind the hero (pure CSS, deterministic so it never re-randomises).
const BUBBLES = Array.from({ length: 16 }, (_, i) => ({
  left: (i * 37 + 8) % 100,
  size: 14 + ((i * 23) % 56),
  delay: -((i * 1.7) % 14),
  dur: 11 + ((i * 5) % 9),
}))

export default function Bubbles() {
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden pointer-events-none">
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[70vw] max-w-[900px] aspect-square rounded-full bg-accent/25 blur-[110px] animate-glow" />
      {BUBBLES.map((b, i) => (
        <span key={i} className="absolute bottom-0 rounded-full border border-accent/40 bg-gradient-to-br from-white/70 to-accent/10 animate-rise"
          style={{ left: `${b.left}%`, width: b.size, height: b.size, animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s` }} />
      ))}
    </div>
  )
}
