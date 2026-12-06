/** Saves text as a file through the browser's normal download flow. */
export function downloadTextFile(filename: string, text: string, mimeType: string): void {
  // A byte-order mark makes Excel read UTF-8 CSV (names with accents) correctly.
  const blob = new Blob(["﻿", text], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  // Revoke after the click has been handled, so the download can start.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
