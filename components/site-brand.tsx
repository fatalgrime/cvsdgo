import Image from "next/image";
import Link from "next/link";

export function SiteBrand() {
  return (
    <Link href="/" className="logo-shell inline-flex items-center rounded-md bg-white px-2 py-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-oxford-500">
      <Image src="/cvsd-logo.png" alt="Cedar Valley School District" width={220} height={52} className="h-7 w-auto sm:h-9" priority />
      <span className="ml-2 border-l border-slate-300 pl-2 text-sm font-semibold text-oxford-700 sm:ml-3 sm:pl-3 sm:text-base">Go</span>
    </Link>
  );
}
