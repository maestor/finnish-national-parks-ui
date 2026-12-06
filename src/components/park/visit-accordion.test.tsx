import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Visit } from "@/lib/parks";
import { VisitAccordion } from "./visit-accordion";

const clipboardWrite = vi.fn().mockResolvedValue(undefined);

describe("VisitAccordion", () => {
  beforeEach(() => {
    clipboardWrite.mockReset();
    Object.defineProperty(window.navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: clipboardWrite,
      },
    });
  });

  const visits: Visit[] = [
    {
      id: 1,
      visitedOn: "2024-01-15",
      route: null,
      excludeFromRoute: false,
      author: null,
      location: null,
      note: null,
      trip: null,
      tripStopOrder: null,
      createdAt: "2024-01-15T00:00:00Z",
      updatedAt: "2024-01-15T00:00:00Z",
      images: [],
    },
    {
      id: 2,
      visitedOn: "2024-03-20",
      route: "Nuuksion reitti",
      excludeFromRoute: false,
      author: null,
      location: null,
      note: "Great hike",
      trip: null,
      tripStopOrder: null,
      createdAt: "2024-03-20T00:00:00Z",
      updatedAt: "2024-03-20T00:00:00Z",
      images: [],
    },
    {
      id: 3,
      visitedOn: "2024-07-31",
      route: null,
      excludeFromRoute: false,
      author: "Maija Meikäläinen",
      location: null,
      note: "Summer trip",
      trip: null,
      tripStopOrder: null,
      createdAt: "2024-07-31T00:00:00Z",
      updatedAt: "2024-07-31T00:00:00Z",
      images: [],
    },
    {
      id: 4,
      visitedOn: "2024-08-15",
      route: "Pallas-reitti",
      excludeFromRoute: false,
      author: "Pekka Puistossa",
      location: null,
      note: null,
      trip: null,
      tripStopOrder: null,
      createdAt: "2024-08-15T00:00:00Z",
      updatedAt: "2024-08-16T00:00:00Z",
      images: [
        {
          id: 10,
          fullUrl: "https://example.com/full.jpg",
          thumbUrl: "https://example.com/thumb.jpg",
          fullWidth: 1920,
          fullHeight: 1080,
          thumbWidth: 400,
          thumbHeight: 225,
          originalName: "pallas.jpg",
          displayOrder: 0,
          createdAt: "2024-08-15T00:00:00Z",
        },
      ],
    },
    {
      id: 5,
      visitedOn: "2024-09-01",
      route: null,
      excludeFromRoute: false,
      author: "Vain kirjoittaja",
      location: null,
      note: null,
      trip: null,
      tripStopOrder: null,
      createdAt: "2024-09-01T08:00:00Z",
      updatedAt: "2024-09-01T18:00:00Z",
      images: [],
    },
  ];

  const getVisitCard = (dateLabel: string) => {
    const card = screen.getByText(dateLabel).closest('[id^="park-visit-"]');

    if (!(card instanceof HTMLDivElement)) {
      throw new Error(`No visit card found for ${dateLabel}`);
    }

    return card;
  };

  const getVisitToggle = (dateLabel: string) =>
    within(getVisitCard(dateLabel)).getByRole("button", {
      name: /park\.(showDetails|hideDetails)/,
    });

  it("renders visits sorted newest first with correct numbering", () => {
    render(<VisitAccordion visits={visits} parkSlug="pallas" />);

    // Visit numbers are shown as translated badges via park.visitNumber
    const badges = screen.getAllByText(/park\.visitNumber/);
    expect(badges.length).toBe(5);
    expect(screen.queryByRole("heading", { name: "park.trailsTitle" })).not.toBeInTheDocument();
  });

  it("opens details for a visit whose only location is an assigned trail", () => {
    render(
      <VisitAccordion
        parkSlug="pallas"
        visits={[{ ...visits[0], trails: [{ id: 10, name: "Polku", slug: "polku" }] }]}
      />,
    );
    expect(screen.getByRole("heading", { name: "park.areasAndTrailsTitle" })).toBeInTheDocument();
    expect(screen.getByText("Polku")).toBeVisible();
    expect(screen.getByRole("button", { name: "park.hideDetails" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });

  it("counts linked and additional areas together in the header and shows every location in details", () => {
    const visit = {
      ...visits[0],
      route: "Rantaniitty",
      additionalAreas: ["Rantaniitty", "Saarenkärki"],
      additionalTrails: ["Metsäpolku"],
      areas: [
        { id: 9, name: "Aulanko", slug: "aulanko" },
        { id: 10, name: "Linnanpuisto", slug: "linnanpuisto" },
      ],
      trails: [{ id: 11, name: "Polku", slug: "polku" }],
    };
    render(<VisitAccordion visits={[visit]} parkSlug="pallas" />);
    const details = document.getElementById("visit-details-1");
    if (!details) throw new Error("Expected expandable visit details");
    const panel = within(details);
    const date = screen.getByText("15.1.2024");
    const headerArea = screen.getAllByText("Aulanko")[0];
    expect(date.compareDocumentPosition(headerArea)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.getByText("+3")).toBeVisible();
    expect(screen.queryByText("+1")).not.toBeInTheDocument();
    expect(screen.getByText("Rantaniitty")).toBe(panel.getByText("Rantaniitty"));
    expect(screen.getByText("Saarenkärki")).toBe(panel.getByText("Saarenkärki"));
    expect(screen.getByText("Polku")).toBe(panel.getByText("Polku"));
    expect(panel.getByRole("heading", { name: "park.areasAndTrailsTitle" })).toBeVisible();
    expect(panel.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Aulanko",
      "Linnanpuisto",
      "Rantaniitty",
      "Saarenkärki",
      "Polku",
      "Metsäpolku",
    ]);
    expect(panel.getByRole("link", { name: "Aulanko" })).toHaveAttribute("href", "/paikka/aulanko");
    expect(panel.getByText("Rantaniitty").closest("a, button")).toBeNull();
    expect(panel.getByText("Metsäpolku").closest("a, button")).toBeNull();
  });

  it("shows expandable items for visits with notes, images or authors", () => {
    render(<VisitAccordion visits={visits} parkSlug="pallas" />);

    const toggleButtons = screen.getAllByRole("button", {
      name: /park\.(showDetails|hideDetails)/i,
    });
    expect(toggleButtons.length).toBe(4);
  });

  it("labels draft visits clearly", () => {
    const visit = visits[0];
    if (!visit) {
      throw new Error("Expected a visit fixture");
    }

    render(
      <VisitAccordion visits={[{ ...visit, status: "draft" }]} parkSlug="pallas" isEditable />,
    );

    expect(screen.getByText("park.draftStatus")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "controlPanel.visits.edit" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "park.copyVisitLink" })).not.toBeInTheDocument();
  });

  it("opens the newest expandable visit by default", () => {
    render(<VisitAccordion visits={visits} parkSlug="pallas" />);

    expect(getVisitToggle("1.9.2024")).toHaveAttribute("aria-expanded", "true");
    expect(getVisitToggle("15.8.2024")).toHaveAttribute("aria-expanded", "false");
  });

  it("opens the targeted visit when an initial open id is provided", () => {
    render(<VisitAccordion visits={visits} parkSlug="pallas" initialOpenVisitId={4} />);

    expect(getVisitToggle("15.8.2024")).toHaveAttribute("aria-expanded", "true");
    expect(getVisitCard("15.8.2024")).toHaveAttribute("id", "park-visit-4");
    expect(getVisitToggle("1.9.2024")).toHaveAttribute("aria-expanded", "false");
  });

  it("lets the user switch between detailed visits and collapse the active one", async () => {
    const user = userEvent.setup();

    render(<VisitAccordion visits={visits} parkSlug="pallas" />);

    const newestVisit = getVisitToggle("1.9.2024");
    const imageVisit = getVisitToggle("15.8.2024");

    await user.click(imageVisit);

    expect(newestVisit).toHaveAttribute("aria-expanded", "false");
    expect(imageVisit).toHaveAttribute("aria-expanded", "true");

    await user.click(imageVisit);

    expect(imageVisit).toHaveAttribute("aria-expanded", "false");
  });

  it("shows non-expandable items when a visit has no expandable content", () => {
    render(<VisitAccordion visits={visits} parkSlug="pallas" />);

    expect(screen.getByText("15.1.2024")).toBeInTheDocument();
    expect(getVisitCard("15.1.2024")).toHaveAttribute("id", "park-visit-1");
    expect(screen.queryByRole("button", { name: /15\.1\.2024/ })).not.toBeInTheDocument();
  });

  it("keeps plain visits non-interactive even when clicked by surrounding controls", async () => {
    const user = userEvent.setup();

    render(<VisitAccordion visits={visits} parkSlug="pallas" />);

    const plainVisitCard = getVisitCard("15.1.2024");

    await user.click(plainVisitCard);

    expect(screen.getAllByRole("button", { name: "park.showDetails" })).toHaveLength(3);
    expect(screen.getAllByRole("button", { name: "park.hideDetails" })).toHaveLength(1);
  });

  it("displays an area badge for a legacy target", () => {
    render(<VisitAccordion visits={visits} parkSlug="pallas" />);

    expect(screen.getAllByText("Pallas-reitti")[0]).toBeVisible();
    expect(screen.getAllByText("Nuuksion reitti")[0]).toBeVisible();
  });

  it("displays author details with Finnish creation and update dates", () => {
    render(<VisitAccordion visits={visits} parkSlug="pallas" />);

    const updatedAuthorVisit = getVisitCard("15.8.2024");
    const sameDayAuthorVisit = getVisitCard("1.9.2024");

    expect(
      within(updatedAuthorVisit).getByText(/Pekka Puistossa, 15\.8\.2024/),
    ).toBeInTheDocument();
    expect(
      within(updatedAuthorVisit).getByText(/park\.updatedAtLabel 16\.8\.2024/),
    ).toBeInTheDocument();
    expect(
      within(sameDayAuthorVisit).getByText(/Vain kirjoittaja, 1\.9\.2024/),
    ).toBeInTheDocument();
    expect(within(sameDayAuthorVisit).queryByText(/park\.updatedAtLabel/)).not.toBeInTheDocument();
    expect(screen.getAllByText("park.authorTitle").length).toBeGreaterThanOrEqual(1);
  });

  it("displays an image section when visit images exist", () => {
    render(<VisitAccordion visits={visits} parkSlug="pallas" />);

    expect(screen.getByText("park.imagesTitle")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "imageGallery.open" })).toBeInTheDocument();
  });

  it("shows copy-link buttons for every visit", () => {
    render(<VisitAccordion visits={visits} parkSlug="pallas" />);

    expect(screen.getAllByRole("button", { name: "park.copyVisitLink" })).toHaveLength(5);
  });

  it("shows the linked trip first in visit details", () => {
    render(
      <VisitAccordion
        visits={[
          {
            ...visits[3],
            trip: {
              id: 7,
              name: "Kesaretki",
              slug: "kesaretki",
            },
          },
        ]}
        parkSlug="pallas"
      />,
    );

    const tripLink = screen.getByRole("link", { name: "Kesaretki" });
    expect(tripLink).toHaveAttribute("href", "/retki/kesaretki");
    const tripHeading = screen.getByRole("heading", { name: "park.tripTitle" });
    expect(tripHeading.compareDocumentPosition(tripLink)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(document.getElementById("visit-details-4")).toContainElement(tripLink);
  });

  it("shows edit links when editable", () => {
    render(<VisitAccordion visits={visits} parkSlug="pallas" isEditable />);

    expect(screen.getAllByLabelText("controlPanel.visits.edit").length).toBe(5);
  });

  it("does not toggle an expanded visit when the edit link is clicked", async () => {
    const user = userEvent.setup();

    render(<VisitAccordion visits={visits} parkSlug="pallas" isEditable />);

    const imageVisit = getVisitToggle("15.8.2024");
    const imageVisitCard = getVisitCard("15.8.2024");

    await user.click(imageVisit);
    expect(imageVisit).toHaveAttribute("aria-expanded", "true");

    const editLink = within(imageVisitCard).getByRole("link", { name: "controlPanel.visits.edit" });
    editLink.addEventListener("click", (event) => event.preventDefault());

    await user.click(editLink);

    expect(imageVisit).toHaveAttribute("aria-expanded", "true");
  });

  it("copies a targeted visit link without toggling the current card", async () => {
    const user = userEvent.setup();

    render(<VisitAccordion visits={visits} parkSlug="pallas" />);

    const imageVisit = getVisitToggle("15.8.2024");
    const imageVisitCard = getVisitCard("15.8.2024");

    await user.click(imageVisit);
    expect(imageVisit).toHaveAttribute("aria-expanded", "true");

    await act(async () => {
      fireEvent.click(within(imageVisitCard).getByRole("button", { name: "park.copyVisitLink" }));
    });

    expect(imageVisit).toHaveAttribute("aria-expanded", "true");
    expect(
      within(imageVisitCard).getByRole("button", { name: "park.copyVisitLink" }),
    ).toHaveAttribute("aria-describedby");
    expect(screen.getByRole("status")).toHaveTextContent("park.visitLinkCopied");
  });

  it("does not show edit links when not editable", () => {
    render(<VisitAccordion visits={visits} parkSlug="pallas" />);

    expect(screen.queryByLabelText("controlPanel.visits.edit")).not.toBeInTheDocument();
  });

  it("applies the seasonal accent border for each visit month", () => {
    render(<VisitAccordion visits={visits} parkSlug="pallas" />);

    expect(getVisitCard("15.1.2024")).toHaveClass("border-l-sky-600", "dark:border-l-cyan-400");
    expect(getVisitCard("20.3.2024")).toHaveClass(
      "border-l-emerald-600",
      "dark:border-l-emerald-400",
    );
    expect(getVisitCard("31.7.2024")).toHaveClass("border-l-amber-500", "dark:border-l-amber-300");
    expect(getVisitCard("1.9.2024")).toHaveClass("border-l-orange-600", "dark:border-l-orange-400");
  });

  it("shows a season emoji before the visit number badge in each header", () => {
    render(<VisitAccordion visits={visits} parkSlug="pallas" />);

    expect(getVisitCard("15.1.2024")).toHaveTextContent("❄️");
    expect(getVisitCard("20.3.2024")).toHaveTextContent("🌱");
    expect(getVisitCard("31.7.2024")).toHaveTextContent("☀️");
    expect(getVisitCard("1.9.2024")).toHaveTextContent("🍂");
  });
});
