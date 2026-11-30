import { ISelectableItem } from "@shared/items/selectable-items/selectable-items.component";

// TODO: move these types into the Export model when the export API service is added.

export type ExportFormat = "csv" | "camtrapDp";

export type CamtrapDpRole =
  | "contact"
  | "principalInvestigator"
  | "rightsHolder"
  | "publisher"
  | "contributor";

export type CamtrapDpCaptureMethod =
  | "activityDetection"
  | "continuous"
  | "recordingSchedule";

export type CamtrapDpSamplingDesign =
  | "simpleRandom"
  | "systematicRandom"
  | "clusteredRandom"
  | "experimental"
  | "targeted"
  | "opportunistic";

export const exportFormatOptions: readonly ISelectableItem<ExportFormat>[] = [
  { value: "csv", label: "CSV" },
  { value: "camtrapDp", label: "Camtrap DP" },
];

export const contributorRoleOptions: readonly ISelectableItem<CamtrapDpRole>[] =
  [
    { value: "contact", label: "Contact" },
    { value: "principalInvestigator", label: "Principal investigator" },
    { value: "rightsHolder", label: "Rights holder" },
    { value: "publisher", label: "Publisher" },
    { value: "contributor", label: "Contributor" },
  ];

export const captureMethodOptions: readonly ISelectableItem<CamtrapDpCaptureMethod>[] =
  [
    { value: "activityDetection", label: "Activity detection" },
    { value: "continuous", label: "Continuous" },
    { value: "recordingSchedule", label: "Recording schedule" },
  ];

export const samplingDesignOptions: readonly ISelectableItem<CamtrapDpSamplingDesign>[] =
  [
    { value: "simpleRandom", label: "Simple random" },
    { value: "systematicRandom", label: "Systematic random" },
    { value: "clusteredRandom", label: "Clustered random" },
    { value: "experimental", label: "Experimental" },
    { value: "targeted", label: "Targeted" },
    { value: "opportunistic", label: "Opportunistic" },
  ];
