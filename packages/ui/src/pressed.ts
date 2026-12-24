let listener: () => void = () => {};

/** Called whenever one of this package's buttons or switches is pressed, so that the app can make a sound. */
export function onControlPressed(next: () => void): void {
  listener = next;
}

export const controlPressed = () => listener();
