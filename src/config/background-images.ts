import bg01 from "@/assets/nu/01_nuHilal.webp";
import bg02 from "@/assets/nu/02_nuHilal.webp";
import bg03 from "@/assets/nu/03_nuHilal.webp";
import bg04 from "@/assets/nu/04_nuHilal.webp";
import bg05 from "@/assets/nu/05_nuHilal.webp";
import bg06 from "@/assets/nu/06_nuHilal.webp";
import bg07 from "@/assets/nu/07_nuHilal.webp";
import bg08 from "@/assets/nu/08_nuHilal.webp";

export interface BackgroundImageItem {
  id: string;
  name: string;
  url: string;
  description: string;
  timeSlot: string;
}

export const BACKGROUND_IMAGES: BackgroundImageItem[] = [
  {
    id: "01",
    name: "01_nuHilal",
    url: bg01,
    description: "Daylight Wide Exterior",
    timeSlot: "Mid-Morning (09:00 – 12:00)",
  },
  {
    id: "02",
    name: "02_nuHilal",
    url: bg02,
    description: "Sunrise & Soft Sky",
    timeSlot: "Sunrise / Morning (06:00 – 09:00)",
  },
  {
    id: "03",
    name: "03_nuHilal",
    url: bg03,
    description: "Arched Portal Night Glow",
    timeSlot: "Late Night / Dawn (02:00 – 06:00)",
  },
  {
    id: "04",
    name: "04_nuHilal",
    url: bg04,
    description: "High Noon Arch & Dome",
    timeSlot: "High Noon / Dhuhr (12:00 – 14:30)",
  },
  {
    id: "05",
    name: "05_nuHilal",
    url: bg05,
    description: "Golden Sunset & Signage Arch",
    timeSlot: "Sunset / Maghrib (18:30 – 20:30)",
  },
  {
    id: "06",
    name: "06_nuHilal",
    url: bg06,
    description: "Silver Dome Night Perspective",
    timeSlot: "Night / Isha (20:30 – 02:00)",
  },
  {
    id: "07",
    name: "07_nuHilal",
    url: bg07,
    description: "Late Afternoon Palms & Street",
    timeSlot: "Late Afternoon (17:00 – 18:30)",
  },
  {
    id: "08",
    name: "08_nuHilal",
    url: bg08,
    description: "Afternoon Facade & Sweeping Arch",
    timeSlot: "Afternoon / Asr (14:30 – 17:00)",
  },
];

/**
 * Maps the 24-hour day across ALL 8 images chronologically based on solar lighting.
 */
export function getTimeBasedBackgroundIndex(date = new Date()): number {
  const hours = date.getHours() + date.getMinutes() / 60;
  if (hours >= 2 && hours < 6) return 2;     // 03_nuHilal: 02:00 - 06:00
  if (hours >= 6 && hours < 9) return 1;     // 02_nuHilal: 06:00 - 09:00
  if (hours >= 9 && hours < 12) return 0;    // 01_nuHilal: 09:00 - 12:00
  if (hours >= 12 && hours < 14.5) return 3; // 04_nuHilal: 12:00 - 14:30
  if (hours >= 14.5 && hours < 17) return 7; // 08_nuHilal: 14:30 - 17:00
  if (hours >= 17 && hours < 18.5) return 6; // 07_nuHilal: 17:00 - 18:30
  if (hours >= 18.5 && hours < 20.5) return 4;// 05_nuHilal: 18:30 - 20:30
  return 5;                                  // 06_nuHilal: 20:30 - 02:00
}
