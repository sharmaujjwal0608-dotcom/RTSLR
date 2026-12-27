// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { getSign } from "@/features/learning/content";
import { modelSupport } from "@/features/learning/modelSupport";
import { progressStore } from "@/features/learning/progressStore";
import { SignDetail } from "./SignDetail";

afterEach(() => {
  cleanup();
  progressStore.reset();
});

function show(id: string) {
  const sign = getSign(id);
  if (!sign) throw new Error(`no sign ${id}`);
  return render(<SignDetail signId={id} support={modelSupport(sign)} />);
}

describe("the page of a letter", () => {
  it("shows the drawing with the dataset and licence of its photo", () => {
    const { container } = show("isl-alphabet-a");
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Letter A"]);
    const figure = container.querySelector("figure")!;
    expect(figure.querySelector('[data-tone="brand"] svg[role="img"]')?.getAttribute("aria-label")).toBe("Drawing of the ISL letter A");
    expect(figure.querySelector("svg .hand-figure-palm")).not.toBeNull();
    expect(figure.querySelector("figcaption")?.textContent).toContain("Hand shape measured from a photo in the ISLAN dataset (CC BY 4.0).");
    expect(container.querySelector('[data-media-state="pending"]')).toBeNull();
  });

  it("names RealSign and CC0 for a letter measured from that dataset, and says it is one moment", () => {
    const { container } = show("isl-alphabet-j");
    const caption = container.querySelector("figcaption")?.textContent ?? "";
    expect(caption).toContain("Hand shape measured from a photo in the RealSign dataset (CC0).");
    expect(caption).toContain("A drawing of one moment, from one signer. Some letters also move when signed");
  });

  it("says the model reads letters, with the limit, and links to the Studio", () => {
    show("isl-alphabet-a");
    expect(screen.getByText(/reads all 26 letters/)).toBeDefined();
    expect(screen.getByText(/experimental and not validated/)).toBeDefined();
    expect(screen.getByRole("link", { name: "Open Studio" }).getAttribute("href")).toBe("/studio");
  });

  it("has a breadcrumb back, and previous and next as links", () => {
    show("isl-alphabet-b");
    expect(screen.getByRole("link", { name: "Learn ISL" }).getAttribute("href")).toBe("/learn");
    expect(screen.getByRole("link", { name: "Alphabet" }).getAttribute("href")).toBe("/learn/alphabet");
    expect(screen.getByRole("link", { name: "Previous: A" }).getAttribute("href")).toBe("/learn/sign/isl-alphabet-a");
    expect(screen.getByRole("link", { name: "Next: C" }).getAttribute("href")).toBe("/learn/sign/isl-alphabet-c");
  });
});

describe("the page of a word", () => {
  it("has no drawing and says there is no picture, with the dictionary link", () => {
    const { container } = show("isl-greetings-hello");
    expect(container.querySelector("figure, svg[role='img']")).toBeNull();
    expect(screen.getByText(/RTSLR has no picture or video of this sign yet/)).toBeDefined();
    expect(screen.getByRole("link", { name: /ISLRTC website/ }).getAttribute("href")).toBe("https://islrtc.nic.in/");
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("says whether the model has the word, and links to the Studio only when it does", () => {
    show("isl-greetings-hello");
    expect(screen.getByText(/The Studio’s model has this word in its list/)).toBeDefined();
    expect(screen.getByRole("link", { name: "Open Studio" })).toBeDefined();
    cleanup();
    // Only the removed 262-word model had this one.
    show("isl-family-mother");
    expect(screen.getByText("The Studio’s model does not read this word.")).toBeDefined();
    expect(screen.queryByRole("link", { name: "Open Studio" })).toBeNull();
  });

  it("names the model's own word when the list calls the sign something else", () => {
    show("isl-places-shop");
    expect(screen.getByText(/The Studio’s model has this word in its list/)).toBeDefined();
    expect(screen.getByText("The model lists it under the name “store or shop”.")).toBeDefined();
    cleanup();
    show("isl-greetings-hello");
    expect(screen.queryByText(/The model lists it under the name/)).toBeNull();
  });

  it("offers no Studio link for a word or number the model does not read", () => {
    show("isl-everyday-water");
    expect(screen.getByText("The Studio’s model does not read this word.")).toBeDefined();
    expect(screen.queryByRole("link", { name: "Open Studio" })).toBeNull();
    cleanup();
    show("isl-numbers-5");
    expect(screen.getByText("The Studio’s model does not read numbers.")).toBeDefined();
  });

  it("records a self-rating in the saved progress and says so in words", () => {
    show("isl-greetings-hello");
    fireEvent.click(screen.getByRole("button", { name: "Got it" }));
    expect(screen.getByRole("status").textContent).toMatch(/^Saved\./);
    expect(progressStore.getSnapshot().state.cards["isl-greetings-hello"].lastRating).toBe("got-it");
  });

  it("writes the next review as a date in words, not as stored", () => {
    show("isl-greetings-hello");
    fireEvent.click(screen.getByRole("button", { name: "Got it" }));
    const due = progressStore.getSnapshot().state.cards["isl-greetings-hello"].due;
    expect(due).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const line = screen.getByText(/Your last rating: Got it\. Next review:/).textContent!;
    expect(line).not.toContain(due);
    const [y, m, d] = due.split("-").map(Number);
    expect(line).toContain(new Intl.DateTimeFormat("en-IN", { dateStyle: "long" }).format(new Date(y, m - 1, d)));
    expect(line).toMatch(/Next review: \d{1,2} [A-Z][a-z]+ \d{4}\./);
  });

  it("puts rating and saving together beside the meaning, since a word has no picture", () => {
    const { container } = show("isl-greetings-hello");
    const yours = screen.getByRole("complementary", { name: "Your practice" });
    expect(yours.querySelector("h2")?.textContent).toBe("Rate yourself");
    expect(yours.textContent).toContain("Keep it for later");
    expect(screen.getAllByRole("button", { name: /^Save/ })).toHaveLength(1);
    expect(yours.contains(screen.getByRole("button", { name: /^Save/ }))).toBe(true);
    expect(container.querySelector("figure, img, video")).toBeNull();
  });
});
