"use client";

import Image from "next/image";

import Link from "next/link";
import { useEffect, useState } from "react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import type { OnboardingState } from "@/lib/onboarding/answers";
import { SUPPLEMENTARY_PROFILE_API } from "@/lib/onboarding/navigation";
import { OnboardingForm } from "./OnboardingForm";
import "./onboarding.css";

type ProfileLoad = { state: OnboardingState } | { error: string };

export function OnboardingPanel({ mode, destination = null }: {
  mode: "registration" | "settings";
  destination?: string | null;
}) {
  const [profile, setProfile] = useState<ProfileLoad | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(SUPPLEMENTARY_PROFILE_API, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error("Profile unavailable");
        const state: OnboardingState = await response.json();
        if (!controller.signal.aborted) setProfile({ state });
      } catch {
        if (!controller.signal.aborted) setProfile({ error: "اطلاعات تکمیلی بارگذاری نشد." });
      }
    }
    const cancel = scheduleEffectTask(() => void load());
    return () => {
      cancel();
      controller.abort();
    };
  }, [attempt]);

  return (
    <div dir="rtl" className={`ravaaj-onboarding ${mode}`}>
      {mode === "registration" && (
        <header className="topbar wrap">
          <div className="brand"><Image unoptimized src="/onboarding/ravaj.webp" alt="" width={40} height={40} /><span>رواج</span></div>
          <span className="header-label">آشنایی با شما</span>
        </header>
      )}
      <div className={mode === "registration" ? "layout wrap" : undefined}>
        {profile && "state" in profile ? (
          mode === "registration" && profile.state.completed && destination
            ? <Link href={destination} className="button primary">ادامه به رواج</Link>
            : <OnboardingForm initial={profile.state} destination={destination} />
        ) : (
          <div className="form-card">
            {profile ? (
              <>
                <p role="alert">{profile.error}</p>
                <div className="result-actions">
                  <button type="button" className="button back" onClick={() => { setProfile(null); setAttempt(attempt + 1); }}>تلاش دوباره</button>
                  {destination && <Link className="button quiet" href={destination}>بعداً تکمیل می‌کنم</Link>}
                </div>
              </>
            ) : <p role="status">در حال بارگذاری فرم آشنایی…</p>}
          </div>
        )}
      </div>
    </div>
  );
}
