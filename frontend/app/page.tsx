import Link from "next/link";
import { Icon } from "@/components/icon";
import { ListingCard } from "@/components/listing-card";
import { PreviewNotice } from "@/components/preview-notice";
import { SectionHeading } from "@/components/section-heading";
import { mandiPrices, produceListings, services, testimonials } from "@/lib/mock-data";

const steps = [
  { number: "01", title: "Create your profile", body: "Tell us whether you grow, buy, or help move fresh produce." },
  { number: "02", title: "Find the right connection", body: "Explore nearby crops, market prices, and trusted services." },
  { number: "03", title: "Make your next move", body: "Start a conversation and take your business further." },
];

export default function Home() {
  return (
    <>
      <section className="hero-section">
        <div className="hero-image" role="img" aria-label="Farmer tending crops in a green field" />
        <div className="hero-shade" />
        <div className="container relative z-10 grid min-h-[650px] items-center gap-12 py-16 lg:grid-cols-[1.05fr_.95fr] lg:py-24">
          <div className="max-w-2xl text-white">
            <span className="eyebrow eyebrow-light"><Icon name="sprout" /> A better harvest starts here</span>
            <h1 className="mt-7 text-5xl font-semibold leading-[1.06] tracking-tight sm:text-6xl lg:text-7xl">
              Growing together.
              <span className="block text-lime-200">Growing forward.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-white/80 sm:text-xl">
              KisanConnect brings farmers, buyers, and agricultural opportunities closer together.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link className="button button-lime" href="/register">Join KisanConnect <Icon name="arrow" /></Link>
              <Link className="button button-glass" href="/marketplace">Explore marketplace</Link>
            </div>
            <div className="mt-12 flex flex-wrap gap-x-8 gap-y-4 border-t border-white/20 pt-6 text-sm text-white/80">
              <span><strong className="text-xl text-white">One</strong><span className="ml-2">connected community</span></span>
              <span><strong className="text-xl text-white">More</strong><span className="ml-2">ways to grow</span></span>
            </div>
          </div>
          <div className="hero-feature-card hidden lg:block">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-stone-800">Today in the mandi</span>
              <span className="live-dot">Preview</span>
            </div>
            <p className="mt-7 text-sm text-stone-500">Tomato · Nashik</p>
            <div className="mt-1 flex items-end justify-between">
              <strong className="text-4xl font-semibold tracking-tight text-stone-900">₹1,850</strong>
              <span className="mb-1 rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-800">per quintal</span>
            </div>
            <div className="mt-6 flex h-16 items-end gap-2" aria-label="Illustrative market trend">
              {[34, 48, 39, 61, 49, 73, 58, 84, 66, 94, 72, 100].map((height, index) => (
                <span key={index} className="flex-1 rounded-t-sm bg-green-700/80" style={{ height: `${height}%` }} />
              ))}
            </div>
            <div className="mt-6 flex items-center gap-3 rounded-xl bg-[#f6f7f1] p-3">
              <span className="icon-tile"><Icon name="truck" /></span>
              <span className="flex-1"><strong className="block text-sm text-stone-800">Need a ride to market?</strong><small className="text-stone-500">Meet GaadiConnect</small></span>
              <Icon name="arrow" className="text-green-800" />
            </div>
          </div>
        </div>
      </section>

      <section className="container relative z-20 -mt-7">
        <form action="/marketplace" className="search-panel">
          <label className="search-field">
            <span className="search-icon"><Icon name="search" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold uppercase tracking-wider text-stone-500">Find fresh produce</span>
              <input aria-label="Search crops" name="crop" placeholder="Try tomatoes, wheat, mangoes..." />
            </span>
          </label>
          <label className="search-field location-field">
            <span className="search-icon"><Icon name="pin" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold uppercase tracking-wider text-stone-500">Your location</span>
              <input aria-label="Enter a location" name="location" placeholder="City, district or PIN code" />
            </span>
          </label>
          <button className="button button-green search-button" type="submit">Browse produce <Icon name="arrow" /></button>
        </form>
        <p className="mt-3 text-center text-xs text-stone-500">Marketplace preview · Example listings only</p>
      </section>

      <section className="section-pad">
        <div className="container">
          <SectionHeading eyebrow="A simpler way forward" title="Good things grow better together." description="Whether you grow it, buy it, or help it get there, there’s a place for you in the agricultural community." />
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {steps.map((step) => (
              <article className="step-card" key={step.number}>
                <span className="step-number">{step.number}</span>
                <h3 className="mt-8 text-xl font-semibold text-stone-900">{step.title}</h3>
                <p className="mt-3 text-sm leading-6 text-stone-600">{step.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section-pad bg-[#f5f6ef]">
        <div className="container">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <SectionHeading eyebrow="From farm to market" title="Fresh finds, closer to you." description="A glimpse of the produce buyers and growers can discover." align="left" />
            <Link href="/marketplace" className="text-link">Explore marketplace <Icon name="arrow" /></Link>
          </div>
          <div className="mt-10"><PreviewNotice /></div>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {produceListings.map((item) => <ListingCard key={item.name} listing={item} />)}
          </div>
        </div>
      </section>

      <section className="section-pad">
        <div className="container grid gap-6 lg:grid-cols-2">
          <article className="benefit-card benefit-farmer">
            <span className="benefit-icon"><Icon name="sprout" /></span>
            <p className="eyebrow mt-6">For farmers</p>
            <h2 className="mt-3 max-w-md text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">Your hard work deserves a wider market.</h2>
            <p className="mt-4 max-w-md leading-7 text-stone-600">Discover buyers, follow mandi prices, and find services that support your next harvest.</p>
            <Link href="/register" className="button button-green mt-7">Grow with us <Icon name="arrow" /></Link>
            <div className="benefit-illustration farmer-illustration" role="img" aria-label="Freshly harvested produce" />
          </article>
          <article className="benefit-card benefit-buyer">
            <span className="benefit-icon"><Icon name="store" /></span>
            <p className="eyebrow mt-6">For buyers</p>
            <h2 className="mt-3 max-w-md text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">Source with confidence. Build lasting ties.</h2>
            <p className="mt-4 max-w-md leading-7 text-stone-600">Explore produce listings and connect with the people who grow them.</p>
            <Link href="/marketplace" className="button button-green mt-7">Find produce <Icon name="arrow" /></Link>
            <div className="benefit-illustration buyer-illustration" role="img" aria-label="Fresh vegetables ready for market" />
          </article>
        </div>
      </section>

      <section className="section-pad pt-0">
        <div className="container">
          <div className="transport-banner">
            <div className="transport-copy">
              <span className="eyebrow eyebrow-light"><Icon name="truck" /> Introducing GaadiConnect</span>
              <h2 className="mt-5 max-w-xl text-3xl font-semibold tracking-tight sm:text-4xl">The right ride for your harvest.</h2>
              <p className="mt-4 max-w-lg leading-7 text-white/75">A future home for finding transport connections between farms, mandis, and buyers.</p>
              <Link href="/transport" className="button button-lime mt-7">Discover GaadiConnect <Icon name="arrow" /></Link>
            </div>
            <div className="transport-image" role="img" aria-label="Agricultural produce being transported to market" />
            <span className="transport-stamp"><Icon name="leaf" /> From farm<br />to market</span>
          </div>
        </div>
      </section>

      <section className="section-pad bg-[#f5f6ef]">
        <div className="container grid gap-12 lg:grid-cols-[.8fr_1.2fr] lg:items-center">
          <div>
            <SectionHeading eyebrow="Know your market" title="A little insight goes a long way." description="Explore an illustrative mandi snapshot and see the kind of market information KisanConnect aims to bring together." align="left" />
            <Link href="/mandi" className="button button-green mt-7">Explore mandi prices <Icon name="arrow" /></Link>
          </div>
          <div className="price-card">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div><p className="text-sm font-medium text-stone-500">Market snapshot</p><h3 className="mt-1 text-xl font-semibold text-stone-900">Selected mandi prices</h3></div>
              <span className="mock-pill">Illustrative demo data</span>
            </div>
            <div className="mt-6 overflow-x-auto">
              <table className="price-table">
                <thead><tr><th scope="col">Crop</th><th scope="col">Market</th><th scope="col">Example price</th></tr></thead>
                <tbody>{mandiPrices.slice(0, 4).map((price) => <tr key={price.crop}><th scope="row">{price.crop}</th><td>{price.market}</td><td className="font-semibold text-stone-900">₹{price.price}<small className="ml-1 font-normal text-stone-500">/quintal</small></td></tr>)}</tbody>
              </table>
            </div>
            <p className="mt-4 text-xs leading-5 text-stone-500">Demo values for visual preview only. Not current or trading prices.</p>
          </div>
        </div>
      </section>

      <section className="section-pad">
        <div className="container">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <SectionHeading eyebrow="More ways to thrive" title="Support for every step." description="A preview of the agricultural services KisanConnect is being designed to showcase." align="left" />
            <Link href="/services" className="text-link">View services <Icon name="arrow" /></Link>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {services.map((service) => (
              <article className="service-card" key={service.title}>
                <span className="service-icon"><Icon name={service.icon} /></span>
                <h3 className="mt-6 font-semibold text-stone-900">{service.title}</h3>
                <p className="mt-2 text-sm leading-6 text-stone-600">{service.description}</p>
                <span className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-green-800">Coming into focus <Icon name="arrow" /></span>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section-pad bg-[#f5f6ef]">
        <div className="container">
          <SectionHeading eyebrow="Words from our community" title="Built around people who grow." description="The quotes below are fictional demo content used to preview this section. They are not real customer testimonials." />
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {testimonials.map((item) => (
              <figure className="testimonial-card" key={item.name}>
                <span className="text-3xl text-green-700" aria-hidden="true">“</span>
                <blockquote className="mt-2 leading-7 text-stone-700">{item.quote}</blockquote>
                <figcaption className="mt-6 border-t border-stone-200 pt-4">
                  <span className="block font-semibold text-stone-900">{item.name}</span>
                  <span className="text-sm text-stone-500">Demo persona · {item.role}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section className="container py-16 sm:py-20">
        <div className="cta-panel">
          <div className="relative z-10 max-w-2xl">
            <p className="eyebrow eyebrow-light">The future grows together</p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Let’s make room for what’s next.</h2>
            <p className="mt-3 text-white/75">Join the KisanConnect community and be part of a more connected agricultural future.</p>
            <Link className="button button-lime mt-7" href="/register">Get started <Icon name="arrow" /></Link>
          </div>
          <Icon name="wheat" className="cta-wheat" />
        </div>
      </section>
    </>
  );
}
