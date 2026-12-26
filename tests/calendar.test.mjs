import assert from "node:assert/strict";
import test from "node:test";
import { calendarRound, mayaDate } from "../src/components/scene/maya/calendar.ts";

// Smithsonian NMAI, The Maya Calendar System, p. 9: https://maya.nmai.si.edu/resources
// We count days since creation, so the creation date itself is zero, not the
// previous era's closing 13.0.0.0.0 as inscribed on Quiriguá Stela C.
for (const [day, longCount, round] of [
  ["-003113-08-11", "0.0.0.0.0", "4 Ajaw  ·  8 Kumk’u"],
  ["2012-12-20", "12.19.19.17.19", "3 Kawak  ·  2 K’ank’in"],
  ["2012-12-21", "13.0.0.0.0", "4 Ajaw  ·  3 K’ank’in"],
]) {
  test(`Calendar Round and Long Count on ${day} (local date)`, () => {
    for (const time of ["00:00:00", "23:59:59"]) {
      const date = mayaDate(new Date(`${day}T${time}`));
      assert.equal(date.longCount.join("."), longCount);
      assert.equal(calendarRound(date), round);
    }
  });
}

test("the five days of Wayeb end at the seating of Pop", () => {
  const date = new Date(2012, 11, 21);
  date.setDate(date.getDate() + 97);
  for (let day = 0; day < 5; day++) {
    assert.ok(calendarRound(mayaDate(date)).endsWith(`${day} Wayeb`));
    date.setDate(date.getDate() + 1);
  }
  assert.ok(calendarRound(mayaDate(date)).endsWith("0 Pop"));
});

test("a Calendar Round repeats after 18,980 local days, not a Long Count", () => {
  const first = mayaDate(new Date(2012, 11, 21));
  const next = mayaDate(new Date(2012, 11, 21 + 18980));
  assert.equal(calendarRound(next), calendarRound(first));
  assert.equal(next.longCount.join("."), "13.2.12.13.0");
});
