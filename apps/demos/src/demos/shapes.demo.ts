import { fileURLToPath } from "node:url";
import { PLAYBACK_100X, type Recorder } from "../recorder.ts";

const tray = fileURLToPath(new URL("../../fixtures/tray.stl", import.meta.url));

/**
 * The objects list's rows, by place: the drawing made from the model comes
 * before the model, its levels (here only the floor) before its outline.
 */
const DRAWING = "object-1";
const FLOOR = "object-1-1";
const OUTLINE = "object-1-2";

/**
 * V7 (PRD-0013): only the wavy rim of a tray machined in 3D, within shapes
 * made from the model (ADR-0094, ADR-0099), and its floor and outside cut
 * with a pocket and a profile.
 */
export default async function shapes(r: Recorder) {
  await r.openWorkspace();
  await r.click("view-orbit");
  await r.hold(0.5);

  // The stock first, then the tray (140 × 100 × 18 mm) fitted to it with the
  // 10 mm border, before its drawings, which don't follow it. The stock is
  // thicker than the tray, so only the profile, with its tabs, cuts it free.
  await r.click("tab-properties");
  await r.type("stock-width", "160");
  await r.type("stock-height", "120");
  await r.type("stock-thickness", "20");
  await r.chooseFile("ribbon-import-model", tray);
  await r.waitForWork("model-width");
  await r.hold(1);
  await r.click("fit-model");
  await r.click("fit-stock");
  await r.click("tab-operations");
  await r.hold(0.5);

  // The floor and the outline, as shapes.
  await r.click("model-drawings", { waitFor: "selection" });
  await r.expectSelected(2);
  await r.click(`${DRAWING}-expand`);
  await r.expectText(FLOOR, /^Z -10 mm$/);
  await r.expectText(OUTLINE, /^Outline$/);
  await r.hold(1.5);

  // Finishing covers the whole tray at first, its flat floor included.
  await r.click("add-relief_finish", { waitFor: "job-time" });
  await r.hold(4);

  // The rim is what lies between the outline and the floor. An edit takes
  // `job-time` away at once, so it only shows again with the new toolpath.
  await r.click(OUTLINE);
  await r.expectSelected(1);
  await r.clickIn(FLOOR, [60, 10], { shift: true });
  await r.expectSelected(2);
  await r.hold(0.5);
  await r.select("relief-finish-boundary", "Selected shapes", { waitFor: "job-time" });
  // The moment the video is for: give it time.
  await r.hold(5);
  r.poster();
  await r.click("close-operation");

  // Roughing within the same shapes, still selected.
  await r.click("add-relief_rough", { waitFor: "job-time" });
  await r.select("relief-rough-boundary", "Selected shapes", { waitFor: "job-time" });
  await r.click("close-operation");
  await r.hold(0.5);

  // The floor with a pocket, the outside with a profile and holding tabs.
  await r.click(FLOOR);
  await r.expectSelected(1);
  await r.click("add-pocket", { waitFor: "job-time" });
  await r.type("pocket-depth", "10", { waitFor: "job-time" });
  await r.click("close-operation");
  await r.click(OUTLINE);
  await r.expectSelected(1);
  await r.click("add-profile", { waitFor: "job-time" });
  await r.click("profile-tabs", { waitFor: "job-time" });
  await r.click("close-operation");

  // Finishing goes after roughing and the pocket: its handle takes the arrow keys.
  await r.click("operation-1-reorder");
  for (let i = 0; i < 2; i++) {
    await r.page.keyboard.press("ArrowDown");
    await r.hold(0.6);
  }
  const third = await (await r.anchor("operation-3-reorder")).getAttribute("aria-label");
  if (!third?.includes("3D finish 1")) {
    throw new Error(`Demo "shapes": finishing isn't third in the cutting order: ${third}`);
  }
  await r.expectNoWarnings();
  await r.hold(1.5);

  // The tray carved in the simulation, the camera orbiting meanwhile.
  // Ready to play, not just open: until then it says it is still simulating.
  await r.click("simulate", { waitFor: "playback-ready" });
  await r.click("view-orbit");
  await r.click("show-toolpaths");
  // Its scrolling lines take the eye off the stock, and most of the video's size.
  await r.click("show-program");
  await r.select("playback-speed", "100×");
  const length = Number(await (await r.anchor("playback-position")).getAttribute("max"));
  await r.click("play");
  const view = await r.moveTo("simulation", 0.5);
  await r.moveToPoint(view.x + view.width * 0.35, view.y + view.height * 0.6, 0.3);
  await r.drag(200, 0, length / PLAYBACK_100X);
  await r.hold(0.5);
  // Then closer, to the rim.
  await r.wheel(-6, 1.5);
  await r.hold(2);
}
