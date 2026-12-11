import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center px-4 text-center">
      <p className="text-sm font-bold uppercase tracking-widest text-primary-700">404</p>
      <h1 className="mt-2 text-3xl font-bold text-stone-900">Page not found</h1>
      <p className="mt-2 text-stone-600 max-w-md">
        The page you are looking for does not exist or has moved.
      </p>
      <Link to="/" className="btn-primary mt-6">
        Back to Home
      </Link>
    </div>
  )
}
