import { Show, SignInButton } from "@clerk/nextjs";
import { preloadQuery } from "convex/nextjs";
import Link from "next/link";
import { PublicBoard } from "@/components/PublicBoard";
import { ToolPanel } from "@/components/ToolPanel";
import { Wordmark } from "@/components/Wordmark";
import { api } from "@/convex/_generated/api";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const tools = await preloadQuery(api.tools.listPublic);
  return (
    <>
      <header className="topbar">
        <Wordmark href="/" />
        <Show when="signed-out">
          <SignInButton mode="modal" forceRedirectUrl="/tools">
            <button className="button button-quiet">Sign in</button>
          </SignInButton>
        </Show>
      </header>
      <main className="page">
        <div className="band hero">
          <div className="hero-text">
            <h1>Borrow what you need. Lend what you don’t.</h1>
            <p className="lead">
              The tools on your street, on one board. Ask a neighbour, agree the dates, bring it
              back.
            </p>
            <Show when="signed-out">
              <SignInButton mode="modal" forceRedirectUrl="/tools">
                <button className="button button-large">Sign in to lend or borrow</button>
              </SignInButton>
            </Show>
            <Show when="signed-in">
              <Link className="button button-large" href="/tools">
                See the tools
              </Link>
            </Show>
          </div>
          <div className="hero-board" aria-hidden="true">
            <ToolPanel name="Drill" category="power-tools" />
            <ToolPanel name="Saw" category="hand-tools" out tag="Out" />
            <ToolPanel name="Tent" category="camping" />
            <ToolPanel name="Mixer" category="kitchen" />
            <ToolPanel name="Spade" category="garden" />
            <ToolPanel name="Ladder" category="other" />
          </div>
        </div>
        <h2>Free to borrow now</h2>
        <Show when="signed-out">
          <p className="after-heading">Sign in to ask for any of these.</p>
        </Show>
        <PublicBoard preloaded={tools} />
      </main>
    </>
  );
}
