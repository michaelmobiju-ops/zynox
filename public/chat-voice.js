// Native browser speech capabilities; no additional audio API or server storage.
(function(){
 function spokenText(value){
  return String(value??"").slice(0,8000).replace(/`{3,}[\s\S]*?(?:`{3,}|$)/g," Trecho de código disponível no chat. ").replace(/!?\[([^\]]+)\]\([^)]+\)/g,"$1").replace(/https?:\/\/\S+/g," link ").replace(/^ {0,3}(?:#{1,6}|[-+*>])\s+/gm,"").replace(/[*_~`|]/g," ").replace(/\s+/g," ").trim();
 }
 function create(host=globalThis,callbacks={}){
  const Recognition=host.SpeechRecognition||host.webkitSpeechRecognition;
  const synth=host.speechSynthesis,Utterance=host.SpeechSynthesisUtterance;
  let session=null,utterance=null;
  const supported={input:typeof Recognition==="function",output:!!synth&&typeof Utterance==="function"};
  function stopSpeaking(){if(utterance){utterance=null;try{synth.cancel();}catch{}callbacks.speaking?.(false);}}
  function stopListening(discard=false){
   if(!session)return;
   const r=session;
   if(discard){session=null;callbacks.listening?.(false);try{r.abort();}catch{}}
   else{try{r.stop();}catch{session=null;callbacks.listening?.(false);}}
  }
  function startListening(){
   if(!supported.input||session)return false;
   stopSpeaking();
   const r=new Recognition();r.lang="pt-BR";r.interimResults=true;r.continuous=false;r.maxAlternatives=1;
   session=r;let finalText="";
   r.onresult=e=>{if(session!==r)return;let partial="";for(let i=0;i<e.results.length;i++){const result=e.results[i],text=result[0]?.transcript||"";if(result.isFinal)partial+=text+" ";}finalText=partial.trim();const preview=Array.from(e.results).filter(x=>!x.isFinal).map(x=>x[0]?.transcript||"").join(" ");callbacks.preview?.([finalText,preview].filter(Boolean).join(" "));};
   r.onerror=e=>{if(session!==r)return;session=null;callbacks.listening?.(false);if(e.error!=="aborted")callbacks.error?.(e.error==="not-allowed"||e.error==="service-not-allowed"?"Permita o microfone ou use o teclado.":e.error==="no-speech"?"Nenhuma fala detectada. Tente novamente.":"Ditado indisponível neste navegador.");};
   r.onend=()=>{if(session!==r)return;session=null;callbacks.listening?.(false);if(finalText)callbacks.transcript?.(finalText);else callbacks.preview?.("");};
   try{r.start();callbacks.listening?.(true);return true;}catch{session=null;callbacks.listening?.(false);callbacks.error?.("Não foi possível iniciar o microfone.");return false;}
  }
  function speak(value){
   if(!supported.output)return false;
   const text=spokenText(value);if(!text)return false;
   stopListening(true);stopSpeaking();
   const u=new Utterance(text);u.lang="pt-BR";u.rate=1;
   const voices=synth.getVoices?.()||[];const voice=voices.find(v=>/^pt[-_]BR$/i.test(v.lang)&&v.localService)||voices.find(v=>/^pt[-_]BR$/i.test(v.lang))||voices.find(v=>/^pt/i.test(v.lang));
   if(voice)u.voice=voice;
   utterance=u;
   const finish=()=>{if(utterance===u){utterance=null;callbacks.speaking?.(false);}};
   u.onend=finish;u.onerror=e=>{if(utterance!==u)return;finish();if(e.error!=="canceled"&&e.error!=="interrupted")callbacks.error?.("Não foi possível reproduzir a voz.");};
   try{synth.speak(u);callbacks.speaking?.(true);return true;}catch{finish();callbacks.error?.("Não foi possível reproduzir a voz.");return false;}
  }
  return {supported,startListening,stopListening,speak,stopSpeaking,dispose(){stopListening(true);stopSpeaking();}};
 }
 globalThis.ZynoxChatVoice=Object.freeze({create,spokenText});
})();
