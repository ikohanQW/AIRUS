"use client";

import { Button as ButtonPrimitive } from "@base-ui/react/button";
import type { ComponentProps } from "react";

type Props = ComponentProps<typeof ButtonPrimitive> & { variant?: "default" | "outline" | "destructive" };

export function Button({ variant = "default", className = "", type = "button", ...props }: Props) {
  const modifier = variant === "outline" ? " secondary" : variant === "destructive" ? " danger" : "";
  return <ButtonPrimitive data-slot="button" className={"button" + modifier + " " + className} type={type} {...props} />;
}
