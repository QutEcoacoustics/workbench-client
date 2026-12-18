import { fakeAsync, tick } from "@angular/core/testing";
import { Export, ExportStatus } from "@models/Export";
import { createServiceFactory, SpectatorService } from "@ngneat/spectator";
import { generateExport } from "@test/fakes/Export";
import {
  ExportPollingService,
  exportPollingIntervalMilliseconds,
} from "./export-polling.service";

describe("ExportPollingService", () => {
  let spec: SpectatorService<ExportPollingService>;
  let reloadCount: number;

  const createService = createServiceFactory({ service: ExportPollingService });

  const generatingStatuses: ExportStatus[] = ["pending", "queued", "working"];
  const finalStatuses: ExportStatus[] = ["ready", "failed"];

  function createExport(status: ExportStatus): Export {
    return new Export(generateExport({ status }));
  }

  beforeEach(() => {
    spec = createService();
    reloadCount = 0;
    spec.service.reload$.subscribe(() => reloadCount++);
  });

  describe("watch", () => {
    generatingStatuses.forEach((status) => {
      it(`should reload after the polling interval when an export is ${status}`, fakeAsync(() => {
        spec.service.watch([createExport(status)]);

        tick(exportPollingIntervalMilliseconds - 1);
        expect(reloadCount).toBe(0);

        tick(1);
        expect(reloadCount).toBe(1);
      }));
    });

    it("should not reload when every export has finished", fakeAsync(() => {
      spec.service.watch(finalStatuses.map((status) => createExport(status)));

      tick(exportPollingIntervalMilliseconds);

      expect(reloadCount).toBe(0);
    }));

    it("should not reload when there are no exports", fakeAsync(() => {
      spec.service.watch([]);

      tick(exportPollingIntervalMilliseconds);

      expect(reloadCount).toBe(0);
    }));

    it("should reload when only some exports are generating", fakeAsync(() => {
      spec.service.watch([createExport("ready"), createExport("working")]);

      tick(exportPollingIntervalMilliseconds);

      expect(reloadCount).toBe(1);
    }));

    it("should only reload once for each time the exports are watched", fakeAsync(() => {
      spec.service.watch([createExport("working")]);

      tick(exportPollingIntervalMilliseconds * 3);

      expect(reloadCount).toBe(1);
    }));

    it("should replace a scheduled reload when the exports are watched again", fakeAsync(() => {
      spec.service.watch([createExport("working")]);
      tick(exportPollingIntervalMilliseconds / 2);
      spec.service.watch([createExport("working")]);

      tick(exportPollingIntervalMilliseconds / 2);
      expect(reloadCount).toBe(0);

      tick(exportPollingIntervalMilliseconds / 2);
      expect(reloadCount).toBe(1);
    }));

    it("should cancel a scheduled reload once every export has finished", fakeAsync(() => {
      spec.service.watch([createExport("working")]);
      spec.service.watch([createExport("ready")]);

      tick(exportPollingIntervalMilliseconds);

      expect(reloadCount).toBe(0);
    }));
  });

  describe("stopping", () => {
    it("should cancel a scheduled reload when polling is stopped", fakeAsync(() => {
      spec.service.watch([createExport("working")]);

      spec.service.stopPolling();
      tick(exportPollingIntervalMilliseconds);

      expect(reloadCount).toBe(0);
    }));

    it("should cancel a scheduled reload when the service is destroyed", fakeAsync(() => {
      spec.service.watch([createExport("working")]);

      spec.service.ngOnDestroy();
      tick(exportPollingIntervalMilliseconds);

      expect(reloadCount).toBe(0);
    }));
  });
});
