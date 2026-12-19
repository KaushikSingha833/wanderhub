export interface FeatureOption {
  id: string;
  label: string;
  icon: string;
}

export interface HotelBookingPolicy {
  checkInTime: string;
  checkOutTime: string;
  cancellationPolicy: string;
  idProofRequired: boolean;
  petsAllowed: boolean;
  smokingAllowed: boolean;
  unmarriedCouplesAllowed: boolean;
  childrenAllowed: boolean;
  extraNotes: string;
}

export const DEFAULT_BOOKING_POLICY: HotelBookingPolicy = {
  checkInTime: "12:00 PM",
  checkOutTime: "11:00 AM",
  cancellationPolicy: "Free cancellation up to 24 hours before check-in",
  idProofRequired: true,
  petsAllowed: false,
  smokingAllowed: false,
  unmarriedCouplesAllowed: true,
  childrenAllowed: true,
  extraNotes: "",
};

export const CANCELLATION_POLICY_OPTIONS: string[] = [
  "Free cancellation up to 24 hours before check-in",
  "Free cancellation up to 48 hours before check-in",
  "Free cancellation up to 7 days before check-in",
  "Partial refund (50%) up to 24 hours before check-in",
  "Non-refundable after booking confirmation",
];

/**
 * Deduplicated whole-hotel amenities & facilities catalog
 * (includes every facility from the partner amenity showcase plus core essentials).
 */
export const HOTEL_AMENITIES: FeatureOption[] = [
  { id: "restaurant", label: "Restaurant", icon: "utensils" },
  { id: "free_wifi", label: "Free Wi-Fi", icon: "wifi" },
  { id: "laundry", label: "Laundry", icon: "washing" },
  { id: "parking", label: "Parking", icon: "parking" },
  { id: "free_toiletries", label: "Free Toiletries", icon: "sparkles" },
  { id: "public_restroom", label: "Public Restroom", icon: "bath" },
  { id: "luggage_storage", label: "Luggage Storage", icon: "luggage" },
  { id: "newspaper_lobby", label: "Newspaper in Lobby", icon: "newspaper" },
  { id: "wakeup_service", label: "Wake-up Service", icon: "phone" },
  { id: "business_centre", label: "Business Centre", icon: "briefcase" },
  { id: "conference_hall", label: "Conference Hall", icon: "users" },
  { id: "doctor_on_call", label: "Doctor on Call", icon: "stethoscope" },
  { id: "fire_extinguishers", label: "Fire Extinguishers", icon: "flame" },
  { id: "banquet_hall", label: "Banquet Hall", icon: "building" },
  { id: "cctv", label: "CCTV", icon: "camera" },
  { id: "power_backup", label: "24 Hrs Electricity Backup", icon: "zap" },
  { id: "elevator", label: "Elevator", icon: "elevator" },
  { id: "security_24h", label: "Security (24-Hour)", icon: "shield" },
  { id: "station_transfer", label: "Railway Station Transfer", icon: "train" },
  { id: "photocopying", label: "Photocopying", icon: "printer" },
  { id: "torch", label: "Torch", icon: "flashlight" },
  { id: "swimming_pool", label: "Swimming Pool", icon: "waves" },
  { id: "gym", label: "Gym / Fitness Centre", icon: "dumbbell" },
  { id: "room_service", label: "Room Service", icon: "bell" },
  { id: "airport_shuttle", label: "Airport Shuttle", icon: "plane" },
  { id: "spa", label: "Spa & Wellness", icon: "flower" },
  { id: "wheelchair", label: "Wheelchair Accessible", icon: "accessibility" },
  { id: "ev_charging", label: "EV Charging", icon: "ev" },
  { id: "front_desk_24h", label: "24-Hour Front Desk", icon: "clock" },
  { id: "garden", label: "Garden / Lawn", icon: "trees" },
  { id: "kids_play", label: "Kids Play Area", icon: "baby" },
  { id: "bar_lounge", label: "Bar / Lounge", icon: "wine" },
];

/**
 * Per-room features & policies selectable for each individual room listing.
 */
export const ROOM_FEATURES: FeatureOption[] = [
  { id: "free_cancellation", label: "Free Cancellation", icon: "shield_check" },
  { id: "free_wifi", label: "Free Wi-Fi", icon: "wifi" },
  { id: "breakfast_included", label: "Breakfast Included", icon: "coffee" },
  { id: "ac", label: "Air Conditioning", icon: "wind" },
  { id: "smart_tv", label: "Smart TV", icon: "tv" },
  { id: "king_bed", label: "King / Queen Bed", icon: "bed" },
  { id: "balcony", label: "Balcony / Terrace", icon: "sun" },
  { id: "scenic_view", label: "Scenic / City View", icon: "mountain" },
  { id: "mini_fridge", label: "Mini Fridge", icon: "snowflake" },
  { id: "coffee_maker", label: "Coffee / Tea Maker", icon: "cup" },
  { id: "work_desk", label: "Work Desk", icon: "laptop" },
  { id: "attached_bath", label: "Attached Bathroom", icon: "bath" },
  { id: "hot_water", label: "24×7 Hot Water", icon: "droplets" },
  { id: "hair_dryer", label: "Hair Dryer", icon: "wind" },
  { id: "wardrobe", label: "Wardrobe / Closet", icon: "door" },
  { id: "room_heater", label: "Room Heater", icon: "thermometer" },
  { id: "housekeeping", label: "Daily Housekeeping", icon: "sparkles" },
  { id: "in_room_safe", label: "In-Room Safe", icon: "lock" },
  { id: "bathtub", label: "Bathtub", icon: "bath" },
  { id: "extra_bed", label: "Extra Bed Available", icon: "bed" },
  { id: "soundproof", label: "Soundproof Walls", icon: "volume" },
  { id: "pay_at_hotel", label: "Pay at Property", icon: "wallet" },
  { id: "seating_area", label: "Sofa / Seating Area", icon: "sofa" },
  { id: "early_checkin", label: "Early Check-in Eligible", icon: "clock" },
];

/**
 * Bed configuration options selectable per room.
 */
export const BED_TYPES: FeatureOption[] = [
  { id: "1_double", label: "1 Double Bed", icon: "bed" },
  { id: "2_single", label: "2 Single Beds", icon: "bed" },
  { id: "2_double", label: "2 Double Beds", icon: "bed" },
  { id: "1_double_1_single", label: "1 Double Bed + 1 Single Bed", icon: "bed" },
  { id: "1_king", label: "1 King Bed", icon: "bed" },
  { id: "1_queen", label: "1 Queen Bed", icon: "bed" },
  { id: "1_single", label: "1 Single Bed", icon: "bed" },
  { id: "1_king_1_single", label: "1 King Bed + 1 Single Bed", icon: "bed" },
  { id: "1_queen_1_single", label: "1 Queen Bed + 1 Single Bed", icon: "bed" },
  { id: "2_queen", label: "2 Queen Beds", icon: "bed" },
  { id: "3_single", label: "3 Single Beds", icon: "bed" },
  { id: "bunk_bed", label: "Bunk Bed", icon: "bed" },
  { id: "sofa_bed", label: "Sofa Bed", icon: "sofa" },
];

