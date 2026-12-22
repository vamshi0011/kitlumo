importScripts("./qpdf.js");
self.onmessage = async ({ data: { file, repair, password } }) => {
  try {
    const q = await Module({
      noInitialRun: true,
      locateFile: () => new URL("./qpdf.wasm", location.href).href,
      print: () => {},
      printErr: () => {},
    });
    q.FS.writeFile("/in.pdf", new Uint8Array(await file.arrayBuffer()));
    const code = q.callMain([
      "/in.pdf",
      ...(repair
        ? []
        : [
            "--object-streams=generate",
            "--compress-streams=y",
            "--recompress-flate",
            "--compression-level=9",
          ]),
      ...(password ? ["--encrypt", password,
        Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2,"0")).join(""),
        "256", "--"] : []),
      "/out.pdf",
    ]);
    if (code !== 0 && code !== 3) throw Error();
    const buf = q.FS.readFile("/out.pdf");
    self.postMessage(buf, [buf.buffer]);
  } catch {
    self.postMessage(null);
  }
};
