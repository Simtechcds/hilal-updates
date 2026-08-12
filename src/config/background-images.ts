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
}

export const BACKGROUND_IMAGES: BackgroundImageItem[] = [
  {
    id: "01",
    name: "01_nuHilal",
    url: bg01,
    description: "Daylight Wide Exterior",
  },
  {
    id: "02",
    name: "02_nuHilal",
    url: bg02,
    description: "Sunset Panoramic View",
  },
  {
    id: "03",
    name: "03_nuHilal",
    url: bg03,
    description: "Arched Entrance Portal",
  },
  {
    id: "04",
    name: "04_nuHilal",
    url: bg04,
    description: "Daytime Arch & Dome Focus",
  },
  {
    id: "05",
    name: "05_nuHilal",
    url: bg05,
    description: "Signage Arch Beam Focus",
  },
  {
    id: "06",
    name: "06_nuHilal",
    url: bg06,
    description: "Silver Dome Roof Perspective",
  },
  {
    id: "07",
    name: "07_nuHilal",
    url: bg07,
    description: "Street View with Palm Trees",
  },
  {
    id: "08",
    name: "08_nuHilal",
    url: bg08,
    description: "Side Complex Perspective",
  },
];
