/** Shows a short message in the corner of the screen (see Toaster). type: "success" | "error" | "info". */
export function toast(message, type = "success") {
  if (message) window.dispatchEvent(new CustomEvent("campus360:toast", { detail: { message, type } }));
}
