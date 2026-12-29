import { Category, menuRoute } from "@interfaces/menusInterfaces";
import { recordingsGroup } from "src/app/app.menus";
import { visualizeRoute } from "./visualize.routes";

export const visualizeCategory: Category = {
  icon: ["fas", "timeline"],
  label: "Timeline",
  route: visualizeRoute,
};

export const visualizeMenuItem = menuRoute({
  icon: visualizeCategory.icon,
  label: "Timeline",
  group: recordingsGroup,
  route: visualizeRoute,
  tooltip: () =>
    "Explore the timeline of audio recordings through visualization",
});
