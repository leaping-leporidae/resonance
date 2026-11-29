type ResonanceWavesProps = { className?: string; decorative?: boolean };

export default function ResonanceWaves({ className, decorative = true }: ResonanceWavesProps) {
  return <svg className={className} viewBox="0 0 76 35" fill="none" aria-hidden={decorative || undefined} focusable="false"><path d="M28 27c11-9 25-9 36 0" /><path d="M17 17c17-14 39-14 55 0" /><path d="M4 7c25-21 59-21 76 0" /></svg>;
}
