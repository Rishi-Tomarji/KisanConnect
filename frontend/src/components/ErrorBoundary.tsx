import React from 'react'

interface ErrorBoundaryState {
  hasError: boolean
  message: string
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, message: '' }
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' }
  }

  override componentDidCatch(error: Error): void {
    if (import.meta.env.DEV) {
      console.error('ErrorBoundary caught:', error)
    }
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center p-6">
          <div className="card max-w-md w-full p-6 text-center space-y-4">
            <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">
              Something went wrong / कुछ गड़बड़ हुई
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-400">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-primary w-full"
            >
              Reload Page / पेज रीलोड करें
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
