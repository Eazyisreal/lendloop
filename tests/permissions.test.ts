import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import { drill, lendDrill, neighbourhood, TODAY } from "./setup";

beforeEach(() => vi.useFakeTimers({ now: new Date(`${TODAY}T09:00:00Z`) }));
afterEach(() => vi.useRealTimers());

describe("signed-out visitors", () => {
  test("see only the name and category of available tools", async () => {
    const { t } = await neighbourhood();
    expect(await t.query(api.tools.listPublic, {})).toEqual([
      { name: "Cordless drill", category: "power-tools" },
    ]);
  });

  test("cannot read the board or list a tool", async () => {
    const { t } = await neighbourhood();
    await expect(t.query(api.tools.list, {})).rejects.toThrow("Sign in");
    await expect(t.mutation(api.tools.create, drill)).rejects.toThrow("Sign in");
  });
});

describe("neighbours", () => {
  test("cannot edit or remove someone else's listing", async () => {
    const { tunde, toolId } = await neighbourhood();
    await expect(
      tunde.mutation(api.tools.update, { toolId, ...drill, name: "Mine now" }),
    ).rejects.toThrow("your own listings");
    await expect(tunde.mutation(api.tools.remove, { toolId })).rejects.toThrow("your own listings");
  });

  test("cannot act on a loan they are not part of, or take the other side's action", async () => {
    const { tunde, chi, toolId } = await neighbourhood();
    const loanId = await tunde.mutation(api.loans.request, {
      toolId,
      startDate: TODAY,
      endDate: TODAY,
    });
    for (const action of ["approve", "decline", "cancel", "return"] as const) {
      await expect(chi.mutation(api.loans.act, { loanId, action })).rejects.toThrow("not found");
    }
    await expect(tunde.mutation(api.loans.act, { loanId, action: "approve" })).rejects.toThrow(
      "not found",
    );
  });

  test("see only their own side of loans", async () => {
    const world = await neighbourhood();
    await lendDrill(world, TODAY, TODAY);
    expect(await world.tunde.query(api.loans.myRequests, {})).toHaveLength(1);
    expect(await world.ada.query(api.loans.incoming, {})).toHaveLength(1);
    expect(await world.chi.query(api.loans.myRequests, {})).toEqual([]);
    expect(await world.chi.query(api.loans.incoming, {})).toEqual([]);
  });

  test("cannot use any admin function", async () => {
    const { ada, toolId } = await neighbourhood();
    const paginationOpts = { numItems: 10, cursor: null };
    await expect(ada.query(api.loans.listForAdmin, { paginationOpts })).rejects.toThrow("admin");
    await expect(ada.query(api.users.listForAdmin, {})).rejects.toThrow("admin");
    await expect(ada.query(api.automation.recentFailures, {})).rejects.toThrow("admin");
    await expect(ada.mutation(api.tools.removeAsAdmin, { toolId })).rejects.toThrow("admin");
  });
});

describe("admins", () => {
  test("can remove any listing, see all loans and mark a trusted lender", async () => {
    const world = await neighbourhood();
    await lendDrill(world, TODAY, TODAY);
    const people = await world.admin.query(api.users.listForAdmin, {});
    const adaId = people.find((person) => person.firstName === "Ada")!._id;

    await world.admin.mutation(api.users.setTrustedLender, { userId: adaId, trusted: true });
    const [tool] = await world.tunde.query(api.tools.list, {});
    expect(tool?.ownerTrusted).toBe(true);

    const loans = await world.admin.query(api.loans.listForAdmin, {
      paginationOpts: { numItems: 10, cursor: null },
    });
    expect(loans.page).toHaveLength(1);

    await world.admin.mutation(api.tools.removeAsAdmin, { toolId: world.toolId });
    expect(await world.tunde.query(api.tools.list, {})).toEqual([]);
  });
});
