import { useEffect, useState } from "react";
import axios from "axios";
import STATIC_PREVIEWS from "@/templatePreviews.json";

// Demo videos shown on public pages. The bundled templatePreviews.json is the
// baseline; a demo an admin assigns to a template (Admin → Templates → Demo
// video) overrides it. Fetched once per page load and shared by all callers.
const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || "http://localhost:8001";
const absolute = (url) => (url && url.startsWith("/") ? `${BACKEND_URL}${url}` : url || undefined);

let overridesPromise = null;
const loadOverrides = () => {
  if (!overridesPromise) {
    overridesPromise = axios.get(`${BACKEND_URL}/api/template-demos`, { timeout: 8000 })
      .then((r) => Object.fromEntries(Object.entries(r.data || {}).map(([id, demo]) => [id, { video: absolute(demo.video), poster: absolute(demo.poster) }])))
      .catch(() => ({}));
  }
  return overridesPromise;
};

/** Map of template id → { video, poster, duration? }. Starts as the bundled set. */
export function useTemplatePreviews() {
  const [previews, setPreviews] = useState(STATIC_PREVIEWS);
  useEffect(() => {
    let live = true;
    loadOverrides().then((overrides) => {
      if (!live || !Object.keys(overrides).length) return;
      const merged = { ...STATIC_PREVIEWS };
      for (const [id, demo] of Object.entries(overrides)) merged[id] = { ...STATIC_PREVIEWS[id], ...demo, poster: demo.poster || undefined };
      setPreviews(merged);
    });
    return () => { live = false; };
  }, []);
  return previews;
}
