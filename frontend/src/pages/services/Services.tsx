import { PreviewPage } from '@/components/preview-page'
import { Icon } from '@/components/icon'
import { services } from '@/lib/mock-data'
import { Link } from 'react-router-dom'

export default function Services() {
  return (
    <PreviewPage
      eyebrow="Agricultural Services"
      title="Support for Every Season"
      description="Explore farm inputs, crop advisory, storage logistics, and agricultural resilience tools."
    >
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {services.map((service) => (
          <article key={service.title} className="card p-6 flex flex-col justify-between">
            <div>
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
                <Icon name={service.icon} className="h-6 w-6" />
              </span>
              <h3 className="mt-5 text-lg font-semibold text-stone-900">{service.title}</h3>
              <p className="mt-2 text-sm text-stone-600">{service.description}</p>
            </div>
            <Link to="/marketplace" className="mt-6 inline-flex items-center gap-1 text-xs font-semibold text-primary-700 hover:underline">
              Explore marketplace <Icon name="arrow" className="h-3.5 w-3.5" />
            </Link>
          </article>
        ))}
      </div>
    </PreviewPage>
  )
}
