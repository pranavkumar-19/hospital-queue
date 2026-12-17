import { clinic } from "./upgrades.js";
import { providers } from "../common/providers.js";

export async function traffic(req, res) {
  const key = process.env.GOOGLE_ROUTES_API_KEY;
  const destination = req.body.destination === "clinic" ? clinic.address :
    providers.find(p => p.id === req.body.destination)?.address;
  if (!key || !destination) return res.status(503).json({error:"Live traffic is unavailable. Enter travel time below."});
  const from = req.body.origin;
  let origin;
  if (Array.isArray(from) && from.length === 2 && from.every(Number.isFinite) &&
      Math.abs(from[0]) <= 90 && Math.abs(from[1]) <= 180) {
    origin = {location:{latLng:{latitude:from[0],longitude:from[1]}}};
  } else if (typeof from === "string" && from.trim() && from.length <= 120) {
    origin = {address:from.trim() + ", Tamil Nadu, India"};
  } else return res.status(400).json({error:"Enter a town or PIN code, or use your location."});
  try {
    const r = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
      method:"POST", signal:AbortSignal.timeout(8000),
      headers:{"Content-Type":"application/json","X-Goog-Api-Key":key,"X-Goog-FieldMask":"routes.duration"},
      body:JSON.stringify({origin,destination:{address:destination},travelMode:"DRIVE",routingPreference:"TRAFFIC_AWARE"})
    });
    const duration = (await r.json()).routes?.[0]?.duration;
    if (!r.ok || !/^\d+(\.\d+)?s$/.test(duration || "")) throw new Error();
    res.json({minutes:Math.ceil(parseFloat(duration)/60)});
  } catch {res.status(503).json({error:"Traffic estimate unavailable. Enter travel time below."});}
}

