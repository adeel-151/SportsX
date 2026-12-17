export default function PageFrame({ children, className = '', narrow = false }) {
  const isNarrow = narrow || className.includes('narrow-page')
  return (
    <main className={`bg-sx-canvas py-8 text-sx-ink md:py-12 ${className}`.trim()}>
      <div className={`mx-auto w-full px-4 sm:px-6 ${isNarrow ? 'max-w-4xl' : 'max-w-7xl'}`}>
        {children}
      </div>
    </main>
  )
}
