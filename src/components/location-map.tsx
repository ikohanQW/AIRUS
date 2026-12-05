"use client";

import { useState } from "react";

export function LocationMap({url}:{url:string}) {
  const [shown,setShown] = useState(false);
  return <div className="location-map">
    {shown ? <iframe title="Расположение компании на Яндекс Картах" src={url} loading="lazy" referrerPolicy="no-referrer" />
      : <button className="button secondary" onClick={()=>setShown(true)}>Показать карту</button>}
  </div>;
}
