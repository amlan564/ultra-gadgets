/**
 * বাংলাদেশের ৬৪টি জেলা। address-এর "city" ঘরে এর একটা নামই রাখা হয়।
 * server-এও একই তালিকা আছে (server/helpers/districts.js); দুটো মিলিয়ে রাখতে হবে।
 */
export const BD_DISTRICTS = [
  "Bagerhat",
  "Bandarban",
  "Barguna",
  "Barishal",
  "Bhola",
  "Bogura",
  "Brahmanbaria",
  "Chandpur",
  "Chapai Nawabganj",
  "Chattogram",
  "Chuadanga",
  "Cox's Bazar",
  "Cumilla",
  "Dhaka",
  "Dinajpur",
  "Faridpur",
  "Feni",
  "Gaibandha",
  "Gazipur",
  "Gopalganj",
  "Habiganj",
  "Jamalpur",
  "Jashore",
  "Jhalokati",
  "Jhenaidah",
  "Joypurhat",
  "Khagrachhari",
  "Khulna",
  "Kishoreganj",
  "Kurigram",
  "Kushtia",
  "Lakshmipur",
  "Lalmonirhat",
  "Madaripur",
  "Magura",
  "Manikganj",
  "Meherpur",
  "Moulvibazar",
  "Munshiganj",
  "Mymensingh",
  "Naogaon",
  "Narail",
  "Narayanganj",
  "Narsingdi",
  "Natore",
  "Netrokona",
  "Nilphamari",
  "Noakhali",
  "Pabna",
  "Panchagarh",
  "Patuakhali",
  "Pirojpur",
  "Rajbari",
  "Rajshahi",
  "Rangamati",
  "Rangpur",
  "Satkhira",
  "Shariatpur",
  "Sherpur",
  "Sirajganj",
  "Sunamganj",
  "Sylhet",
  "Tangail",
  "Thakurgaon",
];

// পুরনো ইংরেজি বানান (আগে হাতে লেখা ঠিকানায় থাকতে পারে)
const ALIASES = {
  chittagong: "Chattogram",
  comilla: "Cumilla",
  barisal: "Barishal",
  jessore: "Jashore",
  bogra: "Bogura",
  "coxs bazar": "Cox's Bazar",
  nawabganj: "Chapai Nawabganj",
};

// লেখা নাম থেকে তালিকার আসল জেলা ("dhaka " → "Dhaka"); না মিললে ""
export const findDistrict = (name) => {
  const key = String(name || "")
    .trim()
    .toLowerCase();
  if (!key) return "";
  return (
    BD_DISTRICTS.find((d) => d.toLowerCase() === key) ||
    ALIASES[key.replace(/'/g, "")] ||
    ""
  );
};
