type ResonanceWavesProps = { className?: string; decorative?: boolean; animateSegments?: boolean };

export default function ResonanceWaves({ className, decorative = true, animateSegments = false }: ResonanceWavesProps) {
  return <svg className={`${className ?? ""}${animateSegments ? " wave-segments" : ""}`} viewBox="10 -8 72 38" fill="none" aria-hidden={decorative || undefined} focusable="false"><path d="M40.56 25.23c2.78-2.2 6.67-2.3 9.56-.26l.36.26" /><path d="M27.81 19.85c9.75-7.72 23.42-8.09 33.58-.91l1.28.91" /><path d="M13.42 12.15c17.97-14.22 43.17-14.9 61.89-1.67l2.36 1.67" /></svg>;
}
