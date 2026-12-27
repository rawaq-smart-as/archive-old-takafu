import { expect, it } from "vitest";

import { googleWorksOn } from "@/components/masarat/host";

it("offers Google sign-in only on addresses Lovable serves", () => {
  expect(googleWorksOn("id-preview--abc.lovable.app")).toBe(true);
  expect(googleWorksOn("localhost")).toBe(true);
  expect(googleWorksOn("takafu-alforas-as.vercel.app")).toBe(false);
  expect(googleWorksOn("notlovable.app")).toBe(false);
});
