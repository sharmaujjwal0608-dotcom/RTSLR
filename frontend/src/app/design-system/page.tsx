import type { Metadata } from "next";
import { Badge, Container, Heading, PageHeader, PageTransition, Section, SubNav } from "@/components/ui";
import { ComponentGallery } from "./ComponentGallery";

/* A reference for the team: not in the menu, the footer or the sitemap. */
export const metadata: Metadata = {
  title: "Design system",
  description: "Live reference for RTSLR design tokens and components.",
  robots: { index: false, follow: false },
};

/* ------------------------------------------------------------------ data */

/* No colour values here: globals.css and dark.css are the one source. */
type Swatch = { name: string; swatch: string; note: string };

const COLOURS: { title: string; items: Swatch[] }[] = [
  {
    title: "Grounds, text and lines",
    items: [
      { name: "background", swatch: "bg-background", note: "Page" },
      { name: "background-secondary", swatch: "bg-background-secondary", note: "Alternate band, wells" },
      { name: "surface", swatch: "bg-surface", note: "Cards, inputs, panels" },
      { name: "ink", swatch: "bg-ink", note: "Text, primary button" },
      { name: "muted", swatch: "bg-muted", note: "Secondary text" },
      { name: "line", swatch: "bg-line", note: "Hairlines, decoration only" },
      { name: "line-strong", swatch: "bg-line-strong", note: "Borders of controls" },
      { name: "disabled", swatch: "bg-disabled", note: "Controls that cannot be used" },
    ],
  },
  {
    title: "Accent and brand",
    items: [
      { name: "accent", swatch: "bg-accent", note: "The one main action; never text" },
      { name: "accent-ink", swatch: "bg-accent-ink", note: "Accent as text" },
      { name: "accent-soft", swatch: "bg-accent-soft", note: "Tint behind text" },
      { name: "brand-ink", swatch: "bg-brand-ink", note: "Chosen item, as text or mark" },
      { name: "brand-soft", swatch: "bg-brand-soft", note: "Chosen item, tint" },
      { name: "tint-teal", swatch: "bg-tint-teal", note: "The signing side" },
      { name: "tint-iris", swatch: "bg-tint-iris", note: "The language side" },
    ],
  },
];

const STATUSES = [
  { name: "success", ink: "text-success-ink", soft: "bg-success-soft", mark: "bg-success" },
  { name: "warning", ink: "text-warning-ink", soft: "bg-warning-soft", mark: "bg-warning" },
  { name: "danger", ink: "text-danger-ink", soft: "bg-danger-soft", mark: "bg-danger" },
  { name: "info", ink: "text-info-ink", soft: "bg-info-soft", mark: "bg-info" },
];

const TYPE: { name: string; className: string; sample: string }[] = [
  { name: "text-display", className: "text-display", sample: "Signs to text" },
  { name: "text-h1", className: "text-h1", sample: "Recognition in your browser" },
  { name: "text-h2", className: "text-h2", sample: "What the Studio can and cannot do" },
  { name: "text-h3", className: "text-h3", sample: "Hand points, not video" },
  { name: "text-h4", className: "text-h4", sample: "Camera permission" },
  { name: "text-readout", className: "text-readout", sample: "NAMASTE" },
  { name: "text-lead", className: "text-lead text-muted", sample: "The paragraph under a heading." },
  { name: "text-body", className: "text-body", sample: "Paragraphs and descriptions on every page." },
  { name: "text-small", className: "text-small", sample: "Labels, buttons and table cells." },
  { name: "text-caption", className: "text-caption text-muted", sample: "Hints and captions." },
  { name: "text-label", className: "font-mono text-label", sample: "v0.1.0 · 24 fps" },
];

const RADII = [
  { name: "rounded-mark", className: "rounded-mark" },
  { name: "rounded-control", className: "rounded-control" },
  { name: "rounded-field", className: "rounded-field" },
  { name: "rounded-card", className: "rounded-card" },
  { name: "rounded-panel", className: "rounded-panel" },
];

const SHADOWS = [
  { name: "shadow-soft", className: "shadow-soft" },
  { name: "shadow-lift", className: "shadow-lift" },
  { name: "shadow-float", className: "shadow-float" },
];

/* ---------------------------------------------------------------- tokens */

function Colours() {
  return (
    <div className="flex flex-col gap-12">
      {COLOURS.map((group) => (
        <div key={group.title}>
          <Heading as="h3" size="h4" className="mb-5">
            {group.title}
          </Heading>
          <ul className="grid grid-cols-2 gap-x-5 gap-y-8 md:grid-cols-4">
            {group.items.map((item) => (
              <li key={item.name} className="flex min-w-0 flex-col gap-2">
                <span aria-hidden="true" className={`h-16 rounded-card border border-line-strong ${item.swatch}`} />
                <span className="font-mono text-label wrap-anywhere">{item.name}</span>
                <span className="text-caption text-muted">{item.note}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {STATUSES.map((status) => (
          <li key={status.name} className={`flex items-center gap-3 rounded-card p-5 ${status.soft}`}>
            <span aria-hidden="true" className={`size-3 rounded-full ${status.mark}`} />
            <span className={`text-small font-semibold ${status.ink}`}>{status.name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Type() {
  return (
    <dl>
      {TYPE.map((row) => (
        <div key={row.name} className="grid gap-3 border-t border-line py-6 md:grid-cols-[12rem_minmax(0,1fr)] md:gap-12">
          <dt className="font-mono text-label">{row.name}</dt>
          <dd className={`min-w-0 wrap-anywhere ${row.className}`}>{row.sample}</dd>
        </div>
      ))}
      <div className="grid gap-3 border-t border-line py-6 md:grid-cols-[12rem_minmax(0,1fr)] md:gap-12">
        <dt className="font-mono text-label">lang=&quot;hi&quot;</dt>
        <dd lang="hi" className="flex min-w-0 flex-col gap-3">
          <span className="text-h2">भारतीय सांकेतिक भाषा (ISL)</span>
          <span className="text-body text-muted">हर मॉडल प्रयोगात्मक है और कोई भी प्रमाणित नहीं है, इसलिए गलतियाँ होंगी।</span>
        </dd>
      </div>
    </dl>
  );
}

function Shape() {
  return (
    <div className="flex flex-col gap-10">
      <ul aria-label="Radius" className="grid grid-cols-2 gap-4 md:grid-cols-5">
        {RADII.map((item) => (
          <li key={item.name} className={`border border-line-strong bg-surface px-4 py-6 font-mono text-label ${item.className}`}>
            {item.name}
          </li>
        ))}
      </ul>
      <ul aria-label="Shadow" className="grid gap-4 sm:grid-cols-3">
        {SHADOWS.map((item) => (
          <li key={item.name} className={`rounded-card bg-surface px-4 py-6 font-mono text-label ${item.className}`}>
            {item.name}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ page */

export default function DesignSystemPage() {
  return (
    <PageTransition>
      <PageHeader
        title="Design system"
        lead="The tokens and components of RTSLR, live. Use the theme switch in the site header to see everything in light and dark."
        status={<Badge plain>For the team</Badge>}
        divider
      >
        <SubNav
          label="On this page"
          items={[
            { href: "#colour", label: "Colour" },
            { href: "#type", label: "Type" },
            { href: "#shape", label: "Shape" },
            { href: "#components", label: "Components" },
            { href: "#brand", label: "On brand" },
            { href: "#ink", label: "On ink" },
          ]}
        />
      </PageHeader>

      <Section id="colour" title="Colour" spacing="tight">
        <Colours />
      </Section>
      <Section id="type" tone="surface" title="Type" spacing="tight">
        <Type />
      </Section>
      <Section id="shape" title="Shape" lead="Hairlines before boxes. Shadows only for what floats." spacing="tight">
        <Shape />
      </Section>
      <Section
        id="components"
        tone="surface"
        title="Components"
        lead="Import them from @/components/ui. The top of this page is a PageHeader with a SubNav."
        spacing="tight"
      >
        <ComponentGallery />
      </Section>
      <Section id="brand" data-tone="brand" title="On brand" lead="The teal stage. The same in both themes." spacing="tight">
        <ComponentGallery />
      </Section>
      <Section id="ink" tone="ink" title="On ink" lead="The black band. The same components, no extra classes." spacing="tight">
        <ComponentGallery />
      </Section>

      <Container className="py-10">
        <p className="text-caption text-muted">Rules and contrast: docs/frontend-transformation/DESIGN_SYSTEM.md.</p>
      </Container>
    </PageTransition>
  );
}
