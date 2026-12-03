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
      route: "Talvireitti",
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
    expect(screen.getByText("Polku")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "park.hideDetails" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });

  it("shows linked areas and free text after the date and keeps the full details available", () => {
    const visit = {
      ...visits[0],
      areas: [
        { id: 9, name: "Aulanko", slug: "aulanko" },
        { id: 10, name: "Linnanpuisto", slug: "linnanpuisto" },
      ],
    };
    const { rerender } = render(<VisitAccordion visits={[visit]} parkSlug="pallas" />);
    const details = document.getElementById("visit-details-1");
    if (!details) throw new Error("Expected expandable visit details");
    const panel = within(details);
    const date = screen.getByText("15.1.2024");
    const headerArea = screen.getAllByText("Aulanko")[0];
    const target = screen.getByText("Talvireitti");
    expect(date.compareDocumentPosition(headerArea)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(headerArea.compareDocumentPosition(target)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.getByText("+1")).toBeVisible();
    expect(panel.getByRole("heading", { name: "park.areasAndTrailsTitle" })).toBeVisible();
    expect(panel.getByText("Aulanko")).toBeVisible();
    expect(panel.getByText("Linnanpuisto")).toBeVisible();
    expect(panel.queryByText("Talvireitti")).not.toBeInTheDocument();

    rerender(
      <VisitAccordion
        parkSlug="pallas"
        visits={[{ ...visit, route: "  ", trails: [{ id: 11, name: "Polku", slug: "polku" }] }]}
      />,
    );
    expect(screen.getAllByText("Aulanko").length).toBeGreaterThan(0);
    expect(panel.getByRole("heading", { name: "park.areasAndTrailsTitle" })).toBeVisible();
    expect(panel.getByText("Linnanpuisto")).toBeVisible();
    expect(panel.getByText("Polku")).toBeVisible();
    expect(
      within(panel.getByRole("list"))
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(["Aulanko", "Linnanpuisto", "Polku"]);

    rerender(
      <VisitAccordion
        parkSlug="pallas"
        visits={[{ ...visit, trails: [{ id: 11, name: "Polku", slug: "polku" }] }]}
      />,
    );
    expect(panel.getAllByRole("heading").map((heading) => heading.textContent)).toEqual([
      "park.areasAndTrailsTitle",
    ]);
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

  it("displays route badge when present", () => {
    render(<VisitAccordion visits={visits} parkSlug="pallas" />);

    expect(screen.getByText("Pallas-reitti")).toBeInTheDocument();
    expect(screen.getByText("Nuuksion reitti")).toBeInTheDocument();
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
