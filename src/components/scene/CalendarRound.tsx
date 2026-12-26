import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  HAAB_PITCH,
  TZOLKIN_OFFSET,
  TZOLKIN_PITCH,
  buildDaySigns,
  buildHaab,
  buildNumbers,
  buildReader,
  buildTzolkinRim,
} from "./geometry/wheels";
import { createStoneMaterial } from "./materials/stone";
import { TZOLKIN_DAYS, type MayaDate } from "./maya/calendar";
import { stage } from "./stage";

const { smoothstep, damp, euclideanModulo } = THREE.MathUtils;
const SCALE = 1.12;
const VIEW_AZ = 0.6;
const DISTANCE = 12.5;
const BASE_Y = 7.4;
/** Days the wheels run through before settling on today. */
const WIND_UP_DAYS = 34;
const WIND_UP_SECONDS = 4.5;

const wrap = euclideanModulo;

/** Rests on each day, then steps one tooth like an escapement. */
function tick(d: number) {
  const whole = Math.floor(d);
  return whole + smoothstep(d - whole, 0.62, 1);
}

export function CalendarRound({ today, segments }: { today: MayaDate; segments: number }) {
  const haab = useRef<THREE.Mesh>(null);
  const rim = useRef<THREE.Mesh>(null);
  const signs = useRef<THREE.Mesh>(null);
  const numbers = useRef<THREE.Mesh>(null);
  const root = useRef<THREE.Group>(null);
  const run = useRef(0);
  const last = useRef(0);

  const parts = useMemo(() => {
    const month = { value: 0 };
    const sign = { value: 0 };
    const number = { value: 0 };
    return {
      month,
      sign,
      number,
      haab: { geometry: buildHaab(segments), material: createStoneMaterial({ active: month }) },
      rim: { geometry: buildTzolkinRim(segments), material: createStoneMaterial() },
      signs: { geometry: buildDaySigns(Math.round(segments * 0.7)), material: createStoneMaterial({ active: sign }) },
      numbers: { geometry: buildNumbers(Math.round(segments * 0.5)), material: createStoneMaterial({ active: number }) },
      reader: { geometry: buildReader(), material: createStoneMaterial({ reader: true }) },
    };
  }, [segments]);

  const tzolkinDay = useMemo(() => {
    let d = 0;
    while (d % 20 !== today.sign || (d % 13) + 1 !== today.number) d++;
    return d;
  }, [today]);

  useFrame(() => {
    const dt = Math.max(0, stage.time - last.current);
    last.current = stage.time;

    let offset = 0;
    if (!stage.still) {
      const wind = Math.min(1, stage.time / WIND_UP_SECONDS);
      offset -= WIND_UP_DAYS * Math.pow(1 - wind, 3);
      // Held on today in the first screen; past it, scrolling and time carry the calendar forward.
      if (stage.s < 0.25) run.current = damp(run.current, 0, 1.6, dt);
      else run.current += dt * 0.45 * smoothstep(stage.s, 0.4, 1.3);
      offset += tick(run.current) + smoothstep(stage.s, 0.1, 2.2) * 16;
    }

    // Rises with the temple, so the date column stays clear of the roof.
    if (root.current) root.current.position.y = BASE_Y + smoothstep(stage.open, 0, 0.8) * 3.1;

    const haabDay = today.haabDay + offset;
    const signDay = today.sign + offset;
    const numberDay = today.number - 1 + offset;
    if (haab.current) haab.current.rotation.z = haabDay * HAAB_PITCH;
    if (rim.current) rim.current.rotation.z = ((tzolkinDay + offset) % TZOLKIN_DAYS) * TZOLKIN_PITCH;
    if (signs.current) signs.current.rotation.z = (signDay * Math.PI * 2) / 20;
    if (numbers.current) numbers.current.rotation.z = (numberDay * Math.PI * 2) / 13;
    parts.month.value = Math.min(18, Math.floor(wrap(haabDay, 365) / 20)) / 19;
    parts.sign.value = wrap(Math.round(signDay), 20) / 20;
    parts.number.value = wrap(Math.round(numberDay), 13) / 13;
  });

  return (
    <group
      ref={root}
      position={[-Math.sin(VIEW_AZ) * DISTANCE, BASE_Y, -Math.cos(VIEW_AZ) * DISTANCE]}
      rotation-y={VIEW_AZ - 0.1}
      scale={SCALE}
    >
      <mesh ref={haab} {...parts.haab} />
      <mesh {...parts.reader} />
      <group position-y={TZOLKIN_OFFSET}>
        <mesh ref={rim} {...parts.rim} />
        <mesh ref={signs} {...parts.signs} position-z={0.06} />
        <mesh ref={numbers} {...parts.numbers} position-z={0.08} />
      </group>
    </group>
  );
}
