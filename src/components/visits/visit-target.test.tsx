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

it("shows a route badge and summarizes multiple linked areas in one badge", () => {
  const badgeProps = {
    icon: <span aria-hidden="true">•</span>,
    className: "badge",
  };
  const { rerender } = render(
    <VisitTargetBadges {...badgeProps} visit={{ route: "  Oma kohde  ", areas }} />,
  );
  expect(screen.getByText("Oma kohde")).toBeVisible();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(screen.getByText("+1")).toBeVisible();

  rerender(<VisitTargetBadges {...badgeProps} visit={{ route: " ", areas }} />);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(screen.getByText("Aulanko")).toBeVisible();
  expect(screen.queryByText("Langinkoski")).not.toBeInTheDocument();
  expect(screen.getByText("+1")).toBeVisible();

  rerender(<VisitTargetBadges {...badgeProps} visit={{ route: null, areas }} />);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(screen.getByText("Aulanko")).toBeVisible();
  expect(screen.queryByText("Langinkoski")).not.toBeInTheDocument();
  expect(screen.getByText("+1")).toBeVisible();
});
