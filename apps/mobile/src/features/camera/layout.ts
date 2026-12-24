export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Room for the close button above the camera. */
const TOP = 56;
/** What stands on the table under a finished print: the film's name, the samples and two buttons. */
const BELOW_PRINT = 230;
const RIM = 20;
/** The top of the camera with the flash, and the part below its window with the buttons and the slot. */
export const HEAD = 62;
export const CHIN = 128;
/** Paper around the photo on a print. */
export const MARGIN = 14;
export const DEEP_MARGIN = 48;

/** Where the camera hangs and where a print comes to rest, in points from the top left. */
export function cameraLayout(screen: { width: number; height: number; top: number; bottom: number }) {
  const { width, height, top, bottom } = screen;
  // Some of the table stays in view below the camera, for the print to come out onto.
  const room = height - top - bottom - TOP - 90;
  const body = Math.min(width - 28, 400, room - HEAD - CHIN + RIM * 2);
  const view = body - RIM * 2;
  const camera: Box = {
    x: (width - body) / 2,
    y: top + TOP,
    width: body,
    height: HEAD + view + CHIN,
  };
  const print = Math.min(view, height - top - bottom - TOP - BELOW_PRINT - MARGIN - DEEP_MARGIN + MARGIN * 2);
  // The middle of the space between the close button and what stands below.
  const middle = top + TOP + (height - top - bottom - TOP - BELOW_PRINT) / 2;
  return { camera, view, rim: RIM, print, middle };
}

/** The photo on a print, for a photo of any allowed shape. Tall ones are made narrower to fit. */
export function printSize(print: number, ratio: number) {
  const inside = print - MARGIN * 2;
  const width = ratio < 1 ? inside * ratio : inside;
  const photo = { width, height: width / ratio };
  return { photo, width: photo.width + MARGIN * 2, height: photo.height + MARGIN + DEEP_MARGIN };
}
