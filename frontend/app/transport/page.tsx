import { Icon } from "@/components/icon";
import { PreviewNotice } from "@/components/preview-notice";
import { PreviewPage } from "@/components/preview-page";

const journeys = [
  { from: "Nashik farms", to: "Nashik APMC", cargo: "Onions · sample load", time: "Morning collection" },
  { from: "Kolar growers", to: "Bengaluru market", cargo: "Tomatoes · sample load", time: "Next-day route" },
  { from: "Pune district", to: "Pune wholesale market", cargo: "Mixed produce · sample load", time: "Flexible pickup" },
];

export default function TransportPage() {
  return (
    <PreviewPage eyebrow="Introducing GaadiConnect" title="Let’s get good produce moving." description="A preview of a future transport connection experience for the journey from farm to market.">
      <PreviewNotice>Routes and cargo details are fictional examples. No vehicles, transport providers, or bookings are available.</PreviewNotice>
      <div className="mt-6 grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
        <div className="space-y-4">
          {journeys.map((journey) => <article className="journey-card" key={journey.from}><span className="service-icon"><Icon name="truck" /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold text-stone-900"><span>{journey.from}</span><Icon className="h-4 w-4 text-green-800" name="arrow" /><span>{journey.to}</span></div><p className="mt-2 text-sm text-stone-600">{journey.cargo}</p><p className="mt-1 text-xs text-stone-500">{journey.time}</p></div><span className="mock-pill">Example</span></article>)}
        </div>
        <aside className="content-card transport-aside"><span className="service-icon"><Icon name="pin" /></span><h2 className="mt-5 text-2xl font-semibold text-stone-900">From the farm gate to the right destination.</h2><p className="mt-3 leading-7 text-stone-600">GaadiConnect is a concept for helping farming communities explore transport connections. Booking and route matching are not available in this preview.</p></aside>
      </div>
    </PreviewPage>
  );
}
