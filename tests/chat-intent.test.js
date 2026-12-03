import test from "node:test";
import assert from "node:assert/strict";
import "../public/chat-intent.js";
const {route}=globalThis.ZynoxChatIntent;
test("natural image commands bypass text",()=>{
 for(const prompt of ["Faz uma logo para Lopes","Você pode criar uma imagem?","Me manda um banner preto e dourado","Quero uma foto de perfil","Cria pra mim uma arte profissional","Logo da loja Lopes","Por favor, gere um logotipo"])assert.equal(route(prompt).mode,"image",prompt);
 assert.equal(route("Me manda um banner preto e dourado").format,"banner");
});
test("textual ideas, prompts and questions remain text",()=>{
 for(const prompt of ["Me dê ideias de logo","Crie um prompt para gerar uma imagem","Como fazer um banner?","Qual a melhor imagem?","Sugira nomes para uma loja","Oi"])assert.equal(route(prompt).mode,"ideas",prompt);
});
test("approval after visual discussion generates directly with context",()=>{
 const history=[{role:"user",content:"Quero ideias para a logo da Lopes, preta e dourada"},{role:"assistant",content:"Uma logo de luxo com um L dourado."}];
 for(const prompt of ["Faz aí","Faça do seu jeito","O","Somente a imagem","Como você faria"]) {
  const result=route(prompt,history);assert.equal(result.mode,"image",prompt);assert.equal(result.format,"avatar");assert.match(result.prompt,/Lopes/);
 }
 assert.equal(route("Sim",[{role:"user",content:"Vamos configurar o estoque?"}]).mode,"ideas");
 assert.equal(route("Uma montanha",[],"image","portrait").format,"portrait");
});
