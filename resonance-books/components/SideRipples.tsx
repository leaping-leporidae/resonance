type SideRipplesProps = { className?: string };

export default function SideRipples({ className }: SideRipplesProps) {
  return (
    <svg className={className} viewBox="0 0 220 380" fill="none" aria-hidden="true" focusable="false">
      <circle cx="0" cy="190" r="74" />
      <circle cx="0" cy="190" r="108" />
      <circle cx="0" cy="190" r="142" />
      <circle cx="0" cy="190" r="176" />
    </svg>
  );
}
