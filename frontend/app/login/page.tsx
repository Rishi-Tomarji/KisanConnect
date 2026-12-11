import Link from "next/link";

export default function LoginPage() {
  return (
    <section className="auth-page">
      <div className="auth-card">
        <p className="eyebrow">Welcome back</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-stone-900">Log in to KisanConnect</h1>
        <p className="mt-3 leading-6 text-stone-600">Your growing community is just around the corner.</p>
        <div className="preview-notice mt-6"><span>Account access is a UI preview. Login is not connected.</span></div>
        <form className="mt-7 space-y-5">
          <label className="form-label">Email or phone number<input autoComplete="username" name="username" placeholder="you@example.com" /></label>
          <label className="form-label">Password<input autoComplete="current-password" name="password" placeholder="Enter your password" type="password" /></label>
          <button className="button button-green w-full justify-center opacity-60" disabled type="button">Login not connected</button>
        </form>
        <p className="mt-6 text-center text-sm text-stone-600">New to KisanConnect? <Link className="font-semibold text-green-800 underline underline-offset-4" href="/register">Create an account</Link></p>
      </div>
    </section>
  );
}
