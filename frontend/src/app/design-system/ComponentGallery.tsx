"use client";

import { Camera, Copy, FlaskConical, Hand, Inbox, Mic, MicOff, Play, Search, Send, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  Badge,
  Breadcrumb,
  Button,
  Card,
  Checkbox,
  ConfirmAction,
  DataRow,
  DefinitionList,
  Dialog,
  Disclosure,
  EmptyState,
  ExternalLink,
  Eyebrow,
  Heading,
  IconButton,
  Input,
  Kbd,
  Lead,
  Notice,
  Progress,
  RadioGroup,
  Reveal,
  RevealGroup,
  ScrollRegion,
  SegmentedControl,
  Select,
  Skeleton,
  Slider,
  Spinner,
  StatTile,
  StatusPill,
  SubNav,
  Switch,
  Table,
  Tabs,
  Textarea,
  TextLink,
  Tooltip,
  VisuallyHidden,
  showToast,
  type ButtonVariant,
  type TableColumn,
} from "@/components/ui";

const VARIANTS: { variant: ButtonVariant; name: string }[] = [
  { variant: "primary", name: "Primary" },
  { variant: "accent", name: "Accent" },
  { variant: "secondary", name: "Secondary" },
  { variant: "ghost", name: "Ghost" },
  { variant: "danger", name: "Danger" },
];

const TONES = ["neutral", "success", "warning", "danger", "info"] as const;

const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "hi", label: "हिन्दी" },
];

const SOURCES = [
  { value: "camera", label: "Camera", hint: "Reads your own hands." },
  { value: "simulator", label: "Simulator", hint: "Sample hands, no camera." },
  { value: "file", label: "Video file", disabled: true },
];

type Practice = { id: string; sign: string; kind: string; day: string; tries: number };

const PRACTICE: Practice[] = [
  { id: "a", sign: "Hello", kind: "Word", day: "Monday", tries: 4 },
  { id: "b", sign: "Thank you", kind: "Word", day: "Tuesday", tries: 11 },
  { id: "c", sign: "B", kind: "Letter", day: "Tuesday", tries: 2 },
];

const COLUMNS: TableColumn<Practice>[] = [
  { id: "sign", header: "Sign", rowHeader: true, className: "min-w-36", cell: (row) => row.sign },
  { id: "kind", header: "Kind", className: "min-w-36", cell: (row) => row.kind },
  { id: "day", header: "Day", className: "min-w-36", cell: (row) => row.day },
  { id: "tries", header: "Tries", align: "end", mono: true, className: "min-w-24", cell: (row) => row.tries },
];

function Spec({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid gap-6 border-t border-line py-10 md:grid-cols-[12rem_minmax(0,1fr)] md:gap-12">
      <Heading as="h3" size="h4">
        {title}
      </Heading>
      <div className="flex min-w-0 flex-col gap-6">{children}</div>
    </div>
  );
}

function Row({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-3">{children}</div>;
}

function Note({ children }: { children: ReactNode }) {
  return <p className="text-caption text-muted">{children}</p>;
}

function LoadingButton() {
  const [loading, setLoading] = useState(false);
  return (
    <Button
      loading={loading}
      loadingLabel="Saving"
      onClick={() => {
        setLoading(true);
        setTimeout(() => setLoading(false), 2000);
      }}
    >
      Press to load for 2 s
    </Button>
  );
}

function MuteButton() {
  const [muted, setMuted] = useState(true);
  return (
    <IconButton label="Mute microphone" variant="secondary" pressed={muted} onClick={() => setMuted(!muted)}>
      {muted ? <MicOff /> : <Mic />}
    </IconButton>
  );
}

function DialogExample() {
  const [first, setFirst] = useState(false);
  const [second, setSecond] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setFirst(true)}>
        Open dialog
      </Button>
      <Dialog
        open={first}
        onClose={() => setFirst(false)}
        title="Rename these samples"
        description="The page behind does not scroll. Escape, the cross and a press outside close this."
        closeLabel="Close"
        dismissOnOutsidePress
        actions={
          <>
            <Button variant="ghost" onClick={() => setSecond(true)}>
              Open a second one
            </Button>
            <Button
              onClick={() =>
                showToast({ message: "Name saved", tone: "success", action: { label: "Undo", onAction: () => {} } })
              }
            >
              Save and show a message
            </Button>
          </>
        }
      >
        <Input label="Name" defaultValue="Morning practice" />
      </Dialog>
      <Dialog
        open={second}
        onClose={() => setSecond(false)}
        title="A second dialog"
        description="Closing it returns to the first one."
        closeLabel="Close"
      />
    </>
  );
}

function ConfirmExample() {
  const [deleted, setDeleted] = useState(false);
  const heading = useRef<HTMLParagraphElement>(null);
  return (
    <div className="flex flex-col items-start gap-3">
      <p ref={heading} tabIndex={-1} className="text-small">
        {deleted ? "The example session is deleted." : "Example session, 12 lines"}
      </p>
      {deleted ? (
        <Button size="sm" variant="secondary" onClick={() => setDeleted(false)}>
          Bring it back
        </Button>
      ) : (
        <ConfirmAction
          label="Delete session"
          title="Delete this session?"
          description="Its 12 lines are removed from this browser. This cannot be undone."
          confirmLabel="Delete session"
          cancelLabel="Keep it"
          leadingIcon={<Trash2 />}
          onConfirm={() => setDeleted(true)}
          focusAfterConfirm={heading}
        />
      )}
    </div>
  );
}

/**
 * Every component of `@/components/ui` with its states. It has no colours of
 * its own, so the page shows it once on the page ground and once in each band.
 */
export function ComponentGallery() {
  return (
    <div>
      <Spec title="Button">
        <Row>
          {VARIANTS.map(({ variant, name }) => (
            <Button key={variant} variant={variant}>
              {name}
            </Button>
          ))}
        </Row>
        <Row>
          {VARIANTS.map(({ variant, name }) => (
            <Button key={variant} variant={variant} disabled>
              {name} disabled
            </Button>
          ))}
        </Row>
        <Row>
          {VARIANTS.map(({ variant, name }) => (
            <Button key={variant} variant={variant} loading loadingLabel={`${name}, loading`}>
              {name}
            </Button>
          ))}
          <LoadingButton />
        </Row>
        <Row>
          <Button size="lg" leadingIcon={<Camera />}>
            Large
          </Button>
          <Button leadingIcon={<Play />}>Medium</Button>
          <Button size="sm">Small</Button>
          <Button href="/design-system" variant="secondary">
            A link
          </Button>
        </Row>
        <Note>
          Large 56 px, medium 44 px, small 36 px (44 px on touch). Hover, press, or move with <Kbd>Tab</Kbd> to see those
          states.
        </Note>
      </Spec>

      <Spec title="IconButton and Tooltip">
        <Row>
          <IconButton label="Copy text" tooltip>
            <Copy />
          </IconButton>
          <IconButton label="Search" variant="secondary" tooltip="bottom">
            <Search />
          </IconButton>
          <IconButton label="Send" variant="primary">
            <Send />
          </IconButton>
          <MuteButton />
          <IconButton label="Copying" loading>
            <Copy />
          </IconButton>
          <IconButton label="Copy, not available" variant="secondary" disabled>
            <Copy />
          </IconButton>
          <IconButton label="Copy, small" size="sm" variant="secondary">
            <Copy />
          </IconButton>
          <Tooltip content="Kept in this browser only">
            <Button variant="secondary">Tooltip on a button</Button>
          </Tooltip>
        </Row>
      </Spec>

      <Spec title="Field and button in a row">
        <div className="flex max-w-xl items-end gap-3">
          <Input label="Message" placeholder="Type a message" className="min-w-0 flex-1" />
          <Button leadingIcon={<Send />}>Send</Button>
        </div>
        <Note>Text fields and medium buttons share one height, so items-end lines them up.</Note>
      </Spec>

      <Spec title="Text fields">
        <div className="grid gap-x-10 gap-y-8 md:grid-cols-2">
          <Input label="Name of the sign" labelAside="Optional" placeholder="Morning practice" hint="Saved in this browser only." />
          <Input label="Email" type="email" defaultValue="name@" error="Enter a full address, like name@example.org." />
          <Select label="Interface language" defaultValue="en" options={LANGUAGES} />
          <Input label="Disabled" defaultValue="Cannot be changed" disabled />
          <Textarea label="Notes" rows={3} hint="Drag the corner to make it taller." />
          <Textarea label="Notes, with an error" rows={3} error="Write at least one word." />
          <Select label="Select, disabled" defaultValue="en" options={LANGUAGES} disabled />
          <Textarea label="Textarea, disabled" rows={3} defaultValue="Cannot be changed" disabled />
        </div>
      </Spec>

      <Spec title="Choices">
        <div className="grid gap-x-10 gap-y-8 md:grid-cols-2">
          <RadioGroup label="Source" options={SOURCES} defaultValue="camera" />
          <RadioGroup label="Source, with an error" options={SOURCES.slice(0, 2)} error="Choose a source." />
          <div className="flex flex-col gap-3">
            <Checkbox label="Keep the text after a session" hint="In this browser." defaultChecked />
            <Checkbox label="I have read the limits" error="Tick this to go on." />
            <Checkbox label="Not available" disabled />
            <Checkbox label="Not available, on" disabled defaultChecked />
          </div>
          <div className="flex flex-col gap-3">
            <Switch label="Mirror camera" hint="Flips the picture sideways." defaultChecked />
            <Switch label="Show hand points" />
            <Switch label="Not available" disabled />
            <Switch label="Not available, on" disabled defaultChecked />
          </div>
          <SegmentedControl label="Text size" defaultValue="m" options={[{ value: "s", label: "Small" }, { value: "m", label: "Medium" }, { value: "l", label: "Large" }]} />
          <SegmentedControl label="Text size, disabled" defaultValue="m" disabled options={[{ value: "s", label: "Small" }, { value: "m", label: "Medium" }]} />
          <Slider label="Lowest score shown" defaultValue={60} unit="%" hint="Letters below this score are left out." />
          <Slider label="Hold time" min={0.2} max={2} step={0.1} defaultValue={1.2} unit="s" formatValue={(value) => value.toFixed(1)} />
          <Slider label="Slider, disabled" defaultValue={40} unit="%" disabled />
        </div>
      </Spec>

      <Spec title="Tabs">
        <Tabs
          label="Studio panels"
          items={[
            { id: "text", label: "Transcript", content: <Note>Pill: switches panels inside a tool. Arrow keys, Home and End move.</Note> },
            { id: "model", label: "Model", icon: <FlaskConical />, content: <Note>Panels stay mounted, so nothing typed is lost.</Note> },
            { id: "off", label: "Not available", disabled: true, content: null },
          ]}
        />
        <Tabs
          variant="underline"
          label="R&D areas"
          items={[
            { id: "method", label: "Method", content: <Note>Underline: switches parts of a page.</Note> },
            { id: "data", label: "Data", content: <Note>Second panel.</Note> },
            { id: "limits", label: "Limits", content: <Note>Third panel.</Note> },
          ]}
        />
      </Spec>

      <Spec title="Links and navigation">
        <Breadcrumb label="Breadcrumb example" items={[{ label: "Learn ISL", href: "/learn" }, { label: "Alphabet" }]} />
        <SubNav
          label="Learn ISL, example"
          current="/learn/alphabet"
          items={[
            { href: "/learn", label: "Overview" },
            { href: "/learn/alphabet", label: "Alphabet" },
            { href: "/learn/practice", label: "Practice" },
          ]}
        />
        <Row>
          <TextLink href="/learn">In a sentence</TextLink>
          <TextLink href="/research" arrow standalone>
            Read the R&amp;D notes
          </TextLink>
          <ExternalLink href="https://www.w3.org/WAI/ARIA/apg/">WAI-ARIA patterns</ExternalLink>
        </Row>
      </Spec>

      <Spec title="Badge and StatusPill">
        <Row>
          {TONES.map((tone) => (
            <Badge key={tone} tone={tone}>
              {tone}
            </Badge>
          ))}
          <Badge plain>v0.1.0</Badge>
          <Badge tone="warning" icon={<FlaskConical />}>
            Experimental
          </Badge>
        </Row>
        <Row>
          <StatusPill>Camera off</StatusPill>
          <StatusPill tone="success">Hand found</StatusPill>
          <StatusPill tone="warning">Low light</StatusPill>
          <StatusPill tone="danger">Camera blocked</StatusPill>
          <StatusPill tone="info" icon={<Hand />}>
            Simulator
          </StatusPill>
        </Row>
      </Spec>

      <Spec title="Notice">
        <Notice tone="warning" title="Experimental">
          The ISL models here are experimental and none is validated, so expect mistakes.
        </Notice>
        <Notice title="Simulator">Sample hands, no camera. This is not recognition of real signing.</Notice>
        <Notice
          tone="danger"
          title="Camera access was blocked"
          actions={
            <Button size="sm" variant="secondary">
              Try again
            </Button>
          }
        >
          Allow the camera in your browser&apos;s site settings, then start again.
        </Notice>
        <Notice tone="success" title="Samples saved">
          Saved in this browser.
        </Notice>
        <Notice tone="neutral" compact>
          No picture with a verified source yet.
        </Notice>
      </Spec>

      <Spec title="Dialog, confirm and toast">
        <Row>
          <DialogExample />
          <Button
            variant="secondary"
            onClick={() => showToast({ message: "Session deleted", action: { label: "Undo", onAction: () => {} } })}
          >
            Toast with undo
          </Button>
          <Button variant="secondary" onClick={() => showToast({ message: "Text copied", tone: "success" })}>
            Toast
          </Button>
        </Row>
        <ConfirmExample />
      </Spec>

      <Spec title="Loading and progress">
        <Row>
          <Spinner size="sm" />
          <Spinner label="Loading the model" />
          <Spinner size="lg" />
        </Row>
        <Progress label="Samples recorded" value={12} max={24} valueText="12 of 24" showValue />
        <Progress label="Finished" value={100} tone="success" showValue />
        <Progress label="Stopped" value={30} tone="danger" size="sm" showValue />
        <Progress label="Loading, length unknown" />
        <div className="flex items-center gap-4">
          <Skeleton shape="circle" />
          <Skeleton lines={3} />
        </div>
        <Skeleton shape="block" className="h-24" />
      </Spec>

      <Spec title="Data">
        <Table caption="Practice (example data)" columns={COLUMNS} rows={PRACTICE} getRowKey={(row) => row.id} />
        <Table
          caption="Practice, nothing yet"
          columns={COLUMNS}
          rows={[]}
          getRowKey={(row) => row.id}
          emptyText="No practice yet."
        />
        <DefinitionList>
          <DataRow label="Reads" value="26 letters and 139 words" detail="The model that opens first" />
          <DataRow label="Version" value="v0.1.0" mono />
        </DefinitionList>
        <DefinitionList layout="tiles">
          <StatTile label="Letters" value="26" detail="A to Z, from the code" />
          <StatTile label="Words" value="139" detail="The model that opens first, from the code" />
        </DefinitionList>
        <ScrollRegion label="Wide content, example">
          <p className="w-max py-3 font-mono text-small whitespace-nowrap">
            camera → hand points → features → model → letters and words → text on the page → speech, if you turn it on
          </p>
        </ScrollRegion>
        <EmptyState
          title="No sessions yet"
          icon={<Inbox />}
          titleAs="h4"
          action={<Button size="sm">Start a session</Button>}
        >
          Sessions you save appear here.
        </EmptyState>
      </Spec>

      <Spec title="Card and Disclosure">
        <div className="grid gap-5 md:grid-cols-3">
          {(["outline", "sunken", "raised"] as const).map((variant) => (
            <Card key={variant} variant={variant} padding="sm">
              <p className="text-small font-semibold">{variant}</p>
            </Card>
          ))}
        </div>
        <div>
          <Disclosure summary="Closed at first">
            <p className="text-small text-muted">The browser&apos;s own details element.</p>
          </Disclosure>
          <Disclosure summary="Open at first" aside="2 items" defaultOpen>
            <p className="text-small text-muted">With a note on the right.</p>
          </Disclosure>
        </div>
      </Spec>

      <Spec title="Text and motion">
        <Eyebrow>Eyebrow</Eyebrow>
        <Lead>Lead is the paragraph under a heading.</Lead>
        <p className="text-body">
          Press <Kbd>Esc</Kbd> to stop the camera.
          <VisuallyHidden> This sentence is for screen readers only.</VisuallyHidden>
        </p>
        <Reveal>
          <p className="text-small text-muted">Reveal: fades in once when scrolled into view.</p>
        </Reveal>
        <RevealGroup>
          <p className="text-small text-muted">RevealGroup: first</p>
          <p className="text-small text-muted">RevealGroup: second</p>
        </RevealGroup>
      </Spec>
    </div>
  );
}
