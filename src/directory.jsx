import React,{useState,useRef} from "react";
import {providers} from "../common/providers.js";
import {matches,normalize} from "./directory-model.js";
import {Locate,Trip} from "./trip";
const accessLabels={wheelchair:"Wheelchair access",lift:"Lift",parking:"Accessible parking",tamil:"Tamil-speaking doctor"};
const districts=[...new Set(providers.map(p=>p.district))].sort();
const missing="Unpublished";
function Link({href,children}){return <a href={href} target="_blank" rel="noreferrer">{children}</a>;}
function Rating({r}){return r?<Link href={r.source}>{r.value}{r.scale===100?"%":"/"+r.scale} · {r.publisher}{r.count?" ("+r.count+")":""}</Link>:missing;}
function Fee({p}){return p.fee!=null?<Link href={p.feeSource||p.source}>₹{p.fee}</Link>:missing;}
function Compare({rows,remove}){
  const fields=[
    ["Hospital",p=>p.hospital],["Location",p=>p.address+" "+p.pin],["Expertise",p=>p.expertise.join(", ")],
    ["Experience",p=>p.years+" years"],["Doctor rating",p=><Rating r={p.doctorRating}/>],
    ["Hospital rating",p=><Rating r={p.hospitalRating}/>],["Consultation fee",p=><Fee p={p}/>],
    ["Booking",p=><Link href={p.booking}>Hospital booking</Link>]];
  return <section className="compareBox"><h3>Compare doctors ({rows.length}/3)</h3><div className="tableScroll"><table><thead><tr><th>Details</th>{rows.map(p=><th key={p.id}>{p.name}<br/><button className="textBtn" onClick={()=>remove(p.id)}>Remove</button></th>)}</tr></thead><tbody>{fields.map(([field,render])=><tr key={field}><th scope="row">{field}</th>{rows.map(p=><td key={p.id}>{render(p)}</td>)}</tr>)}</tbody></table></div></section>;
}
export function Directory(){
  const [query,setQuery]=useState(""),[district,setDistrict]=useState(""),[access,setAccess]=useState([]),
    [origin,setOrigin]=useState(""),[coords,setCoords]=useState(null),[town,setTown]=useState(""),[note,setNote]=useState(""),
    [compare,select]=useState([]),[opened,open]=useState("");
  const seq=useRef(0);
  async function applyTown(e){
    e.preventDefault();const ticket=++seq.current;const q=normalize(town);
    if(!q){setOrigin("");setCoords(null);setNote("");return;}
    setOrigin(town.trim());setCoords(null);
    const known=providers.find(p=>[p.town,p.pin,p.district].some(v=>normalize(v)===q));
    if(known){setCoords(known.coords);setNote("Distances estimated from the listed area in "+known.town+".");return;}
    setNote("Looking up your starting area…");
    try{
      const params=new URLSearchParams({q:town.trim()+", Tamil Nadu, India",format:"jsonv2",countrycodes:"in",limit:"1"});
      const r=await fetch("https://nominatim.openstreetmap.org/search?"+params,{signal:AbortSignal.timeout(7000)});
      const [place]=await r.json(); if(!place)throw new Error();
      if(ticket===seq.current){setCoords([Number(place.lat),Number(place.lon)]);setNote("Area located using OpenStreetMap.");}
    }catch{if(ticket===seq.current)setNote("Area saved for directions. Distance ranking is unavailable for this location.");}
  }
  function locate(pair){seq.current++;setCoords(pair);setOrigin(pair);setTown("");setNote("Distances use your current location.");}
  const rows=matches(providers,query,district,access,coords);
  function toggle(id){select(old=>old.includes(id)?old.filter(x=>x!==id):old.length<3?[...old,id]:old);}
  return <section className="careDirectory" aria-labelledby="care-title"><div className="sectionHead"><div><div className="eyebrow"><span className="rule"/>Tamil Nadu</div><h2 id="care-title">Find specialist care</h2></div></div>
    <div className="directoryTools"><div className="formGrid"><label className="field">Search the directory<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Doctor, hospital, disease or நீரிழிவு"/></label>
    <label className="field">District<select value={district} onChange={e=>setDistrict(e.target.value)}><option value="">All listed districts</option>{districts.map(d=><option key={d}>{d}</option>)}</select></label></div>
    <fieldset><legend>Accessibility</legend>{Object.entries(accessLabels).map(([key,label])=><label className="chip" key={key}><input type="checkbox" checked={access.includes(key)} onChange={()=>setAccess(old=>old.includes(key)?old.filter(k=>k!==key):[...old,key])}/>{label}</label>)}</fieldset>
    <form onSubmit={applyTown} className="areaForm"><label className="field">Starting location<input value={town} onChange={e=>setTown(e.target.value)} placeholder="Town or PIN code"/></label><button className="btn outline">Use town / PIN</button><Locate onLocate={locate}/></form><small role="status">{note}</small></div>
    {compare.length>0 && <Compare rows={compare.map(id=>providers.find(p=>p.id===id))} remove={toggle}/>}
    <p role="status">{rows.length} matching {rows.length===1?"doctor":"doctors"} · {new Set(rows.map(p=>p.hospital)).size} hospitals</p>
    {!rows.length && <p>No published profile matches these filters. Try another district or remove an accessibility filter.</p>}
    <div className="directory">{rows.map((p,i)=><article className="doctorCard profile" key={p.id}><div className="dept">{p.specialty} · {p.district}</div><h3>{p.name}</h3><p>{p.hospital}</p>
      <p className="matchReason">{i===0&&(query.trim()||coords)?"Suggested match · ":""}{p.expertise.join(", ")} · {p.years} years{p.distance!=null?" · approx. "+p.distance.toFixed(1)+" km straight-line":""}{p.doctorRating?" · "+p.doctorRating.value+"% patient recommendation":""}</p>
      <div className="cardActions"><button className="textBtn" aria-expanded={opened===p.id} onClick={()=>open(opened===p.id?"":p.id)}>{opened===p.id?"Close profile":"View profile"}</button>
      <label className="chip"><input type="checkbox" checked={compare.includes(p.id)} disabled={compare.length>=3&&!compare.includes(p.id)} onChange={()=>toggle(p.id)}/>Compare</label></div>
      {opened===p.id && <div className="profileBody"><dl><dt>Doctor rating</dt><dd><Rating r={p.doctorRating}/></dd><dt>Hospital rating</dt><dd><Rating r={p.hospitalRating}/></dd>
      <dt>Consultation fee</dt><dd><Fee p={p}/></dd><dt>Awards</dt><dd>{p.awards.join(", ")||missing}</dd><dt>Published accessibility</dt><dd>{p.access.map(k=>accessLabels[k]).join(", ")||missing}</dd></dl>
      <div className="sourceLinks"><Link href={p.source}>Doctor profile</Link><Link href={p.hospitalSource}>Hospital source</Link>{p.accessSource&&<Link href={p.accessSource}>Access details</Link>}{p.experienceSource&&<Link href={p.experienceSource}>Experience source</Link>}{p.awardsSource&&<Link href={p.awardsSource}>Award source</Link>}</div>
      <p>{p.address} {p.pin}</p><iframe loading="lazy" title={p.hospital+" map"} src={"https://maps.google.com/maps?q="+encodeURIComponent(p.hospital+", "+p.address)+"&output=embed"}/>
      <div className="actions"><Link href={p.booking}>Book with hospital</Link><a href={"tel:"+p.phone}>{p.phone}</a></div><Trip id={p.id} address={p.address} origin={origin}/></div>}
    </article>)}</div></section>;
}

