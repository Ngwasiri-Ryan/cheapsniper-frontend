/**
 * Splits the live view's answer (multipart/x-mixed-replace) into pictures. Read by hand, and
 * not by an <img>, so that a picture that has stopped arriving can be told from a still one.
 */

const END_OF_HEADERS = [13, 10, 13, 10];

function indexOfEnd(bytes: Uint8Array): number {
  for (let at = 0; at + 3 < bytes.length; at += 1) {
    if (END_OF_HEADERS.every((byte, i) => bytes[at + i] === byte)) return at;
  }
  return -1;
}

export function splitter(onPicture: (jpeg: Uint8Array<ArrayBuffer>) => void) {
  let held = new Uint8Array(0);
  return (chunk: Uint8Array) => {
    const joined = new Uint8Array(held.length + chunk.length);
    joined.set(held);
    joined.set(chunk, held.length);
    held = joined;
    for (;;) {
      const headers = indexOfEnd(held);
      if (headers < 0) return;
      const length = /content-length:\s*(\d+)/i.exec(
        new TextDecoder().decode(held.subarray(0, headers))
      );
      if (!length) throw new Error('not a picture stream');
      const start = headers + 4;
      const end = start + Number(length[1]);
      if (held.length < end) return;
      onPicture(held.slice(start, end));
      // What follows a picture is a line break, then the next part.
      held = held.slice(Math.min(end + 2, held.length));
    }
  };
}
