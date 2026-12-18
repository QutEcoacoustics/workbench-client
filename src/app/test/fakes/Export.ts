import { InnerFilter } from "@baw-api/baw-api.service";
import { AudioEvent } from "@models/AudioEvent";
import { ExportStatus, IExport } from "@models/Export";
import { modelData } from "@test/helpers/faker";

export function generateExport(data?: Partial<IExport>): Required<IExport> {
  return {
    id: modelData.id(),
    name: modelData.param(),
    exportType: "camtrap_dp",
    projectId: modelData.id(),
    filter: {
      "tags.id": { in: [modelData.id()] },
    } as InnerFilter<AudioEvent>, // TODO Implement with random values
    exportOptions: {
      contributors: [{ title: modelData.param(), role: "contributor" }],
      projectCaptureMethod: ["continuous"],
      projectSamplingDesign: "simpleRandom",
      forcedTimezone: null,
      emitProjectLicense: modelData.datatype.boolean(),
    },
    obfuscateLocations: modelData.datatype.boolean(),
    status: modelData.helpers.arrayElement<ExportStatus>([
      "queued",
      "working",
      "ready",
      "failed",
    ]),
    error: null,
    startedAt: modelData.timestamp(),
    finishedAt: modelData.timestamp(),
    expiresAt: modelData.timestamp(),
    purged: false,
    downloadCount: modelData.datatype.number(),
    updatedAt: modelData.timestamp(),
    exportToken: modelData.random.alphaNumeric(32),
    exchangeUrl: modelData.internet.url(),
    ...modelData.model.generateCreator(),
    ...data,
  };
}
