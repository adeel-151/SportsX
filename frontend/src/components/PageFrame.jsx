export default function PageFrame({ children, className = '', narrow = false }) {
  const isNarrow = narrow || className.includes('narrow-page')
  return (
    <main className={`bg-sx-canvas py-8 text-sx-ink md:py-12 ${className}`.trim()}>
      <div
        className={`mx-auto w-full px-4 sm:px-6 lg:px-8 xl:px-10 2xl:px-12 min-[2400px]:px-16 ${
          isNarrow
            ? 'max-w-4xl 2xl:max-w-5xl min-[2400px]:max-w-6xl'
            : 'max-w-[1920px] min-[2400px]:max-w-[2600px]'
        }`}
      >
        {children}
      </div>
    </main>
  )
}
