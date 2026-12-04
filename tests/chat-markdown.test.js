import test from "node:test";import assert from "node:assert/strict";import "../public/chat-markdown.js";
const {parse,inline,render}=globalThis.ZynoxChatMarkdown;
test("supports headings, emphasis, lists, tables and code",()=>{
 const a=parse("# Título\n\n**Negrito** e *itálico*.\n\n- Um\n- Dois\n\n| Nome | Valor |\n| --- | ---: |\n| A | 10 |\n\n"+String.fromCharCode(96).repeat(3)+"js\nconst x = 1;\n"+String.fromCharCode(96).repeat(3));
 assert.deepEqual(a.map(x=>x.type),["heading","paragraph","list","table","codeblock"]);
 assert.equal(a[1].children[0].type,"strong");assert.equal(a[3].align[1],"right");assert.equal(a[4].text,"const x = 1;");
});
test("raw HTML stays text and unsafe URLs never become links",()=>{
 assert.deepEqual(inline("<img src=x onerror=alert(1)>"),[{type:"text",text:"<img src=x onerror=alert(1)>"}]);
 assert.equal(inline("[click](javascript:alert%281%29)")[0].type,"text");
 assert.equal(inline("[link](https://example.com)")[0].type,"link");
 assert.equal(inline("![tracking](https://example.com/pixel)")[0].type,"text");
});
test("partial streaming code and malformed tables remain readable",()=>{assert.equal(parse(String.fromCharCode(96).repeat(3)+"js\nhello")[0].text,"hello");assert.equal(parse("| a | b |\n| --- |")[0].type,"paragraph");});
test("renderer uses text nodes, not HTML injection",()=>{
 class E{constructor(tag,doc){this.tag=tag;this.ownerDocument=doc;this.children=[];this.style={};}append(...x){this.children.push(...x);}replaceChildren(...x){this.children=x;}addEventListener(){}set textContent(x){this.children=[x];}set innerHTML(x){throw Error("HTML injection");}}
 const doc={createElement:t=>new E(t,doc),createDocumentFragment:()=>new E("fragment",doc),createTextNode:x=>x};const root=new E("root",doc);
 render(root,"**Texto** <script>alert(1)</script>");assert.equal(root.children[0].children[0].children[0].tag,"strong");assert.match(root.children[0].children[0].children[1],/<script>/);
});
