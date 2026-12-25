/**
 * iléSure Home Services – Service Category Definitions
 *
 * These categories power the Services tab. Each has a dedicated Corporate Memphis
 * vector illustration located in /images/services/.
 */

export interface ServiceCategory {
  id: string;
  label: string;
  description: string;
  illustration: string;
  /** Example price label shown in empty state cards */
  examplePriceLabel: string;
}

export const SERVICE_CATEGORIES: ServiceCategory[] = [
  {
    id: "electrician",
    label: "Electrician",
    description: "Wiring, fuse boxes, socket installation & electrical faults",
    illustration: "/images/services/electrician.png",
    examplePriceLabel: "From ₦5,000",
  },
  {
    id: "plumber",
    label: "Plumber",
    description: "Pipe repairs, drainage, water heaters & faucet installation",
    illustration: "/images/services/plumber.png",
    examplePriceLabel: "From ₦4,000",
  },
  {
    id: "carpenter",
    label: "Carpenter",
    description:
      "Furniture assembly, door fitting, shelving & woodwork repairs",
    illustration: "/images/services/carpenter.png",
    examplePriceLabel: "From ₦6,000",
  },
  {
    id: "painter",
    label: "Painter",
    description: "Interior & exterior painting, touch-ups & surface prep",
    illustration: "/images/services/painter.png",
    examplePriceLabel: "From ₦8,000",
  },
  {
    id: "cleaning",
    label: "Cleaning",
    description: "Deep cleaning, move-in/out cleaning & regular housekeeping",
    illustration: "/images/services/cleaning.png",
    examplePriceLabel: "From ₦5,000",
  },
  {
    id: "fumigation",
    label: "Fumigation",
    description: "Pest control, bedbugs, cockroaches & rodent extermination",
    illustration: "/images/services/fumigation.png",
    examplePriceLabel: "From ₦10,000",
  },
  {
    id: "furnishing",
    label: "Furnishing",
    description: "Interior styling, furniture sourcing & full room setup",
    illustration: "/images/services/furnishing.png",
    examplePriceLabel: "From ₦20,000",
  },
  {
    id: "appliances",
    label: "AC & Appliances",
    description: "Air conditioner servicing, fridge, washing machine repairs",
    illustration: "/images/services/appliances.png",
    examplePriceLabel: "From ₦7,000",
  },
];
