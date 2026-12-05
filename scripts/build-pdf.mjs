import {mkdir,cp,copyFile,readdir,rm} from "node:fs/promises";
import {resolve,join} from "node:path";
const src=resolve("node_modules/pdfjs-dist"),out=resolve("public/vendor/pdfjs");
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
const legacy=join(src,"legacy/build");
for(const name of await readdir(legacy))if(name.endsWith(".mjs"))await copyFile(join(legacy,name),join(out,name));
for(const name of ["pdf.mjs","pdf.worker.mjs"])await copyFile(join(legacy,name),join(out,name));
for(const dir of ["cmaps","standard_fonts","wasm"]){try{await cp(join(src,dir),join(out,dir),{recursive:true});}catch(e){if(e.code!=="ENOENT")throw e;}}
await copyFile(join(src,"LICENSE"),join(out,"LICENSE.txt"));
console.log("PDF.js browser assets prepared.");
