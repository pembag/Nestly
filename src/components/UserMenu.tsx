import Link from "next/link";
import { auth, signIn, signOut } from "@/lib/auth";

export async function UserMenu() {
  const session = await auth();

  if (!session?.user) {
    return (
      <form
        action={async () => {
          "use server";
          await signIn("google");
        }}
      >
        <button type="submit" className="text-sm font-medium text-neutral-600 hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white">
          Sign in
        </button>
      </form>
    );
  }

  return (
    <div className="flex items-center gap-4">
      <Link href="/saved" className="text-sm font-medium text-neutral-600 hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white">
        Saved
      </Link>
      <span className="text-sm text-neutral-600 dark:text-neutral-300">{session.user.name ?? session.user.email}</span>
      <form
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/" });
        }}
      >
        <button type="submit" className="text-sm font-medium text-neutral-500 hover:text-neutral-900 dark:hover:text-white">
          Sign out
        </button>
      </form>
    </div>
  );
}
