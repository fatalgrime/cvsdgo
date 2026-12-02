import Link from "next/link";
import { PolicyEditor } from "@/components/policy-editor";

export default function PoliciesPage() {
  return (
    <section className="panel p-5 sm:p-6" aria-labelledby="policies-heading">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 id="policies-heading" className="font-serif text-2xl font-semibold tracking-tight">Published policies</h3>
          <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
            Edit and publish the district’s Terms of Service and Privacy Policy.
          </p>
        </div>
        <PolicyEditor enabled />
      </div>
      <nav aria-label="Published policies" className="mt-5 flex flex-wrap gap-x-5 border-t border-slate-200 pt-2 dark:border-slate-800">
        <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-deepforest-800 hover:underline dark:text-deepforest-100" href="/site/terms">Terms of Service</Link>
        <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-deepforest-800 hover:underline dark:text-deepforest-100" href="/site/privacy">Privacy Policy</Link>
      </nav>
    </section>
  );
}
