import React,{useState,useEffect,useRef} from "react";
import {api} from "./shared";
import {departure} from "./directory-model.js";

export function Locate({onLocate}) {
  const [message,setMessage]=useState("");
  function locate(){
    if(!navigator.geolocation){setMessage("Location is unavailable. Enter a town or PIN code.");return;}
    setMessage("Finding your location…");
    navigator.geolocation.getCurrentPosition(p=>{
      onLocate([p.coords.latitude,p.coords.longitude]);setMessage("Current location selected.");
    },()=>setMessage("Location unavailable. Enter a town or PIN code."),{timeout:10000,maximumAge:60000});
  }
  return <div><button type="button" className="btn outline" onClick={locate}>Use my location</button> <small role="status">{message}</small></div>;
}
export function Trip({id,address,origin="",wait,estimatedAt,arrived=false}){
  const [start,setStart]=useState(origin),[minutes,setMinutes]=useState(""),[buffer,setBuffer]=useState("10"),
    [manualWait,setWait]=useState(""),[asOf,setAsOf]=useState(Date.now),[status,setStatus]=useState(""),[time,setTime]=useState(Date.now);
  const version=useRef(0);
  useEffect(()=>{setStart(origin);setStatus("");setMinutes("");version.current++;},[origin,id]);
  useEffect(()=>{const t=setInterval(()=>setTime(Date.now()),15000);return ()=>clearInterval(t);},[]);
  function changeOrigin(value){setStart(value);setStatus("");setMinutes("");version.current++;}
  const from=Array.isArray(start)?start.join(","):start;
  const direction="https://www.google.com/maps/dir/?"+new URLSearchParams({api:"1",destination:address,travelmode:"driving",...(from?{origin:from}:{})});
  async function traffic(){
    const ticket=++version.current;
    setStatus("Checking traffic…");
    try{const r=await api("/travel",{method:"POST",body:{origin:start,destination:id}});
      if(ticket===version.current){setMinutes(String(r.minutes));setStatus("Google Maps driving estimate · "+new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"}));}
    }catch(e){if(ticket===version.current){setMinutes("");setStatus(e.message);}}
  }
  const target=wait??manualWait;
  const valid=v=>String(v).trim()!=="" && Number.isFinite(Number(v)) && Number(v)>=0 && Number(v)<=1440;
  const ready=[minutes,buffer,target].every(valid);
  const leave=departure(estimatedAt??asOf,Number(target),Number(minutes),Number(buffer));
  return <section className="trip"><h3>Plan your departure</h3>
    {address && <a href={direction} target="_blank" rel="noreferrer">Directions in Google Maps</a>}
    <label className="field">Starting town or PIN code<input value={Array.isArray(start)?"":start} placeholder={Array.isArray(start)?"GPS location selected":"e.g. Pollachi or 642001"} onChange={e=>changeOrigin(e.target.value)}/></label>
    <div className="actions"><Locate onLocate={changeOrigin}/><button type="button" className="btn outline" disabled={!from || !address} onClick={traffic}>Check traffic</button></div>
    <p role="status">{status}</p>
    <div className="tripInputs">
    {wait==null && <label className="field">Hospital’s estimated wait (min)<input type="number" min="0" max="1440" value={manualWait} onChange={e=>{setAsOf(Date.now());setWait(e.target.value);}}/></label>}
    <label className="field">Travel time (min)<input type="number" min="0" max="1440" placeholder="Enter minutes" value={minutes} onChange={e=>{version.current++;setMinutes(e.target.value);setStatus("Manual travel estimate");}}/></label>
    <label className="field">Arrival buffer (min)<input type="number" min="0" max="1440" value={buffer} onChange={e=>setBuffer(e.target.value)}/></label></div>
    {ready && <p className="tripResult" role="status">{arrived?"Checked in at reception":leave<=time?"Leave now":("Leave by "+new Date(leave).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}))} · {target} min queue estimate</p>}
  </section>;
}

