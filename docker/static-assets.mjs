// Build-only optimization in the isolated export stage. Preserve the checked-in originals.
import {readFile,writeFile,readdir,stat} from "node:fs/promises";
import sharp from "sharp";
const dir="public/images/";
for (const file of await readdir(dir,{recursive:true})) {
  const path=dir+file;
  if (!/\.(jpg|jpeg|png)$/i.test(path) || (await stat(path)).size<160000) continue;
  const input=await readFile(path);
  const pipeline=sharp(input).rotate().resize({width:1800,height:1440,fit:"inside",withoutEnlargement:true});
  const output=await (/\.png$/i.test(path)?pipeline.png({palette:true,quality:85}):pipeline.jpeg({quality:82,mozjpeg:true})).toBuffer();
  if (output.length<input.length) await writeFile(path,output);
}
