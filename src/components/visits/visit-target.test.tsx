import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { VisitAreaNames, VisitLocationBadges } from "./visit-target";

const areas = [
  { id: 1, name: "Aulanko", slug: "aulanko" },
  { id: 2, name: "Langinkoski", slug: "langinkoski" },
];

it("shows linked and additional area names together and reads the old field from saved stories", () => {
  const { rerender, container } = render(
    <VisitAreaNames
      visit={{ route: "Vanha", additionalAreas: ["Rantaniitty"], areas }}
      label="Alueet"
    />,
  );
  expect(screen.getByText("Alueet:").nextElementSibling).toHaveTextContent(
    "Aulanko, Langinkoski, Rantaniitty",
  );
  rerender(<VisitAreaNames visit={{ route: "  Vanha  " }} />);
  expect(screen.getByText("Vanha")).toBeVisible();
  rerender(<VisitAreaNames visit={{ route: "Vanha", additionalAreas: [] }} />);
  expect(container).toBeEmptyDOMElement();
});

it("counts manual and linked names together in the area and trail badges", () => {
  const { rerender, container } = render(
    <VisitLocationBadges
      className="badge"
      visit={{
        areas: [...areas, { id: 4, name: "Sapokka", slug: "sapokka", isRestStop: true }],
        additionalAreas: ["Rantaniitty"],
        trails: [{ id: 3, name: "Pitkä polku", slug: "pitka" }],
        additionalTrails: ["Harjupolku"],
      }}
    />,
  );
  const areaBadge = screen.getByText("Aulanko").closest(".badge");
  expect(areaBadge).toHaveTextContent("+3");
  expect(areaBadge?.querySelector("svg.lucide-park")).not.toBeInTheDocument();
  expect(screen.getByText("Pitkä polku").closest(".badge")).toHaveTextContent("+1");
  expect(screen.getByText("park.additionalAreas")).toBeInTheDocument();
  expect(screen.getByText("park.additionalTrails")).toBeInTheDocument();
  expect(screen.queryByText("Rantaniitty")).not.toBeInTheDocument();
  expect(screen.queryByText("Harjupolku")).not.toBeInTheDocument();

  rerender(<VisitLocationBadges className="badge" visit={{ additionalTrails: ["Harjupolku"] }} />);
  expect(screen.getByText("Harjupolku")).toBeVisible();
  expect(screen.queryByText("+1")).not.toBeInTheDocument();
  rerender(
    <VisitLocationBadges
      className="badge"
      visit={{ areas: [{ id: 4, name: "Sapokka", slug: "sapokka", isRestStop: true }] }}
    />,
  );
  const restStopBadge = screen.getByText("Sapokka").closest(".badge");
  expect(restStopBadge).toBeInTheDocument();
  expect(restStopBadge?.querySelector("svg.lucide-map-pin")).toBeInTheDocument();
  expect(restStopBadge?.querySelector("svg.lucide-park")).not.toBeInTheDocument();
  rerender(<VisitLocationBadges className="badge" visit={{}} />);
  expect(container).toBeEmptyDOMElement();
});
