/**
 * RTSLR UI primitives. Import from "@/components/ui".
 * Rules: docs/frontend-transformation/DESIGN_SYSTEM.md. Live page: /design-system.
 *
 * Shared rules: `className` places a component, it does not restyle it.
 * Controls that are one native element (Input, Textarea, Select, Checkbox,
 * Switch) report through `onChange`; composed ones (Slider, Tabs, RadioGroup,
 * SegmentedControl) through `onValueChange`. Text for people, including names
 * for screen readers, always comes from the caller so it can be translated.
 */

/* ------------------------------------------------------- Layout and text */

export { Container } from "./Container";
export type { ContainerProps, ContainerSize } from "./Container";

export { Section } from "./Section";
export type { SectionProps, SectionSpacing, SectionTone } from "./Section";

export { PageHeader } from "./PageHeader";
export type { PageHeaderProps, PageHeaderVariant } from "./PageHeader";

export { Eyebrow, Heading, Kbd, Lead, VisuallyHidden } from "./Typography";
export type {
  EyebrowProps,
  HeadingProps,
  HeadingSize,
  KbdProps,
  LeadProps,
  VisuallyHiddenProps,
} from "./Typography";

export { Card } from "./Card";
export type { CardPadding, CardProps, CardVariant } from "./Card";

/* ----------------------------------------------------- Status and feedback */

export { Badge, StatusPill } from "./Badge";
export type { BadgeProps, StatusPillProps, Tone } from "./Badge";

export { Notice } from "./Notice";
export type { NoticeProps } from "./Notice";

export { Toaster, dismissToast, showToast } from "./Toast";
export type { ToastOptions, ToasterProps } from "./Toast";

export { Progress } from "./Progress";
export type { ProgressProps, ProgressTone } from "./Progress";

export { Spinner } from "./Spinner";
export type { SpinnerProps, SpinnerSize } from "./Spinner";

export { Skeleton } from "./Skeleton";
export type { SkeletonProps } from "./Skeleton";

export { EmptyState } from "./EmptyState";
export type { EmptyStateProps } from "./EmptyState";

/* ---------------------------------------------------------------- Actions */

export { Button } from "./Button";
export type { ButtonProps, ButtonSize, ButtonVariant } from "./Button";

export { IconButton } from "./IconButton";
export type { IconButtonProps, IconButtonSize } from "./IconButton";

export { ConfirmAction } from "./ConfirmAction";
export type { ConfirmActionProps } from "./ConfirmAction";

export { Dialog } from "./Dialog";
export type { DialogProps, DialogSize } from "./Dialog";

export { Tooltip } from "./Tooltip";
export type { TooltipProps, TooltipSide } from "./Tooltip";

/* ------------------------------------------------------------------ Forms */

export { Field, Input, Select, Switch, Textarea } from "./Field";
export type { FieldProps, InputProps, SelectOption, SelectProps, SwitchProps, TextareaProps } from "./Field";

export { Checkbox } from "./Checkbox";
export type { CheckboxProps } from "./Checkbox";

export { RadioGroup } from "./RadioGroup";
export type { ChoiceOption, RadioGroupProps } from "./RadioGroup";

export { SegmentedControl } from "./SegmentedControl";
export type { SegmentedControlProps } from "./SegmentedControl";

export { Slider } from "./Slider";
export type { SliderProps } from "./Slider";

/* --------------------------------------------- Navigation and disclosure */

export { Tabs } from "./Tabs";
export type { TabItem, TabsProps } from "./Tabs";

export { SubNav } from "./SubNav";
export type { SubNavItem, SubNavProps } from "./SubNav";

export { Breadcrumb } from "./Breadcrumb";
export type { BreadcrumbItem, BreadcrumbProps } from "./Breadcrumb";

export { TextLink } from "./TextLink";
export type { TextLinkProps } from "./TextLink";

export { ExternalLink } from "./ExternalLink";
export type { ExternalLinkProps } from "./ExternalLink";

export { Disclosure } from "./Disclosure";
export type { DisclosureProps } from "./Disclosure";

/* ------------------------------------------------------------------- Data */

export { Table } from "./Table";
export type { TableColumn, TableProps } from "./Table";

export { ScrollRegion } from "./ScrollRegion";
export type { ScrollRegionProps } from "./ScrollRegion";

export { DataRow, DefinitionList } from "./DefinitionList";
export type { DataRowProps, DefinitionListProps } from "./DefinitionList";

export { StatTile } from "./StatTile";
export type { StatTileProps } from "./StatTile";

/* ----------------------------------------------------------------- Motion */

export { Reveal } from "./Reveal";
export type { RevealProps } from "./Reveal";
export { RevealGroup } from "./Reveal";
export type { RevealGroupProps } from "./Reveal";

export { PageTransition, SharedElement, transitionName } from "./PageTransition";
export type { SharedElementProps } from "./PageTransition";
