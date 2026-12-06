// TODO: move these types into the Export model when the export API service is added.

export type ExportFormat = "camtrap_dp" | "csv";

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
