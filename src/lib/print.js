// Print a generated PDF, then offer "Print again" in a toast (printers jam,
// the wrong one gets picked, the dialog gets cancelled...).
import { toast } from '../components/Toaster.jsx';

let frame = null;
let frameUrl = null;

const isTouch = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

function cleanup() {
  frame?.remove();
  frame = null;
  if (frameUrl) URL.revokeObjectURL(frameUrl);
  frameUrl = null;
}

/** Open the print dialog for a PDF blob. Phones open it in a new tab instead (their viewers print/share from there). */
function openPrintDialog(blob) {
  cleanup();
  frameUrl = URL.createObjectURL(blob);
  if (isTouch()) {
    // mobile browsers can't print a PDF from a hidden frame
    const w = window.open(frameUrl, '_blank');
    if (!w) window.location.assign(frameUrl);
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    frame = document.createElement('iframe');
    frame.className = 'print-frame';
    frame.title = 'Print preview';
    frame.setAttribute('aria-hidden', 'true');
    frame.onload = () => {
      // give the PDF viewer a moment to render before printing
      setTimeout(() => {
        try {
          frame.contentWindow.focus();
          frame.contentWindow.print();
        } catch {
          window.open(frameUrl, '_blank'); // blocked: let the browser's own viewer handle it
        }
        resolve();
      }, 250);
    };
    frame.src = frameUrl;
    document.body.appendChild(frame);
  });
}

/** Print a PDF and show "Print again" afterwards. label: e.g. "service history". */
export async function printPdf(blob, label = 'document') {
  await openPrintDialog(blob);
  toast(`Sent ${label} to print`, { label: 'Print again', run: () => printPdf(blob, label) }, { duration: 15000 });
}
