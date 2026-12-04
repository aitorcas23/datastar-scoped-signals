let fs = require("fs");
let zlib = require("zlib");
let esbuild = require("esbuild");

let builds = [
  {
    entryPoints: ["datastar-scoped-signals.js"],
    outfile: "dist/datastar-scoped-signals.js",
    bundle: true,
    format: "esm",
    external: ["datastar"],
  },
  {
    entryPoints: [`datastar-scoped-signals.js`],
    outfile: "dist/datastar-scoped-signals.min.js",
    bundle: true,
    minify: true,
    format: "esm",
    external: ["datastar"],
    plugins: [size("dist/datastar-scoped-signals.min.js")],
  },
];

builds.forEach(async (config) => {
  if (process.argv.includes("--watch")) {
    esbuild
      .context(config)
      .watch()
      .catch(() => process.exit(1));
  } else {
    esbuild.build(config).catch(() => process.exit(1));
  }
});

function size(file) {
  return {
    name: "size",
    setup(build) {
      build.onEnd(() => {
        let size = bytesToSize(zlib.brotliCompressSync(fs.readFileSync(file)).length);

        console.log("\x1b[32m%s\x1b[0m", `${file}: ${size}`);
      });
    },
  };
}

function bytesToSize(bytes) {
  const sizes = ["Bytes", "kB", "MB", "GB", "TB"];
  if (bytes === 0) return "n/a";
  const i = parseInt(Math.floor(Math.log(bytes) / Math.log(1024)), 10);
  if (i === 0) return `${bytes} ${sizes[i]}`;
  return `${(bytes / 1024 ** i).toFixed(1)} ${sizes[i]}`;
}
