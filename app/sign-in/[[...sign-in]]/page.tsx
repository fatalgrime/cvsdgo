import { ClerkSignIn } from "@/components/clerk-sign-in";

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ redirect_url?: string | string[] }> }) {
  const { redirect_url } = await searchParams;
  const returnTo = process.env.NEXT_PUBLIC_CLERK_SIGN_IN_FORCE_REDIRECT_URL
    || (typeof redirect_url === "string" ? redirect_url : undefined)
    || process.env.NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL;
  return (
    <main className="flex min-h-screen items-center justify-center bg-surface-50 px-4 py-12">
      <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-2 shadow-lg backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
        <ClerkSignIn returnTo={returnTo} />
      </div>
    </main>
  );
}
