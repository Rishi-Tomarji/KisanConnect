import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "kisanconnect-web",
    compatibilityDate: "2026-12-12",
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
    assets: {
      notFoundHandling: "single-page-application",
    },
  },
});
