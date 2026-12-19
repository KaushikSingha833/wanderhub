"use client";

import {
  Accessibility,
  ArrowUpDown,
  Baby,
  Bath,
  BedDouble,
  Bell,
  Briefcase,
  Building2,
  Camera,
  Clock,
  Coffee,
  DoorClosed,
  Droplets,
  Dumbbell,
  Flame,
  Flashlight,
  Flower2,
  Laptop,
  Lock,
  Luggage,
  Mountain,
  Newspaper,
  ParkingCircle,
  PhoneCall,
  Plane,
  Printer,
  Shield,
  ShieldCheck,
  Snowflake,
  Sofa,
  Sparkles,
  Stethoscope,
  Sun,
  Thermometer,
  TrainFront,
  Trees,
  Tv,
  Users,
  Utensils,
  VolumeX,
  Wallet,
  WashingMachine,
  Waves,
  Wifi,
  Wind,
  Wine,
  Zap,
} from "lucide-react";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  utensils: Utensils,
  wifi: Wifi,
  washing: WashingMachine,
  parking: ParkingCircle,
  sparkles: Sparkles,
  bath: Bath,
  luggage: Luggage,
  newspaper: Newspaper,
  phone: PhoneCall,
  briefcase: Briefcase,
  users: Users,
  stethoscope: Stethoscope,
  flame: Flame,
  building: Building2,
  camera: Camera,
  zap: Zap,
  elevator: ArrowUpDown,
  shield: Shield,
  shield_check: ShieldCheck,
  train: TrainFront,
  printer: Printer,
  flashlight: Flashlight,
  waves: Waves,
  dumbbell: Dumbbell,
  bell: Bell,
  plane: Plane,
  flower: Flower2,
  accessibility: Accessibility,
  ev: Zap,
  clock: Clock,
  trees: Trees,
  baby: Baby,
  wine: Wine,
  coffee: Coffee,
  cup: Coffee,
  wind: Wind,
  tv: Tv,
  bed: BedDouble,
  sun: Sun,
  mountain: Mountain,
  snowflake: Snowflake,
  laptop: Laptop,
  droplets: Droplets,
  door: DoorClosed,
  thermometer: Thermometer,
  lock: Lock,
  volume: VolumeX,
  wallet: Wallet,
  sofa: Sofa,
};

function inferIconKeyFromLabel(label: string): string {
  const lower = label.toLowerCase();
  if (lower.includes("cancel")) return "shield_check";
  if (lower.includes("wifi") || lower.includes("wi-fi") || lower.includes("internet")) return "wifi";
  if (lower.includes("restaurant") || lower.includes("dining") || lower.includes("food")) return "utensils";
  if (lower.includes("breakfast") || lower.includes("coffee") || lower.includes("tea")) return "coffee";
  if (lower.includes("laundry") || lower.includes("wash")) return "washing";
  if (lower.includes("park")) return "parking";
  if (lower.includes("bath") || lower.includes("restroom") || lower.includes("toilet")) return "bath";
  if (lower.includes("luggage")) return "luggage";
  if (lower.includes("newspaper")) return "newspaper";
  if (lower.includes("wake") || lower.includes("phone")) return "phone";
  if (lower.includes("business") || lower.includes("desk")) return "briefcase";
  if (lower.includes("conference") || lower.includes("meeting")) return "users";
  if (lower.includes("doctor") || lower.includes("medical")) return "stethoscope";
  if (lower.includes("fire")) return "flame";
  if (lower.includes("banquet")) return "building";
  if (lower.includes("cctv")) return "camera";
  if (lower.includes("electric") || lower.includes("power") || lower.includes("ev")) return "zap";
  if (lower.includes("elevator") || lower.includes("lift")) return "elevator";
  if (lower.includes("security")) return "shield";
  if (lower.includes("train") || lower.includes("railway") || lower.includes("station")) return "train";
  if (lower.includes("print") || lower.includes("photo")) return "printer";
  if (lower.includes("torch") || lower.includes("flash")) return "flashlight";
  if (lower.includes("pool") || lower.includes("swim")) return "waves";
  if (lower.includes("gym") || lower.includes("fitness")) return "dumbbell";
  if (lower.includes("airport") || lower.includes("shuttle")) return "plane";
  if (lower.includes("spa")) return "flower";
  if (lower.includes("wheelchair") || lower.includes("access")) return "accessibility";
  if (lower.includes("garden") || lower.includes("lawn")) return "trees";
  if (lower.includes("kid") || lower.includes("child")) return "baby";
  if (lower.includes("bar") || lower.includes("lounge")) return "wine";
  if (lower.includes("tv")) return "tv";
  if (lower.includes("ac") || lower.includes("air") || lower.includes("climate") || lower.includes("hair")) return "wind";
  if (lower.includes("bed")) return "bed";
  if (lower.includes("balcony") || lower.includes("terrace")) return "sun";
  if (lower.includes("view") || lower.includes("mountain") || lower.includes("sea")) return "mountain";
  if (lower.includes("fridge") || lower.includes("cool")) return "snowflake";
  if (lower.includes("hot water")) return "droplets";
  if (lower.includes("heater")) return "thermometer";
  if (lower.includes("safe")) return "lock";
  if (lower.includes("sound")) return "volume";
  if (lower.includes("pay")) return "wallet";
  if (lower.includes("sofa") || lower.includes("seat")) return "sofa";
  if (lower.includes("clock") || lower.includes("check-in") || lower.includes("24")) return "clock";
  return "sparkles";
}

export default function AmenityIcon({
  iconKey,
  label,
  className = "h-4 w-4",
}: {
  iconKey?: string;
  label?: string;
  className?: string;
}) {
  const resolved = iconKey || (label ? inferIconKeyFromLabel(label) : "sparkles");
  const Icon = ICON_MAP[resolved] || Sparkles;
  return <Icon className={className} />;
}

