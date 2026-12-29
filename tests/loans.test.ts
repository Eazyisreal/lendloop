import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import { lendDrill, neighbourhood, TODAY } from "./setup";

beforeEach(() => vi.useFakeTimers({ now: new Date(`${TODAY}T09:00:00Z`) }));
afterEach(() => vi.useRealTimers());

test("two people can ask for the same dates, but only one is approved", async () => {
  const { ada, tunde, chi, toolId } = await neighbourhood();
  const dates = { toolId, startDate: "2027-03-12", endDate: "2027-03-14" };
  const first = await tunde.mutation(api.loans.request, dates);
  const second = await chi.mutation(api.loans.request, { ...dates, startDate: "2027-03-14" });

  await ada.mutation(api.loans.act, { loanId: first, action: "approve" });
  await expect(ada.mutation(api.loans.act, { loanId: second, action: "approve" })).rejects.toThrow(
    "already lent out",
  );
});

test("an overdue tool stays blocked until the owner marks it returned", async () => {
  const world = await neighbourhood();
  const loanId = await lendDrill(world, TODAY, "2027-03-11");
  vi.setSystemTime(new Date("2027-03-15T09:00:00Z"));

  const ask = () =>
    world.chi.mutation(api.loans.request, {
      toolId: world.toolId,
      startDate: "2027-03-15",
      endDate: "2027-03-16",
    });
  await expect(ask()).rejects.toThrow("already lent out");
  await world.ada.mutation(api.loans.act, { loanId, action: "return" });
  await ask();
});

test("an owner can cancel an approved loan until its first day", async () => {
  const world = await neighbourhood();
  const loanId = await lendDrill(world, "2027-03-12", "2027-03-14");
  const act = (action: "withdraw" | "return") =>
    world.ada.mutation(api.loans.act, { loanId, action });

  await expect(act("return")).rejects.toThrow("Cancel it instead");
  await expect(
    world.tunde.mutation(api.loans.act, { loanId, action: "withdraw" }),
  ).rejects.toThrow("Loan not found");
  vi.setSystemTime(new Date("2027-03-12T09:00:00Z"));
  await expect(act("withdraw")).rejects.toThrow("has started");
  vi.setSystemTime(new Date("2027-03-11T09:00:00Z"));
  await act("withdraw");
  await lendDrill(world, "2027-03-12", "2027-03-14");
});

test("a finished loan cannot be changed again", async () => {
  const world = await neighbourhood();
  const loanId = await lendDrill(world, TODAY, TODAY);
  await world.ada.mutation(api.loans.act, { loanId, action: "return" });
  await expect(world.ada.mutation(api.loans.act, { loanId, action: "approve" })).rejects.toThrow(
    "already returned",
  );
});

test("bad date ranges are refused", async () => {
  const { tunde, toolId } = await neighbourhood();
  const ask = (startDate: string, endDate: string) =>
    tunde.mutation(api.loans.request, { toolId, startDate, endDate });
  await expect(ask("2027-03-09", "2027-03-12")).rejects.toThrow("in the past");
  await expect(ask("2027-03-12", "2027-03-11")).rejects.toThrow("before the start");
  await expect(ask("2027-02-30", "2027-03-11")).rejects.toThrow("Choose a start");
  await expect(ask("2027-03-12", "2027-04-20")).rejects.toThrow("30 days");
});

test("an owner cannot remove a tool a neighbour has; removing a free one declines requests", async () => {
  const world = await neighbourhood();
  const loanId = await lendDrill(world, TODAY, TODAY);
  await expect(world.ada.mutation(api.tools.remove, { toolId: world.toolId })).rejects.toThrow(
    "Mark it returned",
  );
  await world.ada.mutation(api.loans.act, { loanId, action: "return" });
  await world.chi.mutation(api.loans.request, {
    toolId: world.toolId,
    startDate: "2027-03-20",
    endDate: "2027-03-21",
  });
  await world.ada.mutation(api.tools.remove, { toolId: world.toolId });
  expect((await world.chi.query(api.loans.myRequests, {}))[0]?.status).toBe("declined");
});
