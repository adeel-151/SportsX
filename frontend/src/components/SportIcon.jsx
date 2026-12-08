const icons = {
  cricket: <><path d="m15.5 3.5 5 5L8 21H3v-5L15.5 3.5Z" /><path d="m13.5 5.5 5 5M3 16l5 5" /></>,
  football: <><circle cx="12" cy="12" r="9" /><path d="m12 7 3.2 2.3-1.2 3.8h-4l-1.2-3.8L12 7ZM4.5 8.5l4.3.8m6.4 0 4.3-.8M8 13.1l-2.6 4m10.6-4 2.6 4m-9.2 2.1L12 13m4.6 6.2L12 13" /></>,
  badminton: <><ellipse cx="10" cy="9" rx="5.5" ry="7" /><path d="m13.5 14.5 6.7 6.7M7 5l6 8M6 9h8M8 14l4-10M15.5 5.5l-4 4 4 4" /></>,
  tennis: <><ellipse cx="10" cy="9" rx="6" ry="7.5" /><path d="m14 14 6 6M6 5l8 8M4.5 9h11M7 15l6-12M3 10c0 3 2 5 5 6M17 8c0-3-2-5-5-6" /></>,
  fitness: <><path d="M4 9v6M8 6v12M16 6v12M20 9v6M8 12h8M4 10H2v4h2m16-4h2v4h-2" /></>,
}

export default function SportIcon({ name, size = 22, className = '' }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {icons[name] || <><circle cx="12" cy="12" r="9" /><path d="M12 7v10M7 12h10" /></>}
    </svg>
  )
}
