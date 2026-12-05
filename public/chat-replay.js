// Replay a request with only the context that preceded it, without losing the original thread.
(function(){
 function plan(rows,id,action){
  const at=rows.findIndex(r=>r.id===id);if(at<0)return null;
  const target=rows[at];let userAt=at;
  if(action==="regenerate"){
   if(target.role!=="assistant")return null;
   while(userAt>=0&&rows[userAt].role!=="user")userAt--;
  }else if(action!=="edit"||target.role!=="user")return null;
  if(userAt<0)return null;
  const request=rows[userAt],answer=action==="regenerate"?target:rows.slice(userAt+1).find(r=>r.role==="user"||r.role==="assistant");
  const kind=request.requestMode||(answer?.role==="assistant"&&answer.blob?"image":"ideas");
  return {prefix:rows.slice(0,userAt),message:request.content,attachment:request.attachment||null,document:request.document||null,mode:kind,format:request.requestFormat||answer?.format||"image",quality:request.requestQuality||answer?.quality||"quality",search:request.requestSearch===true,fileFormat:request.requestFileFormat||null,storeId:request.requestStoreId||null,agentKind:request.requestAgentKind||null,resolved:action==="regenerate"?request.requestPrompt||null:null};
 }
 globalThis.ZynoxChatReplay=Object.freeze({plan});
})();
