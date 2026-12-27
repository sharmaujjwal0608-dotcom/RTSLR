import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { TextLink as OldTextLink } from "@/components/marketing/TextLink";
import { TextLink } from "@/components/ui";

afterEach(cleanup);

describe("TextLink", () => {
  it("is a link named by its text, without the arrow", () => {
    render(
      <TextLink href="/research" arrow>
        Read how it works
      </TextLink>,
    );
    const link = screen.getByRole("link", { name: "Read how it works" });
    expect(link).toHaveAttribute("href", "/research");
    expect(link.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("is 44 px high when it stands alone, not inside a sentence", () => {
    render(
      <>
        <TextLink href="/a">Inline</TextLink>
        <TextLink href="/b" standalone>
          Alone
        </TextLink>
      </>,
    );
    expect(screen.getByRole("link", { name: "Inline" })).not.toHaveClass("min-h-11");
    expect(screen.getByRole("link", { name: "Alone" })).toHaveClass("min-h-11");
  });

  it("is still found at its old address", () => {
    expect(OldTextLink).toBe(TextLink);
  });
});
