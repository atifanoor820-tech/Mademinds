import { strToU8, unzip, zipSync } from "fflate";
import { CODE_LIMITS, isWantedFile } from "./storeCode.js";

/** Zip file → [{ path, bytes }]. Files that will not be uploaded are listed without being unpacked. `inside` limits it to some paths. */
export function unpackZip(bytes, inside = () => true) {
  const left = [];
  let total = 0;
  let tooBig = "";
  return new Promise((resolve, reject) => {
    unzip(
      bytes,
      {
        filter: ({ name, originalSize }) => {
          if (!inside(name)) return false;
          if (!isWantedFile(name)) {
            left.push({ path: name, bytes: new Uint8Array() });
            return false;
          }
          total += originalSize;
          if (originalSize > CODE_LIMITS.fileBytes) tooBig ||= name;
          return !tooBig && total <= CODE_LIMITS.totalBytes * 2;
        },
      },
      (err, files) => {
        if (err) reject(new Error("This zip file could not be opened. Please make it again and retry."));
        else if (tooBig) reject(new Error(`"${tooBig}" is larger than ${CODE_LIMITS.fileBytes / 1024 / 1024} MB. Make it smaller, or link to it from another site.`));
        else if (total > CODE_LIMITS.totalBytes * 2) reject(new Error(`This zip is too large. The most is ${CODE_LIMITS.totalBytes / 1024 / 1024} MB.`));
        else resolve([...left, ...Object.entries(files).map(([path, b]) => ({ path, bytes: b }))]);
      },
    );
  });
}

/** Zip of a GitHub repository (everything is in one "repo-branch" folder) → the files of the folder that was linked. */
export async function unpackRepo(bytes, folder) {
  const files = await unpackZip(bytes, folder ? (name) => name.slice(name.indexOf("/") + 1).startsWith(`${folder}/`) : undefined);
  if (folder && !files.length) throw new Error(`There is no folder "${folder}" in this repository.`);
  return files;
}

/** Files a merchant picked: one zip, or the files themselves. */
export async function readPicked(fileList) {
  const picked = [...fileList];
  const read = async (f) => new Uint8Array(await f.arrayBuffer());
  if (picked.length === 1 && /\.zip$/i.test(picked[0].name)) return unpackZip(await read(picked[0]));
  if (picked.some((f) => /\.(zip|rar|7z)$/i.test(f.name))) throw new Error("Choose one .zip file, or only the files of your website.");
  return Promise.all(picked.map(async (f) => ({ path: f.webkitRelativePath || f.name, bytes: await read(f) })));
}

export const textFiles = (files) => Object.entries(files).map(([path, text]) => ({ path, bytes: strToU8(text) }));
export const zipText = (files) => zipSync(Object.fromEntries(textFiles(files).map((f) => [f.path, f.bytes])));

export function toBase64(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(out);
}
