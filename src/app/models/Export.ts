import { InnerFilter } from "@baw-api/baw-api.service";
import { PROJECT } from "@baw-api/ServiceTokens";
import { DateTimeTimezone, HasCreator, Id } from "@interfaces/apiInterfaces";
import { DateTime } from "luxon";
import { AbstractModel } from "./AbstractModel";
import { creator, hasOne } from "./AssociationDecorators";
import { bawDateTime, bawPersistAttr } from "./AttributeDecorators";
import type { AudioEvent } from "./AudioEvent";
import type { Project } from "./Project";
import type { User } from "./User";

/** CSV exports are not supported by the API yet */
export type ExportType = "camtrap_dp" | "csv";

export type ExportStatus =
  | "pending"
  | "queued"
  | "working"
  | "ready"
  | "failed";

/** Statuses that will not change again */
const finalExportStatuses: ExportStatus[] = ["ready", "failed"];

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

export interface CamtrapDpContributor {
  title?: string;
  organization?: string;
  email?: string;
  path?: string;
  role?: CamtrapDpRole;
}

export interface CamtrapDpOptions {
  contributors?: CamtrapDpContributor[];
  projectCaptureMethod?: CamtrapDpCaptureMethod[];
  projectSamplingDesign?: CamtrapDpSamplingDesign;
  forcedTimezone?: string | null;
  emitProjectLicense?: boolean;
}

export interface IExport extends HasCreator {
  id?: Id;
  name?: string;
  exportType?: ExportType;
  projectId?: Id;
  filter?: InnerFilter<AudioEvent>;
  exportOptions?: CamtrapDpOptions;
  obfuscateLocations?: boolean | null;
  status?: ExportStatus;
  error?: string | null;
  startedAt?: DateTimeTimezone | string;
  finishedAt?: DateTimeTimezone | string;
  expiresAt?: DateTimeTimezone | string;
  purged?: boolean | null;
  downloadCount?: number | null;
  updatedAt?: DateTimeTimezone | string;
  exportToken?: string;
  exchangeUrl?: string;
}

export class Export extends AbstractModel<IExport> implements IExport {
  public readonly kind = "Export";
  public readonly id?: Id;
  @bawPersistAttr()
  public readonly name?: string;
  @bawPersistAttr()
  public readonly exportType?: ExportType;
  @bawPersistAttr()
  public readonly projectId?: Id;
  @bawPersistAttr()
  public readonly filter?: InnerFilter<AudioEvent>;
  @bawPersistAttr()
  public readonly exportOptions?: CamtrapDpOptions;
  @bawPersistAttr()
  public readonly obfuscateLocations?: boolean | null;
  public readonly status?: ExportStatus;
  public readonly error?: string | null;
  @bawDateTime()
  public readonly startedAt?: DateTimeTimezone;
  @bawDateTime()
  public readonly finishedAt?: DateTimeTimezone;
  @bawDateTime()
  public readonly expiresAt?: DateTimeTimezone;
  public readonly purged?: boolean | null;
  public readonly downloadCount?: number | null;
  public readonly creatorId?: Id;
  @bawDateTime()
  public readonly createdAt?: DateTimeTimezone;
  @bawDateTime()
  public readonly updatedAt?: DateTimeTimezone;
  /** Only returned by the API when the export is created */
  public readonly exportToken?: string;
  /** Only returned by the API when the export is created */
  public readonly exchangeUrl?: string;

  // Associations
  @hasOne(PROJECT, "projectId")
  public project?: Project;
  @creator<Export>()
  public creator?: User;

  public get viewUrl(): string {
    throw new Error("Export viewUrl not implemented.");
  }

  /** Whether the generated file can still be downloaded */
  public isDownloadable(): boolean {
    return (
      this.status === "ready" &&
      !this.purged &&
      !!this.expiresAt &&
      this.expiresAt > DateTime.now()
    );
  }

  /** Whether the export status can still change */
  public isGenerating(): boolean {
    return !finalExportStatuses.includes(this.status!);
  }
}
