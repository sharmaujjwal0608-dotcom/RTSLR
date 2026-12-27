import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { PageTransition, SharedElement, transitionName } from "./PageTransition";

afterEach(cleanup);

/**
 * jsdom has no View Transitions API, which is also the case in older
 * browsers: the wrappers must then be invisible and change nothing.
 */
describe("PageTransition and SharedElement", () => {
  it("render their content unchanged where view transitions do not exist", () => {
    render(
      <PageTransition>
        <main>
          <h1>Sign</h1>
          <SharedElement name={transitionName("sign", "namaste")}>
            <img alt="Namaste" src="/namaste.png" />
          </SharedElement>
        </main>
      </PageTransition>,
    );
    expect(screen.getByRole("heading", { name: "Sign" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Namaste" })).toBeInTheDocument();
    // No wrapper element is added around the content.
    expect(screen.getByRole("main").parentElement).toBe(document.body.firstElementChild);
  });

  it("render on the server", () => {
    const html = renderToString(
      <PageTransition>
        <p>Hello</p>
      </PageTransition>,
    );
    expect(html).toContain("Hello");
  });
});

describe("transitionName", () => {
  it("joins the kind and the id", () => {
    expect(transitionName("sign", "namaste")).toBe("sign-namaste");
    expect(transitionName("sign", "7")).toBe("sign-7");
  });

  it("replaces characters a CSS name cannot hold", () => {
    expect(transitionName("sign", "thank you/2")).toBe("sign-thank-you-2");
  });
});
