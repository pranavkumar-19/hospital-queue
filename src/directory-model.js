const aliases = [
  ["சர்க்கரை நோய்","diabetes"], ["சர்க்கரை","diabetes"], ["நீரிழிவு நோய்","diabetes"], ["நீரிழிவு","diabetes"],
  ["இதய நோய்","heart disease"], ["இதயம்","cardiology"], ["பக்கவாதம்","stroke"],
  ["தொற்று","infections"], ["சென்னை","chennai"], ["கோயம்புத்தூர்","coimbatore"],
  ["கோவை","coimbatore"], ["மதுரை","madurai"], ["திருச்சி","trichy"],
];
export function normalize(value) {
  let text = value.normalize("NFC").toLowerCase().trim().replace(/\s+/g," ");
  for (const [alias,term] of aliases) text = text.replaceAll(alias,term);
  return text;
}
export function km(a,b) {
  const rad = Math.PI/180;
  const h = Math.sin((b[0]-a[0])*rad/2)**2 +
    Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin((b[1]-a[1])*rad/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.min(1,h)));
}
export function matches(providers, query, district, access, coords) {
  const words=normalize(query).split(" ").filter(Boolean);
  return providers.filter(p=>{
    const fields=normalize([p.name,p.hospital,p.district,p.town,p.address,p.pin,p.specialty,...p.expertise].join(" "));
    return (!district || p.district===district) && access.every(key=>p.access.includes(key)) && words.every(w=>fields.includes(w));
  }).map(p=>({...p, distance:coords ? km(coords,p.coords) : null})).sort((a,b)=>{
    const expertiseHits=p=>words.filter(w=>normalize([p.specialty,...p.expertise].join(" ")).includes(w)).length;
    const match=expertiseHits(b)-expertiseHits(a);
    if(match) return match;
    if(coords && a.distance!==b.distance) return a.distance-b.distance;
    const rating=p=>p.doctorRating ? p.doctorRating.value/p.doctorRating.scale : 0;
    return b.years-a.years || rating(b)-rating(a) || a.name.localeCompare(b.name);
  });
}
export function departure(asOf,wait,travel,buffer) {
  return asOf+(wait-travel-buffer)*60000;
}

