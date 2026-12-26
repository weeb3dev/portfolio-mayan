import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat } from "three";
import { calendarRound, mayaDate } from "./calendar";

// Adapted from the Calendar Machine's bar-and-dot atlas. Use names for the signs
// rather than treating simplified decorative glyphs as a literal reading.
function numeral(ctx: CanvasRenderingContext2D, x: number, n: number) {
  if (n === 0) {
    ctx.beginPath();
    ctx.ellipse(x, 32, 20, 11, 0, 0, Math.PI * 2);
    ctx.lineWidth = 4;
    ctx.stroke();
    for (const offset of [-6, 0, 6]) ctx.fillRect(x + offset - 1.5, 26, 3, 12);
    return;
  }
  const dots = n % 5,
    bars = Math.floor(n / 5);
  let y = 32 - (bars + (dots ? 1 : 0) - 1) * 6;
  for (let i = 0; i < dots; i++) {
    ctx.beginPath();
    ctx.arc(x + (i - (dots - 1) / 2) * 11, y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (dots) y += 12;
  for (let i = 0; i < bars; i++) ctx.fillRect(x - 21, y + i * 12 - 3.5, 42, 7);
}

// A tiny one-channel strip, curved onto the sun in the sky shader.
export function inscription() {
  const width = 512,
    height = 64;
  const alpha = new Uint8Array(width * height);
  const texture = new DataTexture(alpha, width, height, RedFormat);
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  let previous = "";
  function refresh() {
    const today = mayaDate(new Date());
    const label = calendarRound(today);
    if (label === previous) return;
    previous = label;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = ctx.strokeStyle = "#fff";
    ctx.font = "bold 41px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label.toUpperCase(), width / 2, 34, 380);
    numeral(ctx, 32, today.number);
    numeral(ctx, width - 32, today.haabDay % 20);
    const data = ctx.getImageData(0, 0, width, height).data;
    for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3];
    texture.name = label;
    texture.needsUpdate = true;
  }
  return { texture, refresh };
}
