import Link from "next/link";

export default function RegisterPage() {
  return (
    <section className="auth-page">
      <div className="auth-card">
        <p className="eyebrow">Your next chapter</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-stone-900">Join KisanConnect</h1>
        <p className="mt-3 leading-6 text-stone-600">A community for farmers, buyers, and agricultural partners.</p>
        <div className="preview-notice mt-6"><span>Registration is a UI preview. No account will be created.</span></div>
        <form className="mt-7 space-y-5">
          <label className="form-label">Your name<input autoComplete="name" name="name" placeholder="Full name" /></label>
          <label className="form-label">Email address<input autoComplete="email" name="email" placeholder="you@example.com" type="email" /></label>
          <label className="form-label">I’m joining as
            <select defaultValue="" name="role"><option disabled value="">Choose your role</option><option>Farmer</option><option>Buyer</option><option>Transport partner</option><option>Agricultural services</option></select>
          </label>
          <button className="button button-green w-full justify-center opacity-60" disabled type="button">Registration not connected</button>
        </form>
        <p className="mt-6 text-center text-sm text-stone-600">Already part of the community? <Link className="font-semibold text-green-800 underline underline-offset-4" href="/login">Log in</Link></p>
      </div>
    </section>
  );
}
