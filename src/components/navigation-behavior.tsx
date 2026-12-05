"use client";

import { useEffect } from "react";

export function NavigationBehavior() {
  useEffect(()=>{
    const header = document.querySelector(".site-header");
    if (!header) return;
    const close = (inside?:Element) => {
      Array.from(header.querySelectorAll<HTMLDetailsElement>("details[open]")).reverse().forEach((details)=>{
        if (!inside || !details.contains(inside)) details.open = false;
      });
    };
    const click = (event:MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      if (event.target.closest(".site-header a")) close();
      else close(event.target);
    };
    const keydown = (event:KeyboardEvent) => {
      if (event.key!=="Escape") return;
      const active = event.target instanceof Element ? event.target.closest<HTMLDetailsElement>("details[open]") : null;
      if (active && header.contains(active)) {
        active.open=false;
        active.querySelector<HTMLElement>("summary")?.focus();
      }
    };
    document.addEventListener("click",click);
    document.addEventListener("keydown",keydown);
    return ()=>{
      document.removeEventListener("click",click);
      document.removeEventListener("keydown",keydown);
    };
  },[]);
  return null;
}
