import { readFileSync, writeFileSync } from "node:fs";
const read = (file) => readFileSync(file, "utf8");
const credits = ["three", "lucide"]
  .map((name) => name + "\n" + read("node_modules/" + name + "/LICENSE"))
  .join("\n");
const html = read("dist/index.html")
  .replace(
    /href="\.\/(assets\/[^"]+\.svg)"/,
    (_, file) =>
      'href="data:image/svg+xml;base64,' +
      readFileSync("dist/" + file).toString("base64") +
      '"',
  )
  .replace(
    /<script type="module" crossorigin src="\.\/(assets\/[^"]+\.js)"><\/script>/,
    (_, file) =>
      '<script type="module">' +
      read("dist/" + file).replaceAll("</script", "<\\/script") +
      "</script>",
  )
  .replace(
    /<link rel="stylesheet" crossorigin href="\.\/(assets\/[^"]+\.css)">/,
    (_, file) => "<style>" + read("dist/" + file) + "</style>",
  )
  .replace("</body>", () => "<!--\n" + credits + "\n-->\n</body>");
if (html.includes("./assets/") || html.includes("<script src="))
  throw Error("Missing embedded assets");
writeFileSync("dist/SunnyBay.html", html);
