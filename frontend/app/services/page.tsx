import { Icon } from "@/components/icon";
import { PreviewNotice } from "@/components/preview-notice";
import { PreviewPage } from "@/components/preview-page";
import { services } from "@/lib/mock-data";

export default function ServicesPage() {
  return (
    <PreviewPage eyebrow="Agricultural services" title="Support for every season." description="Explore a visual preview of the kinds of services KisanConnect may help make easier to discover.">
      <PreviewNotice>Service descriptions are illustrative. No providers, recommendations, financial products, or bookings are connected.</PreviewNotice>
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{services.map((service) => <article className="service-card bg-white" key={service.title}><span className="service-icon"><Icon name={service.icon} /></span><h2 className="mt-6 font-semibold text-stone-900">{service.title}</h2><p className="mt-2 text-sm leading-6 text-stone-600">{service.description}</p><span className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-green-800">Concept preview <Icon name="arrow" /></span></article>)}</div>
      <p className="mt-7 text-sm leading-6 text-stone-600">Specific service availability depends on future product design and local requirements. This page does not provide agricultural, financial, or insurance advice.</p>
    </PreviewPage>
  );
}
