import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Badge, Breadcrumb, Button, PageHeader } from "@/components/ui";

afterEach(cleanup);

describe("PageHeader", () => {
  it("gives the page one h1 and shows what it is given", () => {
    render(
      <PageHeader
        title="Studio"
        lead="Sign to the camera and read the text."
        status={<Badge tone="info">Research preview</Badge>}
        actions={<Button href="/learn">Learn signs</Button>}
        breadcrumb={<Breadcrumb label="You are here" items={[{ label: "Home", href: "/" }, { label: "Studio" }]} />}
        titleId="studio-title"
      >
        <p>Below</p>
      </PageHeader>,
    );
    const heading = screen.getByRole("heading", { level: 1, name: "Studio" });
    expect(screen.getAllByRole("heading")).toHaveLength(1);
    expect(heading).toHaveAttribute("id", "studio-title");
    expect(screen.getByText("Sign to the camera and read the text.")).toBeInTheDocument();
    expect(screen.getByText("Research preview")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Learn signs" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "You are here" })).toBeInTheDocument();
    expect(screen.getByText("Below")).toBeInTheDocument();
  });

  it("keeps the badge out of the title, so the page name stays short", () => {
    render(<PageHeader title="Call" status={<Badge>Experimental</Badge>} variant="tool" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveAccessibleName("Call");
  });
});
