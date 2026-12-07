/** Logo aplikasi: kepingan salju bergaris, mengikuti warna teks sekitarnya. */
export function Logo({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width={size} height={size} className={className} aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="30" strokeLinecap="round" strokeLinejoin="round">
        {[0, 60, 120].map((r) => (
          <g key={r} transform={`rotate(${r} 256 256)`}><path d="M256 96v320" /><path d="M212 140l44 44 44-44" /><path d="M212 372l44-44 44 44" /></g>
        ))}
      </g>
      <circle cx="256" cy="256" r="32" fill="currentColor" />
    </svg>
  );
}
