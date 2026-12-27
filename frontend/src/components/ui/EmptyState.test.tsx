import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Button, EmptyState } from "@/components/ui";

afterEach(cleanup);

describe("EmptyState", () => {
  it("says what is missing and offers the next step", () => {
    render(
      <EmptyState title="No quiz taken yet" action={<Button href="/learn/practice">Take a quiz</Button>} icon={<svg data-testid="icon" />}>
        Your results will be listed here.
      </EmptyState>,
    );
    expect(screen.getByText("No quiz taken yet").tagName).toBe("P");
    expect(screen.getByText("Your results will be listed here.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Take a quiz" })).toBeInTheDocument();
    expect(screen.getByTestId("icon").closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it("can be a heading in the page outline", () => {
    render(<EmptyState title="No sessions" titleAs="h3" compact />);
    expect(screen.getByRole("heading", { level: 3, name: "No sessions" })).toBeInTheDocument();
  });
});
