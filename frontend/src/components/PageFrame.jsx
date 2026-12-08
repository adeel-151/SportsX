export default function PageFrame({ children, className = '' }) {
  return <main className={`page-frame ${className}`.trim()}>{children}</main>
}
