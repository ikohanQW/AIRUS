"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { utmKeys } from "@/config/lead-fields";

type Props = { metrikaId: string; gaId: string; nonce?: string };
type YandexCounter = { hit:(url:string)=>void; reachGoal:(name:string)=>void; destruct:()=>void };
type TrackerWindow = Window & {
  Ya?: {Metrika2?:new(options:Record<string,unknown>)=>YandexCounter};
  airusMetrika?: YandexCounter;
  gtag?: (...args: unknown[]) => void;
  dataLayer?: IArguments[];
};
const consentKey = "airus:analytics";

export function Analytics({ metrikaId, gaId, nonce }: Props) {
  const path = usePathname();
  const [consent, setConsent] = useState<"allow" | "deny" | null | undefined>(undefined);
  const [preferences, showPreferences] = useState(false);
  const [metrika, setMetrika] = useState(false);
  const [google, setGoogle] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    for (const key of utmKeys) {
      const value = params.get(key);
      if (value) sessionStorage.setItem("airus:" + key, value.slice(0, 180));
    }
    const saved = localStorage.getItem(consentKey);
    const frame = requestAnimationFrame(() => setConsent(saved === "allow" || saved === "deny" ? saved : null));
    const footer = document.getElementById("analytics-settings");
    const open = () => showPreferences(true);
    footer?.addEventListener("click", open);
    return () => { cancelAnimationFrame(frame); footer?.removeEventListener("click", open); };
  }, []);

  useEffect(() => {
    if (consent !== "allow") return;
    const analytics = window as TrackerWindow;
    if (metrika) analytics.airusMetrika?.hit(location.origin + path);
    if (google) analytics.gtag?.("event", "page_view", { page_location: location.origin + path, page_referrer: "" });
    const send = (name: string) => {
      if (metrika) analytics.airusMetrika?.reachGoal(name);
      if (google) analytics.gtag?.("event", name);
    };
    const conversion = () => send("lead_saved");
    const contactClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const anchor = event.target.closest("a");
      if (anchor?.protocol === "tel:") send("phone_click");
      else if (anchor?.dataset.event === "contact") send("contact_click");
    };
    addEventListener("airus:conversion", conversion);
    addEventListener("click", contactClick);
    return () => {
      removeEventListener("airus:conversion", conversion);
      removeEventListener("click", contactClick);
    };
  }, [path, consent, google, metrika, metrikaId]);

  function decide(value: "allow" | "deny") {
    localStorage.setItem(consentKey, value);
    setConsent(value);
    showPreferences(false);
    if (consent === "allow" && value === "deny") {
      (window as TrackerWindow).airusMetrika?.destruct();
      location.reload();
    }
  }

  if (!metrikaId && !gaId) return null;
  return <>
    {consent === "allow" && metrikaId && <Script nonce={nonce} src="https://mc.yandex.ru/metrika/tag.js" onReady={() => {
      const tracker = window as TrackerWindow;
      const Counter = tracker.Ya?.Metrika2;
      if (Counter) {
        tracker.airusMetrika ??= new Counter({ id:Number(metrikaId), defer:true, trackLinks:false, webvisor:false, clickmap:false, trackHash:false, sendTitle:false });
        setMetrika(true);
      }
    }} />}
    {consent === "allow" && gaId && <Script nonce={nonce} src={"https://www.googletagmanager.com/gtag/js?id=" + gaId} onReady={() => {
      const tracker = window as TrackerWindow;
      tracker.dataLayer ??= [];
      // gtag consumes the Arguments object in its data-layer queue.
      // eslint-disable-next-line prefer-rest-params
      tracker.gtag ??= function () { tracker.dataLayer?.push(arguments); };
      tracker.gtag("js", new Date());
      tracker.gtag("config", gaId, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false, page_location: location.origin + path, page_referrer: "" });
      setGoogle(true);
    }} />}
    {(consent === null || preferences) && <aside className="analytics-banner" aria-label="Настройки аналитики">
      <p>Разрешить аналитику посещений? Это помогает понять, какие разделы чаще открывают.</p>
      <button className="button" onClick={() => decide("allow")}>Разрешить</button>
      <button className="button secondary" onClick={() => decide("deny")}>Отключить</button>
    </aside>}
  </>;
}
