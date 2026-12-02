import { FinishSignIn } from "@/components/finish-sign-in";
import { signInDestination } from "@/lib/sign-in-session";

export default async function FinishSignInPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string | string[] }>;
}) {
  const { returnTo } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <FinishSignIn
        destination={signInDestination(typeof returnTo === "string" ? returnTo : undefined)}
      />
    </main>
  );
}
