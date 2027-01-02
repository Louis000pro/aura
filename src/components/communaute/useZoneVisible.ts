import { useEffect, useRef } from "react";

// Sur iOS, le clavier réduit la zone visible sans modifier 100dvh.
export function useZoneVisible<T extends HTMLElement>(actif = true) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const zone = ref.current;
    const vue = window.visualViewport;
    if (!actif || !zone || !vue) return;
    const ajuster = () => {
      if (vue.scale !== 1) return;
      zone.style.setProperty("--vy-visible", vue.height + "px");
      zone.style.setProperty("--vy-decalage", vue.offsetTop + "px");
      zone.style.setProperty("--vy-bas", window.innerHeight - vue.height > 100 ? "0px" : "env(safe-area-inset-bottom)");
    };
    ajuster();
    vue.addEventListener("resize", ajuster);
    vue.addEventListener("scroll", ajuster);
    return () => {
      vue.removeEventListener("resize", ajuster);
      vue.removeEventListener("scroll", ajuster);
      for (const nom of ["--vy-visible", "--vy-decalage", "--vy-bas"]) zone.style.removeProperty(nom);
    };
  }, [actif]);
  return ref;
}
