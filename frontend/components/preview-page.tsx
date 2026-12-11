import type { ReactNode } from "react";

export function PreviewPage({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-[65vh] bg-[#f7f8f2]">
      <div className="page-banner">
        <div className="container py-14 sm:py-20">
          <p className="eyebrow eyebrow-light">{eyebrow}</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-tight text-white sm:text-5xl">{title}</h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-white/75 sm:text-lg">{description}</p>
        </div>
      </div>
      <div className="container py-10 sm:py-14">{children}</div>
    </div>
  );
}
