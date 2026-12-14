import { vi } from "vitest";

function area() {
  const values: Record<string, unknown> = {};
  return {
    get: async () => structuredClone(values),
    set: async (data: Record<string, unknown>) => {
      Object.assign(values, structuredClone(data));
    },
    getKeys: async () => Object.keys(values),
    remove: async (keys: string[]) => {
      for (const key of keys) delete values[key];
    },
  };
}

vi.stubGlobal("chrome", {
  storage: { local: area(), session: area() },
  runtime: { sendMessage: vi.fn() },
});
