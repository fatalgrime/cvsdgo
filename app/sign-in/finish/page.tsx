import { FinishSignIn } from "@/components/finish-sign-in";
import { signInDestination } from "@/lib/sign-in-session";

export default async function FinishSignInPage({
  searchParams,
}: {
  searchParams: Promise<{ remember?: string | string[]; returnTo?: string | string[] }>;
}) {
  const { remember, returnTo } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <FinishSignIn
        remember={remember === "1"}
        destination={signInDestination(typeof returnTo === "string" ? returnTo : undefined)}
      />
    </main>
  );
}
