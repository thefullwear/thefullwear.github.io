import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://thefullwear.com",
  output: "static",
  trailingSlash: "always",
  devToolbar: { enabled: false },
});
