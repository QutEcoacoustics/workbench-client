import { homeCategory } from "@components/home/home.menus";
import { Category, menuDocsLink, menuRoute } from "@interfaces/menusInterfaces";
import { StrongRoute } from "@interfaces/strongRoute";

export const sendAudioRoute = StrongRoute.newRoot().add("send_audio");
export const sendAudioCategory: Category = homeCategory;
// TODO: used by the send_audio page, check with Anthony if it can be removed
export const sendAudioMenuItem = menuRoute({
  icon: ["fas", "envelope"],
  label: "Send Audio",
  route: sendAudioRoute,
  tooltip: () => "Send us audio recordings to upload",
  order: 8,
});

export const sendAudioDocsMenuItem = menuDocsLink("mailingData", {
  icon: ["fas", "envelope"],
  label: "Send Audio",
  tooltip: () => "Learn how to send us audio recordings by mail",
  order: 8,
});
