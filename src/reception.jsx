import React,{useState,useEffect,useRef} from "react";
import {api,update} from "./shared";
import makeMatrix from "./qr.js";
const prefix="QueueLess:";
export function ArrivalPass({token}){
  if(!["Waiting","Called"].includes(token.status))return null;
  if(token.arrived)return <p className="tripResult">Arrival confirmed by reception</p>;
  const modules=makeMatrix(prefix+token.day+":"+token.code);
  const size=modules.length+8;
  const path=modules.flatMap((row,y)=>row.map((dark,x)=>dark?"M"+(x+4)+" "+(y+4)+"h1v1h-1z":"")).join("");
  return <details className="arrivalPass"><summary>Show QR pass for reception</summary><svg width="188" height="188" viewBox={"0 0 "+size+" "+size} role="img" aria-label={"Check-in QR code for "+token.code} shapeRendering="crispEdges"><rect width={size} height={size} fill="white"/><path d={path}/></svg><p>{token.day} · {token.code}</p></details>;
}
export function ReceptionTools({id,jwt,isDesk,day}){
  const [minutes,setMinutes]=useState(""),[code,setCode]=useState(""),[msg,setMsg]=useState(""),[camera,setCamera]=useState(false);
  const video=useRef(null);
  async function check(value){
    const match=/^QueueLess:(\d{4}-\d\d-\d\d):([A-Z]{2,8}-\d{3,})$/.exec(value.trim());
    const data=await api("/staff/doctors/"+id+"/checkin",{method:"POST",jwt,body:{day:match?match[1]:day,code:match?match[2]:value.trim()}});
    setMsg(data.code+" · Arrival confirmed");setCode("");update();
  }
  useEffect(()=>{
    if(!camera)return;
    let stopped=false,stream,timer;
    async function start(){
      try{
        if(!window.BarcodeDetector)throw new Error("Camera scanning is unavailable here. Use a USB scanner or enter the token code.");
        const reader=new BarcodeDetector({formats:["qr_code"]});
        stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"},audio:false});
        if(stopped){stream.getTracks().forEach(t=>t.stop());return;}
        video.current.srcObject=stream;await video.current.play();
        async function scan(){
          if(stopped)return;
          try{
            const [hit]=await reader.detect(video.current);
            if(stopped)return;
            if(hit){await check(hit.rawValue);setCamera(false);return;}
            timer=setTimeout(scan,250);
          }catch(e){if(!stopped){setMsg(e.message);setCamera(false);}}
        }
        scan();
      }catch(e){if(!stopped){setMsg(e.message);setCamera(false);}}
    }
    start();
    return ()=>{stopped=true;clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop());};
  },[camera,id,jwt,day]);
  return <div className="deskTools"><form onSubmit={async e=>{e.preventDefault();try{await api("/staff/doctors/"+id+"/delay",{method:"POST",jwt,body:{minutes}});setMsg(minutes==="0"?"Delay cleared":"Delay updated");update();}catch(e){setMsg(e.message);}}}>
    <label className="field">Doctor delay (minutes from now)<input type="number" min="0" max="480" required placeholder="0 to clear" value={minutes} onChange={e=>setMinutes(e.target.value)}/></label><button className="btn outline">Update delay</button></form>
    {isDesk&&<form onSubmit={async e=>{e.preventDefault();try{await check(code);}catch(e){setMsg(e.message);}}}><label className="field">Reception check-in<input required value={code} onChange={e=>setCode(e.target.value)} placeholder="Scan pass or enter token code"/></label><div className="actions"><button className="btn outline">Mark arrived</button><button type="button" className="textBtn" onClick={()=>setCamera(!camera)}>{camera?"Stop camera":"Scan with camera"}</button></div>
    {camera&&<video ref={video} muted playsInline/>}</form>}<p role="status">{msg}</p></div>;
}

