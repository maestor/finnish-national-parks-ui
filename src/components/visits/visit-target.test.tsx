import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { VisitTarget, VisitTargetBadges } from "./visit-target";

const areas = [
  { id: 1, name: "Aulanko", slug: "aulanko" },
  { id: 2, name: "Langinkoski", slug: "langinkoski" },
];

it("uses only free text when a visit also has linked areas", () => {
  render(<VisitTarget visit={{ route: "  Oma kohde  ", areas }} label="Kohde" />);
  const primary = screen.getByText("Oma kohde");
  expect(screen.getByText("Kohde").nextElementSibling).toBe(primary);
  expect(screen.queryByText("Aulanko")).not.toBeInTheDocument();
  expect(screen.queryByText("Langinkoski")).not.toBeInTheDocument();
});

it("shows the linked names as the main target for blank text and omits an empty target", () => {
  const { rerender, container } = render(<VisitTarget visit={{ route: " ", areas }} />);
  expect(screen.getByText("Aulanko, Langinkoski")).toBeVisible();
  rerender(<VisitTarget visit={{ route: " " }} label="Kohde" />);
  expect(container).toBeEmptyDOMElement();
});

it("shows linked areas before the free-text badge in a visit header", () => {
  const { rerender } = render(
    <VisitTargetBadges
      className="badge"
      variant="header"
      visit={{ route: "  Oma kohde  ", areas }}
    />,
  );
  const firstArea = screen.getByText("Aulanko");
  const route = screen.getByText("Oma kohde");
  expect(firstArea.compareDocumentPosition(route)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(firstArea.closest(".badge")?.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  expect(route.closest(".badge")?.querySelector(".lucide-map-pin")).toHaveAttribute(
    "aria-hidden",
    "true",
  );
  expect(screen.getByText("+1")).toBeVisible();
  expect(screen.getByText("park.additionalAreas")).toBeInTheDocument();

  rerender(
    <VisitTargetBadges
      className="badge"
      variant="header"
      visit={{ route: "Oma kohde", areas: areas.slice(0, 1) }}
    />,
  );
  expect(screen.getByText("Aulanko")).toBeVisible();
  expect(screen.getByText("Oma kohde")).toBeVisible();
  expect(screen.queryByText("+1")).not.toBeInTheDocument();
});

it("prefers the linked-area badge on a card and falls back to trimmed free text", () => {
  const { rerender, container } = render(
    <VisitTargetBadges className="badge" visit={{ route: "Oma kohde", areas }} />,
  );
  expect(screen.getByText("Aulanko")).toBeVisible();
  expect(screen.queryByText("Langinkoski")).not.toBeInTheDocument();
  expect(screen.getByText("+1")).toBeVisible();
  expect(screen.queryByText("Oma kohde")).not.toBeInTheDocument();

  rerender(<VisitTargetBadges className="badge" visit={{ route: "  Oma kohde  " }} />);
  const route = screen.getByText("Oma kohde");
  expect(route).toBeVisible();
  expect(route.closest(".badge")?.querySelector(".lucide-map-pin")).toHaveAttribute(
    "aria-hidden",
    "true",
  );
  rerender(<VisitTargetBadges className="badge" visit={{ route: " ", areas: [] }} />);
  expect(container).toBeEmptyDOMElement();
});
