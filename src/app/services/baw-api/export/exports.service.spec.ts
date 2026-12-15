import { Export } from "@models/Export";
import { createServiceFactory, SpectatorService } from "@ngneat/spectator";
import { API_ROOT } from "@services/config/config.tokens";
import { generateExport } from "@test/fakes/Export";
import {
  mockServiceProviders,
  validateImmutableApi,
} from "@test/helpers/api-common";
import { ExportsService } from "./exports.service";

describe("ExportsService", (): void => {
  const createModel = () => new Export(generateExport({ id: 5 }));
  const baseUrl = "/exports/";
  const updateUrl = baseUrl + "5";
  let spec: SpectatorService<ExportsService>;

  const createService = createServiceFactory({
    service: ExportsService,
    providers: mockServiceProviders,
  });

  beforeEach((): void => {
    spec = createService();
  });

  validateImmutableApi(
    () => spec,
    Export,
    baseUrl,
    baseUrl + "filter",
    updateUrl,
    createModel,
    5,
  );

  describe("downloadUrl", () => {
    it("should return the download url", () => {
      const apiRoot = spec.inject(API_ROOT);

      expect(spec.service.downloadUrl(5)).toBe(
        `${apiRoot}/exports/5/download`,
      );
    });
  });
});
