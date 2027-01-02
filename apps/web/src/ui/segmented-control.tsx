// Derived styling. See THIRD_PARTY_NOTICES.md.

import type { JSX, ReactNode } from "react";
import {
  SegmentedControl as SegmentedControlPrimitive,
  SegmentedControlIndicator as SegmentedControlIndicatorPrimitive,
  SegmentedControlItem as SegmentedControlItemPrimitive,
} from "@ui-sdk/react/segmented-control";
import type {
  SegmentedControlItemProps,
  SegmentedControlItemState,
  SegmentedControlIndicatorState,
  SegmentedControlOptions,
  SegmentedControlState,
} from "@ui-sdk/react/segmented-control";
import type { PartProps } from "@ui-sdk/react/primitive";
import { clsx as cn } from "cn/lite";

// The wrappers merge static classes, so callers pass class strings, not render functions.
type ClassProps<Tag extends keyof JSX.IntrinsicElements, State> = Omit<
  PartProps<Tag, State>,
  "className" | "children"
> & {
  children?: ReactNode;
  className?: string;
};

type RootProps<T extends string = string> = Omit<
  ClassProps<"div", SegmentedControlState>,
  "defaultValue" | "onChange" | "onSelect"
> &
  SegmentedControlOptions<T>;

type ItemProps = Omit<ClassProps<"button", SegmentedControlItemState>, "value" | "onSelect"> &
  SegmentedControlItemProps;

type IndicatorProps = ClassProps<"span", SegmentedControlIndicatorState>;

function SegmentedControlRoot<T extends string>({ className, ...props }: RootProps<T>) {
  return (
    <SegmentedControlPrimitive
      className={cn(
        "relative isolate grid auto-cols-fr grid-flow-col gap-1 rounded-10 bg-bg-weak-50 p-1",
        className,
      )}
      {...props}
    />
  );
}

function SegmentedControlIndicator({ className, ...props }: IndicatorProps) {
  return (
    <SegmentedControlIndicatorPrimitive
      className={cn(
        // floating bg: the CSS variables measure the checked item inside this track
        "absolute top-0 left-0 -z-10 rounded-md bg-bg-white-0 shadow-toggle-switch",
        "h-[var(--segmented-control-indicator-height)] w-[var(--segmented-control-indicator-width)]",
        "translate-x-[var(--segmented-control-indicator-left)] translate-y-[var(--segmented-control-indicator-top)]",
        "transition-[transform,translate,width,height] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
        // no slide-in on the first placement
        "data-[activation-direction=none]:transition-none",
        className,
      )}
      {...props}
    />
  );
}

function SegmentedControlItem({ className, ...props }: ItemProps) {
  return (
    <SegmentedControlItemPrimitive
      className={cn(
        // base; z-10 lifts the label above the indicator
        "relative z-10 flex h-7 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-label-sm text-text-sub-600 outline-none pointer-coarse:before:absolute pointer-coarse:before:top-1/2 pointer-coarse:before:left-1/2 pointer-coarse:before:size-full pointer-coarse:before:min-h-11 pointer-coarse:before:min-w-11 pointer-coarse:before:-translate-x-1/2 pointer-coarse:before:-translate-y-1/2 pointer-coarse:before:content-['']",
        "transition-colors duration-200 ease-out motion-reduce:transition-none",
        "focus:outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary-base",
        "data-checked:text-text-strong-950",
        className,
      )}
      {...props}
    />
  );
}

export const SegmentedControl = {
  Root: SegmentedControlRoot,
  Indicator: SegmentedControlIndicator,
  Item: SegmentedControlItem,
};
