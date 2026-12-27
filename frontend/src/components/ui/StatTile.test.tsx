import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DefinitionList, StatTile } from "@/components/ui";

afterEach(cleanup);

describe("StatTile", () => {
  it("is a name and a value with its unit and source, in a definition list", () => {
    render(
      <DefinitionList layout="tiles">
        <StatTile label="Signs rated" value={12} unit="of 24" detail="Rated by you" />
      </DefinitionList>,
    );
    expect(screen.getByRole("term")).toHaveTextContent("Signs rated");
    expect(screen.getByRole("definition")).toHaveTextContent("12of 24Rated by you");
  });

  it("does not look or act as if it could be clicked", () => {
    const { container } = render(
      <DefinitionList layout="tiles">
        <StatTile label="Signs rated" value={12} />
      </DefinitionList>,
    );
    expect(container.innerHTML).not.toContain("hover:");
    expect(container.querySelector("a, button, [tabindex]")).toBeNull();
  });
});
