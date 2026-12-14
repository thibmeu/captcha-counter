import { defineConfig } from "vite";
import chrome from "./manifest.json" with { type: "json" };
import firefox from "./manifest.firefox.json" with { type: "json" };

export default defineConfig(({ mode }) => ({
  build: {
    outDir: `dist/${mode}`,
    rolldownOptions: {
      input: {
        popup: "src/popup/index.html",
        options: "src/options/index.html",
        background: "src/background/index.ts",
        content: "src/content/index.ts",
      },
      output: { entryFileNames: "[name].js" },
    },
  },
  plugins: [
    {
      name: "manifest",
      generateBundle() {
        this.emitFile({
          type: "asset",
          fileName: "manifest.json",
          source: JSON.stringify(mode === "firefox" ? firefox : chrome),
        });
      },
    },
  ],
}));
