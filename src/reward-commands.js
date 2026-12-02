export const rewardCommands=[
 {name:"pontos",description:"Consultar seu saldo e nível de fidelidade"},
 {name:"recompensas",description:"Consultar recompensas disponíveis"},
 {name:"ranking",description:"Consultar ranking de fidelidade"},
 {name:"resgatar",description:"Resgatar uma recompensa com pontos"}
];
export async function registerRewardCommands({token,applicationId,guildId,request=fetch}){
 if(!token||!/^\d{17,22}$/.test(String(applicationId))||!/^\d{17,22}$/.test(String(guildId)))throw Error("Configuração do bot inválida.");
 const url="https://discord.com/api/v10/applications/"+applicationId+"/guilds/"+guildId+"/commands";
 const registered=[];
 for(const command of rewardCommands){
  const res=await request(url,{method:"POST",headers:{Authorization:"Bot "+token,"Content-Type":"application/json"},body:JSON.stringify(command),signal:AbortSignal.timeout(8000)});
  if(!res.ok)return {success:false,registered,failed:command.name,status:res.status};
  registered.push(command.name);
 }
 return {success:true,registered};
}
