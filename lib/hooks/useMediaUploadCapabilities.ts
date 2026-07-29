"use client";

import { useEffect, useState } from "react";
import {
  getUploadCapabilities,
} from "@/lib/media/client-upload";
import type { MediaUploadCapabilities } from "@/lib/media/capabilities";

const FAIL_CLOSED: MediaUploadCapabilities = {
  uploads: false,
  images: false,
  videos: false,
  pdf: false,
  gif: false,
  maxImageBytes: 6 * 1024 * 1024,
  maxVideoBytes: 80 * 1024 * 1024,
  reason: "در حال بررسی قابلیت‌های آپلود…",
};

export function useMediaUploadCapabilities() {
  const [capabilities, setCapabilities] =
    useState<MediaUploadCapabilities>(FAIL_CLOSED);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void getUploadCapabilities()
      .then((value) => {
        if (active) setCapabilities(value);
      })
      .catch(() => {
        if (active) {
          setCapabilities({
            ...FAIL_CLOSED,
            reason: "سرویس آپلود در دسترس نیست.",
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return { capabilities, loading };
}
