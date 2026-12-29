import { convexTest } from "convex-test";
import { api, internal } from "../convex/_generated/api";
import schema from "../convex/schema";

const modules = import.meta.glob(["../convex/**/*.ts", "../convex/_generated/*.js", "!**/*.d.ts"]);

export const TODAY = "2027-03-10";

export const drill = {
  name: "Cordless drill",
  category: "power-tools" as const,
  condition: "good" as const,
  description: "18V, two batteries.",
};

/** A neighbourhood with an owner (Ada), a borrower (Tunde), a bystander (Chi) and an admin. */
export async function neighbourhood() {
  const t = convexTest(schema, modules);
  const signIn = async (givenName: string) => {
    const person = t.withIdentity({ subject: `user_${givenName}`, givenName });
    await person.mutation(api.users.ensureCurrent, {});
    return person;
  };
  const ada = await signIn("Ada");
  const tunde = await signIn("Tunde");
  const chi = await signIn("Chi");
  const admin = await signIn("Remi");
  await t.mutation(internal.users.setRole, { clerkUserId: "user_Remi", role: "admin" });
  const toolId = await ada.mutation(api.tools.create, drill);
  return { t, ada, tunde, chi, admin, toolId };
}

export type Neighbourhood = Awaited<ReturnType<typeof neighbourhood>>;

export async function lendDrill({ ada, tunde, toolId }: Neighbourhood, startDate: string, endDate: string) {
  const loanId = await tunde.mutation(api.loans.request, { toolId, startDate, endDate });
  await ada.mutation(api.loans.act, { loanId, action: "approve" });
  return loanId;
}
