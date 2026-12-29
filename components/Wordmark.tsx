import Link from "next/link";

/** The name beside a borrowing tag. */
export function Wordmark({ href }: { href: string }) {
  return (
    <Link className="wordmark" href={href}>
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path
          fillRule="evenodd"
          d="M12 3h15q3 0 3 3v20q0 3-3 3H12L2 19v-6zM10 12.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z"
        />
      </svg>
      LendLoop
    </Link>
  );
}
