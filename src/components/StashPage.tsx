import type { ReactNode } from "react";

/** The frame of Stash's few web pages: the wordmark, a title and one short message. */
export function StashPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="bg-background text-foreground flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-md">
        <p className="font-display text-5xl tracking-tight">Stash</p>
        <div className="bg-primary mt-3 mb-8 h-[3px] w-11 rounded-full" />
        <h1 className="font-display text-3xl leading-tight">{title}</h1>
        <div className="text-muted-foreground mt-3 space-y-4 text-base leading-relaxed">{children}</div>
      </div>
    </main>
  );
}
