const icons = {
  cricket: (
    <>
      <path d="m15.5 3.5 5 5L8 21H3v-5L15.5 3.5Z" />
      <path d="m13.5 5.5 5 5M3 16l5 5" />
    </>
  ),
  football: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m12 7 3.2 2.3-1.2 3.8h-4l-1.2-3.8L12 7ZM4.5 8.5l4.3.8m6.4 0 4.3-.8M8 13.1l-2.6 4m10.6-4 2.6 4m-9.2 2.1L12 13m4.6 6.2L12 13" />
    </>
  ),
  badminton: (
    <>
      <ellipse cx="10" cy="9" rx="5.5" ry="7" />
      <path d="m13.5 14.5 6.7 6.7M7 5l6 8M6 9h8M8 14l4-10M15.5 5.5l-4 4 4 4" />
    </>
  ),
  tennis: (
    <>
      <ellipse cx="10" cy="9" rx="6" ry="7.5" />
      <path d="m14 14 6 6M6 5l8 8M4.5 9h11M7 15l6-12M3 10c0 3 2 5 5 6M17 8c0-3-2-5-5-6" />
    </>
  ),
  fitness: (
    <>
      <path d="M4 9v6M8 6v12M16 6v12M20 9v6M8 12h8M4 10H2v4h2m16-4h2v4h-2" />
    </>
  ),
  basketball: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3v18M5.6 5.6c3.8 3.6 3.8 9.2 0 12.8M18.4 5.6c-3.8 3.6-3.8 9.2 0 12.8" />
    </>
  ),
  cycling: (
    <>
      <circle cx="6.5" cy="16.5" r="3.5" />
      <circle cx="17.5" cy="16.5" r="3.5" />
      <path d="M6.5 16.5 10 9h4l3.5 7.5M10 9l-2 7.5M14 9l1-2.5h2M8.5 6.5h3" />
    </>
  ),
  running: (
    <>
      <path d="M4 16.5h15.5a1.5 1.5 0 0 0 1.4-2l-.7-2.2a2 2 0 0 0-1.5-1.3l-3.4-.7-2.5-3.3a1 1 0 0 0-1.6 0L9.5 9.2 6.2 8.5A1.5 1.5 0 0 0 4.5 9.6L3.3 14.7a1.5 1.5 0 0 0 .7 1.8Z" />
      <path d="M4 19h16" />
    </>
  ),
  swimming: (
    <>
      <path d="M2 15.5c1.5 0 2.5-1 4-1s2.5 1 4 1 2.5-1 4-1 2.5 1 4 1 2.5-1 4-1" />
      <path d="M2 19c1.5 0 2.5-1 4-1s2.5 1 4 1 2.5-1 4-1 2.5 1 4 1 2.5-1 4-1" />
      <rect x="4" y="7.5" width="6.5" height="4" rx="2" />
      <rect x="13.5" y="7.5" width="6.5" height="4" rx="2" />
      <path d="M10.5 9.5h3" />
    </>
  ),
  trophy: (
    <>
      <path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" />
      <path d="M8 5H5v2a3 3 0 0 0 3 3M16 5h3v2a3 3 0 0 1-3 3M12 13v4M8.5 20h7M10 17h4" />
    </>
  ),
}

export default function SportIcon({ name, size = 22, className = '' }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icons[name] || icons.trophy}
    </svg>
  )
}
