"use client";

import { useEffect } from "react";

/** First-party article telemetry: starts only after five visible seconds, never during SSR. */
export function ArticleReadingTracker({articleId}:{articleId:string}) {
  useEffect(()=>{
    if(navigator.webdriver)return; // Headless browser automation must not create audience metrics.
    const url=`/api/blog/analytics/${encodeURIComponent(articleId)}`;
    let active=true,recorded=false,inFlight=false,visibleMs=0,last=performance.now();
    let maxDepth=0,lastProgress=0,clicked=0;
    const startedAt=performance.now();
    const body=document.querySelector<HTMLElement>("[data-article-reading-body]");
    const shell=document.querySelector<HTMLElement>("[data-article-reading-shell]");
    function depth() {
      if(!body)return 0;
      const rect=body.getBoundingClientRect();
      if(rect.height<1)return 0;
      return Math.max(0,Math.min(100,Math.round(100*(window.innerHeight-rect.top)/rect.height)));
    }
    function refreshDepth(){maxDepth=Math.max(maxDepth,depth());}
    function seconds(){return Math.min(1800,Math.floor(visibleMs/1000));}
    function send(kind:"progress"|"internal_click",beacon=false){
      if(!recorded)return;
      const payload=kind==="internal_click"?{kind}:{kind,seconds:seconds(),depth:maxDepth,completed:maxDepth>=90&&seconds()>=15};
      const body=JSON.stringify(payload);
      if(beacon&&typeof navigator.sendBeacon==="function"){
        if(navigator.sendBeacon(url,new Blob([body],{type:"application/json"})))return;
      }
      void fetch(url,{method:"POST",credentials:"same-origin",keepalive:beacon,headers:{"Content-Type":"application/json"},body}).catch(()=>{});
    }
    const tick=()=>{
      const now=performance.now();
      if(document.visibilityState==="visible")visibleMs+=Math.min(1500,Math.max(0,now-last));
      last=now;
      if(!active)return;
      refreshDepth();
      if(!recorded && !inFlight && visibleMs>=5000){
        inFlight=true;
        void fetch(url,{
          method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({kind:"view",referrer:document.referrer.slice(0,800)}),
        }).then(r=>{if(active && r.ok){recorded=true;lastProgress=performance.now();}})
          .catch(()=>{}).finally(()=>{inFlight=false;});
      }else if(recorded && now-lastProgress>20_000){
        send("progress");lastProgress=now;
      }
    };
    const onVisibility=()=>{tick();if(document.visibilityState==="hidden")send("progress",true);};
    const onScroll=()=>refreshDepth();
    const onClick=(event:MouseEvent)=>{
      if(!recorded || !shell)return;
      const target=event.target;
      if(!(target instanceof Element))return;
      const link=target.closest("a[href]");
      if(!link || !shell.contains(link) || clicked>=10)return;
      try{
        const dest=new URL(link.getAttribute("href")||"",location.href);
        if(dest.origin===location.origin && dest.pathname.startsWith("/") && !dest.pathname.startsWith("//")){clicked++;send("internal_click",true);}
      }catch{/* Ignore malformed URLs. */}
    };
    const onPageHide=()=>{tick();send("progress",true);};
    const timer=window.setInterval(tick,1000);
    window.addEventListener("scroll",onScroll,{passive:true});
    window.addEventListener("pagehide",onPageHide);
    document.addEventListener("visibilitychange",onVisibility);
    shell?.addEventListener("click",onClick);
    return()=>{
      active=false;window.clearInterval(timer);
      window.removeEventListener("scroll",onScroll);
      window.removeEventListener("pagehide",onPageHide);
      document.removeEventListener("visibilitychange",onVisibility);
      shell?.removeEventListener("click",onClick);
      // Do not send from cleanup: StrictMode remounts must not invent engagement.
      void startedAt;
    };
  },[articleId]);
  return null;
}
