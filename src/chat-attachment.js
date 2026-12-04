export const maxAttachmentBytes=2*1024*1024;
export function parseAttachment(value){
 if(typeof value!=="string"||value.length>Math.ceil(maxAttachmentBytes/3)*4+30)return null;
 const m=/^data:(image\/(?:jpeg|png));base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
 if(!m)return null;
 try{
 const bytes=Uint8Array.from(atob(m[2]),c=>c.charCodeAt(0));if(bytes.length>maxAttachmentBytes)return null;
 const jpeg=bytes.length>=4&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes.at(-2)===255&&bytes.at(-1)===217;
 const png=bytes.length>=24&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);
 if(m[1]==="image/jpeg"?!jpeg:!png)return null;
 return {data:value,bytes,mime:m[1]};
 }catch{return null;}
}
export async function readChatBody(request,limit=2820000){
 if(Number(request.headers.get("content-length"))>limit)throw new RangeError("body too large");
 const reader=request.body?.getReader();if(!reader)throw Error("empty body");
 const decoder=new TextDecoder();let total=0,raw="";
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>limit){await reader.cancel();throw new RangeError("body too large");}raw+=decoder.decode(value,{stream:true});}return raw+decoder.decode();}finally{reader.releaseLock();}
}
export function visionMessage(prompt,attachment){
 return {role:"user",content:[{type:"text",text:prompt},{type:"image_url",image_url:{url:attachment.data}}]};
}
