# Decisions

Each one: what we chose, why, and what it costs.

1. **Only the owner marks a tool returned.** They know whether it is back. Cost: a slow owner leaves a returned tool looking overdue.
2. **Several people can ask for the same dates, but only one is approved.** The owner chooses. The check runs again at approval, inside the same Convex transaction, so two approvals cannot both succeed.
3. **An overdue loan keeps blocking the tool.** Its end date has passed, but the tool isn’t there to lend.
4. **Removing a listing hides it; it is not erased.** Past loans still need the tool’s name. Cost: an account-deletion process must clean it up later.
5. **Owners can’t remove a tool that is on loan, but admins can.** An admin may need to act on a bad listing at once. The loan stays open so it can still be returned.
6. **The loan and its message are saved together.** Calling n8n directly from the browser, or before saving, could lose a message or announce a change that never happened.
7. **n8n asks before it sends.** Marking a message after sending is not enough, because two runs could send it at the same time.
8. **The overdue endpoint is a POST.** It creates today’s reminder rows, and a GET should not change data.
9. **One shared workflow signs all calls to Convex.** The signing and retry rules exist once, not in every workflow.
10. **Messages are mocks.** The brief allows it, and no personal data leaves the machine.
11. **A lender can cancel an approved loan, but only before its first day.** After that the tool may already be with the neighbour, so it has to be marked returned. This is its own status, so the message goes to the borrower and says who cancelled.
