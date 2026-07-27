import { signIn } from "@/lib/auth";

export default function LoginPage() {
  return (
    <div className="flex flex-1 items-center justify-center bg-neutral-50 dark:bg-black">
      <div className="flex w-full max-w-sm flex-col items-center gap-6 rounded-xl border border-neutral-200 p-8 dark:border-neutral-800">
        <div className="flex flex-col items-center gap-1 text-center">
          <h1 className="text-2xl font-semibold">Nestly</h1>
          <p className="text-sm text-neutral-500">Sign in to save searches and favorites.</p>
        </div>
        <form
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: "/" });
          }}
          className="w-full"
        >
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-neutral-300 px-4 py-3 font-medium hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
          >
            Continue with Google
          </button>
        </form>
      </div>
    </div>
  );
}
