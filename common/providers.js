// Curated directory. Booking availability, fees and review aggregates belong to the linked publisher.
const mohan = "https://drmohans.com";
const apollo = "https://www.apollohospitals.com";
const diabetesBooking = "https://drmohansdiabetes.co.in/enroll/?campname=website";
const diabetesCentre = "Dr. Mohan’s Diabetes Specialities Centre";
const gopalapuram = {
  hospital: diabetesCentre + " · Gopalapuram", town: "Chennai", district: "Chennai",
  address: "6B Conran Smith Road, Gopalapuram, Chennai", pin: "600086",
  coords: [13.0541946, 80.2576710], phone: "+914443968888",
  hospitalSource: mohan + "/diabetes-centre-locations/tamil-nadu/diabetes-centre-in-gopalapuram/",
  booking: diabetesBooking, access: [], accessSource: null,
};
const coimbatore = {
  hospital: diabetesCentre + " · Race Course", town: "Coimbatore", district: "Coimbatore",
  address: "3rd floor, 108/5 Srivari Gokul Towers, Race Course Road, Coimbatore", pin: "641018",
  coords: [11.0027222, 76.9742222], phone: "+917825888657",
  hospitalSource: mohan + "/diabetes-centre-locations/tamil-nadu/diabetes-centre-in-coimbatore/",
  booking: diabetesBooking, access: [], accessSource: null,
};
const trichy = {
  hospital: "Apollo Speciality Hospitals · Trichy", town: "Trichy", district: "Tiruchirappalli",
  address: "Chennai Bypass Road, Ariyamangalam, Old Palpannai, Tiruchirappalli", pin: "620008",
  coords: [10.8070322, 78.7111298], phone: "+914313307777",
  hospitalSource: apollo + "/hospitals/apollo-speciality-hospitals-trichy",
  access: ["wheelchair","parking"],
  accessSource: "https://magicpin.in/Trichy/Mannarpuram/Medical/Department-Of-Cardiology-%7C-Apollo-Hospitals-Trichy/store/43c947a",
  hospitalRating: {value: 4.8, count: 14095, scale: 5, publisher: "Google via SWIQ",
    source: "https://www.swiq.services/find-business/apollo-speciality-hospitals-best-hospital-in-trichy-tiruchirappalli/ChIJa8ysogb1qjsRpt95x_p3eS0"},
};
const madurai = {
  hospital: "Apollo Speciality Hospitals · Madurai", town: "Madurai", district: "Madurai",
  address: "80 Feet Road, Deputy Collector Colony, KK Nagar, Madurai", pin: "625020",
  coords: [9.939008, 78.147726], phone: "+914522580892",
  hospitalSource: apollo + "/hospitals/apollo-speciality-hospitals-madurai",
  access: ["wheelchair"], accessSource: "https://www.practo.com/madurai/clinic/apollo-hospital-madurai-madurai-east",
};
const cardiologyPrices = "https://www.apollo247.com/doctors/cardiologists-in-madurai-scity?page=1";
export const providers = [
  {
    ...gopalapuram, id: "v-mohan", name: "Dr. V. Mohan", specialty: "Diabetology",
    expertise: ["Diabetes", "Type 1 diabetes"], years: 50, awards: ["Padma Shri (2012)"],
    source: mohan + "/doctors/dr-v-mohan/", awardsSource: "https://charity.drmohans.com/dr-v-mohan/",
  },
  {
    ...gopalapuram, id: "m-ramuu", name: "Dr. M. Ramuu", specialty: "Diabetology",
    expertise: ["Diabetes"], years: 29, awards: [], source: mohan + "/doctors/dr-m-ramuu/",
  },
  {
    ...coimbatore, id: "gowdhamapriya", name: "Dr. Gowdhamapriya", specialty: "Diabetology",
    expertise: ["Diabetes"], years: 31, awards: [], source: mohan + "/doctors/dr-gowdhamapriya/",
    experienceSource: "https://www.medibuddy.in/doctor-consultations/coimbatore/endocrinologist/gowdhamapriya-70231",
  },
  {
    ...madurai, id: "karuppiah", name: "Dr. Karuppiah S K P", specialty: "Cardiology",
    expertise: ["Interventional cardiology", "Heart disease"], years: 25, awards: [],
    source: apollo + "/doctors/cardiologist/madurai/dr-karuppiah-s-k-p",
    booking: "https://www.apollo247.com/doctors/dr-karuppiah-s-k-p-4f09df13-79ff-40d7-ac69-eaa16ada4211",
    access: [...madurai.access,"tamil"], fee: 700, feeSource: cardiologyPrices,
    doctorRating: {value: 97, scale: 100, count: "100+", publisher: "Apollo 24|7", source: cardiologyPrices},
  },
  {
    ...trichy, id: "sugitha", name: "Dr. Sugitha", specialty: "Internal medicine",
    expertise: ["General medicine", "Infections", "Metabolic disorders"], years: 11,
    awards: ["IMA Tamil Nadu Dr. T. Kumaraguru Award (2009)"],
    access: [...trichy.access,"tamil"], source: apollo + "/doctors/general-physician/trichy/dr-dr-sugitha",
  },
  {
    ...trichy, id: "fazal-eilahi", name: "Dr. S. Fazal Eilahi", specialty: "Neurology",
    expertise: ["Stroke", "Interventional neurology"], years: 7, awards: [],
    source: apollo + "/doctors/neurologist/trichy/dr-s-fazal-eilahi",
  },
].map(profile => ({...profile, booking: profile.booking || profile.source}));
