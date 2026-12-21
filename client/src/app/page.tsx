import { existsSync } from "node:fs";
import { join } from "node:path";
import { HomeClient } from "@/components/home-client";

/** Drop step-1 ... step-4 (.png, .webp, .jpg) into public/chip/ and they replace the placeholder pictures. */
function findStepImages(): Array<string | null> {
  return [1, 2, 3, 4].map((n) => {
    for (const ext of ["png", "webp", "jpg", "jpeg"]) {
      if (existsSync(join(process.cwd(), "public", "chip", `step-${n}.${ext}`))) return `/chip/step-${n}.${ext}`;
    }
    return null;
  });
}

export const dynamic = "force-dynamic";

export default function Page() {
  return <HomeClient stepImages={findStepImages()} />;
}
