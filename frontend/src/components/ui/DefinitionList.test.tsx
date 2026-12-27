import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DataRow, DefinitionList } from "@/components/ui";

afterEach(cleanup);

describe("DefinitionList and DataRow", () => {
  it("pairs each name with its value in a real definition list", () => {
    const { container } = render(
      <DefinitionList aria-label="Summary">
        <DataRow label="Lessons completed" value="2 of 9" detail="Alphabet, Greetings" />
        <DataRow label="Model file" value="stage-a.onnx" mono />
      </DefinitionList>,
    );
    expect(container.querySelector("dl")).toHaveAttribute("aria-label", "Summary");
    expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual(["Lessons completed", "Model file"]);
    expect(screen.getAllByRole("definition")[0]).toHaveTextContent("2 of 9Alphabet, Greetings");
    expect(screen.getByText("stage-a.onnx")).toHaveClass("font-mono");
  });
});
