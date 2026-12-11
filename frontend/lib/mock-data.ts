import type { IconName } from "@/components/icon";

export type ProduceListing = {
  name: string;
  grade: string;
  location: string;
  price: string;
  quantity: string;
  image: string;
};

const image = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=800&q=80`;

export const produceListings: ProduceListing[] = [
  { name: "Red onions", grade: "Grade A", location: "Nashik, Maharashtra", price: "1,650", quantity: "8 tonnes", image: image("photo-1518977676601-b53f82aba655") },
  { name: "Fresh tomatoes", grade: "Grade A", location: "Kolar, Karnataka", price: "1,920", quantity: "3 tonnes", image: image("photo-1546094096-0df4bcaaa337") },
  { name: "Alphonso mangoes", grade: "Premium", location: "Ratnagiri, Maharashtra", price: "8,400", quantity: "1.5 tonnes", image: image("photo-1553279768-865429fa0078") },
  { name: "Green capsicum", grade: "Grade A", location: "Pune, Maharashtra", price: "2,750", quantity: "2 tonnes", image: image("photo-1563565375-f3fdfdbefa83") },
];

export const mandiPrices = [
  { crop: "Tomato", market: "Nashik, Maharashtra", price: "1,850" },
  { crop: "Onion", market: "Lasalgaon, Maharashtra", price: "1,620" },
  { crop: "Potato", market: "Agra, Uttar Pradesh", price: "1,340" },
  { crop: "Soybean", market: "Indore, Madhya Pradesh", price: "4,280" },
  { crop: "Green gram", market: "Davanagere, Karnataka", price: "7,100" },
  { crop: "Cotton", market: "Rajkot, Gujarat", price: "6,850" },
];

export const services: { title: string; description: string; icon: IconName }[] = [
  { title: "Farm inputs", description: "Explore seeds, nutrients, and tools for the growing season.", icon: "seed" },
  { title: "Crop advisory", description: "A place for practical guidance and growing knowledge.", icon: "leaf" },
  { title: "Finance & insurance", description: "Discover resources designed to support farm resilience.", icon: "shield" },
  { title: "Storage & handling", description: "Explore post-harvest care and storage connections.", icon: "box" },
];

export const testimonials = [
  { quote: "A place where growers and buyers can find their next opportunity, closer to home.", name: "Meera P.", role: "Smallholder farmer · Demo" },
  { quote: "Finding good produce starts with knowing the people and places behind it.", name: "Arjun K.", role: "Produce buyer · Demo" },
  { quote: "Getting harvests on the move is an important part of connecting farms to markets.", name: "Sandeep R.", role: "Transport partner · Demo" },
];
