import { useMemo } from "react";
import { buildPyramid } from "./geometry/pyramid";
import { createStoneDepthMaterial, createStoneMaterial } from "./materials/stone";
import type { MayaDate } from "./maya/calendar";

export function CalendarPyramid({ today }: { today: MayaDate }) {
  const geometry = useMemo(() => buildPyramid(today.longCount), [today]);
  const material = useMemo(() => createStoneMaterial({ movingParts: true }), []);
  const depth = useMemo(createStoneDepthMaterial, []);
  return (
    <mesh geometry={geometry} material={material} customDepthMaterial={depth} castShadow receiveShadow frustumCulled={false} />
  );
}
