import { fakeAsync, flush, tick } from "@angular/core/testing";
import { ExportsService } from "@baw-api/export/exports.service";
import { provideMockBawApi } from "@baw-api/provide-baw-ApiMock";
import { Export, ExportStatus, IExport } from "@models/Export";
import { Project } from "@models/Project";
import { User } from "@models/User";
import { NgbModal, NgbModalConfig } from "@ng-bootstrap/ng-bootstrap";
import {
  createRoutingFactory,
  SpectatorRouting,
  SpyObject,
} from "@ngneat/spectator";
import { ToastService } from "@services/toasts/toasts.service";
import { DatatableComponent } from "@swimlane/ngx-datatable";
import { generateBawApiError } from "@test/fakes/BawApiError";
import { generateExport } from "@test/fakes/Export";
import { generateProject } from "@test/fakes/Project";
import { generateUser } from "@test/fakes/User";
import { assertPageInfo } from "@test/helpers/pageRoute";
import { DateTime } from "luxon";
import { of } from "rxjs";
import { ExportListComponent } from "./list.component";

describe("ExportListComponent", () => {
  let spec: SpectatorRouting<ExportListComponent>;
  let exportsApi: SpyObject<ExportsService>;
  let notifications: SpyObject<ToastService>;
  let modalService: NgbModal;
  let project: Project;

  const createComponent = createRoutingFactory({
    component: ExportListComponent,
    providers: [provideMockBawApi()],
    mocks: [ToastService],
  });

  const rows = () => spec.queryAll("datatable-body-row");
  const statusCell = () => spec.query(".export-status");
  const downloadButton = () => spec.query<HTMLAnchorElement>(".download-button");
  const deleteButton = () => spec.query<HTMLButtonElement>(".delete-button");
  const modalDeleteButton = () =>
    spec.query<HTMLAnchorElement>("baw-delete-modal .btn-danger", {
      root: true,
    });
  const modalCancelButton = () =>
    spec.query<HTMLAnchorElement>("baw-delete-modal .btn-outline-primary", {
      root: true,
    });

  function createExport(data: Partial<IExport> = {}): Export {
    const model = new Export(
      generateExport({
        name: "Wet season",
        status: "ready",
        purged: false,
        expiresAt: DateTime.now().plus({ days: 1 }).toISO(),
        ...data,
      }),
    );
    model.addMetadata({ paging: { items: 1, page: 1, total: 1, maxPage: 1 } });
    spyOnProperty(model, "creator").and.returnValue(new User(generateUser()));
    return model;
  }

  function setup(
    exports: Export[] = [createExport()],
    { failProject = false } = {},
  ): void {
    project = new Project(generateProject());

    spec = createComponent({
      detectChanges: false,
      data: {
        resolvers: { project: "resolver" },
        project: failProject
          ? { error: generateBawApiError() }
          : { model: project },
      },
    });

    exportsApi = spec.inject(ExportsService);
    notifications = spec.inject(ToastService);
    exportsApi.filter.and.callFake(() => of(exports));
    exportsApi.destroy.and.callFake(() => of(undefined));
    exportsApi.downloadUrl.and.returnValue("https://api/exports/1/download");

    // Disable modal animations so the buttons can be clicked straight away
    modalService = spec.inject(NgbModal);
    spec.inject(NgbModalConfig).animation = false;

    spec.detectChanges();
  }

  afterEach(() => {
    modalService?.dismissAll();
  });

  assertPageInfo(ExportListComponent, "Previous Annotations");

  it("should create", () => {
    setup();
    expect(spec.component).toBeInstanceOf(ExportListComponent);
  });

  it("should list the project's exports with the newest first", () => {
    setup();

    expect(exportsApi.filter).toHaveBeenCalledWith(
      jasmine.objectContaining({
        filter: { projectId: { eq: project.id } },
        sorting: { orderBy: "createdAt", direction: "desc" },
      }),
    );
    expect(rows().length).toBe(1);
    expect(rows()[0]).toHaveText("Wet season");
  });

  it("should not let the table widen the page", () => {
    setup();

    expect(spec.query("ngx-datatable")).toHaveComputedStyle({
      contain: "inline-size",
    });
  });

  it("should resize the table columns when the table width changes", async () => {
    const recalculate = spyOn(
      DatatableComponent.prototype,
      "recalculate",
    ).and.callThrough();
    setup();
    recalculate.calls.reset();

    spec.query<HTMLElement>("ngx-datatable")!.style.width = "300px";
    await new Promise((resolve) => requestAnimationFrame(resolve));

    expect(recalculate).toHaveBeenCalled();
  });

  it("should not render the page when the project fails to resolve", () => {
    setup([], { failProject: true });

    expect(spec.query("ngx-datatable")).not.toExist();
    expect(exportsApi.filter).not.toHaveBeenCalled();
  });

  describe("download", () => {
    it("should link to the download when the export is ready", () => {
      const exportModel = createExport();
      setup([exportModel]);

      expect(exportsApi.downloadUrl).toHaveBeenCalledWith(exportModel);
      expect(downloadButton()).toHaveAttribute(
        "href",
        "https://api/exports/1/download",
      );
      expect(downloadButton()).toHaveAttribute(
        "aria-label",
        "Download Wet season",
      );
    });

    const notDownloadable: Partial<IExport>[] = [
      { status: "queued" },
      { status: "working" },
      { status: "failed" },
      { purged: true },
      { expiresAt: DateTime.now().minus({ days: 1 }).toISO() },
    ];

    notDownloadable.forEach((data) => {
      it(`should not link to the download when the export is ${JSON.stringify(data)}`, fakeAsync(() => {
        setup([createExport(data)]);

        expect(downloadButton()).not.toExist();
        spec.fixture.destroy();
        flush();
      }));
    });
  });

  describe("status", () => {
    it("should show the error when the export failed", () => {
      setup([
        createExport({ status: "failed", error: "No annotations found" }),
      ]);

      expect(rows()[0]).toHaveText("No annotations found");
    });

    (
      ["pending", "queued", "working", "ready", "failed"] satisfies ExportStatus[]
    ).forEach((status) => {
      it(`should show the ${status} status`, fakeAsync(() => {
        setup([createExport({ status })]);

        expect(statusCell()).toHaveExactTrimmedText(status);
        spec.fixture.destroy();
        flush();
      }));
    });

    it("should show when the export file has been removed", () => {
      setup([createExport({ purged: true })]);

      expect(statusCell()).toHaveExactTrimmedText("removed");
    });

    it("should refresh the list while an export is generating", fakeAsync(() => {
      setup([createExport({ status: "working" })]);
      exportsApi.filter.calls.reset();

      tick(5000);
      expect(exportsApi.filter).toHaveBeenCalled();

      spec.fixture.destroy();
      flush();
    }));

    it("should stop refreshing once every export has finished", fakeAsync(() => {
      setup([createExport({ status: "working" })]);
      exportsApi.filter.and.callFake(() => of([createExport()]));
      tick(5000);
      exportsApi.filter.calls.reset();

      tick(5000);

      expect(exportsApi.filter).not.toHaveBeenCalled();
    }));

    it("should not refresh the list when every export has finished", fakeAsync(() => {
      setup([createExport({ status: "ready" }), createExport({ status: "failed" })]);

      tick(5000);

      expect(exportsApi.filter).toHaveBeenCalledTimes(1);
    }));
  });

  describe("delete", () => {
    it("should delete the export when the deletion is confirmed", fakeAsync(() => {
      const exportModel = createExport();
      setup([exportModel]);
      exportsApi.filter.calls.reset();

      spec.click(deleteButton()!);
      spec.click(modalDeleteButton()!);
      flush();

      expect(exportsApi.destroy).toHaveBeenCalledOnceWith(exportModel);
      expect(notifications.success).toHaveBeenCalledWith(
        "Successfully destroyed Wet season",
      );
      // The list is reloaded so the deleted export is removed
      expect(exportsApi.filter).toHaveBeenCalled();
    }));

    it("should not delete the export when the deletion is cancelled", fakeAsync(() => {
      setup();

      spec.click(deleteButton()!);
      spec.click(modalCancelButton()!);
      flush();

      expect(exportsApi.destroy).not.toHaveBeenCalled();
    }));

    it("should have an accessible name for the delete button", () => {
      setup();

      expect(deleteButton()).toHaveAttribute("aria-label", "Delete Wet season");
    });
  });
});
