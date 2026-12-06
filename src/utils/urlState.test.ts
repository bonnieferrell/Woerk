import { describe, expect, it } from "vitest";
import { DEFAULT_TICKET_FILTERS, UNASSIGNED } from "./filterTickets";
import { DEFAULT_TICKET_SORT } from "./sortTickets";
import { mergeQuery, pageParams, readPage, readTicketView, ticketViewParams } from "./urlState";

describe("ticket view in the URL", () => {
  it("reads defaults from an empty query", () => {
    expect(readTicketView("")).toEqual({
      filters: DEFAULT_TICKET_FILTERS,
      sort: DEFAULT_TICKET_SORT,
    });
  });

  it("round-trips every field", () => {
    const view = {
      filters: { search: "refund", status: "waiting", priority: "urgent", assignee: UNASSIGNED },
      sort: { key: "priority", direction: "desc" },
    } as const;
    const query = mergeQuery("", ticketViewParams(view));
    expect(query).toBe(
      "?q=refund&status=waiting&priority=urgent&assignee=__unassigned__&sort=-priority"
    );
    expect(readTicketView(query)).toEqual(view);
  });

  it("writes nothing for defaults", () => {
    expect(
      mergeQuery(
        "",
        ticketViewParams({ filters: DEFAULT_TICKET_FILTERS, sort: DEFAULT_TICKET_SORT })
      )
    ).toBe("");
  });

  it("ignores unknown or hostile values instead of breaking", () => {
    const view = readTicketView(
      "?status=bogus&priority=<script>&sort=-password&q=" + "x".repeat(500)
    );
    expect(view.filters.status).toBe("all");
    expect(view.filters.priority).toBe("all");
    expect(view.sort).toEqual(DEFAULT_TICKET_SORT);
    expect(view.filters.search).toHaveLength(200);
  });

  it("decodes names with spaces and accents", () => {
    const query = mergeQuery("", { assignee: "Zoë Tester" });
    expect(readTicketView(query).filters.assignee).toBe("Zoë Tester");
  });
});

describe("open tab in the URL", () => {
  it("defaults to the dashboard and rejects unknown views", () => {
    expect(readPage("")).toBe("dashboard");
    expect(readPage("?view=admin")).toBe("dashboard");
    expect(readPage("?view=orders")).toBe("orders");
  });

  it("omits the parameter for the dashboard", () => {
    expect(mergeQuery("?view=orders", pageParams("dashboard"))).toBe("");
    expect(mergeQuery("", pageParams("tickets"))).toBe("?view=tickets");
  });
});

describe("mergeQuery", () => {
  it("keeps unrelated parameters and removes nulls", () => {
    expect(mergeQuery("?view=tickets&q=old", { q: null, status: "open" })).toBe(
      "?view=tickets&status=open"
    );
  });
});
